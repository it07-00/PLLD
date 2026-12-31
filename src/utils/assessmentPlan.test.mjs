import test from 'node:test'
import assert from 'node:assert/strict'
import { selectCode, setPrimary, planSummary, selectionRoles, missingAnswer, foldText, changedPlanCodes } from './assessmentPlan.mjs'

const rules = Object.fromEntries([
  ['4', 4, 'A'], ['5', 5, 'A'], ['14.1', 14, 'B'], ['14.2', 14, 'B'],
  ['15.2', 15, 'B'], ['22.2', 22, 'C'], ['23.1', 23, 'C']
].map(([code, factor, group]) => [code, { code, factor, group }]))

test('seven selections yield six factors and one supplement without changing other sources', () => {
  const existing = { code: '4', worker: 52, sources: [12], minutes: 0, reason: 'Ca 1' }
  const main = { code: '14.1', worker: 10, minutes: 0, reason: 'Phiếu cũ', limit: 50, reference: 'A' }
  const plan = ['14.2', '22.2', '23.1', '5', '15.2'].reduce((rows, code) => selectCode(rows, rules, code), [existing, main])
  assert.deepEqual(plan[1], { ...main, supplementaryCodes: ['14.2'] })
  assert.deepEqual(planSummary(plan, rules).counts, { A: 2, B: 2, C: 2 })
  assert.equal(planSummary(plan, rules).ready, true)
  const changed = setPrimary(plan, rules, '14.2')
  assert.deepEqual(changed[0], existing)
  assert.deepEqual(changed[1], { code: '14.2', supplementaryCodes: ['14.1'] })
  assert.equal(plan[1].worker, 10)
  assert.equal(planSummary(changed, rules).supplements, 1)
})

test('old drafts with duplicate main indicators require explicit review before scoring', () => {
  const legacy = Object.keys(rules).map(code => ({ code }))
  const summary = planSummary(legacy, rules)
  assert.equal(summary.total, 6)
  assert.equal(summary.ready, false)
  assert.deepEqual(summary.conflicts, [14])
  assert.equal(planSummary(legacy.filter(row => row.code !== '14.2'), rules).ready, true)
})

test('review changed rules for main and supplementary indicators regardless of JSON key order', () => {
  const plan = [{ code: '14.1', supplementaryCodes: ['14.2'] }]
  const updated = { ...rules, '14.1': { group: 'B', factor: 14, code: '14.1' } }
  assert.deepEqual(changedPlanCodes(plan, rules, updated), [])
  updated['14.2'] = { ...rules['14.2'], bands: ['0', '1'] }
  assert.deepEqual(changedPlanCodes(plan, rules, updated), ['14.2'])
  delete updated['14.1']
  assert.deepEqual(changedPlanCodes(plan, rules, updated), ['14.1', '14.2'])
})

test('field filters distinguish planned, supplementary and missing data even when zero is valid', () => {
  const roles = selectionRoles([{ code: '14.1', supplementaryCodes: ['14.2'] }])
  assert.equal(roles.get('14.1'), 'Chính')
  assert.equal(roles.get('14.2'), 'Tham khảo')
  assert.equal(roles.has('5'), false)
  assert.equal(foldText('  Độ ỒN  '), 'do on')
  assert.equal(missingAnswer({ status: 'zero', base: 1 }, { observations: 'BB' }), false)
  assert.equal(missingAnswer({ status: 'ok', base: 1 }, {}), true)
  assert.equal(missingAnswer({ status: 'pending' }, {}), true)
  assert.equal(missingAnswer({ status: 'expert' }, { observations: 'BB' }), false)
  assert.equal(missingAnswer({ status: 'expert' }, {}), true)
  assert.equal(missingAnswer({ status: 'na' }, {}), false)
})
