# PLLĐ-BC trên Laravel

Ứng dụng dùng Laravel 13, Sanctum, Livewire 4, Filament 5 và MySQL. Múi giờ mặc định là Asia/Ho_Chi_Minh. Laravel phục vụ giao diện chính qua Blade và Vite. React xử lý các bài đo thời gian, nhập liệu, biểu đồ và xuất tài liệu trên trình duyệt. Web đăng nhập bằng phiên Laravel và gọi các thao tác Livewire. Electron gọi API v1 bằng Sanctum. Hai giao diện dùng chung dịch vụ nghiệp vụ và quyền truy cập.

## Kiến trúc & Truy cập (Project-based Workspace)

Hệ thống tổ chức theo kiến trúc **Không gian làm việc hai cấp (Project-based Workspace)** bám sát Thông tư `03/2025/TT-BLĐTBXH`, cách ly tuyệt đối dữ liệu đánh giá giữa các khách hàng, nhà máy và kỳ dự án:

- **Cấp 1 — Quản lý toàn hệ thống (`/`):**
  - **Tổng quan, Khách hàng, Dự án, Lịch khảo sát, Thống kê:** Quản lý phân cấp `Công ty → Nhà máy → Dự án đánh giá`, theo dõi tiến độ `%`, đặt lịch khảo sát và **Sao chép cấu trúc dự án** sang kỳ đánh giá năm mới (giữ danh mục nghề, cỡ mẫu, phương án đánh giá, cấu trúc nhà máy; không mang kết quả đo hay điểm cũ sang).
  - **Danh mục chuẩn dùng chung:** Bộ 23 yếu tố / 54 chỉ tiêu Thông tư `03/2025`, danh mục thiết bị đo & hạn hiệu chuẩn, bộ công cụ thử nghiệm Nhóm B dùng chung và 10 biểu mẫu báo cáo chuẩn.
  - **Nhân sự & Cài đặt:** Quản lý tài khoản nhân viên Bảo Châu, phân quyền theo dự án (`Project-based Permission`), đổi mật khẩu, cấu hình đơn vị & sao lưu JSON.
  - Sau khi đăng nhập tại trang chủ, quản trị viên vào `/admin/projects` để xem tiến độ theo doanh nghiệp, dự án và nghề. Chọn **Xem nghề** rồi chọn số phiếu còn lại để lọc người chưa hoàn tất.
  - Người có vai trò khảo sát vào `/viec-cua-toi`. Danh sách dựa trên quyền theo dự án, chưa chia riêng từng người lao động cho từng khảo sát viên. Chọn dự án, nghề, ca và tìm theo tên hoặc mã. Mở **Tiếp tục** để nhập tiếp phiếu nháp. Khi hoàn tất, có thể chuyển sang người còn thiếu phiếu cùng nghề và ca.
  - Các thành viên dự án khác vào `/du-an`. Tài khoản chưa tham gia dự án vào trang tổng quan. Phiếu và bản nháp được lưu trên máy chủ. Khi mất mạng, giữ nguyên trang cho đến khi thấy thông báo đã lưu.
  - Mục **Dữ liệu & Sao lưu** tại `/?page=data` dùng cho hồ sơ đo lẻ và cài đặt cá nhân. Để lưu trọn dự án và phiếu nghề, cần sao lưu cơ sở dữ liệu máy chủ theo hướng dẫn triển khai.
- **Cấp 2 — Không gian làm việc riêng từng dự án** tại `/?project=<id>`
  - Sáu bước gồm **Khởi tạo → Thu thập → Kiểm tra → Phân loại → Phê duyệt → Báo cáo**. Khởi tạo gồm nghề và phương án đánh giá. Thu thập gồm người lao động, thời gian và ba nhóm A, B, C.
  - Nhóm B giữ công cụ đo phản xạ thị giác, thính giác, trí nhớ và chú ý Schulte 5×5. Có thể xuất Word, Excel, PDF và Phụ lục II từ bước Báo cáo.
  - Hồ sơ nghề sau khi phê duyệt sẽ khóa bất biến để bảo toàn lịch sử pháp lý; khi cần đánh giá điều chỉnh có thể khởi tạo phiên bản nghề mới giữ nguyên cấu trúc.

## Triển khai gói ZIP trên hosting iNET

Chuẩn bị PHP 8.3 trở lên tương thích với composer.lock cho cả web và dòng lệnh, có pdo_mysql, mbstring, intl, openssl, fileinfo, DOM/XML, ctype, curl và tokenizer. Dùng MySQL 8 với InnoDB, utf8mb4, HTTPS và máy chủ chuyển tiếp Authorization. Cần quyền chạy PHP CLI qua Terminal/SSH hoặc nhờ quản trị hosting chạy các lệnh Artisan. ZIP có sẵn thư viện PHP và giao diện đã build.

