import { normalizeCompanyName } from './company.mjs'
import { normalizeText } from './records.mjs'

export const ranks = ['Xuất sắc', 'Tốt', 'Khá', 'Trung bình', 'Kém']
const colors = ['#087865', '#3677c2', '#8766c5', '#db8c24', '#c34445']
export const watch = record => ['Trung bình', 'Kém'].includes(record.overall.rank)
export const displayDate = date => date.split('-').reverse().join('/')
const searchable = text => normalizeText(text).normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd')

export function filterRecords(records, { query, company, unit, rank, shift, from, to, test }) {
  const terms = searchable(query).split(' ')
  return records.filter(r => {
    const w = r.worker
    if ((company && normalizeCompanyName(w.companyName) !== company) ||
        (unit && normalizeText(w.unit) !== unit) || (shift && w.timeline !== shift) ||
        (from && r.date < from) || (to && r.date > to) || (test && !r.tests[test])) return false
    if (rank && (rank === 'watch' ? !watch(r) : r.overall.rank !== rank)) return false
    if (!query) return true
    const text = searchable([w.name, w.code, w.companyName, w.unit, w.position].join(' '))
    return terms.every(term => text.includes(term))
  })
}

export function distribution(records) {
  const counts = new Map()
  for (const r of records) counts.set(r.overall.rank, (counts.get(r.overall.rank) || 0) + 1)
  return ranks.map((label, i) => ({ label, color: colors[i], value: counts.get(label) || 0 }))
}

export function dailyCounts(records, today, days) {
  const end = Date.parse(today + 'T00:00:00Z')
  const counts = new Map()
  for (let i = days - 1; i >= 0; i--) counts.set(new Date(end - i * 86400000).toISOString().slice(0, 10), 0)
  for (const { date } of records) if (counts.has(date)) counts.set(date, counts.get(date) + 1)
  return Array.from(counts, ([date, count]) => ({ date, count }))
}
