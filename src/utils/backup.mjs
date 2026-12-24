import { decodeBackup, sortRecords } from './records.mjs'
import { validateSession } from './session.mjs'
import { normalizeCompanyName } from './company.mjs'
import { filterRecords } from './analysis.mjs'

export function parseBackup(value, admin) {
  if (value?.format === 'plld-draft' && value.version === 1) {
    const draft = validateSession(value.session)
    if (!draft || draft.record || !draft.worker.companyName) throw new Error('Phiên nháp thiếu công ty hoặc đã hoàn thành.')
    return { draft }
  }
  if (!admin) throw new Error('Chỉ quản trị viên được nhập hồ sơ. Hãy chọn tệp phiên nháp của bạn.')
  const backup = decodeBackup(value)
  if (!backup.records.length && !backup.settings) throw new Error('Tệp không có dữ liệu để khôi phục.')
  return { ...backup, exportedAt: value.exportedAt }
}

export async function readBackup(file, admin) {
  if (!file.name.toLowerCase().endsWith('.json')) throw new Error('Vui lòng chọn tệp JSON do PLLĐ xuất.')
  const text = await file.text()
  let value
  try { value = JSON.parse(text.replace(/^\uFEFF/, '')) }
  catch { throw new Error('Không đọc được JSON. Tệp có thể bị lỗi hoặc chưa tải xong.') }
  return parseBackup(value, admin)
}

export function selectRecords(records, filters) {
  const { unassigned, ...fields } = filters
  const rows = unassigned ? records.filter(r => !normalizeCompanyName(r.worker.companyName)) : records
  return filterRecords(rows, fields)
}

// Compare IDs before applying filters, so narrowing the scope cannot turn an
// ambiguous ID into a new record. PHP rechecks every change under a row lock.
export function previewBackup(source, current, filters = {}) {
  const index = new Map(current.map(r => [String(r.id), r]))
  const unique = new Map()
  const conflicts = new Set()
  const ignored = []
  for (const record of source) {
    const key = String(record.id)
    if (record.deletedAt) {
      ignored.push(record)
      continue
    }
    const first = unique.get(key)
    if (!first) unique.set(key, record)
    else {
      ignored.push(record)
      if (JSON.stringify([first.worker, first.date, first.time, first.tests]) !==
          JSON.stringify([record.worker, record.date, record.time, record.tests])) conflicts.add(key)
    }
  }
  const added = [], existing = [], trash = []
  for (const r of selectRecords([...unique.values()], filters)) {
    const key = String(r.id)
    const match = index.get(key)
    if (conflicts.has(key)) ignored.push(r)
    else if (!match) added.push(r)
    else if (match.deletedAt) trash.push(match)
    else existing.push(match)
  }
  return { added: sortRecords(added), existing, trash, ignored: selectRecords(ignored, filters) }
}

export const references = rows => rows.map(({ id, updatedAt }) => ({ id, updatedAt }))

export function formatTime(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return '—'
  return new Date(value).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  })
}
