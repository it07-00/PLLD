import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { draftWriter } from './drafts.mjs'
import { createApi, readSession } from './api.mjs'
import { retireConnectionSettings } from './connectionCleanup.mjs'
import { dailyCounts, filterRecords, distribution } from '../utils/analysis.mjs'

const records = ['2026-12-31', '2027-01-01', '2027-01-03'].map((date, i) => ({
  date, worker: { name: 'Đặng Ánh', code: '01', unit: 'Xưởng 1', timeline: i ? 'Cuối ca' : 'Đầu ca', companyName: i === 2 ? 'B' : 'A' },
  overall: { rank: i ? 'Trung bình' : 'Tốt' }, tests: { memory: {}, ...(i && { sound: {} }) },
}))

test('Vietnamese search, scope, shift, watch list and inclusive range compose', () => {
  assert.deepEqual(filterRecords(records, {
    query: 'anh 01 dang xuong', company: 'a', unit: 'xưởng 1', shift: 'Cuối ca',
    rank: 'watch', from: '2027-01-01', to: '2027-01-01', test: 'sound',
  }), [records[1]])
  assert.deepEqual(filterRecords(records, { test: 'visual' }), [])
  assert.deepEqual(filterRecords(records, { from: '2027-01-01', to: '2026-12-31' }), [])
  assert.equal(distribution(records).find(d => d.label === 'Trung bình').value, 2)
})

test('daily counts fill gaps, cross years and exclude future tests', () => {
  assert.deepEqual(dailyCounts(records, '2027-01-02', 3).map(d => d.count), [1, 1, 0])
})

test('draft checkpoints are serialized and coalesced before completion', async () => {
  const writes = []
  const writer = draftWriter('start', async (action, body) => {
    assert.equal(body.revision, writes.at(-1)?.next ?? 'start')
    writes.push({ ...body, action })
    await new Promise(resolve => setTimeout(resolve, 2))
    return { revision: body.next, record: body.record }
  })
  const results = await Promise.all([writer.save(1), writer.save(2), writer.save(3), writer.finish('result')])
  assert.equal(results.at(-1), 'result')
  assert.deepEqual(writes.map(w => w.draft ?? w.action), [1, 3, 'finish'])
})

test('lost draft and finish acknowledgements retry identical revisions', async () => {
  const writes = []
  const writer = draftWriter('', async (action, body) => {
    writes.push(body)
    if (writes.length % 2) throw Error('timeout')
    return { revision: body.next, record: body.record }
  })
  await assert.rejects(writer.save({ id: 'a' }))
  await writer.flush()
  await assert.rejects(writer.finish('ok'))
  assert.equal(await writer.finish('ok'), 'ok')
  assert.deepEqual(writes[0], writes[1])
  assert.deepEqual(writes[2], writes[3])
})

test('API rejects expired sessions, does not send device data or legacy credentials', async t => {
  let expired
  const api = createApi({ token: 'qa' }, session => { expired = session.token })
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.pathname, '/api/v1/workspace')
    assert.equal(url.search, '')
    assert.deepEqual(options.headers, { Authorization: 'Bearer qa' })
    assert.equal(options.body, undefined)
    assert.equal(options.cache, 'no-store')
    return Response.json({ ok: false, error: 'expired' }, { status: 401 })
  })
  await assert.rejects(api('workspace'), /expired/)
  assert.equal(expired, 'qa')
})

test('retiring connection settings leaves records and drafts untouched and keeps desktop sessions on their own host', () => {
  const store = new Map([
    ['envmonitor_sync_config', 'old'], ['plld_online_url', 'old'],
    ['envmonitor_worker_tests', 'records'], ['envmonitor_draft', 'draft'],
  ])
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => store.get(key), setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key),
  } })
  try {
    retireConnectionSettings(false)
    assert.deepEqual([...store.values()], ['records', 'draft'])
    const session = { user: { id: 1 }, token: 'example' }
    store.set('plld_online_auth', JSON.stringify({ ...session, apiUrl: 'https://other.invalid/api' }))
    assert.equal(readSession(), null)
    store.set('plld_online_auth', JSON.stringify({ ...session, apiUrl: 'https://25percent.tech/api/index.php' }))
    assert.deepEqual(readSession(), session)
    assert.deepEqual(JSON.parse(store.get('plld_online_auth')), session)
    retireConnectionSettings(true)
    assert.deepEqual([...store.values()], ['records', 'draft'])
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  }
})

test('production bundle excludes offline storage and sync', () => {
  const html = readFileSync(new URL('../../dist/index.html', import.meta.url), 'utf8')
  assert.doesNotMatch(html, /envmonitor_(worker_tests|settings|draft|device_id)|X-Api-Key|syncWithServer|api\/index\.php/)
  assert.match(html, /plld_online_auth/)
})

test('discard after failed completion cannot submit the old record for the next worker', async () => {
  const writer = draftWriter('', async (action, body) => {
    if (body.record === 'old') throw Error('failed')
    return { revision: body.next, record: body.record }
  })
  await writer.save({ id: 'old' })
  await assert.rejects(writer.finish('old'))
  await writer.save(null)
  await writer.save({ id: 'new' })
  assert.equal(await writer.finish('new'), 'new')
})

test('rejected new worker form can be corrected without reloading', async () => {
  const sent = []
  const writer = draftWriter('', async (action, body) => {
    sent.push(body.draft.name)
    if (!body.draft.name) throw Object.assign(Error('invalid'), { status: 422 })
    return { revision: body.next }
  })
  await assert.rejects(writer.save({ name: '' }))
  await writer.save({ name: 'An' })
  assert.deepEqual(sent, ['', 'An'])
})
