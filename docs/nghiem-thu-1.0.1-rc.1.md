# PLLĐ-BC 1.0.1-rc.1 | Phiếu nghiệm thu nội bộ ngày 02/01/2027

**Phạm vi sử dụng** — Chạy thử nội bộ có giám sát. Chưa ký duyệt chuyên môn hoặc cho phép phát hành kết quả chính thức. Chưa đưa lên hosting. Bản dựng gồm thay đổi cục bộ trên nền 86a99eb. Dùng SHA256SUMS.txt trong thư mục phát hành để đối chiếu đúng tệp khi bàn giao.

## 1. Bảo mật

- Đã cập nhật Composer, Electron 45.8.3, Vite 7 và các thư viện phụ thuộc. Đã thử cài sạch npm. Giới hạn cửa sổ con cho tác vụ in, chặn điều hướng khỏi ứng dụng và từ chối yêu cầu cấp quyền trình duyệt.
- ZIP không chứa bộ seeder và tệp JSON tham chiếu. Dữ liệu tham chiếu vẫn thuộc kho mã nguồn. Giới hạn quyền đọc kho, bản sao và tệp phát hành cũ. Chỉ công khai thư mục public.
- Khi đưa lên staging, kiểm tra HTTPS, cookie phiên, APP_DEBUG=false, thu hồi token, quyền xem và xuất của từng vai trò trên hai dự án khác nhau. Kiểm tra quyền tải ảnh sau khi rút thành viên. Đăng nhập lại bằng bản Windows mới trên máy thử được phép kết nối.

## 2. Nghiệm thu 230 phiếu

Phép cộng trên 230 phiếu nguồn đúng theo các dòng được chọn trong tài liệu. Khi tính lại từ bộ nhập tham chiếu, 202 phiếu khớp ở cấp chỉ tiêu. Có 23 phiếu giữ nháp và 5 phiếu khác điểm. Kết quả này chưa xác nhận phương pháp đo, hồ sơ hiện trường hay tính đầy đủ của danh mục hóa chất.

| Dự án | Khớp từng dòng | Chờ quyết định 12.1 | Trùng yếu tố chính | Khác điểm |
|---|---:|---|---|---|
| KIM THÀNH | 48/51 | 12, 22 | 39 | Không |
| THERMTROL | 154/179 | 32, 58, 69, 78, 81, 106, 107, 128 | 62, 71, 83, 88, 89, 95, 96, 97, 100, 102, 114, 115 | 122, 155, 158, 162, 179 |

| Phiếu THERMTROL | Chỉ tiêu | Điểm Word → phần mềm |
|---|---|---|
| 122 | 12.1 | 5 → 6 |
| 155 | 14.1 | 3 → 1 |
| 158 | 15.2 | 4 → 1 |
| 162 | 12.1 và 14.2 | 5 → 4 và 3 → 4, hai sai khác bù nhau |
| 179 | 14.1 | 1 → 4 |

- [ ] Đối chiếu số đo ban đầu, ca, đơn vị, điều kiện áp dụng, hệ số giảm và nguồn của 5 phiếu. Ghi nguyên nhân, căn cứ và người kiểm tra cho từng dòng.
- [ ] Xử lý 10 phiếu 12.1 qua bước đề xuất, soát xét và phê duyệt. Riêng KIM THÀNH 12 và 22 cùng 85,5 nhịp/phút nhưng tài liệu lần lượt ghi 3 và 4. Không tự làm tròn hoặc chọn điểm chỉ để khớp tài liệu.
- [ ] Xác nhận lại chỉ tiêu chính và bổ sung yếu tố độc lập khi thiếu cho 13 phiếu trùng. KIM THÀNH 39 dùng đồng thời 15.1 và 15.2.
- [ ] Xác nhận cách trình bày 104 dòng nồng độ dưới giới hạn, không đánh dấu chọn ở THERMTROL. Giữ quy ước phần mềm cho chỉ tiêu 3 và 4 dưới hoặc bằng giới hạn là 0, loại khỏi mẫu số. Đối chiếu [danh mục và điều kiện](quy-chuan-nhom-a.md) trước khi sử dụng thực tế.
- [ ] Lưu biên bản theo phiên bản và chạy lại kiểm tra. Các bài thử cố định danh sách chênh lệch hiện tại nhằm phát hiện thay đổi. Chỉ cập nhật kỳ vọng khi có căn cứ.

