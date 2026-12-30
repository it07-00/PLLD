# Phân loại điều kiện lao động · thiết kế trước triển khai

## Hiện trạng và phạm vi
Dự án đã chuyển sang Laravel 13, Livewire 4 và Filament 5. Laravel Vite nạp giao diện React 18 từ Blade, Electron vẫn dùng bản Vite một tệp. Tái sử dụng App, Sidebar, Topbar, phiên Laravel cho web, Sanctum cho Electron, plld_users, ExcelJS, cơ chế kiểm thử MySQL tách biệt. plld_records chứa bài kiểm tra cá nhân. ranking.js xếp hạng tuyệt đối, không đủ dữ liệu về nghề và phơi nhiễm. PLLĐ.xlsx là mẫu phản xạ 10 lần. Giữ độc lập chức năng cũ. Bổ sung phân hệ dự án theo phương pháp chấm điểm khoản 1 Điều 4, Phụ lục I, II của [TT 03/2025/TT-BLĐTBXH](https://congbao.chinhphu.vn/van-ban/thong-tu-so-03-2025-tt-bldtbxh-44170.htm). Trường hợp khoản 2 chuyển xử lý theo thẩm quyền, không phát hành loại qua luồng điểm.

## Luồng
```mermaid
flowchart TD
P[Dự án và phân quyền] --> J[Nơi đánh giá, nghề và quy mô mẫu]
J --> W[Danh sách, ca và phiếu từng người]
J --> A[Đo A tại vị trí]
W --> B[Khảo sát B và C, lưu nháp và hoàn tất]
W --> T[Phân bổ thời gian]
A --> T
B --> K[Kiểm tra dữ liệu]
T --> K
K --> R[Chọn yếu tố và nguồn đại diện]
R --> X[Tính và ghi vết]
X --> D[Soát xét và xác nhận]
D --> L[Phê duyệt và khóa]
L --> E[Báo cáo theo nơi và nghề]
```
## Schema và ERD
```mermaid
erDiagram
 plld_users ||--o{ members : quyen
 projects ||--o{ members : phan_cong
 projects ||--o{ jobs : nha_may_bo_phan_nghe
 jobs ||--o{ positions : vi_tri
 jobs ||--o{ workers : mau
 workers ||--|| surveys : ca
 positions ||--o{ measures : do_A
 workers ||--o{ exposures : phut
 positions ||--o{ exposures : phan_bo
 surveys ||--o{ photos : minh_chung
 jobs ||--o{ audit : phien_ban_tinh_diem
 projects ||--o{ audit : thay_doi
```
Mỗi dự án gắn doanh nghiệp và danh mục phiên bản. Khóa nghề theo dự án, nhà máy, bộ phận, nghề, địa điểm. Vị trí có thể nhiều trong cùng ca. Mã người duy nhất theo dự án. Ca gắn phiếu và lần đo, liên kết qua phân bổ theo vị trí, ca và căn cứ áp dụng. Các trường động trong JSON, khóa ngoại và giao dịch InnoDB bảo vệ liên kết. Lịch sử bất biến và phục hồi phiên bản phiếu thành nháp mới.

## API và phân quyền
Trên web, Livewire gọi dịch vụ dự án bằng phiên Laravel. Trên Electron, POST /api/v1/occupation gửi JSON gồm op, project, job, revision tùy thao tác. Danh sách dự án, tạo dự án, cấu hình quy tắc, thành viên, tạo nghề, nhập người và đo theo lô, phiếu, ảnh, tiếp xúc, kiểm tra, tính, xác nhận, trả về sửa, duyệt, nhật ký và báo cáo. 401 hết phiên, 403 sai quyền, 409 xung đột hoặc khóa, 422 sai nghiệp vụ. Không tin điểm hoặc quyền từ trình duyệt. Quản trị toàn hệ thống, quản lý phụ trách dự án và mẫu, khảo sát viên ghi B/C, kỹ thuật viên ghi A và thời gian, soát xét chọn và xác nhận, phê duyệt khóa, người xem chỉ đọc trong dự án.

## Biểu mẫu và tính toán
Mỗi mã có nhóm, yếu tố, tên, đơn vị, phương pháp, phiên bản, kiểu, miền, điều kiện, thang 6 cột hoặc đáp án, căn cứ, ghi chú, ảnh. Công thức nằm trong danh sách cho phép, không chạy mã do người dùng nhập. Trống, chưa đánh giá, không áp dụng có lý do, sai, 0, có giá trị, đã xác nhận tách biệt. Tách PHP đọc dữ liệu, kiểm tra, quy tắc chấm và tính nghề. Một nguồn đại diện được chỉ định, giải trình theo yếu tố, đối chiếu với các phiếu, không bình quân người. Thu thập ba thời điểm, nhóm B cùng ca. Không nội suy khoảng trống hoặc tự chọn khi chồng lấn. Phương pháp trọng số chỉ dùng với số đo tuyến tính có căn cứ chuyên môn do đơn vị cung cấp. So sánh trước khi làm tròn.
 
## Giai đoạn và rủi ro
1. Schema, danh mục và kiểm thử biên độc lập. Đối chiếu khoảng mơ hồ với văn bản gốc.
2. API, quyền theo dự án, nhập Excel nguyên lô, khóa phiên bản theo phiếu và nghề, nhật ký, chống ghi đè kết quả đã duyệt.
3. React responsive, tìm lọc và phân trang, ảnh tải riêng, lưu nháp nối tiếp, giữ thay đổi trong bộ nhớ và thử lại khi lỗi mạng. Cảnh báo đóng trang. Không đồng bộ kho local.
4. Báo cáo, truy vết, kiểm thử tích hợp, hồi quy chức năng cũ và đóng gói iNET.

## Ca kiểm chứng dự kiến
- N=100, e=20% cần 20 mẫu. N=1000 từ chối e=20%. Cỡ mẫu nguyên đủ phủ N/(1+Ne²).
- 250→300 ms tăng 20%, 2 điểm. Giảm nhớ 45% được 5 điểm. Đầu ca 0 chặn chia. Giá trị 0 khác rỗng.
- 14.1 và 14.2 không cùng là chính. 5 yếu tố hoặc thiếu nhóm đều chặn. 6 và 7 yếu tố hợp lệ khi đủ nhóm.
- 119/480 phút ồn trừ 1, 120 không trừ. Kiểm tra tương tự ngưỡng 50% và thời gian cho phép. Không trừ lặp. Kiểm tra sát 1,01, 2,22, 3,37, 4,56, 5,32.
- Trùng mã khác hoa thường, ca lệch, đo chưa gắn, thiếu thời điểm, tổng phút lệch, sai phiên bản, sửa sau duyệt, truy cập chéo dự án, mất phản hồi, khôi phục nháp, lọc dashboard và đọc lại báo cáo.

## Đối chiếu thiết kế với bản triển khai
Bảng dùng tiền tố `occ_`. Mỗi hàng `jobs` là một nghề tại một nơi, kèm nhà máy và bộ phận. `workers` là danh sách cần khảo sát, gồm mã, họ tên, ca và phút. Mỗi người có một phiếu, mỗi vị trí có một tổng thời gian trong ca. Khóa ngoại ghép theo dự án và nghề ngăn liên kết chéo. Các phiên bản tính, ký và trả về được lưu trong `audit`, kết quả hiện hành trong `jobs.result`. Mỗi phiên bản quy tắc tách khỏi dữ liệu thử nghiệm. Ảnh nén JPEG có mã riêng trong `photos`, chỉ lấy sau khi xác thực và kiểm tra quyền dự án.

### Hợp đồng API
Ứng dụng desktop gọi POST JSON tới `/api/v1/occupation` bằng phiên Bearer hiện hành. Các mã định danh phải thuộc đúng dự án. Mỗi lệnh ghi kiểm tra quyền ở máy chủ, chạy trong giao dịch và ghi người thực hiện cùng giờ UTC. Giao diện hiển thị ngày giờ theo trình duyệt. Thời điểm đo nhập theo giờ tại nơi làm việc.

| Phạm vi | Lệnh op | Dữ liệu và quyền |
|---|---|---|
| Danh sách | list, home | list theo phiên, home theo project |
| Khởi tạo | create | company, name, agency do quản trị viên nhập |
| Dự án | member, job, rule | project, revision của dự án. Quản lý phân công và tạo nghề. Quản trị viên cấp quyền quản lý và sửa quy tắc |
| Phiên bản | applyRules | project, job, revision và projectRevision. Quản trị viên áp dụng trước khi nhập người hoặc đo |
| Dữ liệu nghề | open, workers, editWorker, removeWorker, editJob | project, job. Lệnh ghi dùng revision của nghề. Quản lý nhập rows, sửa mẫu, sửa hoặc gỡ người chưa có dữ liệu |
| Khảo sát | survey, save, recover, history | worker trong job. Khảo sát viên ghi form, done và revision riêng của phiếu. Khôi phục theo id nhật ký |
| Minh chứng | upload, photo | worker, code và ảnh JPEG base64 khi ghi. Đọc theo worker và id ảnh |
| Đo và phân bổ | measures, deleteMeasure, exposure | kỹ thuật viên nhập rows theo nghề. exposure thay danh sách vị trí của worker. Xóa bộ đo theo id |
| Phương án | savePlan, applyRules | Lưu toàn bộ plan cùng revision của nghề nháp. Đồng bộ danh mục cần thêm projectRevision và reviewedCodes nếu quy tắc đã chọn thay đổi |
| Sao chép phương án | previewPlanCopy, copyPlan | job và revision của nghề đích, sourceJob trong cùng project. Khi ghi cần thêm sourceRevision và codes từ bản xem trước |
| Phân loại | calculate, confirm, return, approve | plan chứa mã, người, nguồn, phút, căn cứ. Máy chủ tính lại trước mỗi lần ký. Xác nhận và duyệt cần verified cùng note |
| Truy xuất | audit, detail, report, reportPage | nhật ký theo project, before hoặc id. Báo cáo theo job và revision, lấy phiếu chi tiết theo after, 50 người mỗi trang |

### Cấu trúc phương án

- `savePlan` và `calculate` nhận `planVersion: 2`. Một dòng trong `plan` tương ứng một yếu tố, ví dụ `{"code":"14.1","supplementaryCodes":["14.2"],"minutes":0}`. `reference` vẫn là căn cứ giới hạn thời gian. Giữ số 0 khác giá trị trống.
- Dùng danh mục của nghề để kiểm tra mã chính và các mã cùng yếu tố. Trùng, sai yếu tố hay thiếu mã trong danh mục trả 422 cho cả lần ghi. Lưu nháp thành công tăng một phiên bản nghề và ghi một nhật ký. Khi bản lưu đã thay đổi, trả 409 để đối chiếu.
- Dòng cũ thiếu `supplementaryCodes` được đọc như danh sách rỗng. Khi ghi lại cùng mã chính, bỏ qua trường này sẽ giữ danh sách đã lưu, gửi `[]` sẽ xóa danh sách. Máy khách cũ chưa hỗ trợ phiên bản 2 không được gỡ mã chính đang có tham khảo.
- `task` chỉ nhận mã chính và danh sách tham khảo từ phương án. `clone` và `forkJob` giữ cấu trúc, giới hạn và căn cứ thời gian, bỏ liên kết nguồn đại diện, phút tiếp xúc và kết quả cũ. Báo cáo 5, 9, 10 tách danh sách tham khảo. Bảng điểm Phụ lục II chỉ dùng các dòng chính.

### Sao chép có chọn lọc

- `previewPlanCopy` trả phiên bản nguồn và các dòng cấu trúc đã đối chiếu với danh mục riêng của mỗi nghề. `ready` là có thể thêm, `duplicate` là trùng yếu tố, `missing` là thiếu mã, `changed` là khác quy tắc hoặc phiên bản và `ambiguous` là dữ liệu nguồn cần rà soát. Xem trước không ghi dữ liệu.
- `copyPlan` nhận danh sách mã chính dạng chuỗi, ví dụ `["4", "14.1"]`. Máy chủ khóa và đọc lại dữ liệu trong giao dịch, kiểm tra cả hai phiên bản, quyền lập phương án, trạng thái nháp ở đích và tính tương thích của từng mã. Nếu danh sách rỗng, có mã sai, lặp hoặc bị chặn, toàn bộ lần ghi bị từ chối. Khi phiên bản thay đổi, trả 409 để đối chiếu lại.
- Máy chủ tự dựng các dòng mới theo thứ tự ở nguồn, chỉ giữ `code`, `supplementaryCodes`, `limit` và `reference`. Các dòng cũ của đích giữ nguyên. Chỉ nghề đích tăng phiên bản một lần. Nhật ký `copyPlan` lưu `sourceJob`, `sourceRevision` và `added`. Không cần thay đổi cấu trúc bảng.

### Đối chiếu quy tắc
- Bảng gốc từ văn bản Word Công báo 347 + 348. Mục 1.1.1 có ba dòng được gắn hậu tố a, b, c. Mục 1.2 là điều chỉnh của nhiệt độ. 19 mã A, 20 mã B và 15 mã C thuộc 23 yếu tố. Các mã 12.1, 14.3 và 14.4 cần ghi nguồn số liệu nhóm. Chỉ tiêu 18 có lựa chọn ngành. Các điều kiện nghiệp vụ cần chuyên môn đánh giá được trình bày trong danh mục và yêu cầu xác minh khi ký.
- Mức điểm của một giá trị phải khớp đúng một cột. 14.1, 14.2 và 17.3 dùng phần trăm tăng, 13 và 15.2 dùng phần trăm giảm, 12.2 và 12.3 dùng hiệu số. Mẫu số bằng 0 không được tính. Không tự chuyển các ô trống thành 0. Hệ số thời gian được ghi riêng theo phút và ngưỡng. Nếu có thời gian cho phép, dùng một nửa thời gian đó thay cho ngưỡng theo ca và ghi nguồn quy định. Không trừ lặp.
- Giá trị đại diện của bộ đo A do kỹ thuật viên chọn có căn cứ trong ba thời điểm. Người soát xét chọn một nguồn được giải trình cho mỗi yếu tố. Bình quân gia quyền là tổng các tích giá trị và phút chia tổng phút được chọn, chỉ bật bằng quy tắc có tài liệu phương pháp cho đại lượng phù hợp. Đơn vị chịu trách nhiệm xác minh hiệu chuẩn, tính đại diện và cơ sở chuyên môn của các quy tắc tự khai báo.
- Dữ liệu mới làm mất hiệu lực kết quả tính trước đó. Trả về giữ lựa chọn để sửa. Trạng thái đã phê duyệt chặn mọi đường ghi nghiệp vụ của nghề, kể cả quản trị viên. Việc chuyển vai trò và thay danh mục dự án không sửa bản đã chốt.

### Kiểm chứng
- `tests/occupation.php` bao phủ từng mã định lượng và đáp án, mức giao nhau, biên phân loại, cỡ mẫu, điều chỉnh theo ca, thời gian quy định, độ ẩm, trường hợp trống và 0.
- `tests/occupation.py` dùng trong `tests/online.py` với MySQL riêng. Bao phủ vai trò, truy cập ngoài dự án, nhập nguyên lô, khóa phiên bản, trả hồ sơ, tính với 5, 6, 7 yếu tố, thiếu nhóm, duyệt và khóa, 1.500 người trong một nghề. Chrome kiểm tra biểu mẫu ở ba kích thước, Excel, kết nối gián đoạn, ảnh, tải và đọc lại 30 tệp.
- Kiểm thử PHP và Python nằm trong tests. Kiểm thử JavaScript nằm trong src/utils và src/store với đuôi .test.mjs. Laravel quản lý cấu trúc bằng migration, chỉ public được phục vụ qua web. Không dùng cơ sở dữ liệu vận hành trong kiểm thử.
