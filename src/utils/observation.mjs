export const observations = {
  '14.3': ['affected','Số người giảm CFF','sample','Tổng số người đánh giá','percent'],
  '14.4': ['affected','Số người trội giao cảm','sample','Tổng số người đánh giá','percent'],
  '16.1': ['requiredLux','Độ rọi yêu cầu (lux)','measuredLux','Độ rọi đo được (lux)','lux'],
  '18': ['events','Số tín hiệu','elapsed','Số phút quan sát','rate'],
  '19.1': ['events','Số chu kỳ','elapsed','Tổng thời gian (giây)','cycle'],
  '20.1': ['events','Số động tác nhỏ','elapsed','Số phút quan sát','rate'],
  '20.2': ['events','Số động tác lớn','elapsed','Số phút quan sát','rate'],
}

export function observationValue(code, answer) {
  const [left,,right,,kind] = observations[code]
  const numbers = [left,right].map(key => String(answer[key] ?? '').trim().replace(',', '.'))
  if (!numbers.every(v => /^\d+(\.\d+)?$/.test(v))) return ''
  const [a,b] = numbers.map(Number)
  if (kind !== 'lux' && !Number.isInteger(a)) return ''
  if (kind === 'lux') return a > b ? Number((a-b).toPrecision(14)) : ''
  if (b <= 0) return ''
  if (kind === 'percent') return Number.isInteger(b) && a <= b ? a*100/b : ''
  if (kind === 'cycle') return a ? b/a : ''
  return a*60/b
}

export function factorCount(result) {
  return result.counted ?? result.lines?.filter(line => !line.excluded).length
}

function gradeOf(mean) {
  if (mean <= 1.01) return 'I'
  if (mean <= 2.22) return 'II'
  if (mean <= 3.37) return 'III'
  if (mean <= 4.56) return 'IV'
  return mean <= 5.32 ? 'V' : 'VI'
}

export function verifySummary(result, state) {
  const {mean, sum, level, lines} = result
  if (mean == null && level == null && !['approved','confirmed','calculated'].includes(state)) return
  const n = factorCount(result)
  if (result.errors?.length || !Number.isInteger(n) || n < 6 || n > 23 ||
      !Number.isInteger(sum) || sum < 0 || sum > 6*n || !Number.isFinite(mean) ||
      Math.abs(mean-sum/n) > 1e-9 || gradeOf(sum/n) !== level || gradeOf(mean) !== level)
    throw Error('Kiểm tra tổng điểm, số yếu tố, điểm trung bình và xếp loại trước khi xuất.')

  // The project overview has totals only. Detailed reports also carry the original rows.
  if (lines == null) return
  const factors = new Set(), groups = new Set()
  let total = 0, counted = 0
  for (const line of lines) {
    const factor = Number(String(line.code).split('.')[0])
    const group = factor <= 10 ? 'A' : factor <= 17 ? 'B' : 'C'
    if (!Number.isInteger(factor) || factor < 1 || factor > 23 || factors.has(factor) ||
        (line.factor != null && line.factor !== factor) || group !== line.group)
      throw Error('Trùng yếu tố hoặc sai nhóm chỉ tiêu ' + line.code)
    factors.add(factor)
    const {base, minus, score, excluded} = line
    if (!Number.isInteger(base) || base > 6 || ![0,1].includes(minus) || score !== base-minus ||
        (excluded ? base !== 0 || minus !== 0 : base < 1))
      throw Error('Điểm gốc, điểm trừ và điểm sau điều chỉnh không khớp tại ' + line.code)
    if (excluded) continue
    groups.add(group)
    total += score
    counted++
  }
  if (groups.size !== 3 || counted !== n || total !== sum)
    throw Error('Kiểm tra đủ ba nhóm A, B, C, số yếu tố và tổng điểm trước khi xuất.')
}
