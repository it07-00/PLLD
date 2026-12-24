# PLLĐ-BC · Bản trực tuyến

Bản này dùng PHP và MySQL để lưu hồ sơ, tiến độ và cài đặt. Cần cập nhật **cả API và giao diện web trong cùng đợt**. Bản web cũ và EXE cũ sẽ không đồng bộ được sau khi cập nhật API.

## Trước khi cập nhật

1. Hoàn thành hoặc xuất tạm các phiên đang làm. Sao lưu cơ sở dữ liệu trên hosting, cấu hình PHP và bản web hiện hành. Giữ nguyên các tệp dự phòng ở nơi không truy cập được từ web.
2. Kiểm tra từng máy có dữ liệu chỉ lưu cục bộ. Bản mới không đọc, xóa hay chuyển dữ liệu này. Nếu cần chuyển thủ công, xuất JSON từ bản cũ trước khi thay ứng dụng, sau đó kiểm tra nội dung và nhập bằng tài khoản quản trị.
3. Chuẩn bị PHP 8.0 trở lên với PDO MySQL, mbstring và MySQL hỗ trợ JSON_EXTRACT, InnoDB, utf8mb4. Khuyến nghị bật intl để chuẩn hóa Unicode. Dùng HTTPS và bảo đảm hosting chuyển tiếp header Authorization tới PHP.

## Cài đặt trên iNET

1. Trong phpMyAdmin, chọn đúng cơ sở dữ liệu và nhập `server-php/schema.sql`. Script chỉ tạo bảng còn thiếu. Cần có đủ `plld_records`, `plld_settings`, `plld_users`. Kiểm tra cấu trúc bảng cũ nếu khác schema trước khi nâng cấp.
2. Chép `server-php/index.php` và `server-php/workspace.php` vào `public_html/api/`. Giữ nguyên `api/config.php` nếu đã có thông tin kết nối đúng. Với gói ZIP, chép nội dung thư mục `public_html` vào thư mục gốc của website. Giữ các tệp trong `setup` ngoài thư mục web.
3. Với cài đặt mới, sao chép `config.example.php` thành `api/config.php`, đặt thông tin MySQL và điền mật khẩu riêng đủ mạnh vào `initial_admin_password`. Chỉ khi bảng tài khoản rỗng, lần đăng nhập đầu bằng tên `admin` sẽ tạo quản trị viên. Bỏ giá trị này khỏi cấu hình sau khi tạo. Không tải cấu hình thật lên Git.
4. Với cơ sở dữ liệu đã có tài khoản, dùng chính tài khoản đó. Đổi mật khẩu mặc định cũ nếu còn sử dụng. Trường `api_key` cũ không được dùng. API tự tạo khóa ký riêng trên máy chủ trong `plld_settings`. Tất cả người dùng cần đăng nhập lại sau khi nâng cấp.
5. Chép `dist/index.html` và `dist/logo.png` vào thư mục gốc của tên miền. Làm mới bộ nhớ đệm trang nếu cần. Mặc định web gọi `/api/index.php` cùng tên miền. Nếu dùng tệp HTML độc lập hoặc Electron, kiểm tra mục **Tùy chọn máy chủ API** trước khi nhập mật khẩu.

## Kiểm tra sau khi cài

- Đăng nhập và đối chiếu số lượt hiện hành với số dòng có `deleted_at IS NULL`. Bấm biểu tượng tải lại ở đầu trang để lấy dữ liệu mới từ các máy khác.
- Mỗi tài khoản có một bản nháp riêng. Hai người kiểm tra đồng thời nên dùng hai tài khoản. Tạm dừng, mở lại và thử tiếp tục một phiên trên môi trường kiểm thử. Khi bỏ trống STT của người mới, máy chủ cấp số theo công ty và tính cả phiên đang dở.
- Cả nhân viên và quản trị viên có thể xem lịch sử chung, tạo lượt, sửa thông tin người lao động, xuất Excel và in. Chỉ quản trị viên quản lý tài khoản, gán hàng loạt, nhập hồ sơ, chuyển hồ sơ vào thùng rác và khôi phục. Cài đặt mặc định và logo gắn với từng tài khoản.
- **Cài đặt → Dữ liệu & Sao lưu** cho phép quản trị viên xuất hồ sơ hiện hành kèm cài đặt cá nhân. JSON không chứa tài khoản, khóa máy chủ, thùng rác hoặc phiên nháp. Sao lưu MySQL riêng để giữ đầy đủ. Khi nhập JSON, mã đã tồn tại kể cả trong thùng rác sẽ được bỏ qua. Dùng thùng rác để phục hồi hồ sơ đã xóa.
- Khi mất mạng, giữ nguyên tab, thử lưu lại hoặc xuất tạm. Chỉ phần máy chủ đã xác nhận mới có thể lấy lại sau khi đóng tab. Có thể nhập tệp nháp riêng khi tài khoản chưa có phiên đang dở. Tệp kết quả hoàn tất cần quản trị viên nhập.
- Nếu báo xung đột, xuất phần chưa lưu trước khi tải lại. API cũ `action=sync` trả HTTP 410. HTTP 401 ở API mới yêu cầu đăng nhập lại hoặc kiểm tra cấu hình Authorization. Nếu API báo 404 khi tải hồ sơ, kiểm tra phiên bản API và đường dẫn.

## Kiểm thử từ mã nguồn

Chạy `npm ci`, `npm run build` và `npm test`. Với PHP CLI, Python và MySQL 8 trên Windows, đặt biến môi trường `MYSQL_BIN` trỏ tới thư mục chứa mysqld, mysql, mysqladmin. Chạy `python tests/online.py` để thử API với cơ sở dữ liệu tạm, chỉ lắng nghe trên loopback. Nếu đã cài Playwright Python và Chrome, đặt thêm `QA_BROWSER=1` để chạy luồng giao diện. Không sử dụng config.php của hosting khi thử.

## Hoàn tác

Dừng ghi và sao lưu các thay đổi mới trước khi khôi phục phiên bản trước. Khôi phục đồng thời API và giao diện đã sao lưu. Đối chiếu dữ liệu phát sinh trong thời gian chạy bản mới trước khi cho phép bản cũ đồng bộ trở lại.