1. Hoàn tất hoặc xuất tạm các phiếu đang làm. Sao lưu toàn bộ MySQL và ứng dụng hiện hành ra ngoài thư mục web. Thử trước với bản sao CSDL. Dừng ghi trên bản cũ khi chuyển chính thức.
2. Giải nén ZIP ngoài thư mục công khai. Đặt thư mục `plld` ngang cấp `public_html`. Cho phép PHP ghi vào `plld/storage` và `plld/bootstrap/cache`. Giữ cả các tệp ẩn.
3. Trỏ Document Root của tên miền về `plld/public`. Nếu hosting bắt buộc dùng `public_html`, chép **nội dung** `plld/public` gồm cả `.htaccess` vào thư mục web sạch, thay `public_html/index.php` bằng bản `setup/index-public_html.php` trong ZIP. Giữ bản gốc trong `plld/public`. Không đặt cả thư mục dự án, ZIP hoặc .env trong thư mục công khai. Di chuyển index.html và API PHP cũ ra ngoài web để Laravel nhận yêu cầu. Bật rewrite cho Apache hoặc cấu hình Nginx chuyển đường dẫn chưa có tệp tới index.php.
4. Trong thư mục `plld`, sao chép `.env.example` thành `.env` khi cài lần đầu. Đặt APP_ENV=production, APP_DEBUG=false, APP_URL đúng địa chỉ HTTPS, điền DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD. Với hệ thống cũ, dùng đúng MySQL của PLLĐ. Giữ nguyên APP_KEY nếu đang nâng cấp một bản Laravel đã có khóa.
5. Chạy các lệnh sau trong thư mục `plld`. Chỉ chạy key:generate khi chưa có khóa.

```sh
php artisan key:generate --force
php artisan package:discover
php artisan migrate --force
```

Migration tạo bảng còn thiếu và kiểm tra các cột nghiệp vụ có sẵn. Nếu báo cấu trúc sai, dừng để đối chiếu CSDL cũ. Không dùng migrate:fresh, db:wipe hoặc nhập lại schema cũ. Bản PHP trước Laravel có thể dùng lại tài khoản có mật khẩu bcrypt. Mọi người đăng nhập lại sau chuyển đổi. Đường dẫn PHP cũ và chế độ đồng bộ kho máy đã được gỡ. Cập nhật ứng dụng desktop cùng lúc với máy chủ để sử dụng `/api/v1`. Trình duyệt chỉ cần mở trang chủ. Cấu hình đồng bộ cũ được dọn khi mở ứng dụng, hồ sơ và bản nháp cũ trên máy được giữ nguyên.

6. Nếu cài mới chưa có tài khoản, chạy `php artisan plld:admin` và nhập mật khẩu riêng từ 12 đến 72 byte tại lời nhắc ẩn. Tên đăng nhập mặc định là `admin`. Lệnh không ghi đè người dùng đã có. Không có mật khẩu chung.
7. Kiểm tra `/up`, đăng nhập, đối chiếu số hồ sơ, thùng rác, dự án, phiếu, tài khoản và tải thử báo cáo. Kiểm tra quyền nhân viên trước khi mở lại cho cả nhóm. Có thể đặt cron chạy `php artisan schedule:run` mỗi phút trong thư mục dự án để dọn mã truy cập đã hết hạn theo lịch.
8. Nếu cần quay lại, dừng ghi, giữ một bản sao trạng thái mới, đối chiếu phát sinh rồi khôi phục ứng dụng và MySQL đồng bộ từ cùng thời điểm. Tránh ghi đè dữ liệu mới.

## Phát triển từ mã nguồn

Cần Composer 2, Node.js và npm. Chạy tại thư mục chứa artisan. Ví dụ PowerShell với CSDL MySQL trống đã tạo riêng. Chỉ tạo .env và khóa một lần, sửa cấu hình MySQL trong .env trước khi migrate.

```powershell
Copy-Item .env.example .env
composer install
php artisan key:generate
php artisan migrate
php artisan plld:admin
npm.cmd ci
npm.cmd run build
php artisan serve
```

Mở http://127.0.0.1:8000. Với web dùng `npm run build:web`. Với Electron dùng `npm run build:desktop` để tạo dist/index.html. Mục dự án Livewire và quản trị Filament nằm trên web cùng máy chủ. Tài liệu phân loại nằm trong THIET_KE_DKLD.md.

## Kiểm thử từ mã nguồn

```powershell
php artisan test
php tests/occupation.php
npm.cmd run build
npm.cmd test
$env:QA_BROWSER='1'
$env:QA_WORKFLOW='1'
$env:QA_DESKTOP='1'
python -Bu tests/online.py
```

PHPUnit dùng SQLite trong bộ nhớ. Kiểm thử tích hợp trên Windows cần đặt MYSQL_BIN tới thư mục bin của MySQL nếu khác đường dẫn Laragon trong tests/online.py. Bài thử tự tạo máy chủ MySQL trong thư mục tạm, chạy migration trên CSDL mới và CSDL mẫu cũ, sau đó dừng máy chủ thử nghiệm. QA_BROWSER bật Chrome qua Playwright, cần các gói Python playwright, openpyxl, PyMuPDF và python-docx. Có thể đặt PLLD_QA_ROOT tới thư mục Laravel đã đóng gói. Các tệp database/schema/*-before-laravel.sql chỉ là dữ liệu cấu trúc để kiểm thử nâng cấp.


## Đóng lại gói hosting từ mã nguồn

Sau khi cài các phụ thuộc phát triển, chạy `python tools/package.py` tại thư mục gốc. Công cụ build giao diện web, cài thư viện PHP cho hosting theo composer.lock vào thư mục tạm và kiểm tra CRC tệp ZIP trong release. Di chuyển gói cũ sang nơi lưu trữ trước khi đóng bản mới.
