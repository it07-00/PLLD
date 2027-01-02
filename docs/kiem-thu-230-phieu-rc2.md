# PLLĐ-BC 1.0.1-rc.2 · Đối chiếu 230 phiếu

Ngày 02/01/2027. Phạm vi là hai báo cáo THERMTROL và KIM THÀNH trong thư mục Tài liệu tham khảo. Không ghi đè số liệu, thay đổi ngưỡng, quy tắc điều chỉnh, mẫu số hay cách phân loại. Đây là kết quả kiểm thử phần mềm, chưa thay thế nghiệm thu hồ sơ đo.

## Kết quả tính lại

| Dự án | Phiếu | Khớp điểm từng dòng | Chờ 12.1 | Trùng yếu tố | Khác điểm | Có cảnh báo chứng cứ |
|---|---:|---:|---:|---:|---:|---:|
| THERMTROL | 179 | 154 | 8 | 12 | 5 | 120 |
| KIM THÀNH | 51 | 48 | 2 | 1 | 0 | 3 |
| Tổng | 230 | 202 | 10 | 13 | 5 | 123 |

Bốn cột từ khớp điểm đến khác điểm phân loại 230 phiếu theo kết quả của bộ tính. Cột cảnh báo độc lập với kết quả đó. Trong 123 phiếu có cảnh báo chứng cứ, 23 phiếu đã có trong danh sách 28 ngoại lệ. 100 phiếu còn lại khớp điểm từng dòng nhưng cần kiểm tra chứng cứ. Tổng cộng có 128 phiếu thuộc ít nhất một trong hai danh sách. Một phiếu có thể có nhiều cảnh báo.

## Các trường hợp cần kiểm tra

T là THERMTROL, K là KIM THÀNH. Số sau chữ cái là thứ tự phiếu trong bảng tổng hợp gốc.

| Kiểm tra | Phiếu | Hướng xử lý |
|---|---|---|
| 12.1 chưa có bậc trực tiếp | T32, 58, 69, 78, 81, 106, 107, 128 và K12, 22 | Kiểm tra bình quân nhóm cả ca, giữ nháp và chuyển phê duyệt chuyên môn. |
| Trùng nhưng còn đủ 6 yếu tố khác nhau | T71, 96, 100, 114, 115 | Xác định một chỉ tiêu chính, giữ chỉ tiêu còn lại làm tham khảo. |
| Trùng và còn 5 yếu tố | T62, 83, 88, 89, 95, 97, 102 và K39 | Mở phương án để xem gợi ý. Kiểm tra tính đại diện trước khi bổ sung, nếu thiếu chứng cứ cần khảo sát lại. |
| Khác điểm | T122, 155, 158, 162, 179 | Xem [phân tích từng phiếu](doi-chieu-28-phieu-tt03.md). T162 có hai sai khác bù nhau nên cần kiểm tra từng dòng. |
| Tên chỉ tiêu 22 khác nội dung đánh giá | T60–118 và T122–179, tổng 117 | Đối chiếu lịch ca. Xác định đang đánh giá ca kíp 22.1 hay số giờ 22.2. Không tự đổi 4 thành 2 điểm. |
| Thời gian màn hình và thời gian tiếp xúc | T119–124 | Kiểm tra nhật ký quan sát và thời lượng ca. T62, 66, 70, 86, 108 có khoảng thời gian chứa giá trị tiếp xúc nên không bị gắn cờ này. |
| Tỷ lệ trên phiếu khác kết quả tính từ số đo | T127, T179 | T127 ghi 10,69% nhưng 264,8 → 294,6 ms cho 11,25%, vẫn cùng bậc. T179 ghi 9,79% nhưng 349,2 → 463,8 ms cho 32,82%, khác bậc. |
| Mô tả trùng với mô tả của mức khác | K8, 18, 19 và T141, 142, 162 | K8, 18, 19 kiểm tra 21.4 mức 2 và 3. T141, 142 kiểm tra 21.3 mức 2 và 1. T162 kiểm tra 15.1 mức 2 và 3. Xác nhận số đo và mô tả trước khi sửa. |

## Cách dùng

