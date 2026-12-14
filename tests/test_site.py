import base64
import gzip
import json
import re
from collections import Counter

import nbformat

from src.site import ROOT, render


def test_export():
    html = render()
    encoded = re.search(r"[A-Za-z0-9+/=]{10000,}", html)[0]
    data = json.loads(gzip.decompress(base64.b64decode(encoded)))
    assert len(data["shapes"]) == 27
    years = Counter()
    pr = []
    for row in data["rows"]:
        year, _, _, _, city, cause, crashes = row[:7]
        years[year] += crashes
        assert data["causes"][cause]
        if year == 2025 and data["sites"][city][0] == "PR":
            pr.append(row)
    assert years == {2023: 67766, 2024: 73202, 2025: 72529}
    assert [sum(r[i] for r in pr) for i in range(6, 10)] == [7630, 8537, 1893, 593]
    for i, key, expected in [
        (3, 277, 2157),
        (4, "Curitiba", 702),
        (2, 7, 556),
        (5, "Reação tardia ou ineficiente do condutor", 1329),
        (1, 12, 690),
    ]:
        counts = Counter()
        for row in pr:
            value = row[i]
            if i == 4:
                value = data["sites"][value][1]
            if i == 5:
                value = data["causes"][value]
            counts[value] += row[6]
        assert counts.most_common(1) == [(key, expected)]


def test_notebook():
    book = nbformat.read(ROOT / "notebooks/parana.ipynb", as_version=4)
    nbformat.validate(book)
    context = {}
    for cell in book.cells:
        if cell.cell_type == "code":
            assert not cell.outputs
            exec(cell.source, context)
    context["db"].close()
