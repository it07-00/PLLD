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

export function verifySummary(result) {
  if (result.mean == null) return
  const rows = result.lines?.filter(line => !line.excluded)
  const n = result.counted ?? rows?.length
  if (!n || !Number.isFinite(result.sum) || !Number.isFinite(result.mean) ||
      (rows && (rows.length !== n || rows.reduce((sum,line)=>sum+line.score,0) !== result.sum)) ||
      Math.abs(result.mean-result.sum/n) > 1e-9)
    throw Error('Tổng điểm, số yếu tố và điểm trung bình không khớp. Kiểm tra lại bảng tính trước khi xuất.')
}
