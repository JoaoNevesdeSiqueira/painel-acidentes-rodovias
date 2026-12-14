import pandas as pd
import pytest
from pandera.errors import SchemaError

from src.pipeline import acquire, aggregate, normalize

record = dict(
    id=5.0,
    data_inversa="2024-02-29",
    horario="07:45:00",
    uf=" pr ",
    br=277,
    municipio="Curitiba ",
    causa_acidente="Velocidade  Incompatível",
    mortos=0,
    feridos=2,
    feridos_graves=1,
    latitude=-25.43,
    longitude=-49.27,
)


def test_standardize_and_deduplicate():
    row = normalize(pd.DataFrame([record, record]), 2024)
    assert len(row) == 1
    assert row.iloc[0][["hour", "city", "state", "cause"]].tolist() == [
        7,
        "CURITIBA",
        "PR",
        "Velocidade incompatível",
    ]


@pytest.mark.parametrize(
    "change",
    [
        dict(uf="XY"),
        dict(mortos=-1),
        dict(id=1.2),
        dict(feridos_graves=3),
        dict(data_inversa="2023-01-01"),
        dict(horario="25:00:00"),
        dict(latitude=124),
        dict(causa_acidente=" "),
    ],
)
def test_invalid(change):
    with pytest.raises((ValueError, SchemaError)):
        normalize(pd.DataFrame([record | change]), 2024)


def test_conflicting_ids():
    with pytest.raises(SchemaError):
        normalize(pd.DataFrame([record, record | dict(mortos=3)]), 2024)


def test_grain():
    d = normalize(pd.DataFrame([record, record | dict(id=9, mortos=1)]), 2024)
    r = aggregate(d)
    assert len(r) == 1
    assert r.iloc[0][["crashes", "injured", "serious", "deaths"]].tolist() == [
        2,
        4,
        2,
        1,
    ]


def test_missing_coordinates_keep_totals():
    d = normalize(pd.DataFrame([record | dict(latitude=float("nan"))]), 2024)
    r = aggregate(d)
    assert r.crashes.sum() == 1 and r.lat.isna().all()


def test_hash_guard(tmp_path, monkeypatch):
    monkeypatch.setattr("src.pipeline.DATA", tmp_path)
    (tmp_path / "raw").mkdir()
    (tmp_path / "raw/2025.zip").write_bytes(b"invalid")
    with pytest.raises(ValueError, match="unverified"):
        acquire("2025", {"sha256": "0" * 64})


def test_pipeline_with_leap_year(tmp_path, monkeypatch):
    import hashlib
    from zipfile import ZipFile

    from src import pipeline

    (tmp_path / "report").mkdir()
    (tmp_path / "raw").mkdir()
    path = tmp_path / "raw/2024.zip"
    states = list(pipeline.STATES)
    rows = [
        record | dict(id=i + 1, uf=states[i % 27], data_inversa=day.date().isoformat())
        for i, day in enumerate(pd.date_range("2024-01-01", "2024-12-31"))
    ]
    with ZipFile(path, "w") as archive:
        archive.writestr(
            "datatran2024.csv",
            pd.DataFrame(rows)
            .to_csv(index=False, sep=";", decimal=",")
            .encode("latin1"),
        )
    monkeypatch.setattr(pipeline, "DATA", tmp_path)
    monkeypatch.setattr(
        pipeline,
        "SOURCES",
        {"2024": {"sha256": hashlib.sha256(path.read_bytes()).hexdigest()}},
    )
    pipeline.main()
    result = pd.read_parquet(tmp_path / "report/traffic.parquet")
    assert result.crashes.sum() == 366
    assert result.injured.sum() == 732
