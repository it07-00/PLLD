# PLLĐ-BC trên Laravel 13

Hệ thống quản lý khảo sát, đo kiểm, tính điểm và xếp loại điều kiện lao động theo Thông tư `03/2025/TT-BLĐTBXH`. Ứng dụng vận hành trên **PHP 8.3+**, **Laravel 13**, **Sanctum 4**, **Livewire 4**, **Filament 5**, **React 18 / Vite 5** và **MySQL 8** (múi giờ mặc định `Asia/Ho_Chi_Minh`).

- Từ điển thuật ngữ nghiệp vụ chuẩn: [`GLOSSARY.md`](./GLOSSARY.md)
- Hồ sơ quyết định kiến trúc (ADR): [`docs/adr/`](./docs/adr/)
- Thiết kế chuyên môn phân loại ĐKLĐ: [`THIET_KE_DKLD.md`](./THIET_KE_DKLD.md)

## Kiến trúc & Truy cập (Project-based Workspace)

Hệ thống tổ chức theo kiến trúc **Không gian làm việc hai cấp (Project-based Workspace)** bám sát Thông tư `03/2025/TT-BLĐTBXH`, cách ly tuyệt đối dữ liệu đánh giá giữa các khách hàng, nhà máy và kỳ dự án:

- **Cấp 1 — Quản lý toàn hệ thống (`/`):**
  - **Tổng quan, Khách hàng, Dự án, Lịch khảo sát, Thống kê:** Quản lý phân cấp `Công ty → Nhà máy → Dự án đánh giá`, theo dõi tiến độ `%`, đặt lịch khảo sát và **Sao chép cấu trúc dự án** sang kỳ đánh giá năm mới (giữ danh mục nghề, cỡ mẫu, phương án đánh giá, cấu trúc nhà máy; không mang kết quả đo hay điểm cũ sang).
  - **Danh mục chuẩn dùng chung:** Bộ 23 yếu tố / 54 chỉ tiêu Thông tư `03/2025`, danh mục thiết bị đo & hạn hiệu chuẩn, bộ công cụ thử nghiệm Nhóm B dùng chung và 10 biểu mẫu báo cáo chuẩn.
  - **Nhân sự & Cài đặt:** Quản lý tài khoản nhân viên Bảo Châu, phân quyền theo dự án (`Project-based Permission`), đổi mật khẩu, cấu hình đơn vị & sao lưu JSON.
  - Đăng nhập từ trang chủ đưa quản trị viên đến tổng quan `/`. Có thể mở trực tiếp `/admin/projects`, chọn **Xem nghề** rồi chọn số phiếu còn lại để lọc người chưa hoàn tất.
  - Khảo sát viên vào **Việc của tôi** tại `/?page=tasks`. Chọn **Tiếp tục** để mở đúng người và nghề đang nhập. Trang `/viec-cua-toi` vẫn hỗ trợ lọc theo ca và chuyển sang người tiếp theo cùng ca sau khi hoàn tất.
  - Các thành viên dự án khác vào `/?page=projects`, cũng có thể mở trực tiếp `/du-an`. Tài khoản chưa tham gia dự án vào trang tổng quan. Phiếu và bản nháp được lưu trên máy chủ.
  - Mục **Dữ liệu & Sao lưu** tại `/?page=data` dùng cho hồ sơ đo lẻ và cài đặt cá nhân. Để lưu trọn dự án và phiếu nghề, cần sao lưu cơ sở dữ liệu máy chủ theo hướng dẫn triển khai.
  - Tại cùng địa chỉ, nhân viên vào **Phiên nháp** để nhập tệp `plld-draft` phiên bản 1 và tiếp tục bài đo. Phiên thuộc tài khoản đang đăng nhập. Nếu đã có phiên khác hoặc mã hồ sơ trùng, máy chủ từ chối ghi đè. Chỉ quản trị viên được nhập hoặc sửa hồ sơ đo lẻ đã lưu.
  - Khi lưu khảo sát gặp lỗi 419, trang thử lấy lại mã CSRF một lần. Giữ trang đang mở và đăng nhập lại đúng tài khoản nếu được yêu cầu. Nếu người khác đã sửa phiếu hoặc thông tin người lao động, đối chiếu bản trên máy chủ trước khi lưu lại.