## 3. Báo cáo

Bài thử `php artisan test tests/Release` lấy dữ liệu từ ProjectService qua SQLite, tạo DOCX đầy đủ theo mẫu cho hai dự án, tạo tổng hợp DOCX/XLSX/PDF và kiểm tra cấu trúc, số phiếu, nhãn nháp, đầu trang và số hàng. Hai dự án mẫu chưa có hồ sơ được duyệt, nên lọc phát hành trả danh sách rỗng. Kiểm thử riêng mẫu đã duyệt và trích xuất một phần dùng dữ liệu giả.

- [ ] Mở bằng Word, Excel và trình đọc PDF trên máy người dùng. Soát phiếu đầu, cuối, mô tả dài, xuống trang, phông chữ, chữ ký, thiết bị, thông tin đơn vị khi duyệt và bảng tổng hợp. Đối chiếu bản in với bản được chuyên môn chấp thuận.
- [ ] Kiểm tra thay đổi dữ liệu trong khi xuất, mất kết nối khi lưu và hai người cùng sửa một phiếu trên staging.

## 4. Vận hành

Đã thử `python tools/rehearse_mysql.py C:/laragon/bin/mysql/mysql-8.4.3-winx64/bin --load` trên MySQL 8.4.3 tạm. Dữ liệu giả đã phục hồi khớp checksum 21 bảng trước khi thêm tải. Laragon báo thiếu component_reference_cache.dll khi khởi tạo. Kiểm tra bộ cài MySQL đích riêng.

Với 300 nghề và 5.000 lao động, một lần gọi projectReport mất 224 ms. Trong 20 tiến trình đọc home cùng quyền quản trị, trung vị 52,5 ms, p95 57 ms, tối đa 60 ms. Phần tăng tải dùng nghề nháp và danh sách lao động giả. Chỉ đo lời gọi dịch vụ và kiểm đếm trong PHP, chưa có chi phí HTTP, trình duyệt, khởi động Laravel, 5.000 phiếu đủ ảnh hoặc ghi đồng thời.

- [ ] Theo [README](../README.md), cài cron, bật lịch sao lưu trên hosting, kiểm tra quyền và dung lượng, sao chép ra kho mã hóa, giám sát thiếu bản lưu, thử khôi phục bản thật trên máy cô lập.
- [ ] Kiểm tra tải qua HTTPS với nhiều tài khoản khác nhau, có cả ghi, xem ảnh và xuất cùng lúc. Theo dõi lỗi, giới hạn bộ nhớ và thời gian phản hồi trong giờ cao điểm.

## 5. Phát hành

- [ ] Chốt mã nguồn và phiên bản sau xét duyệt. Xác minh chứng thư ký EXE và kiểm tra bản portable trên máy sạch. Bản RC chưa ký số.
- [ ] Thử trên staging. Khi nâng cấp qua Git, lưu phiên bản cũ, APP_KEY, cấu hình, database và bộ tài nguyên web đồng bộ. Dừng ghi khi chuyển đổi, kiểm tra migration và tài nguyên trước khi mở lại. Nếu lỗi, giữ dữ liệu phát sinh, khôi phục bộ ứng dụng tương thích, chỉ chuyển sang CSDL đã phục hồi sau khi đối soát.
- [ ] Chạy song song 2–4 tuần với ít nhất một dự án thật. Chỉ phát hành khi người phụ trách nghiệp vụ, vận hành và người quyết định phát hành ghi nhận kết quả, ngày, phiên bản, vấn đề còn tồn và quyết định.

| Vai trò | Họ tên | Ngày | Kết quả và căn cứ |
|---|---|---|---|
| Chuyên môn | | | Chờ nghiệm thu |
| Vận hành | | | Chờ kiểm tra hosting |
| Phụ trách phát hành | | | Chưa phát hành |
