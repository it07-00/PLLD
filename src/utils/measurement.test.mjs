import test from 'node:test'
import assert from 'node:assert/strict'
import { measuredValue, deviceWarning } from './measurement.mjs'

test('transfer exact Schulte times, reaction means and zero memory score to the survey', () => {
  assert.equal(measuredValue({ seconds: 30.49, avg: 30.49 }), 30.49)
  assert.equal(measuredValue({ avg: 205.2 }), 205.2)
  assert.equal(measuredValue({ score: 0 }), 0)
})

test('check certificate, serial number and coverage for all measurement dates', () => {
  const d = { status: 'Đạt hiệu chuẩn', serial: '01', certificate: 'HC-1', calibratedOn: '2026-01-01', calibrationDate: '2026-10-01' }
  assert.equal(deviceWarning(d, ['2026-10-01T23:59']), '')
  assert.match(deviceWarning(d, ['2026-10-01', '2026-10-02']), /hết hạn/i)
  assert.match(deviceWarning({ ...d, certificate: '' }, ['2026-03-01']), /chứng nhận/i)
  assert.match(deviceWarning(d, ['2025-12-31']), /chưa đến/i)
})
