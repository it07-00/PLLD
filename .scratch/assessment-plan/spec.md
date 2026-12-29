# Kế hoạch nâng cấp lựa chọn yếu tố và lập phương án đánh giá

**Đã hoàn thành đợt 1 và đợt 2 tại local** · PLLĐ-BC · Mốc khảo sát `ddf3251` trên `main`

Mục tiêu là lập phương án cho **một nghề tại một nơi đánh giá** trong một lần mở và một lần lưu. Người soát xét phải nhìn ra ngay yếu tố nào được tính điểm, số liệu nào dùng để tham khảo và phần nào còn thiếu.

## 1. Trải nghiệm đề xuất

Giữ vị trí **Khởi tạo → Phương án đánh giá**, giữ nguyên phần cỡ mẫu. Nút **Chọn chỉ tiêu** mở bảng chọn lớn. Với phương án đã có, nút **Chỉnh phương án** mở lại đúng các lựa chọn đã lưu.

| Vị trí | Nội dung và thao tác |
|---|---|
| Đầu bảng | Hiện tên nghề, nơi đánh giá. Tìm theo mã hoặc tên có dấu và không dấu. Lọc theo A, B, C hoặc Đã chọn. |
| Danh sách | Xếp theo nhóm, yếu tố rồi mã chỉ tiêu. Hiện tên và đơn vị. Mở chi tiết khi cần xem thang điểm, điều kiện áp dụng, yêu cầu minh chứng. |
| Chọn chỉ tiêu | Tích mã đầu tiên của một yếu tố để đặt làm chính. Mã tiếp theo cùng yếu tố có nhãn **Tham khảo**. Nút **Đặt làm chính** đổi vai trò rõ ràng. Không tự chọn theo điểm cao nhất. |
| Thanh cuối | Luôn hiện số yếu tố theo nhóm, số chỉ tiêu tham khảo, điều kiện còn thiếu, **Hủy** và **Lưu phương án**. Cho **Lưu nháp** khi chưa đủ yếu tố. |
| Sau khi lưu | Một hàng cho mỗi yếu tố. Mã chính nổi bật, mã tham khảo nằm bên dưới. Sửa giới hạn thời gian và căn cứ theo từng dòng như hiện tại. Thông báo toast khi máy chủ xác nhận. |

**Ví dụ kiểm tra cách đếm** với dữ liệu minh họa, không phải mẫu lựa chọn mặc định cho mọi nghề.

| Nhóm | Mã chính | Mã tham khảo | Số yếu tố được chọn |
|---|---|---|---:|
| A · Môi trường | 4 · Bụi, 5 · Tiếng ồn | — | 2 |
| B · Tâm sinh lý | 14.1 · Phản xạ thị giác, 15.2 · Trí nhớ | 14.2 · Phản xạ thính giác | 2 |
| C · Ecgônômi và tổ chức lao động | 22.2 · Thời gian mỗi ca, 23.1 · Nội dung công việc | — | 2 |

**7 chỉ tiêu đã chọn · 6 yếu tố · 1 tham khảo · Đủ 3 nhóm**. Dòng trạng thái này chỉ xác nhận cơ cấu phương án. Bước Kiểm tra vẫn đánh giá cỡ mẫu, phiếu, phép đo, thời gian và nguồn đại diện.

- Đổi bộ lọc hay từ khóa phải giữ nguyên lựa chọn. Khi bỏ mã chính đang có chỉ tiêu tham khảo, người dùng chọn mã thay thế hoặc xác nhận bỏ cả yếu tố.
- Khi đổi mã chính đã có nguồn, hiển thị những liên kết cần chọn lại trước khi lưu. Giữ các dòng không thay đổi, kể cả 0 phút. Không xóa phiếu, ảnh, bộ đo hoặc thời gian đã thu thập.
- Máy tính dùng bảng và danh sách đã chọn. Điện thoại dùng từng khối theo yếu tố, mở toàn màn hình và giữ nút lưu trong tầm tay. Hỗ trợ bàn phím, nhãn chữ rõ ràng, không chỉ dùng màu.

## 2. Quy tắc nghiệp vụ và dữ liệu

