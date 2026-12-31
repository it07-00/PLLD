export const states={draft:'Đang thu thập',calculated:'Đã tính',confirmed:'Đã xác nhận',approved:'Đã phê duyệt',empty:'Chưa nhập',pending:'Chưa đánh giá',na:'Không áp dụng',invalid:'Không hợp lệ',ok:'Đã đánh giá',sample:'Mẫu cá nhân',expert:'Chờ đối chiếu chuyên môn',zero:'Kết quả bằng 0',recorded:'Có số liệu gốc, không lưu điểm riêng'}
export const jobTitle=j=>[j.factory,j.department,j.name,j.site].join(' / ')
export const fmt=n=>n==null?'—':Number(n).toLocaleString('vi-VN',{maximumFractionDigits:5})
export const when=t=>t?new Date(t.includes('T')?t:t.replace(' ','T')+'Z').toLocaleString('vi-VN'):'—'
