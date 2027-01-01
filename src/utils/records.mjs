import { rankSound, rankVisual, calcOverallRank, getRecommendation } from './ranking.js'
import { rankMemory } from './triangle.js'
import { normalizeCompanyName } from './company.mjs'

export const TEST_KEYS = ['sound', 'visual', 'memory']
const object = value => value && typeof value === 'object' && !Array.isArray(value)
const text = value => typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''
const number = value => ['number', 'string'].includes(typeof value) && value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0
export const normalizeText = value => text(value).normalize('NFC').replace(/\s+/g, ' ').toLocaleLowerCase('vi')

export function normalizeTests(input, partial = false) {
  if (!object(input)) throw new Error('Thiếu dữ liệu bài kiểm tra')
  const tests = {}
  for (const key of TEST_KEYS) {
    if (input[key] == null) continue
    const test = input[key]
    if (!object(test)) throw new Error(`Bài ${key} không hợp lệ`)
    if (key === 'memory') {
      if (!Number.isInteger(test.score) || test.score < 0 || test.score > 6) throw new Error('Điểm trí nhớ phải từ 0 đến 6')
      tests.memory = { score: test.score, pct: Math.round(test.score / 6 * 100), rank: rankMemory(test.score) }
    } else {
      if (!Array.isArray(test.rounds) || !test.rounds.length || test.rounds.length > 10 || !test.rounds.every(number)) throw new Error(`Các lượt đo ${key} không hợp lệ`)
      const rounds = test.rounds.map(Number)
      const avg = rounds.reduce((sum, value) => sum + value, 0) / rounds.length
      tests[key] = { rounds, avg, min: Math.min(...rounds), max: Math.max(...rounds), rank: key === 'sound' ? rankSound(avg) : rankVisual(avg) }
    }
  }
  if (!partial && !Object.keys(tests).length) throw new Error('Hồ sơ không có kết quả kiểm tra')
  return tests
}

export function normalizeWorker(input) {
  if (!object(input) || !text(input.name)) throw new Error('Thiếu họ tên người lao động')
  const worker = Object.fromEntries(['name', 'code', 'companyName', 'position', 'unit', 'age', 'seniority', 'education'].map(key => [key, text(input[key])]))
  worker.companyName = worker.companyName.replace(/\s+/g, ' ')
  for (const key of ['age', 'seniority']) {
    if (worker[key] !== '' && !number(worker[key])) throw new Error(`${key === 'age' ? 'Tuổi' : 'Thâm niên'} không hợp lệ`)
    if (typeof input[key] === 'number') worker[key] = input[key]
  }
  worker.timeline = ['Đầu ca', 'Giữa ca', 'Cuối ca'].includes(input.timeline) ? input.timeline : 'Đầu ca'
  worker.gender = input.gender === 'female' ? 'female' : 'male'
  return worker
}

export function normalizeRecord(input) {
  if (!object(input) || !['string', 'number'].includes(typeof input.id) || !text(input.id)) throw new Error('Thiếu mã hồ sơ')
  if (typeof input.id === 'number' && !Number.isSafeInteger(input.id)) throw new Error('Mã hồ sơ không hợp lệ')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date || '') || Number.isNaN(Date.parse(`${input.date}T00:00:00Z`)) || new Date(`${input.date}T00:00:00Z`).toISOString().slice(0, 10) !== input.date) throw new Error('Ngày kiểm tra không hợp lệ')
  if (input.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) throw new Error('Giờ kiểm tra không hợp lệ')
  if (input.createdAt && (typeof input.createdAt !== 'string' || Number.isNaN(Date.parse(input.createdAt)))) throw new Error('Mốc thời gian hồ sơ không hợp lệ')
  if (input.updatedAt && (typeof input.updatedAt !== 'string' || Number.isNaN(Date.parse(input.updatedAt)))) throw new Error('Mốc cập nhật hồ sơ không hợp lệ')
  if (input.deletedAt != null && (typeof input.deletedAt !== 'string' || Number.isNaN(Date.parse(input.deletedAt)))) throw new Error('Mốc xóa hồ sơ không hợp lệ')
  const worker = normalizeWorker(input.worker)
  const tests = normalizeTests(input.tests)
  const rank = calcOverallRank(tests.memory?.rank.label, tests.sound?.rank.label, tests.visual?.rank.label)
  return {
    id: input.id, date: input.date, time: input.time || '', worker, tests,
    ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    ...(input.updatedAt ? { updatedAt: input.updatedAt } : {}),
    ...(input.deletedAt ? { deletedAt: input.deletedAt } : {}),
    ...(text(input.deviceId) ? { deviceId: text(input.deviceId) } : {}),
    selectedTests: Object.fromEntries(TEST_KEYS.map(key => [key, Boolean(tests[key])])),
    overall: { rank: rank.label, color: rank.color, recommendation: getRecommendation(rank.label) },
  }
}