1. Trong phiếu B/C, nhập số đầu và cuối ca. Nếu có biên bản, nhập thêm tỷ lệ đã ghi, không kèm ký hiệu %. Với 22.1 và 22.2 có thể chọn mã ghi trên biên bản. Khi lưu, hệ thống trả cảnh báo ngay dưới chỉ tiêu. Kiểm tra mô tả dựa trên ghi chú khớp văn bản thang điểm sau chuẩn hóa, chưa diễn giải được mọi cách viết tự do.
2. Khi chưa đủ yếu tố, xem các mã có nguồn đo A đã liên kết hoặc phiếu B/C hoàn tất. Mỗi nhóm mã thuộc một yếu tố. Hệ thống không tự chọn chỉ tiêu hay người đại diện.
3. Trong **Soát xét & Phê duyệt → Đối chiếu & Chất lượng**, dùng bộ lọc **Cần đối chiếu số liệu**. Cảnh báo chứng cứ xuất hiện cùng kết quả, tách khỏi các lỗi chặn. Dòng chờ quyết định không được xem là dòng mất điểm. Với bản đã duyệt, giữ nguyên điểm và cảnh báo được lưu khi ký. Bản cũ chưa lưu cảnh báo không được chấm lại.
4. Quản lý mở **Phiên bản mới** trên hồ sơ đã khóa, đánh dấu **Hiệu chỉnh hồ sơ đã duyệt** và ghi căn cứ. Hệ thống tạo nháp từ cấu trúc và phương án, lưu mã và phiên bản nguồn, người tạo, thời điểm và căn cứ trong nhật ký. Nhập lại dữ liệu có chứng cứ, đối chiếu từng dòng trước khi ký. Bản gốc vẫn khóa và không tự bị thay thế.

## Phạm vi dữ liệu và kiểm thử

- `python -X utf8 tests/reference_reports.py` kiểm tra tổng, mẫu số, trung bình, phân loại trong Word. `python -X utf8 tests/reference_evidence.py` đối chiếu trực tiếp các dòng (*) với tệp dữ liệu tham chiếu và kiểm tra tỷ lệ in, tên chỉ tiêu 22, thời lượng quan sát. Tùy chọn `--write` chỉ dùng khi chủ động tái tạo dữ liệu kiểm thử từ bộ Word đã được xác minh.
- `composer quality` kiểm tra mã và bộ tính. `php artisan test tests/Release` chạy riêng với Node và PHP, kiểm tra đủ 230 thứ tự phiếu, danh sách ngoại lệ, cảnh báo và xuất DOCX, XLSX, PDF. `npm.cmd test` và `npm.cmd run build` kiểm tra giao diện và tạo bản dựng.
- Cảnh báo dùng thông tin có trong từng hồ sơ. Các dự án tham chiếu nhập cũ có thể thiếu trường đã in trong Word. Bộ nhập mới bổ sung trường đối chiếu cho hồ sơ tham chiếu chưa khóa có nguồn khớp. Không chạy seeder mẫu trên dữ liệu vận hành. ZIP sản xuất không kèm dữ liệu mẫu. Chưa có bước tự động nhập Word cho báo cáo tùy ý.
- Phiên bản Windows cần kết nối máy chủ đã cập nhật cùng mã nguồn. Chưa triển khai hosting và chưa ký số EXE.

## Kết quả nghiệm thu kỹ thuật cục bộ

- Laravel đạt 71 kiểm thử với 7.395 xác nhận. Bộ kiểm thử phát hành riêng đạt 738 xác nhận trên 230 phiếu. Đã kiểm tra 54 chỉ tiêu và 1.209 trường hợp biên. Ba tệp catalog.php, rules.php và engine.php không có thay đổi so với Git HEAD.
- JavaScript đạt 84 kiểm thử. Đã dựng bản web và desktop. Kiểm thử trên MySQL tạm đạt các luồng phê duyệt chuyên môn, khóa hồ sơ, khảo sát di động, Livewire, desktop, xử lý mất kết nối, xuất 11 báo cáo ở 3 định dạng và sao lưu, khôi phục.
- Kịch bản trình duyệt cũ dừng khi tìm tiêu đề “Phân bố xếp loại” đã đổi tên. Kịch bản QA_WORKFLOW theo giao diện hiện hành đã chạy xong. Chưa xác nhận riêng toàn bộ các bước còn lại của kịch bản cũ.
- ZIP qua kiểm tra CRC, 17 tệp PHP trong thư mục nghiệp vụ trùng mã nguồn. Đã kiểm tra phiên bản và đối chiếu dist/index.html cùng electron-main.cjs trong app.asar ở thư mục win-unpacked. Chưa chạy trực tiếp EXE portable với máy chủ thật.
