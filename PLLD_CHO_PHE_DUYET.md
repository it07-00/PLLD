# PLLĐ-BC • Các quyết định chờ phê duyệt

Đối chiếu [PLLD_AUDIT.md](PLLD_AUDIT.md) và [Thông tư 03/2025/TT-BLĐTBXH, Công báo 347 + 348, tr. 38–56](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2025/2/44170/54874-1-2025347-34803-2025-tt-bldtbxh.pdf?download=1). Dùng mã D01–D10 để trả lời từng mục. Các mã này là mã quyết định của tài liệu này, độc lập với mã ca thử trong báo cáo.

**Tất cả các mục bên dưới đều đang chờ duyệt.** Hành vi hiện có của phần mềm không phải căn cứ pháp lý. Không áp dụng hồi tố, không sửa số liệu gốc hoặc thay kết quả đã duyệt. Nếu cần đánh giá lại, lập phiên bản hồ sơ riêng theo [ADR 0002](docs/adr/0002-immutable-rule-snapshot-and-approved-job-lock.md).

**Cập nhật quy trình** · Đã triển khai [phê duyệt chuyên môn](README.md#phê-duyệt-chuyên-môn) cho từng hồ sơ và quy tắc chung. Việc triển khai chưa phê duyệt bất kỳ cách diễn giải hoặc mức điểm nào trong danh sách này.

## 1. Quyết định trực tiếp ảnh hưởng điểm và loại

| Mã | Hành vi hiện hành và ví dụ | Đề nghị xem xét |
|---|---|---|
| **D01** · 12.1 · F03 | Khoảng (80,81), (85,86), (90,91) chưa có cột rõ ràng. Dừng tự động làm tròn. 85,5 được lưu nguyên và chờ quyết định nếu chưa có quy tắc áp dụng. | Xem xét hai mức kề theo từng trường hợp, ghi căn cứ và lý do. Các số đã thuộc một cột rõ ràng được tra trực tiếp. |
| **D02** · 3, 4 · F01–02 | Dữ liệu quy đổi hiện hiểu là R=C/G, khi R>1 thì tra R−1. Với bụi R=1,3, tra 0,3 được 2 điểm, tra thẳng 1,3 được 3. | Chốt đại lượng dùng tra theo từng mã, căn cứ chọn G và cách nhận diện phiên bản bộ đo cũ. Không đoán nghĩa từ trị số hoặc chuyển hàng loạt. |
| **D03** · 3, 4, 5 · F02 | KPH ở 3/4, không vượt hoặc bằng giới hạn ở 3/4 và ồn thô 5 hiện ghi 0, loại khỏi n và điều kiện đủ nhóm. Bụi 0,454/8 cho R=0,05675. | Chốt riêng KPH, dưới G, bằng G và tiêu chí thay thế yếu tố khi thiếu nhóm. Không đánh đồng với điểm 1 trừ 1 còn 0 vẫn tính n. |
| **D04** · PL I · F07, F12 | Khoảng trống có hai mức kề và chồng lấn chuyển sang chờ duyệt khi được chọn làm nguồn chính. Giá trị ngoài thang và khoảng lạnh chưa xác định vẫn bị chặn. Cụ thể lạnh [−10,0), 2.1, 2.2, 5–8, 11, 12.2–3, 17.2, 17.5, 18, 19.1, 21.6, 22.2. 17.1 tại 30 và 19.2 tại 3 cùng khớp hai mức. | Đề nghị giữ trạng thái cần đối chiếu. Nếu có hướng dẫn, ghi rõ từng mã, miền, dấu và điểm. Xem ma trận mục 4 và ca thử mục 6.1 của báo cáo. |
| **D05** · 1.2, 10, 17.4, 21.1, 21.3–5, 22.1 · F06–07 | Ẩm >90% và gió bằng 0 hiện cộng 1 cả cho chênh nhiệt và ngoài trời, vượt 6 thì dừng. Một số mô tả định tính lồng nhau. 21.4 có thể ghi lựa chọn kèm biên bản mà không nhập cả hai trường góc/phút. | Xác định phạm vi 1.2, trường hợp vượt thang, tiêu chí chứng minh hoặc chọn giữa các mô tả cùng thỏa và khi nào bắt buộc nhập góc/phút. Không tự ưu tiên điểm cao hoặc thấp. |
| **D06** · Thời gian · F09–10 | Khi có thời gian cho phép L, dùng L/2 thay ngưỡng theo ca. Mã 2.2 dùng 25%, 10.2 dùng 50%. Phút ở các chỉ tiêu đã chứa thời gian như 22.2 còn nhập riêng. Đường lưu phương án giới hạn L từ 1–1.440 phút, khác đường tính. Phân bổ theo phút nguyên chưa mô tả được 30 giây. | Cần căn cứ cho từng mã có L, cách ưu tiên khi đồng thời thỏa hai điều kiện, phạm vi 25%, phút bằng 0, thời gian dưới 1 phút và việc trừ thêm ở chỉ tiêu toàn ca. Đề nghị thống nhất đơn vị trước khi đổi các ràng buộc. |

## 2. Đo lường, tổng hợp và hồ sơ lịch sử

| Mã | Nội dung chưa đủ căn cứ | Đề nghị xem xét |
|---|---|---|
| **D07** · Mẫu và đại diện · F07, F09, F11 | Hiện chọn người và nguồn theo từng chỉ tiêu. Nhịp tim cá nhân được bình quân cùng ca, trọng số bằng nhau. Chọn bớt vị trí có thể đổi thời gian A. 14.3/14.4 có thể nhập tỷ lệ trực tiếp. Ba mốc thời gian chưa chứng minh cùng lần khảo sát hoặc các khoảng bằng nhau. | Xác nhận phạm vi doanh nghiệp/toàn ngành, làm tròn cỡ mẫu, cách chứng minh đại diện, ngày và ca, trọng số, chứng từ mẫu, phép tổng hợp nhiều vị trí và trường hợp cần phương pháp khác theo Điều 4 khoản 2. |
| **D08** · 15.2 · F04 | Audit ghi nhận 1.290 phiếu cục bộ có số hình thập phân, phù hợp cấu hình dữ liệu mẫu. Phép thử cá nhân đếm số hình đúng nguyên. | Xác minh bản ghi cá nhân hay bình quân nhóm. Cần chứng từ trước khi lập phiên bản mới. Không sửa seeder hoặc phiếu cũ để ép qua kiểm tra. 4 → 2 hình là giảm 50%, 6 điểm trước điều chỉnh. |
| **D09** · Độ chính xác · F08, F17–18 | Vẫn có xử lý độ chính xác khi quy đổi, tổng hợp và đo phản xạ, chú ý. Phần mềm quy đổi cải thiện thành 0% bất lợi ở một số mã. Báo cáo Excel là bảng hiển thị, không phải file tái tính tự động. | Xác nhận độ phân giải từng thiết bị, cách xử lý cải thiện, cách lưu số gốc và đại lượng tra, nhu cầu cột số Excel riêng. Không làm tròn toàn bộ chỉ tiêu. |
| **D10** · Phát hành · F01, F13–16 | Có hồ sơ cũ không có đầy đủ bản chụp danh tính hoặc điểm riêng. Có thể tồn tại nhiều phiên bản cùng nghề và nơi. Danh mục thiết bị và phương pháp mẫu không đủ chứng minh thiết bị thực tế của từng đợt. | Xác nhận cách phục dựng chứng từ, đánh dấu phiên bản phát hành, lọc hồ sơ trùng nơi, ngưỡng yêu cầu thẩm định lại và mẫu hiển thị chính thức. Đề nghị không phát hành lại nếu chưa đối chiếu được với bản đã ký. |

## 3. Cách ghi nhận quyết định

Ghi mã Dxx, phương án được chọn, phạm vi và phiên bản áp dụng, căn cứ, người duyệt, ngày hiệu lực và ví dụ đầu vào → điểm → cách tính n. Mục chưa được trả lời tiếp tục chờ. Phê duyệt nội bộ không thay thế giải thích của cơ quan có thẩm quyền khi văn bản chưa rõ.

## 4. Các thay đổi kỹ thuật đã thực hiện riêng

- Đối chiếu trực tiếp nhịp tim thuộc khoảng rõ. Kiểm điều kiện dương, thiếu sáng, tỷ lệ thời gian, mâu thuẫn góc/phút với mức đã chọn. Sửa lỗi ép số thực qua chuỗi và nhận diện khoảng lạnh khác khoảng trắng.
- Dùng điểm đã duyệt khi xem phiếu và xuất phụ lục. Nếu chỉ có dữ liệu gốc thì hiển thị trạng thái tương ứng. Không chấm lại hồ sơ đã duyệt. Mã lựa chọn ngoài trời và bức xạ không còn bị in thành nhiệt độ hay liều đo.
- Kiểm tổng, n, loại, nhóm, trùng yếu tố, điểm gốc và điểm trừ trước xuất kết quả chi tiết. Dùng cùng cách hiển thị trung bình tối đa 5 số lẻ trên các báo cáo, giữ so sánh theo trung bình chưa làm tròn. Word nêu nhánh 50% thời gian cho phép và dòng loại khỏi n.
- Kiểm thử hồi quy trong [tests/occupation.php](tests/occupation.php), [ma trận biên](tests/occupation_boundaries.php), [API](tests/Feature/ProjectIntegrityTest.php), [kiểm tra kết quả](src/utils/observation.test.mjs), [Excel và Word](src/utils/occupationReports.test.mjs) và [Word mẫu](src/utils/wordTemplate.test.mjs).
