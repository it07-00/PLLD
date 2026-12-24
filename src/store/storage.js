// Retained for compatibility tests only. The online application does not import this module.
import { downloadJSON, exportExcel } from './exports.js'
import { normalizeCompanyName } from '../utils/company.mjs'
import { vietnamDateTime } from '../utils/datetime.mjs'
import { validateRecords, normalizeRecord, normalizeSettings, decodeBackup, mergeRecords, sortRecords, activeRecords } from '../utils/records.mjs'
import { validateSession } from '../utils/session.mjs'

const KEY = 'envmonitor_worker_tests'
const SETTINGS_KEY = 'envmonitor_settings'
const DRAFT_KEY = 'envmonitor_draft'
const DEVICE_ID_KEY = 'envmonitor_device_id'

let syncDirty = false

function markSyncDirty() {
  syncDirty = true
}

function getDeviceId({ persist = true } = {}) {
  try {
    let id = localStorage.getItem(DEVICE_ID_KEY)
    if (!id) {
      if (!persist) return 'dev-local'
      id = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      localStorage.setItem(DEVICE_ID_KEY, id)
    }
    return id
  } catch {
    return 'dev-local'
  }
}

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : JSON.parse(raw)
  } catch { throw new Error('Không đọc được dữ liệu đã lưu. Hãy tải bản dữ liệu gốc và khôi phục từ bản sao lưu; dữ liệu cũ chưa bị ghi đè.') }
}

function write(entries) {
  const previous = entries.map(([key]) => [key, localStorage.getItem(key)])
  try {
    for (const [key, value] of entries) localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // A failed write must not erase or partially replace a backup restore.
    for (const [key, value] of previous) {
      try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value) } catch { /* Original value remains when a quota write fails. */ }
    }
    throw new Error('Không thể lưu dữ liệu: bộ nhớ đầy hoặc bị chặn. Hãy xuất bản sao lưu/kết quả tạm và thử lại.')
  }
}