- **Cấp 2 — Không gian làm việc riêng từng dự án (`/?project=<id>`):**
  - Sáu bước gồm **Khởi tạo → Thu thập → Kiểm tra → Phân loại → Phê duyệt → Báo cáo**. Khởi tạo gồm nghề và phương án đánh giá. Thu thập gồm người lao động, thời gian và ba nhóm A, B, C.
  - Nhóm B tích hợp công cụ đo phản xạ thị giác, thính giác, trí nhớ và chú ý Schulte 5×5. Có thể xuất Word, Excel, PDF và Phụ lục II từ bước Báo cáo.
  - Hồ sơ nghề sau khi phê duyệt khóa bất biến để bảo toàn lịch sử pháp lý; khi cần đánh giá điều chỉnh có thể khởi tạo phiên bản nghề mới giữ nguyên cấu trúc.

## Tiêu chuẩn Kỹ thuật & Bảo mật Vận hành

- **Strict Eloquent & DB Guardrails:** Kích hoạt `Model::shouldBeStrict()` trên môi trường phát triển/kiểm thử (chặn triệt để lỗi N+1 lazy loading, gán thừa thuộc tính hoặc đọc cột không tồn tại) và `DB::prohibitDestructiveCommands()` trên production.
- **Security Headers & Request Correlation:** Mọi phản hồi HTTP gắn `X-Request-Id` (đồng bộ ngữ cảnh log), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy` và `Permissions-Policy`.
- **Giới hạn nội bộ trong 60 giây**. Đăng nhập sai tối đa 8 lần theo tài khoản và 40 lần theo địa chỉ IP. Khi đổi mật khẩu, giới hạn riêng là 5 lần nhập sai mật khẩu hiện tại theo tài khoản. Giới hạn API là 180 yêu cầu/phút. Khi khóa tài khoản hoặc đổi mật khẩu, hệ thống thu hồi các phiên cũ qua Sanctum.
- **Logo và báo cáo**. Chỉ dùng PNG, JPEG, GIF hoặc WebP tối đa 2.000.000 byte. Trang làm việc áp dụng CSP và bỏ qua logo SVG cũ khi hiển thị. Việc mở trang không ghi lại cài đặt đã lưu.
- **Chẩn đoán sức khỏe hệ thống:** Lệnh `php artisan plld:doctor` (hỗ trợ `--json`) tự động kiểm tra PHP runtime, khóa bảo mật, kết nối CSDL & 13 bảng nghiệp vụ, tính toàn vẹn 54 chỉ tiêu Thông tư `03/2025`, quyền ghi thư mục và manifest giao diện.

## Phát triển từ mã nguồn

Cần PHP 8.3+, Composer 2, Node.js 20+ và MySQL 8.

```powershell
Copy-Item .env.example .env
composer install
php artisan key:generate
php artisan migrate
php artisan plld:admin
npm.cmd ci
npm.cmd run build
php artisan plld:doctor
php artisan serve
```

Mở `http://127.0.0.1:8000`. Với giao diện web dùng `npm.cmd run build:web`. Với ứng dụng Electron dùng `npm.cmd run build:desktop` để xuất `dist/index.html`. Nếu muốn khởi tạo dự án mẫu 1.500 nhân viên tiếng Việt trên môi trường dev:

```powershell
php artisan db:seed --class=SampleProjectSeeder
```

## Chọn nhiều chỉ tiêu cho một nghề