export function validateRecords(value) {
  if (!Array.isArray(value)) throw new Error('Danh sách hồ sơ phải là một mảng')
  return value.map((record, index) => {
    try { return normalizeRecord(record) }
    catch (error) { throw new Error(`Hồ sơ ${index + 1}: ${error.message}`) }
  })
}

export function sortRecords(records) {
  const timestamp = record => record.createdAt ? Date.parse(record.createdAt) : typeof record.id === 'number' ? record.id : 0
  return [...records].sort((a, b) => `${b.date} ${b.time || ''}`.localeCompare(`${a.date} ${a.time || ''}`) || timestamp(b) - timestamp(a) || String(b.id).localeCompare(String(a.id), undefined, { numeric: true }))
}

const recordVersionMs = record => {
  const iso = record.updatedAt || record.deletedAt || record.createdAt || ''
  const parsed = iso ? Date.parse(iso) : NaN
  return Number.isFinite(parsed) ? parsed : 0
}

export const activeRecords = records => records.filter(record => !record.deletedAt)

export function mergeRecords(existing, incoming) {
  const byId = new Map()
  for (const record of existing) byId.set(String(record.id), record)

  let added = 0
  let updated = 0
  let skipped = 0
  const seenIncoming = new Set()

  for (const record of incoming) {
    const key = String(record.id)
    if (seenIncoming.has(key)) { skipped++; continue }
    seenIncoming.add(key)

    const current = byId.get(key)
    if (!current) {
      byId.set(key, record)
      added++
      continue
    }

    if (recordVersionMs(record) > recordVersionMs(current)) {
      byId.set(key, record)
      updated++
    } else {
      skipped++
    }
  }
  return { records: sortRecords(Array.from(byId.values())), added, updated, skipped }
}

export function rasterLogo(logo) {
  if (typeof logo !== 'string' || logo.length > 2800000) return false
  const header = /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.exec(logo)
  if (!header) return false
  try {
    const bytes = atob(logo.slice(header[0].length))
    if (bytes.length > 2000000) return false
    switch (header[1]) {
      case 'png': return bytes.startsWith('\x89PNG\r\n\x1a\n')
      case 'gif': return /^GIF8[79]a/.test(bytes)
      case 'webp': return bytes.startsWith('RIFF') && bytes.slice(8,12) === 'WEBP'
      default: return bytes.startsWith('\xff\xd8\xff')
    }
  } catch { return false }
}

export function normalizeSettings(value) {
  if (!object(value)) throw new Error('Cài đặt không hợp lệ')
  if (value.logo && !rasterLogo(value.logo)) throw new Error('Logo phải là ảnh PNG, JPEG, WebP hoặc GIF hợp lệ, tối đa 2 MB.')
  return { companyName: text(value.companyName), defaultUnit: text(value.defaultUnit), logo: value.logo || '' }
}

export function decodeBackup(value) {
  if (Array.isArray(value)) return { records: validateRecords(value), settings: null }
  if (object(value) && value.format === 'plld-recovery') return { records: validateRecords(JSON.parse(value.records || '[]')), settings: normalizeSettings(JSON.parse(value.settings || '{}')) }
  if (!object(value) || value.format !== 'plld-backup' || value.version !== 2) throw new Error('Định dạng hoặc phiên bản sao lưu không được hỗ trợ')
  return { records: validateRecords(value.records), settings: value.settings == null ? null : normalizeSettings(value.settings) }
}

export function excelIdentity(record) {
  const w = record.worker
  return JSON.stringify([normalizeCompanyName(w.companyName), normalizeText(w.name), normalizeText(w.code), record.date, w.position || '', w.age ?? '', w.gender, w.seniority ?? '', w.education || '', w.unit || ''])
}

export function compareExcelRecords(a, b) {
  const aw = a.worker, bw = b.worker
  const compare = (left, right) => String(left || '').localeCompare(String(right || ''), 'vi', { numeric: true })
  const priority = { 'Đầu ca': 1, 'Giữa ca': 2, 'Cuối ca': 3 }
  return compare(normalizeCompanyName(aw.companyName), normalizeCompanyName(bw.companyName)) || compare(aw.code, bw.code) || compare(normalizeText(aw.name), normalizeText(bw.name)) || compare(a.date, b.date) || (priority[aw.timeline] || 99) - (priority[bw.timeline] || 99) || compare(a.time, b.time)
}
