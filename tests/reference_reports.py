"""Read-only acceptance check for the two local PLLĐ reports. No worker names are printed."""

from collections import Counter
from decimal import Decimal
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1] / "Tài liệu tham khảo"
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def text(element):
    return " ".join("".join(node.text or "" for node in element.iter(W + "t")).split())


def table_rows(table):
    return [[text(cell) for cell in row.findall(W + "tc")] for row in table.findall(W + "tr")]


def number(value):
    return Decimal(value.split("=")[-1].strip().replace(",", "."))


def check(filename, expected, summary_index, start):
    with ZipFile(ROOT / filename) as doc:
        body = ET.fromstring(doc.read("word/document.xml")).find(W + "body")
    tables = body.findall(W + "tbl")
    summary = table_rows(tables[summary_index])[1:]
    assert len(summary) == expected
    offsets = {element: index for index, element in enumerate(body)}
    counts = Counter()
    for index, record in enumerate(summary):
        table = tables[start + index]
        footer = []
        for node in body[offsets[table] + 1:]:
            if node.tag == W + "tbl":
                break
            if node.tag == W + "p" and text(node):
                footer.append(text(node))
        rows = [row for row in table_rows(table)[2:] if len(row) == 8]
        selected = [row for row in rows if row[7] == "(*)"]
        n = len(selected)
        label = f"{filename} #{index + 1}"
        assert n >= 6 and n == number(footer[2]), label
        for row in rows:
            if row[6] or row[7]:
                assert number(row[3]) - number(row[5]) == number(row[6]), label
            else:
                counts["blank_unselected"] += 1
        total = sum(number(row[6]) for row in selected)
        assert total == number(footer[1]), label
        for value in (record[4], footer[3]):
            assert abs(total / n - number(value)) <= Decimal("0.005"), label
        assert record[5] == footer[4].split()[-1] == "III", label
        counts[n] += 1
        counts["deductions"] += sum(row[5] == "1" for row in rows)
    print(filename, len(summary), dict(counts))


if __name__ == "__main__":
    check("12.12.2026-BC PLLD_THERMTROL.docx", 179, 2, 4)
    check("25122026_BC PLLĐ KIM THÀNH.docx", 51, 53, 1)