1. Mở **Khởi tạo → Phương án đánh giá → Chọn chỉ tiêu**. Kiểm tra tên nghề và nơi đánh giá. Tìm bằng mã hoặc tên không dấu, chuyển nhóm A, B, C hoặc xem **Đã chọn**. Bộ lọc giữ nguyên lựa chọn.
2. Mã đầu tiên trong mỗi yếu tố là **Chính**. Ví dụ, chọn 14.1 rồi 14.2 tạo một yếu tố với 14.2 làm **Tham khảo**. Muốn tính điểm theo 14.2, chọn **Đặt làm chính** và xem các nguồn, thời gian, căn cứ cần nhập lại. Phiếu, ảnh và bộ đo gốc vẫn còn.
3. Chọn **Lưu nháp** nếu chưa đủ 6 yếu tố khác nhau hoặc thiếu nhóm. Khi đủ cơ cấu, chọn **Lưu phương án**. Sau thông báo thành công, mở lại bằng **Chỉnh phương án**. Nếu có người vừa sửa, dùng **Đối chiếu phiên bản** trước khi quyết định giữ bản nào. Mất mạng thì giữ bảng chọn mở để thử lại.
4. Tại **Thu thập**, lọc **Theo phương án** để ưu tiên mã đã chọn. Nhóm A có **Chưa đo** cho các mã chưa có bộ đo nào trong nghề. Nhóm B và C có **Còn thiếu** cho toàn nhóm trên phiếu. Vẫn phải kiểm tra đủ phiếu, vị trí, ca và các mục ngoài phương án. Bộ lọc không tự đánh dấu “Không áp dụng”.
5. Tại **Phân loại**, dùng **Sửa** để chọn nguồn đại diện của từng mã chính. Chỉ mã chính tham gia bảng điểm. Báo cáo lựa chọn yếu tố, phụ lục kết quả và báo cáo phân loại liệt kê các mã tham khảo riêng.

### Lấy phương án từ nghề khác trong cùng dự án

1. Mở **nghề đích** ở trạng thái nháp, vào **Khởi tạo → Phương án đánh giá → Lấy phương án từ nghề khác**. Nút này dành cho quản trị viên, quản lý dự án và người soát xét khi có ít nhất một nghề khác đã lập phương án.
2. Chọn **Nghề nguồn**. Đối chiếu nhà máy, bộ phận, nghề và nơi đánh giá. Có thể lấy cấu trúc từ nghề đã phê duyệt. Bản nguồn giữ nguyên trạng thái và nội dung.
3. Tích từng yếu tố hoặc **Chọn tất cả yếu tố hợp lệ**. Nếu đích đã có 14.2, hệ thống bỏ qua cả dòng 14.1 của cùng yếu tố 14. Các dòng thiếu mã, khác quy tắc hoặc có nhiều mã chính cũng cần rà soát riêng. Quy tắc của cả mã tham khảo được kiểm tra.
4. Kiểm tra số yếu tố sau khi thêm rồi bấm **Thêm … yếu tố**. Hệ thống giữ nguyên các dòng đích, thêm mã chính, mã tham khảo, giới hạn và căn cứ thời gian của các dòng đã chọn. Hãy rà lại giới hạn theo điều kiện thực tế và chọn nguồn đại diện tại nghề đích. Phiếu, người đại diện, phút tiếp xúc, ảnh, bộ đo, điểm và chữ ký của nghề nguồn không được sao chép.

**Hủy** đóng bảng xem trước mà không ghi dữ liệu. Nếu một trong hai nghề vừa thay đổi, chọn **Tải lại để đối chiếu** và chọn lại các yếu tố. Nhật ký nghề đích ghi nghề nguồn, phiên bản nguồn và các dòng đã thêm.

## Phê duyệt chuyên môn

Mở **Phê duyệt → Phê duyệt chuyên môn** trong nghề đang xử lý. Đây là bước quyết định cách xử lý nội bộ cho chỉ tiêu chính gặp khoảng trống có hai mức kề hoặc có nhiều mức cùng khớp. Hệ thống vẫn chặn dữ liệu thiếu, ngoài miền, thiếu minh chứng và khoảng lạnh chưa xác định. Các nội dung khác trong [danh sách chờ phê duyệt](PLLD_CHO_PHE_DUYET.md) vẫn cần xem xét riêng.

