export function conversionKind(code) {
  if (['3', '4'].includes(String(code))) return 'ratio'
  if (['1.3', '2.1', '5', '6.1', '6.2', '7.1', '7.2', '8.1', '8.2'].includes(String(code))) return 'difference'
  return null
}

export function readingFields(code, mode = 'raw') {
  const raw = mode === 'raw' && conversionKind(code)
  return {
    code, values: [], readingMode: raw ? 'raw' : 'converted',
    standardLimit: raw && String(code) === '5' ? '85' : '',
    standardRef: '', readingUnit: raw && conversionKind(code) === 'ratio' ? 'mg/m³' : '',
  }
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
