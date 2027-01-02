import test from 'node:test'
import assert from 'node:assert/strict'
import { readingFields, readingText, importReading, resolveStandard, importStandard, activeStandards, matchesStandard, dustCondition, dustOptions, stripXlsxComments } from './environment.mjs'

test('dust limits require the composition group and measured fraction, including when only one option remains', () => {
  const rows = [1,2,3,4].flatMap(g => [0,1].map(f => ({
    code:'4', id:'dust-' + g + '-' + f, label:'Nhóm ' + g, limit:g*(2-f), unit:'mg/m³', from:'2025-04-01', ref:'Bảng 3'
  })))
  const times = ['2026-12-25']
  assert.deepEqual(dustOptions(rows, 'dust', '').limits, {})
  assert.throws(() => importStandard(rows.slice(-2,-1), '4', times, [], 2))
  for (const g of ['1','2','3','4']) {
    const options = dustOptions(rows, 'dust', g)
    assert.deepEqual(Object.keys(options.limits), ['dust-'+g+'-0','dust-'+g+'-1'])
  }
  assert.deepEqual(dustCondition('dust-4-0'), {type:'dust', group:'4', fraction:'0'})
  const data = importStandard(rows, '4', times, ['raw','','','','dust-4-0'], 2)
  assert.equal(data.standardLimit, 8)
  assert.equal(0.454/data.standardLimit, 0.05675)
  assert.equal(importStandard(rows,'4',times,['raw','','','','dust-4-1'],2).standardLimit,4)
  const amended = {...rows[6],limit:7}
  assert.match(dustOptions([amended],'dust','4').limits[amended.id], /7 mg/)
  assert.equal(dustOptions([{...amended,id:'other'}],'custom').limits.other,'Nhóm 4 · 7 mg/m³')
})

const acetone = {code:'3', id:'chem-1-TWA', label:'Aceton', cas:'67-64-1', ref:'QCVN 03', period:'TWA', adjustable:true, allowPpm:true, from:'2025-04-01', limit:200, unit:'mg/m³'}
test('chemical lookup searches by CAS, period, code and accentless terms without guessing a substance', () => {
  assert.ok(matchesStandard(acetone, '67-64-1 twa'))
  assert.ok(matchesStandard({...acetone, label:'Đồng và hợp chất'}, 'dong hop'))
  assert.ok(matchesStandard(acetone, 'chem-1'))
  assert.ok(!matchesStandard(acetone, 'STEL'))
  assert.ok(resolveStandard([acetone], {...readingFields('3'), times:['2026-01-01']}).error)
  const rows = [{...acetone, until:'2025-10-01'}, {...acetone, from:'2025-10-01', id:'new'}]
  assert.deepEqual(activeStandards(rows, '3', '2025-10-01'), [rows[1]])
  assert.throws(() => importStandard(rows,'3',['2025-09-30','2025-10-01'],['','','','',acetone.id],3), /phiên bản/)
  assert.throws(() => importStandard([{...acetone, review:'Chỉ tra cứu'}],'3',['2026-01-01'],['','','','',acetone.id],3), /Chỉ tra cứu/)
})
test('chemical import applies one TWA correction and converts the limit only for documented gas measurements', () => {
  const load = (columns, profile = acetone) => importStandard([profile], '3', ['2026-01-01'], ['raw','','','',profile.id,...columns], 8)
  assert.equal(load([]).standardLimit, 200)
  assert.equal(load(['10','day']).standardLimit, 140)
  assert.equal(load(['48','week']).standardLimit, 156.25)
  const ppm = load(['10','day','58,08'])
  assert.equal(ppm.readingUnit, 'ppm')
  assert.ok(Math.abs(ppm.standardLimit - 140 * 24.45 / 58.08) < 1e-10)
  assert.match(ppm.standardRef, /TWA.*10 giờ.*24,45/)
  for (const input of [['8','day'], ['24','day'], ['40','week'], ['48'], ['12','both'], ['','','0']])
    assert.throws(() => load(input), /Dòng 8/)
  assert.throws(() => load(['10','day'], {...acetone,period:'STEL',adjustable:false}))
  assert.throws(() => load(['','','58'], {...acetone,allowPpm:false}), /ppm/)
  assert.throws(() => importStandard([acetone],'3',['2026-01-01'],['converted','','','','','','','58'],3))
})