1. Quản trị viên phân công ba tài khoản nhân viên khác nhau trong dự án. Ở cuối mục **Phê duyệt chuyên môn**, quản trị viên có thể cấp hoặc thu hồi quyền duyệt quy tắc chung của người phê duyệt. Quyền này mặc định tắt và bị thu hồi khi bỏ vai trò phê duyệt. Tài khoản quản trị không ký thay ba bước chuyên môn.
2. Khảo sát viên lưu phiếu cùng biên bản. Kỹ thuật viên lưu số đo và thời gian. Người soát xét lưu nguồn đại diện, lý do và phút tiếp xúc ở bước **Phân loại**. Với nhịp tim cá nhân, chọn bình quân cùng ca. Mục **Kiểm tra** dẫn đến chỉ tiêu cần xử lý.
3. Kỹ thuật viên chọn phạm vi và mức điểm trong danh sách do máy chủ xác định, ghi cách xử lý, lý do và căn cứ. Người soát xét yêu cầu bổ sung hoặc chuyển duyệt. Người phê duyệt từ chối kèm lý do hoặc chọn mức được phép, ghi căn cứ và xác nhận. Lịch sử lưu tài khoản, thời điểm, mức điểm, căn cứ và nhận xét. Quy tắc chung hiển thị trên toàn hệ thống, chỉ ghi nội dung dùng chung, tránh dữ liệu cá nhân.
4. Người soát xét kiểm tra bảng tính rồi tính lại và xác nhận. Người phê duyệt ký khóa hồ sơ theo quy trình hiện có. Đề xuất đang chờ hoặc chỉ tiêu chính chưa có quyết định sẽ chặn xếp loại. Quyết định chuyên môn không tự ký hồ sơ.

**Riêng hồ sơ** gắn với chỉ tiêu, nguồn, phiên bản phiếu, dữ liệu, thời gian và căn cứ đại diện. Thay nguồn cần kiểm tra lại. Ví dụ 85,5 nhịp/phút giữ nguyên số gốc, không mặc định tra 86. Chỉ mức 3 hoặc 4 được đưa ra để xem xét. Điểm sau quyết định vẫn qua bước điều chỉnh thời gian.

