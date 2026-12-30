import test from 'node:test'
import assert from 'node:assert/strict'
import { readingFields, readingText, importReading, resolveStandard, importStandard } from './environment.mjs'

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
    {...dust, pick: 1, values: ['0,454']}), /2 lần · 3 điểm/)
})