const noise = { code: '5', unit: 'dBA', bands: ['', '', '1 - 5', '>5 - 10', '>10 - 15', '>15'] }
const limits = [
  {code:'5', id:'noise-0', from:'2025-04-01', label:'8 giờ', limit:85, unit:'', ref:'QCVN 24'},
  {code:'5', id:'noise-1', from:'2025-04-01', label:'4 giờ', limit:88, unit:'', ref:'QCVN 24'},
  {code:'5', id:'noise-0', from:'2030-01-01', label:'8 giờ', limit:84, version:1, unit:'', ref:'Test'},
]
test('noise preview uses the selected reading and applicable catalog version', () => {
  const {data} = resolveStandard(limits, { ...readingFields('5'), times:['2026-10-01T09:00'], pick: '2', values: ['100', '99,3', '100.1'] })
  assert.equal(readingText(noise, data), '99,3 dBA − 85 dBA = 14,3 dBA · 5 điểm gốc')
  assert.match(readingText(noise, {...data, pick: 1}), /5 điểm/)
  assert.match(readingText(noise, {...data, pick: 3}), /6 điểm/)
  assert.match(readingText(noise, {...data, standardLimit: 90}), /4 điểm/)
})
test('new Excel template resolves limits by date, does not change an existing snapshot', () => {
  const data = importStandard(limits, '5', ['2030-01-01T09:00'], ['', '', '', '', '', ''], 2)
  assert.equal(data.standardLimit, 84)
  assert.equal(data.standardVersion, '2030-01-01/1')
  assert.equal(importStandard(limits, '5', ['2026-01-01T09:00'], ['raw','','','','noise-1'], 2).standardLimit, 88)
  assert.equal(resolveStandard([], {...data, editId: 3}).data.standardLimit, 84)
  assert.throws(() => importStandard(limits, '5', ['2024-01-01T09:00'], [], 2))
  assert.throws(() => importStandard(limits, '5', ['2026-01-01T09:00'], ['raw','75'], 2))
})
test('no guessed concentration, conditional radio and power exposure limits', () => {
  const rows = ['dust1','dust2'].map(id => ({code:'4', id, label:id, from:'2025-04-01', limit:2, unit:'mg/m³'}))
  assert.throws(() => importStandard(rows, '4', ['2026-01-01'], [], 2))
  for (const [code, id, formula, limit, param, expected] of [['7.1','high','frequency',614,2,307],['8.1','hours','hours',50,480,5]]) {
    const standards = [{code,id,formula,limit,from:'2025-04-01'}]
    const input = {...readingFields(code), times:['2026-01-01']}
    assert.ok(resolveStandard(standards,input).error)
    assert.equal(resolveStandard(standards,{...input,standardParameter:param}).data.standardLimit,expected)
  }
})
test('legacy templates keep converted data and new imports require explicit mode', () => {
  assert.equal(importReading('5', [], true, 2).readingMode, 'converted')
  assert.equal(readingText(noise, {pick: 1, values: [14.3]}), '14.3 dBA')
  assert.throws(() => importReading('5', [], false, 2))
  assert.throws(() => importReading('5', ['converted', '85'], false, 2))
  assert.throws(() => importReading('4', ['raw', '1', 'QA'], false, 2))
  const dust = importReading('4', ['raw', '0,227', 'QA', 'mg/m³'], false, 2)
  assert.match(readingText({code: '4', unit: 'lần', bands: ['', '<1', '1 - 2']},
    {...dust, pick: 1, values: ['0,454']}), /Vượt 1 lần · 3 điểm/)
})

test('concentration scores exclude ratios up to one and score only the excess', () => {
  for (const code of ['3','4']) {
    const rule = {code, unit:'lần', bands:['','<1','1 - 1,5']}
    const data = {readingMode:'raw', standardLimit:8, readingUnit:'mg/m³', pick:1}
    for (const value of [0,'0,454',8])
      assert.match(readingText(rule,{...data,values:[value]}), /0 điểm · Không tính vào trung bình/)
    assert.match(readingText(rule,{...data,values:[12]}), /Vượt 0,5 lần · 2 điểm/)
    assert.match(readingText(rule,{pick:1,values:[1]}), /0 điểm/)
    assert.match(readingText(rule,{pick:1,values:[2]}), /Vượt 1 lần · 3 điểm/)
  }
})

test('stripXlsxComments allows ExcelJS to load openpyxl/LibreOffice workbooks with relocated comments', async () => {
  const [{ default: ExcelJS }, { default: JSZip }] = await Promise.all([import('exceljs'), import('jszip')])
  const wb = new ExcelJS.Workbook()
  const sh = wb.addWorksheet('Nhập liệu')
  sh.addRow(['Chỉ tiêu', 'Vị trí'])
  sh.getCell('A1').note = 'Ghi chú mẫu'
  sh.addRow(['4', 'Máy A'])
  const raw = await wb.xlsx.writeBuffer()
  const zip = await JSZip.loadAsync(raw)
  const commentXml = await zip.file('xl/comments1.xml').async('string')
  zip.remove('xl/comments1.xml')
  zip.file('xl/comments/comment1.xml', commentXml)
  const relsName = 'xl/worksheets/_rels/sheet1.xml.rels'
  const relsXml = await zip.file(relsName).async('string')
  zip.file(relsName, relsXml.replace('../comments1.xml', '/xl/comments/comment1.xml'))
  const brokenBuf = await zip.generateAsync({ type: 'arraybuffer' })

  const checkBroken = new ExcelJS.Workbook()
  await assert.rejects(checkBroken.xlsx.load(brokenBuf))

  const checkClean = new ExcelJS.Workbook()
  await checkClean.xlsx.load(await stripXlsxComments(brokenBuf))
  assert.equal(checkClean.worksheets[0].getCell(2, 2).text, 'Máy A')
})