export const storage = {
  getDeviceId,
  isSyncDirty: () => syncDirty,
  clearSyncDirty: () => { syncDirty = false },

  getAllRaw: () => {
    const records = validateRecords(read(KEY, []))
    if (new Set(records.map(r => String(r.id))).size !== records.length) throw new Error('Kho dữ liệu có mã hồ sơ trùng. Hãy tải dữ liệu gốc và khôi phục để loại trùng.')
    return sortRecords(records)
  },

  getAll: () => activeRecords(storage.getAllRaw()),

  save: (record) => {
    const now = new Date().toISOString()
    const normalized = normalizeRecord({
      ...record,
      updatedAt: record.updatedAt || now,
      deletedAt: null,
      deviceId: record.deviceId || getDeviceId(),
    })
    const all = storage.getAllRaw()
    const idx = all.findIndex(r => String(r.id) === String(normalized.id))
    if (idx >= 0) all[idx] = normalized
    else all.unshift(normalized)
    write([[KEY, sortRecords(all)]])
    markSyncDirty()
    return normalized
  },

  delete: (id) => {
    const now = new Date().toISOString()
    const deviceId = getDeviceId({ persist: false })
    const all = storage.getAllRaw().map(r =>
      String(r.id) === String(id) && !r.deletedAt
        ? { ...r, deletedAt: now, updatedAt: now, deviceId }
        : r
    )
    write([[KEY, all]])
    markSyncDirty()
  },

  deleteCompany: (companyName) => {
    const company = normalizeCompanyName(companyName)
    if (!company) return 0
    const now = new Date().toISOString()
    const deviceId = getDeviceId({ persist: false })
    let deleted = 0
    const all = storage.getAllRaw().map(record => {
      if (record.deletedAt || normalizeCompanyName(record.worker?.companyName) !== company) return record
      deleted++
      return { ...record, deletedAt: now, updatedAt: now, deviceId }
    })
    if (deleted) {
      write([[KEY, all]])
      markSyncDirty()
    }
    return deleted
  },

  exportJSON: () => {
    downloadJSON({ format: 'plld-backup', version: 2, exportedAt: new Date().toISOString(), timeZone: 'Asia/Ho_Chi_Minh', records: storage.getAll(), settings: storage.getSettings(), draft: storage.getDraft() }, `quan-trac-lao-dong-${vietnamDateTime().date}.json`)
  },

  exportRaw: () => downloadJSON({ format: 'plld-recovery', records: localStorage.getItem(KEY), settings: localStorage.getItem(SETTINGS_KEY), draft: localStorage.getItem(DRAFT_KEY) }, `plld-du-lieu-goc-${vietnamDateTime().date}.json`),

  assignCompany: (ids, companyName) => {
    const name = String(companyName || '').trim().replace(/\s+/g, ' ')
    if (!name || !ids.length) throw new Error('Chọn hồ sơ và nhập tên công ty')
    const selected = new Set(ids.map(String))
    const now = new Date().toISOString()
    const deviceId = getDeviceId()
    let count = 0
    const records = storage.getAllRaw().map(record => {
      if (record.deletedAt || !selected.has(String(record.id)) || normalizeCompanyName(record.worker.companyName)) return record
      count++
      return { ...record, updatedAt: now, deviceId, worker: { ...record.worker, companyName: name } }
    })
    if (count) {
      write([[KEY, records]])
      markSyncDirty()
    }
    return count
  },

  applySyncMerge: (remoteRecords) => {
    const incoming = validateRecords(remoteRecords || [])
    const existing = storage.getAllRaw()
    const merged = mergeRecords(existing, incoming)
    if (merged.added > 0 || merged.updated > 0) {
      write([[KEY, merged.records]])
    }
    return merged
  },

  getDraft: () => validateSession(read(DRAFT_KEY, null)),
  saveDraft: draft => write([[DRAFT_KEY, validateSession(draft)]]),
  clearDraft: () => localStorage.removeItem(DRAFT_KEY),

  exportExcel,

  importJSON: (file, { restoreSettings = true, replaceCorrupt = false } = {}) => new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = e => {
      try {
        const value = JSON.parse(e.target.result)
        if (value?.format === 'plld-draft' && value.version === 1) {
          const session = validateSession(value.session)
          if (!session) throw new Error('File không có phiên kiểm tra')
          write([[DRAFT_KEY, session]])
          resolve({ added: 0, skipped: 0, draftRestored: true })
          return
        }
        const incoming = decodeBackup(value)
        const draft = value?.format === 'plld-recovery' && value.draft ? JSON.parse(value.draft) : value?.draft
        const incomingDraft = draft ? validateSession(draft) : null
        const existing = replaceCorrupt ? [] : storage.getAllRaw()
        const merged = mergeRecords(existing, incoming.records)
        const entries = [[KEY, merged.records]]
        if (restoreSettings && incoming.settings || replaceCorrupt) entries.push([SETTINGS_KEY, incoming.settings || normalizeSettings({})])
        if (incomingDraft) entries.push([DRAFT_KEY, incomingDraft])
        write(entries)
        markSyncDirty()
        resolve({ added: merged.added, updated: merged.updated, skipped: merged.skipped, settingsRestored: restoreSettings && Boolean(incoming.settings), draftRestored: Boolean(incomingDraft) })
      } catch (error) { reject(new Error(`Không nhập dữ liệu: ${error.message}`)) }
    }
    reader.onerror = () => reject(new Error('Không đọc được file JSON'))
    reader.onabort = () => reject(new Error('Đã hủy đọc file JSON'))
    reader.readAsText(file)
  }),

  clear: () => localStorage.removeItem(KEY),

  // Settings
  getSettings: () => {
    return normalizeSettings(read(SETTINGS_KEY, {}))
  },

  saveSettings: (settings) => {
    // Refuse to replace corrupted settings without the recovery flow.
    storage.getSettings()
    write([[SETTINGS_KEY, normalizeSettings(settings)]])
  },
}