Theo [Thông tư 03/2025/TT-BLĐTBXH, phương pháp chấm điểm, bước 2 và 3](https://xaydungchinhsach.chinhphu.vn/thong-tu-03-2025-tt-bldtbxh-quy-dinh-tieu-chuan-phan-loai-lao-dong-theo-dieu-kien-lao-dong-119250218050942242.htm), phương án chấm điểm cần ít nhất 6 yếu tố khác nhau, có đủ A, B, C. Mỗi yếu tố có một chỉ tiêu chính. Những chỉ tiêu khác cùng yếu tố có thể bổ sung thông tin. Sáu là mức tối thiểu, không bắt buộc chia đều 2–2–2.

| Tình huống | Cách xử lý |
|---|---|
| Chọn 6 mã nhưng chỉ có 5 yếu tố, hoặc thiếu nhóm C | Cho lưu nháp, nêu cụ thể phần thiếu, chưa cho ra kết quả xếp loại. |
| Trùng mã, hai mã chính cùng yếu tố, mã tham khảo sai yếu tố, mã ngoài danh mục nghề | Chỉ ra dòng lỗi. Máy chủ từ chối toàn bộ lần lưu, không ghi một phần. |
| Nghề cũ chưa có danh sách tham khảo | Đọc như hiện tại, danh sách tham khảo rỗng. Không sửa hàng loạt dữ liệu cũ. |
| Dữ liệu cũ có nhiều mã chính cùng yếu tố trong một lần tính dở | Hiện xung đột và yêu cầu chọn lại. Không tự chuyển vai trò hoặc bỏ dữ liệu. |
| Hai người cùng sửa hoặc người khác đã lưu phiếu | Kiểm tra phiên bản nghề. Khi nhận 409, giữ phần đang chọn, báo thay đổi và cho đối chiếu trước khi gửi lại. |
| Quyền và trạng thái | Quản trị, quản lý dự án và người soát xét được lập phương án khi nghề ở trạng thái nháp. Giữ luồng tính, trả về sửa, xác nhận, duyệt và khóa hiện có. |
| Bổ sung chỉ tiêu tham khảo | Không tạo thêm dòng điểm, không thay mẫu số hay xếp loại. Các yêu cầu kiểm tra số liệu gốc vẫn áp dụng. |

## 3. Thứ tự triển khai sau khi duyệt

### Đợt 1 · Chọn nhiều, lưu một lần và dùng xuyên suốt hồ sơ

| Thứ tự | Việc thực hiện | Điểm kiểm tra |
|---|---|---|
| 1 | Viết kiểm thử mô tả dữ liệu cũ, đếm yếu tố, vai trò, lưu nhiều mã, xung đột, quyền và khóa. Dùng dữ liệu thử riêng. | Có tình huống lỗi tái hiện được trước khi sửa. |
| 2 | Dùng lại `savePlan` và dữ liệu JSON của nghề. Mỗi dòng `plan` giữ mã chính ở `code`, bổ sung danh sách mã `supplementaryCodes` cùng yếu tố. Giữ nguyên `reference` vì trường đó là căn cứ thời gian. | Một lần ghi, một lần tăng phiên bản và một bản ghi nhật ký. Dự kiến không cần thêm bảng hoặc cột. |
| 3 | Làm bảng chọn dùng chung web và desktop. Dùng danh mục đã lưu theo nghề, mặc định 19 mã A, 20 mã B và 15 mã C. Giữ thứ tự cũ khi cập nhật, chỉ bổ sung dòng mới. | Có thể chọn cả phương án, đổi nhóm, xem lại và lưu trong một lần. Hủy không ghi dữ liệu. |
| 4 | Đồng bộ bước Phân loại với phương án. Chỉnh nguồn đại diện giữ nguyên mã tham khảo. Dùng cùng quy tắc khi lưu, tính lại, ký, trả về và tạo phiên bản mới. | Chỉ mã chính tham gia tính điểm. Kết quả cũ và nghề đã duyệt được bảo toàn. |
| 5 | Đánh dấu **Chính** và **Tham khảo** khi nhập A, B, C. Ưu tiên mục trong phương án, có bộ lọc **Tất cả** và lối mở ngay các mục còn thiếu. Hỗ trợ cả màn hình Việc của tôi và phiếu hiện trường. | Không che lỗi khi hoàn tất phiếu. Không tự đánh dấu mục ngoài phương án là không áp dụng. |
| 6 | Tách danh sách tham khảo trong báo cáo lựa chọn yếu tố, phụ lục kết quả và báo cáo phân loại. Giữ bảng điểm Phụ lục II cho các mã chính. Rà lại nhật ký và số lượng yếu tố ở danh sách nghề. | Mở lại Word, Excel, PDF và đối chiếu với màn hình. Không xuất mã phiếu giả khi chưa chọn người đại diện. |
| 7 | Chạy kiểm thử hồi quy, cập nhật hướng dẫn và build cả hai giao diện. | Bàn giao kết quả local, các giới hạn và hướng dẫn phát hành cùng phiên bản. |

**Các chỗ cần xử lý đồng thời trong mã nguồn**

- [Results.jsx](../../src/occupation/Results.jsx) hiện thêm từng mã và gửi cả danh sách. Bước Phân loại cũng tự tạo lại từng dòng, dễ làm rơi trường mới khi sửa nguồn. Dùng chung quy tắc chọn và cập nhật dòng ở hai màn hình.
- [ProjectService.php](../../app/Domain/Occupation/ProjectService.php) có nhiều đường ghi lại kết quả nghề. Giữ danh sách tham khảo qua các thao tác lưu phiếu, tính lại, xác nhận, trả về, duyệt, `clone` và `forkJob`. Khi đồng bộ danh mục bằng `applyRules`, cảnh báo nếu có nguy cơ mất phương án và yêu cầu đối chiếu mã bị thay đổi.
- [engine.php](../../app/Domain/Occupation/engine.php) đang kiểm tra toàn bộ B/C. Giữ nguyên cách tính và tiêu chuẩn hoàn tất. [Survey.jsx](../../src/occupation/Survey.jsx) và [Inputs.jsx](../../src/occupation/Inputs.jsx) ưu tiên hiển thị theo phương án. Đường `task` hiện loại bỏ kết quả nghề nên chỉ gửi thêm danh sách mã và vai trò cần cho [FieldTask.jsx](../../src/occupation/FieldTask.jsx).
- [reports.js](../../src/occupation/reports.js) dùng chung cho ba định dạng. Tách phần nguồn tham khảo khỏi các dòng tổng hợp điểm. [OccRepository.php](../../app/Domain/Occupation/OccRepository.php) tiếp tục đếm mỗi yếu tố một lần.
- Desktop cũ có thể gửi lại phương án thiếu trường mới. Máy chủ phải giữ phần tham khảo nếu mã chính không đổi, phân biệt thiếu trường với chủ động xóa và chặn thay đổi có thể làm mất dữ liệu âm thầm.

### Đợt 2 · Sao chép phương án giữa các nghề trong cùng dự án

**Lấy phương án từ nghề khác** trong cùng dự án cho phép xem trước mã hợp lệ, mã trùng, khác phiên bản và mã thiếu. Chỉ thêm yếu tố được xác nhận. Không ghi đè phương án đích, không mang theo người đại diện, phiếu, ảnh, số đo, chữ ký hoặc điểm cũ.

## 4. Điều kiện nghiệm thu đợt 1

- **Đếm đúng** — 14.1 chính và 14.2 tham khảo chỉ tạo một yếu tố. Đổi vai trò phải yêu cầu soát lại nguồn. Kiểm thử cả 5, 6, 7 yếu tố và trường hợp thiếu nhóm.
- **Điểm đúng** — So sánh cùng một bộ số liệu với và không có mã tham khảo. Tổng điểm, số yếu tố, trung bình và xếp loại phải trùng nhau. Kiểm tra lại 54 mã chuẩn, bao gồm xử lý mục 1.2 là điều chỉnh nhiệt độ.
- **Không mất dữ liệu** — Sửa một dòng không làm mất thời lượng 0, căn cứ và nguồn của dòng khác. Đóng, hủy, mạng lỗi, nhấn lưu hai lần, xung đột phiên bản, mở lại và dùng desktop cũ đều có ca kiểm thử.
- **Đúng quyền và vòng đời** — Đối chiếu web Livewire và desktop qua API. Kiểm tra nháp, tính, trả sửa, xác nhận, phê duyệt, nhân bản và khóa hồ sơ. Không thay đổi hồ sơ đã phê duyệt.
- **Dùng được tại hiện trường** — Thử màn hình 390, 820 và 1440 px. Chọn nhiều mã qua ba nhóm, lưu một lần, mở lại đúng nghề và đúng phiếu. Xác minh bộ lọc không che việc cần làm khi hoàn tất B/C.
- **Báo cáo và chất lượng** — Kiểm tra 10 mẫu × 3 định dạng trên web và desktop HTML với MySQL tạm. Chạy `composer test:domain`, `composer quality`, `npm.cmd test`, `npm.cmd run build` và luồng trình duyệt trong `tests/online.py`. Giữ cache cấu hình local ở trạng thái đã xóa.

**Phạm vi duyệt đợt 1** gồm sửa mã, tài liệu, kiểm thử và build local. Việc phát hành lên hosting và đóng gói bộ cài Electron là quyết định riêng. Kế hoạch này dựa trên mã nguồn và tài liệu dự án, chưa kiểm tra dữ liệu sản xuất.

## 5. Kết quả nghiệm thu đợt 1 tại local

- `composer test:domain` kiểm tra đủ 54 mã. `composer quality` đạt Pint, PHPStan và 35 bài kiểm thử Laravel với 374 lượt xác nhận. `npm.cmd test` đạt 58 bài. `npm.cmd run build` hoàn tất cho web và desktop HTML.
- `tests/online.py` với `QA_BROWSER=1`, `QA_WORKFLOW=1`, `QA_DESKTOP=1` chạy trên Chrome và MySQL tạm. Đã thử cả 3 độ rộng, lưu nháp, hủy, gửi hai lần, mất mạng, xung đột phiên bản, đổi vai trò và mở lại nguồn có thời lượng 0 phút. Đã đọc lại 10 mẫu × 3 định dạng trên từng giao diện.

## 6. Phạm vi đợt 2 đã duyệt

- Bắt đầu từ `1983845`. Người có quyền lập phương án chọn nghề nguồn trong cùng dự án. Nghề đích phải là nháp. Nghề đã duyệt có thể làm nguồn.
- So sánh từng yếu tố theo hai danh mục đã lưu, gồm mã chính và mã tham khảo. Giữ giới hạn và căn cứ thời gian như khi sao chép cấu trúc dự án. Từ chối cả lần ghi nếu một dòng đã chọn không còn hợp lệ.
- Kiểm tra API và Livewire cho quyền, phạm vi dự án, hai phiên bản nghề và nhật ký. Kiểm tra trình duyệt trên web và desktop HTML cho chọn, hủy, thêm, mở lại và bảo toàn dữ liệu.

## 7. Kết quả nghiệm thu đợt 2 tại local

- `composer test:domain` giữ đủ 54 chỉ tiêu và kiểm tra dữ liệu cũ, mã thiếu, quy tắc khác nội dung. `composer quality` đạt Pint, PHPStan, 39 bài kiểm thử Laravel với 447 lượt xác nhận. `npm.cmd test` đạt 58 bài. `npm.cmd run build` hoàn tất cho cả hai giao diện.
- Chrome và MySQL tạm đã kiểm tra việc lấy từ nghề đã duyệt, quyền theo vai trò, chọn một phần, hủy, đổi nguồn, cập nhật đồng thời và bấm thêm hai lần. Khi có 5 yếu tố trùng trên 6 yếu tố nguồn, chỉ một yếu tố mới được thêm. Nghề đích tăng từ 6 lên 7 yếu tố và giữ nguyên thời lượng 0 phút, chỉ tiêu tham khảo cùng căn cứ được người khác vừa sửa.
- Đã kiểm tra lại 10 mẫu báo cáo ở 3 định dạng trên cả web và desktop HTML. Chưa phát hành lên hosting hoặc đóng gói bộ cài Electron.
