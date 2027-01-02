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
    twaBasis: '', ppmWeight: '',
  }
}

export function activeStandards(rows, code, date, includeDisabled = false) {
  const latest = new Map()
  for (const item of rows) {
    if (item.code !== String(code) || item.from > date) continue
    const prev = latest.get(item.id)
    if (!prev || item.from >= prev.from) latest.set(item.id, item)
  }
  return [...latest.values()].filter(item => (!item.until || date < item.until) && (includeDisabled || !item.disabled))
}

const normalize = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('đ', 'd')
export function standardLabel(item) {
  return item.period && !item.label.includes(item.period) ? item.label + ' · ' + item.period : item.label
}

// Classify stable catalog IDs only. Limits and availability come from the dated catalog.
export function dustCondition(id = '') {
  const group = /^dust-([1-4])-([01])$/.exec(id)
  if (group) return {type: 'dust', group: group[1], fraction: group[2]}
  const pair = /^(silica|coal)-([01])$/.exec(id)
  if (pair) return {type: pair[1], fraction: pair[2]}
  if (['chrysotile', 'amphibole'].includes(id)) return {type: 'asbestos'}
  return {type: id === 'cotton' ? 'cotton' : id ? 'custom' : ''}
}

export function dustOptions(items, type, group) {
  const types = {dust:'Bụi không chứa silic', silica:'Bụi silic', coal:'Bụi than', cotton:'Bụi bông',
    asbestos:'Bụi amiăng', custom:'Điều kiện khác do quản trị viên bổ sung'}
  const groups = {1:'Talc, nhôm, cao lanh, than hoạt tính…', 2:'Đá vôi, xi măng Portland, oxit sắt…',
    3:'Gỗ, ngũ cốc, thảo mộc, động vật…', 4:'Bụi hữu cơ hoặc vô cơ không có quy định khác'}
  const result = {types:{}, groups:{}, limits:{}}
  for (const item of items) {
    const part = dustCondition(item.id)
    result.types[part.type] = types[part.type]
    if (type !== part.type) continue
    if (part.group) {
      result.groups[part.group] = 'Nhóm ' + part.group + ' · ' + groups[part.group]
      if (part.group !== group) continue
    }
    const label = part.fraction == null ? item.label : part.fraction === '0' ? 'Toàn phần' : 'Hô hấp'
    result.limits[item.id] = label + ' · ' + String(item.limit).replace('.', ',') + ' ' + item.unit + (item.review ? ' · chỉ tra cứu' : '')
  }
  return result
}
export function matchesStandard(item, query) {
  if (!query.trim()) return true
  const aliases = {'chem-12':'CO2 CO₂', 'chem-14':'CO', 'chem-3':'HCl', 'chem-1':'Acetone', 'chem-28':'HCHO Formaldehyd', 'qd-218':'MEK butanone', 'chem-46':'Toluene'}
  const haystack = normalize([item.label, item.ref, item.id, item.period, item.cas, aliases[item.id?.replace(/-(TWA|STEL)$/, '')]].join(' '))
  return normalize(query).trim().split(/\s+/).every(word => haystack.includes(word))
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
  const id = data.standardId || (String(data.code) === '5' ? 'noise-0' : items.length === 1 && conversionKind(data.code) !== 'ratio' ? items[0].id : '')
  const item = items.find(x => x.id === id)
  if (data.editId && data.standardVersion) return {items, item, data, saved: true}
  const cleared = {...data, standardLimit: '', standardRef: '', readingUnit: '', appliedRef: '', standardVersion: undefined}
  if (!item) return {items, data: cleared, error: items.length ? 'Chọn điều kiện phù hợp với phép đo.' : 'Chưa có quy chuẩn hiệu lực cho ngày đo.'}
  const invalid = error => ({items, item, data: cleared, error})
  if (item.review) return invalid(item.review)
  if (data.times?.some(t => t && t.slice(0,10) !== measurementDate(data) &&
      activeStandards(rows, data.code, t.slice(0,10)).find(s => s.id === id) !== item))
    return invalid('Ba thời điểm thuộc các phiên bản quy chuẩn khác nhau.')
  if (data.twaBasis && (!item.adjustable || !['day','week'].includes(data.twaBasis))) return invalid('Không áp dụng điều chỉnh theo giờ cho giới hạn này.')
  if (data.ppmWeight && (item.code !== '3' || item.unit !== 'mg/m³' || !item.allowPpm)) return invalid('Chỉ đổi ppm cho hơi, khí đã xác định có giới hạn mg/m³.')
  if (!data.twaBasis && !item.formula && String(data.standardParameter ?? '').trim()) return invalid('Chọn cơ sở điều chỉnh phù hợp hoặc bỏ tham số.')
  const param = numeric(data.standardParameter)
  let ref = item.ref + ' · ' + standardLabel(item)
  const result = {...cleared, standardId: id, standardVersion: item.from + '/' + (item.version || 0)}
  if (item.limit == null) return {items, item, data: {...result, appliedRef: ref}}
  let limit = item.limit
  if (data.twaBasis) {
    const daily = data.twaBasis === 'day'
    const [normal, total] = daily ? [8, 24] : [40, 168]
    if (!(param > normal && param < total)) return invalid('Số giờ tiếp xúc phải lớn hơn ' + normal + ' và nhỏ hơn ' + total + '.')
    ref += ' · TWA gốc ' + limit + ' ' + item.unit + ' · ' + param + (daily ? ' giờ/ngày' : ' giờ/tuần')
    limit *= normal / param * ((total - param) / (total - normal))
  } else if (item.formula === 'frequency') {
    if (!(id === 'mid' ? param > 0.065 && param <= 1 : param > 1 && param <= 10))
      return {items, item, data: cleared, error: 'Nhập tần số MHz trong dải đã chọn.'}
    limit /= param
    ref += ' · ' + param + ' MHz'
  } else if (item.formula === 'hours') {
    if (!(param >= 30 && param <= 480)) return {items, item, data: cleared, error: 'Nhập thời gian tiếp xúc từ 30 đến 480 phút.'}
    limit /= param / 60 + 2
    ref += ' · ' + param + ' phút'
  }
  if (data.ppmWeight) {
    const weight = numeric(data.ppmWeight)
    if (!Number.isFinite(weight) || weight <= 0) return invalid('Nhập phân tử lượng dương của hơi, khí.')
    ref += ' · ' + limit + ' mg/m³ × 24,45 / ' + weight + ' (25 °C, 1 atm)'
    limit = limit * 24.45 / weight
  }
  return {items, item, data: {...result, readingMode: 'raw', standardLimit: limit, standardRef: ref, readingUnit: data.ppmWeight ? 'ppm' : item.unit}}
}

