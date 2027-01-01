import { useCallback, useEffect, useRef, useState } from 'react'
import { normalizeSettings, rasterLogo, sortRecords, validateRecords } from '../utils/records.mjs'
import { validateSession } from '../utils/session.mjs'
import { references } from '../utils/backup.mjs'
import { draftWriter } from '../store/drafts.mjs'

export function useRecords(api, userId) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const request = useRef(api)
  request.current = api
  const generation = useRef(0)
  const load = useCallback(async () => {
    const current = ++generation.current
    setLoading(true)
    setError('')
    try {
      const response = await request.current('workspace')
      if (current !== generation.current) return
      if (response.user?.id !== userId) throw new Error('Tài khoản máy chủ không khớp. Hãy đăng nhập lại.')
      const { user, draft, settings } = response
      setData({
        user, records: sortRecords(validateRecords(response.records)),
        settings: normalizeSettings({ ...settings.value, logo: rasterLogo(settings.value?.logo) ? settings.value.logo : '' }), settingsRevision: settings.revision,
        draft: validateSession(draft.value),
        writer: draftWriter(draft.revision, (...args) => request.current(...args)),
        projects: Array.isArray(response.projects) ? response.projects : null,
        assignments: Array.isArray(response.assignments) ? response.assignments : null,
        loaded: new Date(),
      })
    } catch (err) {
      if (current === generation.current) setError(err.message)
    } finally {
      if (current === generation.current) setLoading(false)
    }
  }, [userId])
  useEffect(() => {
    load()
    return () => { generation.current++ }
  }, [load])

  function accept(records) {
    const changed = validateRecords(records)
    const ids = new Set(changed.map(r => String(r.id)))
    setData(old => ({ ...old, records: sortRecords([...changed, ...old.records.filter(r => !ids.has(String(r.id)))]) }))
  }

  async function mutate(action, records, extra = {}) {
    const items = references(records)
    const reply = await api(action, { items, ...extra })
    if (action === 'purge') {
      const removed = new Set(reply.removed.map(String))
      setData(old => ({ ...old, records: old.records.filter(r => !r.deletedAt || !removed.has(String(r.id))) }))
      return removed.size
    }
    accept(reply.records)
    return reply.records.length
  }

  async function saveSettings(value) {
    const settings = normalizeSettings(value)
    const { settingsRevision } = await api('preferences', { settings, settingsRevision: data.settingsRevision })
    setData(old => ({ ...old, settings, settingsRevision }))
  }
  return { data, error, loading, load, accept, mutate, saveSettings }
}
