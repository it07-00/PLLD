import test from 'node:test'
import assert from 'node:assert/strict'
import { readingFields, readingText, importReading } from './environment.mjs'

const noise = { code: '5', unit: 'dBA', bands: ['', '', '1 - 5', '>5 - 10', '>10 - 15', '>15'] }
test('noise preview uses representative reading and editable limit', () => {
  const data = { ...readingFields('5'), pick: '2', values: ['100', '99,3', '100.1'] }
  assert.equal(readingText(noise, data), '99,3 dBA − 85 dBA = 14,3 dBA · 5 điểm gốc')
  assert.match(readingText(noise, {...data, pick: 1}), /5 điểm/)
  assert.match(readingText(noise, {...data, pick: 3}), /6 điểm/)
  assert.match(readingText(noise, {...data, standardLimit: 90}), /4 điểm/)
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
