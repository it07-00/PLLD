export function conversionKind(code) {
  if (['3', '4'].includes(String(code))) return 'ratio'
  if (['1.3', '2.1', '5', '6.1', '6.2', '7.1', '7.2', '8.1', '8.2'].includes(String(code))) return 'difference'
  return null
}

export function readingFields(code, mode = 'raw') {
  const raw = mode === 'raw' && conversionKind(code)
  return {
    code, values: [], readingMode: raw ? 'raw' : 'converted',
    standardLimit: '', standardRef: '', readingUnit: '', appliedRef: '',
    standardId: raw || !conversionKind(code) ? '' : undefined, standardParameter: undefined, standardVersion: undefined,
  }
}

export function activeStandards(rows, code, date, includeDisabled = false) {
  const latest = new Map()
  for (const item of rows) {
    if (item.code !== String(code) || item.from > date) continue
    const prev = latest.get(item.id)
    if (!prev || item.from >= prev.from) latest.set(item.id, item)
  }
  return [...latest.values()].filter(item => includeDisabled || !item.disabled)
}

export function measurementDate(data) {
  return data.times?.[0]?.slice(0, 10) || new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
}

export function resolveStandard(rows, data) {
  const items = activeStandards(rows, data.code, measurementDate(data))
  const auto = data.standardId != null
  if (!auto) return {items, data}
  // A custom direct-scoring rule may not have an environmental reference.
  if (!conversionKind(data.code) && !rows.some(s => s.code === String(data.code)))
    return {items, data: {...data, standardId: undefined}}
  const id = data.standardId || (String(data.code) === '5' ? 'noise-0' : items.length === 1 ? items[0].id : '')
  const item = items.find(x => x.id === id)
  if (data.editId && data.standardVersion) return {items, item, data, saved: true}
  const cleared = {...data, standardLimit: '', standardRef: '', readingUnit: '', appliedRef: '', standardVersion: undefined}
  if (!item) return {items, data: cleared, error: items.length ? 'Chọn điều kiện phù hợp với phép đo.' : 'Chưa có quy chuẩn hiệu lực cho ngày đo.'}
  const param = numeric(data.standardParameter)
  let ref = item.ref + ' · ' + item.label
  const result = {...cleared, standardId: id, standardVersion: item.from + '/' + (item.version || 0)}
  if (item.limit == null) return {items, item, data: {...result, appliedRef: ref}}
  let limit = item.limit
  if (item.formula === 'frequency') {
    if (!(id === 'mid' ? param > 0.065 && param <= 1 : param > 1 && param <= 10))
      return {items, item, data: cleared, error: 'Nhập tần số MHz trong dải đã chọn.'}
    limit /= param
    ref += ' · ' + param + ' MHz'
  } else if (item.formula === 'hours') {
    if (!(param >= 30 && param <= 480)) return {items, item, data: cleared, error: 'Nhập thời gian tiếp xúc từ 30 đến 480 phút.'}
    limit /= param / 60 + 2
    ref += ' · ' + param + ' phút'
  }
  return {items, item, data: {...result, readingMode: 'raw', standardLimit: limit, standardRef: ref, readingUnit: item.unit}}
}

export function importStandard(rows, code, times, columns, line) {
  const [mode, limit, ref, unit, id = '', parameter] = columns
  if (mode === 'converted' && conversionKind(code)) {
    if (id || parameter) throw Error('Dòng ' + line + ' đã quy đổi, không chọn thêm điều kiện.')
    return importReading(code, columns, false, line)
  }
  if ((mode && mode !== 'raw' && mode !== 'converted') || limit || ref || unit)
    throw Error('Dòng ' + line + ' cần để trống giới hạn, căn cứ và đơn vị để tra tự động.')
  const {data, error} = resolveStandard(rows, {...readingFields(code), times, standardId: id, standardParameter: parameter})
  if (error) throw Error('Dòng ' + line + ' · ' + error)
  const {values, ...fields} = data
  return fields
}

export function importReading(code, columns, legacy, line) {
  const [mode = '', standardLimit = '', standardRef = '', readingUnit = ''] = columns
  const kind = conversionKind(code)
  if (legacy) return { readingMode: 'converted' }
  if ((!kind && !mode) || mode === 'converted') {
    if (standardLimit || standardRef || readingUnit) throw Error('Dòng ' + line + ' có thông tin giới hạn nhưng chưa chọn raw.')
    return { readingMode: 'converted' }
  }
  if (!kind || mode !== 'raw') throw Error('Dòng ' + line + ' cần kiểm tra chế độ raw hoặc converted.')
  if (!standardLimit || !standardRef || (kind === 'ratio' && !readingUnit))
    throw Error('Dòng ' + line + ' thiếu giới hạn, căn cứ hoặc đơn vị nồng độ.')
  return { readingMode: mode, standardLimit, standardRef, readingUnit: kind === 'ratio' ? readingUnit : '' }
}

const numeric = v => /^\d+(?:[.,]\d+)?$/.test(String(v).trim()) ? Number(String(v).replace(',', '.')) : NaN
const display = v => String(v).replace('.', ',')

// Preview the numeric bands from the job snapshot. PHP validates and scores on save.
function matches(band, value) {
  const m = band.replace(/\s/g, '').replaceAll(',', '.').match(/^([<>≤]?)(\d+(?:\.\d+)?)(?:-(\d+(?:\.\d+)?))?$/)
  if (!m) return false
  const lo = Number(m[2])
  if (m[1] === '<') return value < lo
  if (m[1] === '≤') return value <= lo
  return (m[1] === '>' ? value > lo : value >= lo) && (m[3] ? value <= Number(m[3]) : m[1] === '>' || value === lo)
}

export function readingText(rule, data) {
  const input = data.values?.[Number(data.pick) - 1]
  if (data.readingMode !== 'raw') return [input, rule.unit].join(' ')
  const raw = numeric(input), limit = numeric(data.standardLimit)
  if (!Number.isFinite(raw) || !Number.isFinite(limit) || limit <= 0) return 'Nhập số đo đại diện và giới hạn dương.'
  const ratio = conversionKind(rule.code) === 'ratio'
  const unit = ratio ? data.readingUnit : rule.unit
  const value = Number((ratio ? raw / limit : raw - limit).toPrecision(14))
  const expression = [display(raw), unit, ratio ? '/' : '−', display(limit), unit, '=', display(value), rule.unit].join(' ')
  const bands = rule.bands.map((band, i) => matches(band, value) ? i + 1 : null).filter(Boolean)
  const score = !ratio && value <= 0 ? 'Không vượt giới hạn' : bands.length === 1 ? bands[0] + ' điểm gốc' : 'Chưa có mức điểm phù hợp'
  return expression + ' · ' + score
}
