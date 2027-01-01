import test from 'node:test'
import assert from 'node:assert/strict'
import { parseBackup, previewBackup, readBackup, references, selectRecords } from './backup.mjs'
import { rasterLogo } from './records.mjs'

test('logos reject SVG, including a file mislabeled as PNG', () => {
  const bytes = btoa('<svg/>')
  for (const type of ['svg+xml', 'png', 'jpeg', 'webp', 'gif']) {
    assert.equal(rasterLogo('data:image/' + type + ';base64,' + bytes), false)
  }
  assert.equal(rasterLogo('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+x1ZkAAAAASUVORK5CYII='), true)
})

function record(id, companyName = 'Công ty A', name = 'Đỗ Minh') {
  return { id, worker: { name, companyName }, date: '2026-12-24', time: '08:15', tests: { memory: { score: 0 } } }
}

test('reports new, existing, trashed and repeated IDs separately', () => {
  const source = [record(1), record('1'), record(2), record(3)]
  const server = [record('2'), { ...record(3), updatedAt: 'v1', deletedAt: 'then' }]
  const plan = previewBackup(source, server)
  assert.deepEqual(plan.added, [source[0]])
  assert.deepEqual(plan.existing, [server[0]])
  assert.deepEqual(plan.ignored, [source[1]])
  assert.deepEqual(references(plan.trash), [{ id: 3, updatedAt: 'v1' }])
})

test('conflicting IDs cannot be admitted by changing filters, archived input is ignored', () => {
  const source = [record('a'), record('a', 'B'), { ...record('z'), deletedAt: 'then' }]
  const result = previewBackup(source, [], { company: 'công ty a' })
  assert.equal(result.added.length, 0)
  assert.deepEqual(result.ignored, [source[2], source[0]])
})

test('unassigned company, Vietnamese search, inclusive range and reversed dates', () => {
  const records = [record('a'), record('b', '')]
  assert.deepEqual(selectRecords(records, { unassigned: true, query: 'do', from: '2026-12-24', to: '2026-12-24' }), [records[1]])
  assert.equal(selectRecords(records, { from: '2026-12-25', to: '2026-12-21' }).length, 0)
})

test('staff can load a draft but cannot load records', () => {
  const session = { id: 'qa', worker: { name: 'An', companyName: 'QA', selectedTests: { memory: true } }, results: {}, progress: {} }
  assert.equal(parseBackup({ format: 'plld-draft', version: 1, session }, false).draft.id, 'qa')
  assert.throws(() => parseBackup([record(1)], false), /quản trị viên/)
  assert.throws(() => parseBackup([record(1), {}], true), /Hồ sơ 2/)
})

test('read UTF-8 BOM, reject invalid or empty uploads before import', async () => {
  const file = text => ({ name: 'qa.JSON', text: async () => text })
  const parsed = await readBackup(file('\uFEFF' + JSON.stringify([record('qa')])), true)
  assert.equal(parsed.records[0].tests.memory.score, 0)
  await assert.rejects(readBackup(file('{'), true), /đọc được JSON/)
  await assert.rejects(readBackup(file('[]'), true), /không có dữ liệu/)
})
