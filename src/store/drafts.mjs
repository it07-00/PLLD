import { newId } from '../utils/session.mjs'

// Keep one request in flight and coalesce newer checkpoints. Lost replies must
// retry the same revision before a subsequent write can safely proceed.
export function draftWriter(initialRevision, send) {
  let revision = initialRevision
  let pending, latest, running
  async function drain() {
    let reply
    while (pending || latest) {
      if (!pending) {
        pending = { revision, next: newId(), draft: latest.value, autoCode: latest.autoCode }
        latest = null
      }
      try {
        reply = await send('draft', pending)
      } catch (error) {
        // A rejected payload was never committed. Allow a corrected form to replace it.
        if (error.status === 422 || error.status === 400) pending = null
        throw error
      }
      revision = reply.revision
      if (pending.draft === null) completion = null
      pending = null
    }
    return reply
  }
  function flush() {
    if (!running) running = drain().finally(() => { running = null })
    return running
  }
  let completion
  return {
    save(value, autoCode = false) { latest = { value, autoCode }; return flush() },
    flush,
    async finish(record) {
      await flush()
      completion ??= { revision, next: newId(), record }
      const reply = await send('finish', completion)
      revision = reply.revision
      completion = null
      return reply.record
    },
  }
}