export function importStandard(rows, code, times, columns, line) {
  const [mode, limit, ref, unit, id = '', parameter, twaBasis = '', ppmWeight = ''] = columns
  if (mode === 'converted' && conversionKind(code)) {
    if (id || parameter || twaBasis || ppmWeight) throw Error('Dòng ' + line + ' đã quy đổi, không chọn thêm điều kiện.')
    return importReading(code, columns, false, line)
  }
  if ((mode && mode !== 'raw' && mode !== 'converted') || limit || ref || unit)
    throw Error('Dòng ' + line + ' cần để trống giới hạn, căn cứ và đơn vị để tra tự động.')
  const {data, error} = resolveStandard(rows, {...readingFields(code), times, standardId: id, standardParameter: parameter, twaBasis, ppmWeight})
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

const numeric = v => typeof v === 'number' && v >= 0 ? v : /^\d+(?:[.,]\d+)?$/.test(String(v).trim()) ? Number(String(v).replace(',', '.')) : NaN
const display = v => String(v).replace('.', ',')

// Preview the numeric bands from the job snapshot. PHP validates and scores on save.
export function matchesBand(band, value) {
  const s = String(band || '').replace(/\s/g, '').replaceAll(',', '.').replaceAll('Tới', '≤').replaceAll('Dưới', '<')
  if (!s) return false
  const m = s.match(/^([<>≤≥]?)(-?\d+(?:\.\d+)?)(?:-([<>]?)(-?\d+(?:\.\d+)?))?$/)
  if (!m) return false
  const a = Number(m[2])
  const b = m[4] !== undefined ? Number(m[4]) : null
  const ok = m[1] === '>' ? value > a
    : m[1] === '<' ? value < a
    : m[1] === '≤' ? value <= a
    : m[1] === '≥' ? value >= a
    : b === null ? value === a : (a <= b ? value >= a : value <= a)
  if (!ok) return false
  if (b === null) return true
  if (m[3] === '<') return value < b
  if (m[3] === '>') return value > b
  return a <= b ? value <= b : value >= b
}

function matches(band, value) {
  return matchesBand(band, value)
}

export async function stripXlsxComments(buffer) {
  const { default: JSZip } = await import('jszip')
  let zip
  try {
    zip = await JSZip.loadAsync(buffer)
  } catch {
    return buffer
  }
  let touched = false
  for (const name of Object.keys(zip.files)) {
    if (/^xl\/(comments|drawings\/(vmlDrawing|commentsDrawing))/i.test(name)) {
      zip.remove(name)
      touched = true
    }
  }
  if (!touched) return buffer
  for (const name of Object.keys(zip.files)) {
    const entry = zip.file(name)
    if (!entry || entry.dir) continue
    if (/^xl\/worksheets\/_rels\/.*\.rels$/i.test(name)) {
      const xml = await entry.async('string')
      zip.file(name, xml.replace(/<Relationship\b[^>]*\/relationships\/(comments|vmlDrawing)"[^>]*\/>/g, ''))
    } else if (/^xl\/worksheets\/[^/]+\.xml$/i.test(name)) {
      const xml = await entry.async('string')
      if (xml.includes('legacyDrawing')) zip.file(name, xml.replace(/<legacyDrawing\b[^>]*\/>/g, ''))
    } else if (name === '[Content_Types].xml') {
      const xml = await entry.async('string')
      zip.file(name, xml.replace(/<Override\b[^>]*spreadsheetml\.comments\+xml"[^>]*\/>/g, ''))
    }
  }
  return zip.generateAsync({ type: 'arraybuffer' })
}

export function averageLabel(code, mode) {
  if (String(code).startsWith('1.1.')) return 'Trung bình ba lần'
  if (mode !== 'raw') return ''
  if (String(code) === '5') return 'LAeq · ba khoảng bằng nhau'
  return conversionKind(code) === 'ratio' ? 'Trung bình ba lần cùng thời lượng' : ''
}

export function representative(data) {
  if (data.sourceMode === 'summary' || data.pick === 'summary') return data.values?.[0]
  if (data.pick !== 'avg') return data.values?.[Number(data.pick) - 1]
  const numbers = [0,1,2].map(i => {
    const text = String(data.values?.[i] ?? '').trim()
    return /^-?\d+(?:[.,]\d+)?$/.test(text) ? Number(text.replace(',','.')) : NaN
  })
  if (!numbers.every(Number.isFinite)) return null
  const max = Math.max(...numbers)
  const mean = String(data.code) === '5'
    ? max + 10 * Math.log10(numbers.reduce((sum,n) => sum + 10 ** ((n-max)/10), 0)/3)
    : numbers.reduce((sum,n) => sum+n, 0)/3
  return Number(mean.toPrecision(14))
}

export function measurementText(rule, data, value) {
  if (rule.type === 'choice') return rule.bands[Number(value) - 1] || 'Chưa có lựa chọn hợp lệ'
  return [value, data.readingUnit || rule.unit].join(' ')
}

export function readingText(rule, data, { storedOnly = false } = {}) {
  const input = representative(data)
  if (rule.type === 'choice' || storedOnly) return measurementText(rule, data, input)
  const ratio = conversionKind(rule.code) === 'ratio'
  const converted = data.readingMode !== 'raw'
  if (data.pick === 'avg' && input == null) return 'Cần ba số đo hợp lệ. Không lấy trung bình với KPH.'
  if (ratio && !converted && input === 'KPH') return 'KPH · 0 điểm · Không tính vào trung bình'
  if (converted && !ratio) return [input, rule.unit].join(' ')
  const raw = numeric(input), limit = converted ? 1 : numeric(data.standardLimit)
  if (!Number.isFinite(raw) || !Number.isFinite(limit) || limit <= 0) return converted ? 'Nhập tỷ số nồng độ / giới hạn.' : 'Nhập số đo đại diện và giới hạn dương.'
  const unit = ratio ? data.readingUnit : rule.unit
  const relative = Number((raw / limit).toPrecision(15))
  const value = Number((ratio ? relative - 1 : raw - limit).toPrecision(15))
  const expression = converted ? 'C/G = ' + display(relative) :
    [display(raw), unit, ratio ? '/' : '−', display(limit), unit, '=', display(ratio ? relative : value), rule.unit].join(' ')
  if (ratio && relative <= 1) return expression + ' · Không vượt giới hạn · 0 điểm · Không tính vào trung bình'
  const bands = rule.bands.map((band, i) => matches(band, value) ? i + 1 : null).filter(Boolean)
  const score = !ratio && value <= 0 ? (String(rule.code) === '5' ? 'Không vượt giới hạn · 0 điểm · Không tính vào trung bình' : 'Không vượt giới hạn') : bands.length === 1 ? bands[0] + ' điểm gốc' : 'Chưa có mức điểm phù hợp'
  return expression + (ratio ? ' · Vượt ' + display(value) + ' lần' : '') + ' · ' + score
}
