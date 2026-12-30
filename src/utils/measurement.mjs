export const measuredValue = result => result.seconds ?? result.avg ?? result.score

export function deviceWarning(device, times) {
  if (!device) return 'Không tìm thấy thiết bị trong danh mục'
  if (device.status !== 'Đạt hiệu chuẩn') return device.status || 'Chưa xác minh'
  if (!device.serial || !device.certificate || !device.calibratedOn || !device.calibrationDate) {
    return 'Thiếu số máy, chứng nhận hoặc ngày hiệu chuẩn'
  }
  const dates = times?.filter(Boolean).map(t => t.slice(0, 10)) || []
  if (!dates.length) return 'Chọn ngày đo để kiểm tra hiệu lực'
  if (dates.some(d => d > device.calibrationDate)) return 'Đã hết hạn hiệu chuẩn'
  if (dates.some(d => d < device.calibratedOn)) return 'Chưa đến ngày hiệu chuẩn'
  return ''
}

export function deviceText(d) {
  if (!d) return ''
  return [d.code, d.name, d.model, d.serial && 'S/N ' + d.serial, d.certificate && 'GCN ' + d.certificate,
    d.calibratedOn, d.calibrationDate && 'hạn ' + d.calibrationDate].filter(Boolean).join(' · ')
}
