"""Extract non-identifying source fields omitted by the normalized scoring fixtures."""
import json
import re
import sys
from pathlib import Path
from reference_reports import ROOT, W, ET, ZipFile, table_rows

DATA = Path(__file__).resolve().parents[1] / 'database/seeders/data'


def extract(name, filename, offset, count):
    sheets = json.loads((DATA / (name + '.json')).read_text(encoding='utf8'))['sheets']
    with ZipFile(ROOT / filename) as doc:
        tables = ET.fromstring(doc.read('word/document.xml')).find(W+'body').findall(W+'tbl')
    assert len(sheets) == count
    output = {}
    for index, sheet in enumerate(sheets, 1):
        assert sheet['stt'] == index
        source = [r for r in table_rows(tables[offset + index - 1])[2:] if len(r) == 8 and r[7] == '(*)']
        chosen = [r for r in (sheet.get('expected') or sheet['report'])['rows'] if r['star']]
        evidence = {}
        for row, record in zip(source, chosen, strict=True):
            code = record['code']
            assert [int(row[k]) for k in (3, 5, 6)] == [record['base'], record.get('minus', record.get('deduct')), record['final']]
            if code in ('14.1', '14.2', '15.2'):
                assert ('nhớ' if code == '15.2' else 'thị' if code == '14.1' else 'thính') in row[1].lower()
                pct = re.findall(r'(\d+(?:[,.]\d+)?)\s*%', row[2])
                assert len(pct) == 1, (name, index, code)
                evidence[code] = {'reportedPercent': pct[0]}
            elif code in ('22.1', '22.2'):
                assert 'mỗi ca' in row[1] or 'theo ca' in row[1]
                evidence[code] = {'sourceCode': '22.2' if 'mỗi ca' in row[1] else '22.1'}
            elif code.startswith('16.3.'):
                hours = re.fullmatch(r'(\d+(?:[,.]\d+)?)\s*(giờ|tiếng)', row[4])
                assert hours, (name, index, code)
                evidence[code] = {'exposureMinutes': round(float(hours[1].replace(',', '.')) * 60)}
                interval = re.fullmatch(r'(\d+(?:[,.]\d+)?)\s*[–-]\s*(\d+(?:[,.]\d+)?)\s*(giờ|tiếng)', row[2])
                if interval:
                    evidence[code]['observedRange'] = [float(x.replace(',', '.')) * 60 for x in interval.groups()[:2]]
        output[index] = evidence
    target = DATA / (name + '.evidence.json')
    content = '{\n' + ',\n'.join(f'  "{i}": {json.dumps(v, ensure_ascii=False)}' for i, v in output.items()) + '\n}\n'
    if '--write' in sys.argv:
        target.write_text(content, encoding='utf8')
    assert target.read_text(encoding='utf8') == content
    print(name, count, 'sheets verified')


if __name__ == '__main__':
    extract('thermtrol_2026', '12.12.2026-BC PLLD_THERMTROL.docx', 4, 179)
    extract('kim_thanh_2026', '25122026_BC PLLĐ KIM THÀNH.docx', 1, 51)