**Đối chiếu tư thế 21.4**. [Phụ lục I của Thông tư 03/2025/TT-BLĐTBXH](https://congbao.chinhphu.vn/van-ban/thong-tu-so-03-2025-tt-bldtbxh-44170/54874.htm) mô tả các mốc 30°, 60°, 90° và tỷ lệ thời gian trong ca. Khi có góc và số phút, phần mềm kiểm tra mức do người khảo sát chọn. Quy ước kiểm tra nội bộ tách nhánh trên 30° đến 60° để tránh khớp lặp với nhánh đến 30°. Góc trên 60° và dưới 90° cần xin ý kiến chuyên môn. Phần mềm không tự quy về 90° hoặc tự chọn điểm khi nhiều mô tả thời gian cùng khớp.

**Quy tắc chung** có phiên bản theo đúng nội dung và phiên bản chỉ tiêu, giá trị đối chiếu, cách tổng hợp và điều kiện đo tương ứng. Quy tắc có hiệu lực cho hồ sơ nghề mới trên toàn hệ thống từ ngày đã chọn theo giờ Việt Nam và sau khi ban hành. Mỗi hồ sơ giữ phiên bản có hiệu lực khi tạo, kể cả khi nhân bản dự án hoặc lập phiên bản nghề mới. Để áp dụng cho hồ sơ nguồn đang chờ, cần duyệt riêng. Có thể đề xuất phiên bản kế tiếp từ một hồ sơ nháp có cùng trường hợp. Không nhập ngày hồi tố.

Không cần di chuyển dữ liệu. Phân quyền, quyết định và phiên bản dùng các khóa `occ_expert:*` trong `plld_settings`, nhật ký dùng `occ_audit`. Sao lưu cả cơ sở dữ liệu khi chuyển máy chủ. Hồ sơ đã khóa tiếp tục dùng kết quả đã lưu.

## Phiên bản dữ liệu dự án

- Web qua Livewire và desktop qua `/api/v1/occupation` cùng dùng `revision` từ máy chủ. Khi sửa lịch (`projectMeta`), sửa thông tin hoặc xóa dự án, gửi phiên bản của dự án lúc mở biểu mẫu. Lưu lịch thành công tăng phiên bản và giữ các trường không gửi lên. Khi nhận HTTP 409 hoặc trạng thái 409 của Livewire, tải lại để đối chiếu trước khi lưu tiếp.
- Phương án nháp có thể chưa có nguồn đại diện. Khi đã chọn người hoặc bộ đo, các mã phải thuộc đúng nghề. Kết quả `calculate` có `state=draft` nếu còn lỗi. Chỉ `state=calculated` mới cho biết đã tính điểm thành công.
- Khi phát hành, cập nhật máy chủ và giao diện web từ cùng mã nguồn, sau đó phân phối bản desktop đã build cùng phiên bản. Máy chủ giữ mã tham khảo khi desktop cũ gửi lại mã chính mà thiếu trường mới. Đổi hoặc bỏ một mã chính có tham khảo bằng desktop cũ sẽ nhận 409 và cần cập nhật ứng dụng. Bản cũ thiếu `revision` khi sửa lịch hoặc xóa dự án cũng nhận 409. Không cần thay đổi cấu trúc cơ sở dữ liệu cho các thao tác này.

## Kiểm tra chất lượng & Kiểm thử (Quality Gate)

```powershell
# Chạy trọn bộ kiểm tra Backend (Pint + Larastan + PHPUnit + 54 chỉ tiêu Thông tư 03/2025)
composer quality

# Hoặc chạy từng bước riêng lẻ:
composer format        # Tự động chuẩn hóa code style bằng Laravel Pint
composer lint          # Kiểm tra code style (CI mode)
composer analyse       # Phân tích tĩnh Larastan / PHPStan (Level 5)
composer test          # Chạy PHPUnit trên SQLite in-memory
composer test:domain   # Kiểm chứng độc lập bộ máy tính điểm 54 quy tắc pháp lý
php artisan plld:doctor

# Kiểm thử & đóng gói Frontend
npm.cmd test
npm.cmd run build
```

Kiểm thử tích hợp sau khi build cả hai giao diện. Cần Python, Playwright, Chrome, openpyxl, python-docx, PyMuPDF và MySQL 8 trên Windows. Đặt `MYSQL_BIN` nếu MySQL nằm ngoài đường dẫn mặc định trong `tests/online.py`. Kịch bản tạo MySQL tạm trên localhost, kiểm tra dữ liệu mẫu 1.500 người, sáu bước nghiệp vụ, lưu nháp khi có mạng trở lại và 11 báo cáo ở ba định dạng cùng mẫu Word toàn dự án trên mỗi giao diện. Phần desktop chạy HTML đã build bằng Chrome với API tạm.

```powershell
$env:QA_BROWSER='1'
$env:QA_WORKFLOW='1'
$env:QA_DESKTOP='1'
$env:PYTHONIOENCODING='utf-8'
python -Bu tests/online.py
```

### Kiểm thử phê duyệt chuyên môn trên Chrome

Sau khi build, chạy riêng kịch bản dưới đây trong PowerShell. Kịch bản dùng MySQL tạm, tạo phiếu và bộ đo giả, đăng nhập bảy tài khoản trong bảy phiên Chrome độc lập. Kịch bản kiểm tra khôi phục khi gặp 419, đăng nhập lại giữa lúc lưu phiếu, nhập phiên nháp của nhân viên và cả hai phạm vi duyệt, quyền ban hành, hồ sơ trước và sau thời điểm ban hành, chữ ký khóa hồ sơ, tệp Word và Excel. Dữ liệu kiểm thử được xóa cùng máy chủ tạm khi kết thúc.

```powershell
$env:QA_EXPERT='1'
try {
    python -X utf8 -Bu tests/online.py
} finally {
    Remove-Item Env:QA_EXPERT
}
```

## Vận hành hồ sơ đánh giá

- Lập phương án và đổi mã chính hoặc tham khảo khi nghề còn nháp. Ở trạng thái đã tính, có thể điều chỉnh nguồn rồi tính lại. Để thay đổi cơ cấu, chọn Phê duyệt → Trả về sửa. Nếu có người sửa trong lúc mở hộp thời gian, nguồn hoặc xóa dòng, giữ lại nội dung cần dùng và mở lại sau khi đối chiếu.
- Tại bước Kiểm tra, chọn Mở trên dòng lỗi hoặc mở danh sách chỉ tiêu thiếu của từng người để đi tới phiếu và nhóm tương ứng. Trên điện thoại, mở Tóm tắt phương án để xem các yếu tố đã chọn.
- Phép đo phản xạ và chú ý mới giữ nguyên trung bình và giây lẻ từ công cụ. Khi phiếu cũ hiện cảnh báo sai lệch, so lại các lượt đo và biên bản trước khi sửa. Không tự thay điểm của phiếu cũ. Với vi khí hậu lạnh từ −10 °C đến dưới 0 °C, cần đối chiếu chuyên môn vì cách ghi khoảng tại Phụ lục I chưa rõ.
- Khai báo thiết bị thật trong danh mục chung. Khi chọn Đạt hiệu chuẩn, nhập số máy, số giấy chứng nhận, ngày hiệu chuẩn và hạn. Khi sử dụng thiết bị trong danh mục, hệ thống kiểm tra từng ngày đo lúc lưu A hoặc hoàn tất B. Với số liệu nhập tay hoặc Excel, người phụ trách vẫn phải kiểm tra thiết bị và ghi căn cứ theo biên bản. Kiểm tra lại thiết bị đã lưu trước khi nâng cấp, nhất là những mã có nguồn gốc từ dữ liệu mẫu.
- Hồ sơ duyệt mới lưu thông tin đơn vị, tên và mã dự án khi duyệt. Báo cáo nghề dùng thông tin đã chốt và ngày ký duyệt. Báo cáo tổng hợp dự án phản ánh hiện trạng. Với hồ sơ duyệt trước bản nâng cấp, hệ thống giữ thông tin gần nhất trước lần sửa dự án tiếp theo và cảnh báo đối chiếu với bản gốc. Không thể tự khôi phục các thông tin đã bị thay đổi trước đó.

## Sao lưu đầy đủ và phục hồi MySQL

Dùng tài khoản quản trị máy chủ ở thư mục ứng dụng. Cần MySQL 8 và chương trình mysqldump. Nếu chưa có trong PATH, dùng tùy chọn đường dẫn như ví dụ Laragon.

```powershell
php artisan plld:backup --mysqldump="C:\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysqldump.exe"
```

Lệnh tạo tệp SQL trong `storage/app/private/mysql`. Có thể đặt `--directory` tới thư mục riêng bên ngoài vùng web. Tệp chứa dữ liệu cá nhân, ảnh, thông tin tài khoản và toàn bộ các bảng trong CSDL được cấu hình. Giới hạn quyền đọc, mã hóa bản lưu ở nơi khác và quản lý thời hạn lưu. Sao lưu riêng mã nguồn, APP_KEY và cấu hình máy chủ. Lệnh chạy theo yêu cầu, chưa tự cài lịch sao lưu. Gói triển khai không chứa tệp SQL này.

1. Tạo CSDL MySQL trống dành riêng cho phục hồi, chẳng hạn `plld_restore`, với utf8mb4. Chỉ dùng bản sao SQL đáng tin cậy và tài khoản chỉ có quyền trên CSDL trống đó. Dùng máy thử cô lập khi đối chiếu.
2. Mở `mysql -u restore_user -p plld_restore`. Trong trình khách MySQL, chạy `SOURCE C:/backup/plld-example.sql` với đường dẫn tệp thực. Kiểm tra lỗi trong quá trình nhập. Không nạp đè lên CSDL đang sử dụng.
3. Trỏ bản ứng dụng thử cùng phiên bản đến CSDL phục hồi, dùng APP_KEY tương ứng. Chạy `php artisan config:clear`, `php artisan migrate:status`, `php artisan plld:doctor`, đối chiếu số dự án, phiếu, ảnh, điểm đã duyệt và nhật ký. Thử tải ảnh và xuất báo cáo. Cô lập phiên đăng nhập cũ trước khi mở cho người dùng.
4. Nếu cần chuyển sang bản khôi phục, dừng ghi và sao lưu bản hiện tại trước khi đổi cấu hình kết nối. Giữ bản cũ để có thể quay lại.

## Triển khai gói ZIP trên hosting iNET

Chuẩn bị PHP 8.3 trở lên tương thích với `composer.lock` cho cả web và dòng lệnh, có `pdo_mysql`, `mbstring`, `intl`, `openssl`, `fileinfo`, `DOM/XML`, `ctype`, `curl` và `tokenizer`. Dùng MySQL 8 với InnoDB, `utf8mb4`, HTTPS và máy chủ chuyển tiếp header `Authorization`.

1. Hoàn tất hoặc xuất tạm các phiếu đang làm. Sao lưu toàn bộ MySQL và ứng dụng hiện hành ra ngoài thư mục web. Thử trước với bản sao CSDL. Dừng ghi trên bản cũ khi chuyển chính thức.
2. Giải nén ZIP ngoài thư mục công khai. Đặt thư mục `plld` ngang cấp `public_html`. Cho phép PHP ghi vào `plld/storage` và `plld/bootstrap/cache`. Giữ cả các tệp ẩn.
3. Trỏ Document Root của tên miền về `plld/public`. Nếu hosting bắt buộc dùng `public_html`, chép **nội dung** `plld/public` gồm cả `.htaccess` vào thư mục web sạch, thay `public_html/index.php` bằng bản `setup/index-public_html.php` trong ZIP. Giữ bản gốc trong `plld/public`. Không đặt thư mục dự án, ZIP hoặc `.env` trong thư mục công khai.
4. Trong thư mục `plld`, sao chép `.env.example` thành `.env` khi cài lần đầu. Đặt `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL` đúng địa chỉ HTTPS, điền thông tin MySQL. Giữ nguyên `APP_KEY` nếu đang nâng cấp một bản Laravel đã có khóa.
5. Chạy các lệnh sau trong thư mục `plld` (chỉ chạy `key:generate` khi chưa có khóa):

```sh
php artisan key:generate --force
php artisan package:discover
php artisan migrate --force
php artisan plld:doctor
```

6. Nếu cài mới chưa có tài khoản, chạy `php artisan plld:admin` và nhập mật khẩu riêng từ 12 đến 72 byte.
7. Kiểm tra `/up`, đăng nhập, đối chiếu số hồ sơ, thùng rác, dự án, phiếu, tài khoản và tải thử báo cáo. Đặt cron chạy `php artisan schedule:run` mỗi phút để dọn token hết hạn theo lịch.

## Đóng lại gói hosting từ mã nguồn

Chạy `composer quality`, `npm.cmd test`, `php artisan test tests/Release`, `composer audit --locked` và `npm.cmd audit`. Dùng `python tools/package.py` để tạo ZIP iNET và `npm.cmd run build:exe` để tạo EXE trong `release/<version>/` theo package.json. ZIP chỉ gồm thư viện production và không đóng gói bộ dữ liệu tham khảo, seeder hay bản sao CSDL. Khi triển khai qua Git, giữ thư mục gốc ngoài vùng web, chỉ công khai public và đồng bộ cả build, Filament, Livewire.

## Lịch sao lưu và diễn tập

Đặt `PLLD_BACKUP_DIRECTORY` ở thư mục riêng ngoài vùng web và `PLLD_MYSQLDUMP` là đường dẫn tuyệt đối tới mysqldump. Chạy thử `php artisan plld:backup`, kiểm tra quyền truy cập và dung lượng. Đặt `PLLD_BACKUP_ENABLED=true`, cập nhật cache cấu hình tương ứng với môi trường, kiểm tra `php artisan schedule:list`. Cron chạy `php artisan schedule:run` mỗi phút. Lịch tạo bản sao lúc 02 giờ Việt Nam, tránh chạy chồng và ghi log critical nếu lệnh thất bại. Mặc định lịch tắt. Phải giám sát cả trường hợp cron không chạy, chuyển bản sao sang kho mã hóa độc lập và áp dụng thời hạn lưu theo chính sách của đơn vị. Ứng dụng không tự xóa bản sao.

Trên Windows có MySQL 8, chạy `python tools/rehearse_mysql.py C:/laragon/bin/mysql/mysql-8.4.3-winx64/bin` từ mã nguồn để thử máy chủ tạm trên loopback, tạo dữ liệu giả, sao lưu, phục hồi sang CSDL thứ hai và đối chiếu checksum từng bảng. Lần thử này không thay thế diễn tập với bản sao được bảo vệ của hosting.
