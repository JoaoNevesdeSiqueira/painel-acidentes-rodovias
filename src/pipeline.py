import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

import duckdb
import httpx
import pandas as pd
import pandera.pandas as pa

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
SOURCES = json.loads((DATA / "sources.json").read_text())
STATES = dict(
    zip(
        "RO AC AM RR PA AP TO MA PI CE RN PB PE AL SE BA MG ES RJ SP PR SC RS MS MT GO DF".split(),
        "11 12 13 14 15 16 17 21 22 23 24 25 26 27 28 29 31 32 33 35 41 42 43 50 51 52 53".split(),
        strict=True,
    )
)
FIELDS = dict(
    id="id",
    data_inversa="day",
    horario="time",
    uf="state",
    br="road",
    municipio="city",
    causa_acidente="cause",
    mortos="deaths",
    feridos="injured",
    feridos_graves="serious",
    latitude="lat",
    longitude="lon",
)
schema = pa.DataFrameSchema(
    {
        "id": pa.Column(int, pa.Check.gt(0), unique=True),
        "day": pa.Column("datetime64[ns]"),
        "hour": pa.Column(int, pa.Check.in_range(0, 23)),
        "state": pa.Column(str, pa.Check.isin(list(STATES))),
        "road": pa.Column(int, pa.Check.in_range(0, 999)),
        **{
            k: pa.Column(str, pa.Check.str_length(min_value=1))
            for k in ["city", "cause"]
        },
        **{k: pa.Column(int, pa.Check.ge(0)) for k in ["deaths", "injured", "serious"]},
        "lat": pa.Column(float, pa.Check.in_range(-90, 90), nullable=True),
        "lon": pa.Column(float, pa.Check.in_range(-180, 180), nullable=True),
    },
    checks=pa.Check(lambda d: d.serious <= d.injured),
    strict=True,
)


def acquire(year, source):
    path = DATA / "raw" / f"{year}.zip"
    path.parent.mkdir(exist_ok=True)
    body = (
        path.read_bytes()
        if path.exists()
        else httpx.get(source["url"], timeout=60, follow_redirects=True)
        .raise_for_status()
        .content
    )
    if hashlib.sha256(body).hexdigest() != source["sha256"]:
        raise ValueError(
            f"{year}: unverified archive, review PRF source and digest before updating"
        )
    if not path.exists():
        path.write_bytes(body)
    return path


def normalize(raw, year):
    d = raw[list(FIELDS)].rename(columns=FIELDS).copy()
    if not d.id.mod(1).eq(0).all():
        raise ValueError("Invalid incident ID")
    d["id"] = d.id.astype("int64")
    d["day"] = pd.to_datetime(d.day, format="%Y-%m-%d")
    if not d.day.dt.year.eq(year).all():
        raise ValueError("Year mismatch")
    d["hour"] = pd.to_datetime(d.time, format="%H:%M:%S").dt.hour.astype(int)
    for name in ["state", "city", "cause"]:
        d[name] = d[name].str.strip().str.replace(r"\s+", " ", regex=True)
    d["state"] = d.state.str.upper()
    d["city"] = d.city.str.upper()
    d["cause"] = d.cause.str.capitalize()
    for name in ("lat", "lon"):
        d[name] = pd.to_numeric(d[name], errors="raise").astype(float)
    # Keep conflicting IDs for the schema validator to reject.
    d = d.drop_duplicates().drop(columns="time")
    return schema.validate(d)


def aggregate(events):
    with duckdb.connect() as conn:
        conn.register("events", events)
        return conn.execute((ROOT / "sql/aggregate.sql").read_text()).df()


def main():
    clean = DATA / "clean"
    clean.mkdir(exist_ok=True)
    frames = []
    for year, source in SOURCES.items():
        with (
            ZipFile(acquire(year, source)) as z,
            z.open(f"datatran{year}.csv") as stream,
        ):
            raw = pd.read_csv(
                stream, encoding="latin1", sep=";", decimal=",", usecols=list(FIELDS)
            )
        d = normalize(raw, int(year))
        if (
            d.day.nunique() != len(pd.date_range(f"{year}-01-01", f"{year}-12-31"))
            or d.state.nunique() != 27
        ):
            raise ValueError("Incomplete annual coverage")
        print(year, len(raw), len(d), d.day.nunique(), d.state.nunique())
        d.to_parquet(clean / f"{year}.parquet", index=False)
        frames.append(d)
    events = pd.concat(frames, ignore_index=True)
    if events.id.duplicated().any():
        raise ValueError("Duplicate id across years")
    result = aggregate(events)
    if result.crashes.sum() != len(events) or any(
        result[k].sum() != events[k].sum() for k in ("deaths", "injured", "serious")
    ):
        raise ValueError("Aggregate mismatch")
    path = DATA / "report" / "traffic.parquet"
    result.to_parquet(path.with_suffix(".tmp"), index=False, compression="zstd")
    path.with_suffix(".tmp").replace(path)
    print("OK", len(events), len(result))


if __name__ == "__main__":
    main()
