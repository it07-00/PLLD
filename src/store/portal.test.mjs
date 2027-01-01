import assert from 'node:assert/strict'
import test from 'node:test'
import { createApi } from './portal.mjs'

function portal(t, { owner = 7, retryStatus, resumed = false } = {}) {
  const calls = []
  let refreshes = 0
  let prompts = 0
  const csrf = { content: 'old' }
  const livewireScript = { token: 'old', setAttribute(name, value) { if (name === 'data-csrf') this.token = value } }
  const wire = {
    async project(body) {
      calls.push(body)
      if (csrf.content === 'old' || livewireScript.token === 'old' || retryStatus) throw { status: csrf.content === 'old' || livewireScript.token === 'old' ? 419 : retryStatus }
      return { data: { revision: 2 } }
    },
  }
  const previous = globalThis.fetch
  t.after(() => {
    globalThis.fetch = previous
    delete globalThis.window
    delete globalThis.document
    delete globalThis.DOMParser
  })
  globalThis.window = { Livewire: { interceptRequest() {}, find: () => wire } }
  globalThis.document = {
    querySelector: () => csrf,
    querySelectorAll: selector => (selector === '[data-csrf]' ? [livewireScript] : []),
    getElementById: () => ({ getAttribute: () => 'workspace' }),
  }
  globalThis.fetch = async () => {
    refreshes++
    return { ok: true, text: async () => '' }
  }
  globalThis.DOMParser = class {
    parseFromString() {
      return { querySelector: () => ({ content: 'new' }),
        getElementById: () => ({ dataset: { profile: JSON.stringify({ id: owner }) } }) }
    }
  }
  const api = createApi({ user: { id: 7 } }, async () => { prompts++; return resumed })
  return { api, calls, counts: () => [refreshes, prompts], livewireToken: () => livewireScript.token }
}

test('simultaneous 419 responses refresh once and resend the original forms only once', async t => {
  const { api, calls, counts, livewireToken } = portal(t)
  const a = { op: 'save', revision: 1, done: true, form: { pulse: '85,5' } }
  const b = { op: 'survey', worker: 2 }
  await Promise.all([api('occupation', a), api('occupation', b)])
  assert.deepEqual(calls, [a, b, a, b])
  assert.deepEqual(counts(), [1, 0])
  assert.equal(livewireToken(), 'new')
})

test('a second 419 stops at sign-in and does not loop', async t => {
  const { api, calls, counts } = portal(t, { retryStatus: 419 })
  await assert.rejects(api('occupation', { op: 'save' }), { status: 419 })
  assert.equal(calls.length, 2)
  assert.deepEqual(counts(), [1, 1])
})

test('a different session cannot receive the pending survey', async t => {
  const { api, calls, counts } = portal(t, { owner: 8 })
  await assert.rejects(api('occupation', { op: 'save' }), { status: 419 })
  assert.equal(calls.length, 1)
  assert.deepEqual(counts(), [1, 1])
})

test('a conflict after token rotation is never retried', async t => {
  const { api, calls, counts } = portal(t, { retryStatus: 409 })
  await assert.rejects(api('occupation', { op: 'save' }), { status: 409 })
  assert.equal(calls.length, 2)
  assert.deepEqual(counts(), [1, 0])
})
