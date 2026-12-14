"""Build a portable dashboard from the checked-in reporting layer."""

import base64
import gzip
import json
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parents[1]
REPORT = ROOT / "data/report"


def payload():
    with duckdb.connect() as db:
        db.read_parquet(str(REPORT / "traffic.parquet")).create_view("facts")
        sites = db.execute("""select distinct state, city, lat, lon from facts
        order by state,city""").fetchall()
        causes = [
            row[0]
            for row in db.execute(
                "select distinct cause from facts order by cause"
            ).fetchall()
        ]
        rows = db.execute("""select year,month,hour,road,
           dense_rank() over(order by state,city)-1,
           dense_rank() over(order by cause)-1,
           crashes,injured,serious,deaths
           from facts order by year,state,road,city,cause,month,hour""").fetchall()
    names = json.loads((REPORT / "names.json").read_text(encoding="utf8"))
    sites = [
        (uf, names.get(f"{uf}:{city}", city.title()), lat, lon)
        for uf, city, lat, lon in sites
    ]
    shapes = json.loads((REPORT / "states.json").read_text(encoding="utf8"))
    return dict(
        rows=rows,
        sites=sites,
        causes=causes,
        shapes={
            feature["properties"]["codarea"]: feature["geometry"]
            for feature in shapes["features"]
        },
    )


def render():
    raw = json.dumps(payload(), separators=(",", ":"), ensure_ascii=False).encode()
    encoded = base64.b64encode(gzip.compress(raw, compresslevel=5, mtime=0)).decode()
    template = (ROOT / "web/index.html").read_text(encoding="utf8")
    return (
        template.replace(
            "/*STYLE*/", (ROOT / "web/style.css").read_text(encoding="utf8")
        )
        .replace("/*CODE*/", (ROOT / "web/app.js").read_text(encoding="utf8"))
        .replace("{{DATA}}", encoded)
    )


def build():
    path = ROOT / "dist/index.html"
    path.parent.mkdir(exist_ok=True)
    path.write_text(render(), encoding="utf8")
    print(path, path.stat().st_size)


if __name__ == "__main__":
    build()
