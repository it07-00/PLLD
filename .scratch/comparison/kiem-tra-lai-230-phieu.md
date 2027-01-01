# PLLĐ-BC • Kiểm tra lại sau sửa đổi

Mốc so sánh là bản làm việc trên ea81797. Đã chạy lại các seeder trên SQLite trong bộ nhớ. Báo cáo này thay thế các con số ở bảng đối chiếu cũ. Không kiểm tra máy chủ, dữ liệu MySQL đã nhập từ trước, chứng chỉ thiết bị hoặc biên bản đo gốc.

| Báo cáo | Phiếu | Đã tính | Khớp điểm từng dòng (*) | Khớp tổng, số yếu tố và loại | Lệch loại | Chờ chuyên môn | Trùng yếu tố |
|---|---:|---:|---:|---:|---:|---:|---:|
| Thermtrol | 179 | 159 | 154 | 155 | 2 | 8 | 12 |
| Kim Thành | 51 | 48 | 48 | 48 | 0 | 2 | 1 |

Điểm được so theo thứ tự dòng có dấu (*) trong Word, gồm điểm gốc, điểm trừ, điểm cuối. Chưa có kết quả phân loại cho 23 phiếu nháp. Tổng và loại trùng nhau không chứng minh dữ liệu gốc đúng. Không dùng bản nhập tham chiếu để suy ra quy mô lao động thực tế.

## Lỗi còn lại và cách kiểm tra

| Mức | Hiện tượng | Cách kiểm tra hoặc tiêu chí cần đạt |
|---|---|---|
| P1 | Không lưu được số đo tổng hợp | Đổi riêng căn cứ ở phiếu 1 của mỗi dự án. ProjectService.php dòng 963 đọc times[0] khi mảng rỗng. Thêm một mốc thì lưu được nhưng mất sourceMode, surveyDates và báo thiếu ba thời điểm khi mở lại. Nhánh thêm mới ở dòng 1007 cũng truy cập times[0]. Cần lưu và đọc lại đúng một giá trị mà không tạo giờ giả. |
| P1 | Không sao chép được dự án | Thao tác clone dừng ở Thermtrol 62 và Kim Thành 39. Hai seeder cho phép mã chính tự tham khảo chính nó. Tách dữ liệu xung đột của Word khỏi phương án làm việc, giữ trạng thái cần chọn lại, không tự quyết định chỉ tiêu. |
| P1 | Thiếu kiểm tra nguồn B/C | Với phiếu 2, giữ sourceMode=summary, bỏ surveyDates, để times trống vẫn lưu hoàn tất. Cần xác nhận nguồn tổng hợp ở máy chủ, giữ yêu cầu ba thời điểm khi khảo sát trực tiếp. |
| P1 | Màn hình đối chiếu không so với Word | Kết quả projectQuality chỉ chứa điểm phần mềm. Cần đối chiếu từng mã với điểm nguồn, kể cả phiếu 162 có tổng khớp và hai sai khác bù trừ. |
| P2 | Sai nguồn trong kết quả | 921 dòng B/C Thermtrol và 247 dòng Kim Thành trả về field dù phiếu là summary. Giờ kỹ thuật 00:00:xx của số đo A còn hiện ở Results.jsx dòng 707. Không coi đây là thời gian đo thật. |
| P2 | Sai thông tin căn cứ | 144 dòng Thermtrol ghi trung bình theo vị trí nhưng dữ liệu nhập mô tả trung bình ba thời điểm. Các giá trị của 779 dòng đo A Thermtrol và 162 dòng Kim Thành khớp Word. |
| P2 | Danh sách chặn phát hành không thống nhất | ProjectQuality.php dòng 127 chặn cả hồ sơ chưa duyệt. QualityAudit.jsx dòng 51 bỏ các hồ sơ chưa duyệt nếu không có lỗi tính. Đề xuất phân biệt đạt kiểm tra số liệu và đã đủ điều kiện phát hành. |
| P2 | Thiếu lý do chờ duyệt | Khi đã có quyết định riêng nhưng quy tắc chung đang trình duyệt, engine.php dòng 375 vẫn chặn. ProjectQuality.php dòng 98, 147 bỏ lý do này. |
| P2 | Dữ liệu đã nhập trước đây | Hai seeder bỏ qua dự án trùng tên và công ty. Bản sửa không tự áp dụng cho dữ liệu cũ. Cần rà lại trên bản sao trước khi cập nhật và giữ nguyên hồ sơ đã duyệt. |

## Điểm cần xác minh thêm

- Thermtrol 61 ghi 254.452 ms ở phản xạ thính giác, JSON lưu 254452 ms. Dấu chấm có nhiều cách đọc, cần biên bản gốc. Dòng này không có dấu (*).
- Thermtrol 127 tăng từ 264,8 lên 294,6 ms, tức 11,25% thay vì 10,69%. Không đổi điểm.
- Thermtrol 179 tăng từ 349,2 lên 463,8 ms, tức 32,82% thay vì 9,79%. Dòng này làm thay đổi tổng điểm.
- Tài liệu docs/doi-chieu-bao-cao-abc.md dòng 22 còn mô tả làm tròn nhịp tim trong khi bản đang chạy yêu cầu duyệt các giá trị giữa hai mức.
- Mỗi lần tải projectQuality trên Thermtrol phát sinh 719 truy vấn trong lần thử SQLite. Nên tải theo lô và tránh tính lại toàn bộ khi xuất báo cáo.

## Phương pháp

Đọc trực tiếp hai tệp Word trong Tài liệu tham khảo. Chạy lại phép cộng theo tests/reference_reports.py và đối chiếu với phản hồi thực tế của projectQuality sau khi nạp dữ liệu mới. Các mã chỉ tiêu trong bảng lấy theo phương án phần mềm. Dấu mũi tên đi từ điểm trong Word sang điểm phần mềm. Mọi thay đổi lúc thử lưu và sao chép diễn ra trên cơ sở dữ liệu tạm sau khi ghi nhận kết quả đối chiếu.

## Thermtrol

| Phiếu | Word | Phần mềm | Đối chiếu |
|---:|---|---|---|
|1|19/6 • III|19/6 • III|Khớp điểm|
|2|20/6 • III|20/6 • III|Khớp điểm|
|3|18/6 • III|18/6 • III|Khớp điểm|
|4|19/6 • III|19/6 • III|Khớp điểm|
|5|18/6 • III|18/6 • III|Khớp điểm|
|6|19/6 • III|19/6 • III|Khớp điểm|
|7|19/6 • III|19/6 • III|Khớp điểm|
|8|20/6 • III|20/6 • III|Khớp điểm|
|9|20/6 • III|20/6 • III|Khớp điểm|
|10|20/6 • III|20/6 • III|Khớp điểm|
|11|14/6 • III|14/6 • III|Khớp điểm|
|12|20/6 • III|20/6 • III|Khớp điểm|
|13|19/6 • III|19/6 • III|Khớp điểm|
|14|19/6 • III|19/6 • III|Khớp điểm|
|15|19/6 • III|19/6 • III|Khớp điểm|
|16|17/6 • III|17/6 • III|Khớp điểm|
|17|20/6 • III|20/6 • III|Khớp điểm|
|18|19/6 • III|19/6 • III|Khớp điểm|
|19|16/6 • III|16/6 • III|Khớp điểm|
|20|20/6 • III|20/6 • III|Khớp điểm|
|21|20/6 • III|20/6 • III|Khớp điểm|
|22|15/6 • III|15/6 • III|Khớp điểm|
|23|19/6 • III|19/6 • III|Khớp điểm|
|24|18/6 • III|18/6 • III|Khớp điểm|
|25|20/6 • III|20/6 • III|Khớp điểm|
|26|14/6 • III|14/6 • III|Khớp điểm|
|27|19/6 • III|19/6 • III|Khớp điểm|
|28|17/6 • III|17/6 • III|Khớp điểm|
|29|17/6 • III|17/6 • III|Khớp điểm|
|30|17/6 • III|17/6 • III|Khớp điểm|
|31|18/6 • III|18/6 • III|Khớp điểm|
|32|19/6 • III|Nháp|Chờ chuyên môn • 12.1 = 85,5|
|33|15/6 • III|15/6 • III|Khớp điểm|
|34|23/7 • III|23/7 • III|Khớp điểm|
|35|21/7 • III|21/7 • III|Khớp điểm|
|36|17/7 • III|17/7 • III|Khớp điểm|
|37|15/6 • III|15/6 • III|Khớp điểm|
|38|16/6 • III|16/6 • III|Khớp điểm|
|39|17/7 • III|17/7 • III|Khớp điểm|
|40|15/6 • III|15/6 • III|Khớp điểm|
|41|19/6 • III|19/6 • III|Khớp điểm|
|42|19/6 • III|19/6 • III|Khớp điểm|
|43|17/6 • III|17/6 • III|Khớp điểm|
|44|21/7 • III|21/7 • III|Khớp điểm|
|45|19/6 • III|19/6 • III|Khớp điểm|
|46|16/6 • III|16/6 • III|Khớp điểm|
|47|17/6 • III|17/6 • III|Khớp điểm|
|48|17/6 • III|17/6 • III|Khớp điểm|
|49|20/7 • III|20/7 • III|Khớp điểm|
|50|17/6 • III|17/6 • III|Khớp điểm|
|51|20/7 • III|20/7 • III|Khớp điểm|
|52|20/7 • III|20/7 • III|Khớp điểm|
|53|23/7 • III|23/7 • III|Khớp điểm|
|54|19/6 • III|19/6 • III|Khớp điểm|
|55|20/7 • III|20/7 • III|Khớp điểm|
|56|18/6 • III|18/6 • III|Khớp điểm|
|57|20/6 • III|20/6 • III|Khớp điểm|
|58|20/6 • III|Nháp|Chờ chuyên môn • 12.1 = 80,5|
|59|20/6 • III|20/6 • III|Khớp điểm|
|60|19/6 • III|19/6 • III|Khớp điểm|
|61|16/6 • III|16/6 • III|Khớp điểm • Kiểm tra số liệu gốc|
|62|14/6 • III|Nháp|Trùng yếu tố • 23.1, 23.2|
|63|23/7 • III|23/7 • III|Khớp điểm|
|64|23/7 • III|23/7 • III|Khớp điểm|
|65|23/7 • III|23/7 • III|Khớp điểm|
|66|23/7 • III|23/7 • III|Khớp điểm|
|67|14/6 • III|14/6 • III|Khớp điểm|
|68|21/7 • III|21/7 • III|Khớp điểm|
|69|23/7 • III|Nháp|Chờ chuyên môn • 12.1 = 90,5|
|70|23/7 • III|23/7 • III|Khớp điểm|
|71|23/7 • III|Nháp|Trùng yếu tố • 15.1, 15.2|
|72|16/6 • III|16/6 • III|Khớp điểm|
|73|23/7 • III|23/7 • III|Khớp điểm|
|74|18/7 • III|18/7 • III|Khớp điểm|
|75|20/6 • III|20/6 • III|Khớp điểm|
|76|14/6 • III|14/6 • III|Khớp điểm|
|77|17/6 • III|17/6 • III|Khớp điểm|
|78|16/6 • III|Nháp|Chờ chuyên môn • 12.1 = 90,5|
|79|14/6 • III|14/6 • III|Khớp điểm|
|80|16/6 • III|16/6 • III|Khớp điểm|
|81|17/6 • III|Nháp|Chờ chuyên môn • 12.1 = 90,5|
|82|23/7 • III|23/7 • III|Khớp điểm|
|83|17/6 • III|Nháp|Trùng yếu tố • 15.1, 15.2|
|84|20/6 • III|20/6 • III|Khớp điểm|
|85|23/7 • III|23/7 • III|Khớp điểm|
|86|17/6 • III|17/6 • III|Khớp điểm|
|87|17/6 • III|17/6 • III|Khớp điểm|
|88|19/6 • III|Nháp|Trùng yếu tố • 15.1, 15.2|
|89|18/6 • III|Nháp|Trùng yếu tố • 15.1, 15.2|
|90|17/6 • III|17/6 • III|Khớp điểm|
|91|17/6 • III|17/6 • III|Khớp điểm|
|92|23/7 • III|23/7 • III|Khớp điểm|
|93|18/6 • III|18/6 • III|Khớp điểm|
|94|20/6 • III|20/6 • III|Khớp điểm|
|95|17/6 • III|Nháp|Trùng yếu tố • 15.1, 15.2|
|96|17/7 • III|Nháp|Trùng yếu tố • 15.1, 15.2|
|97|18/6 • III|Nháp|Trùng yếu tố • 15.1, 15.2|
|98|15/6 • III|15/6 • III|Khớp điểm|
|99|15/6 • III|15/6 • III|Khớp điểm|
|100|16/7 • III|Nháp|Trùng yếu tố • 15.1, 15.2|
|101|15/6 • III|15/6 • III|Khớp điểm|
|102|19/6 • III|Nháp|Trùng yếu tố • 15.1, 15.2|
|103|15/6 • III|15/6 • III|Khớp điểm|
|104|19/6 • III|19/6 • III|Khớp điểm|
|105|19/6 • III|19/6 • III|Khớp điểm|
|106|14/6 • III|Nháp|Chờ chuyên môn • 12.1 = 85,5|
|107|15/6 • III|Nháp|Chờ chuyên môn • 12.1 = 90,5|
|108|22/7 • III|22/7 • III|Khớp điểm|
|109|15/6 • III|15/6 • III|Khớp điểm|
|110|14/6 • III|14/6 • III|Khớp điểm|
|111|18/6 • III|18/6 • III|Khớp điểm|
|112|16/6 • III|16/6 • III|Khớp điểm|
|113|18/6 • III|18/6 • III|Khớp điểm|
|114|16/7 • III|Nháp|Trùng yếu tố • 15.1, 15.2|
|115|19/7 • III|Nháp|Trùng yếu tố • 15.1, 15.2|
|116|18/6 • III|18/6 • III|Khớp điểm|
|117|17/6 • III|17/6 • III|Khớp điểm|
|118|16/6 • III|16/6 • III|Khớp điểm|
|119|22/7 • III|22/7 • III|Khớp điểm|
|120|20/7 • III|20/7 • III|Khớp điểm|
|121|18/7 • III|18/7 • III|Khớp điểm|
|122|23/7 • III|24/7 • IV|**Đổi loại** • 12.1 • 5 → 6|
|123|19/7 • III|19/7 • III|Khớp điểm|
|124|22/7 • III|22/7 • III|Khớp điểm|
|125|17/7 • III|17/7 • III|Khớp điểm|
|126|20/7 • III|20/7 • III|Khớp điểm|
|127|16/7 • III|16/7 • III|Khớp điểm • Kiểm tra số liệu gốc|
|128|18/7 • III|Nháp|Chờ chuyên môn • 12.1 = 90,5|
|129|20/7 • III|20/7 • III|Khớp điểm|
|130|17/7 • III|17/7 • III|Khớp điểm|
|131|18/7 • III|18/7 • III|Khớp điểm|
|132|19/7 • III|19/7 • III|Khớp điểm|
|133|15/6 • III|15/6 • III|Khớp điểm|
|134|19/6 • III|19/6 • III|Khớp điểm|
|135|17/6 • III|17/6 • III|Khớp điểm|
|136|17/6 • III|17/6 • III|Khớp điểm|
|137|16/7 • III|16/7 • III|Khớp điểm|
|138|17/6 • III|17/6 • III|Khớp điểm|
|139|16/6 • III|16/6 • III|Khớp điểm|
|140|19/6 • III|19/6 • III|Khớp điểm|
|141|17/6 • III|17/6 • III|Khớp điểm|
|142|14/6 • III|14/6 • III|Khớp điểm|
|143|17/6 • III|17/6 • III|Khớp điểm|
|144|19/6 • III|19/6 • III|Khớp điểm|
|145|22/7 • III|22/7 • III|Khớp điểm|
|146|17/6 • III|17/6 • III|Khớp điểm|
|147|19/6 • III|19/6 • III|Khớp điểm|
|148|14/6 • III|14/6 • III|Khớp điểm|
|149|19/6 • III|19/6 • III|Khớp điểm|
|150|16/6 • III|16/6 • III|Khớp điểm|
|151|14/6 • III|14/6 • III|Khớp điểm|
|152|22/7 • III|22/7 • III|Khớp điểm|
|153|18/7 • III|18/7 • III|Khớp điểm|
|154|18/7 • III|18/7 • III|Khớp điểm|
|155|20/7 • III|18/7 • III|14.1 • 3 → 1|
|156|18/7 • III|18/7 • III|Khớp điểm|
|157|17/6 • III|17/6 • III|Khớp điểm|
|158|16/6 • III|13/6 • II|**Đổi loại** • 15.2 • 4 → 1|
|159|15/6 • III|15/6 • III|Khớp điểm|
|160|17/6 • III|17/6 • III|Khớp điểm|
|161|20/7 • III|20/7 • III|Khớp điểm|
|162|19/7 • III|19/7 • III|12.1 • 5 → 4 / 14.2 • 3 → 4|
|163|16/6 • III|16/6 • III|Khớp điểm|
|164|18/6 • III|18/6 • III|Khớp điểm|
|165|20/7 • III|20/7 • III|Khớp điểm|
|166|14/6 • III|14/6 • III|Khớp điểm|
|167|16/7 • III|16/7 • III|Khớp điểm|
|168|17/7 • III|17/7 • III|Khớp điểm|
|169|17/7 • III|17/7 • III|Khớp điểm|
|170|14/6 • III|14/6 • III|Khớp điểm|
|171|17/7 • III|17/7 • III|Khớp điểm|
|172|17/6 • III|17/6 • III|Khớp điểm|
|173|18/7 • III|18/7 • III|Khớp điểm|
|174|19/6 • III|19/6 • III|Khớp điểm|
|175|17/6 • III|17/6 • III|Khớp điểm|
|176|16/7 • III|16/7 • III|Khớp điểm|
|177|18/7 • III|18/7 • III|Khớp điểm|
|178|20/7 • III|20/7 • III|Khớp điểm|
|179|19/7 • III|22/7 • III|14.1 • 1 → 4 • Kiểm tra số liệu gốc|

## Kim Thành

| Phiếu | Word | Phần mềm | Đối chiếu |
|---:|---|---|---|
|1|21/7 • III|21/7 • III|Khớp điểm|
|2|19/7 • III|19/7 • III|Khớp điểm|
|3|18/6 • III|18/6 • III|Khớp điểm|
|4|15/6 • III|15/6 • III|Khớp điểm|
|5|14/6 • III|14/6 • III|Khớp điểm|
|6|14/6 • III|14/6 • III|Khớp điểm|
|7|19/6 • III|19/6 • III|Khớp điểm|
|8|19/6 • III|19/6 • III|Khớp điểm|
|9|19/6 • III|19/6 • III|Khớp điểm|
|10|18/6 • III|18/6 • III|Khớp điểm|
|11|15/6 • III|15/6 • III|Khớp điểm|
|12|15/6 • III|Nháp|Chờ chuyên môn • 12.1 = 85,5|
|13|14/6 • III|14/6 • III|Khớp điểm|
|14|15/6 • III|15/6 • III|Khớp điểm|
|15|14/6 • III|14/6 • III|Khớp điểm|
|16|17/6 • III|17/6 • III|Khớp điểm|
|17|17/6 • III|17/6 • III|Khớp điểm|
|18|18/6 • III|18/6 • III|Khớp điểm|
|19|16/6 • III|16/6 • III|Khớp điểm|
|20|18/6 • III|18/6 • III|Khớp điểm|
|21|15/6 • III|15/6 • III|Khớp điểm|
|22|17/6 • III|Nháp|Chờ chuyên môn • 12.1 = 85,5|
|23|16/6 • III|16/6 • III|Khớp điểm|
|24|17/6 • III|17/6 • III|Khớp điểm|
|25|14/6 • III|14/6 • III|Khớp điểm|
|26|14/6 • III|14/6 • III|Khớp điểm|
|27|20/6 • III|20/6 • III|Khớp điểm|
|28|14/6 • III|14/6 • III|Khớp điểm|
|29|17/6 • III|17/6 • III|Khớp điểm|
|30|19/6 • III|19/6 • III|Khớp điểm|
|31|18/6 • III|18/6 • III|Khớp điểm|
|32|16/6 • III|16/6 • III|Khớp điểm|
|33|17/6 • III|17/6 • III|Khớp điểm|
|34|15/6 • III|15/6 • III|Khớp điểm|
|35|16/6 • III|16/6 • III|Khớp điểm|
|36|16/6 • III|16/6 • III|Khớp điểm|
|37|16/6 • III|16/6 • III|Khớp điểm|
|38|18/6 • III|18/6 • III|Khớp điểm|
|39|18/6 • III|Nháp|Trùng yếu tố • 15.1, 15.2|
|40|15/6 • III|15/6 • III|Khớp điểm|
|41|16/6 • III|16/6 • III|Khớp điểm|
|42|15/6 • III|15/6 • III|Khớp điểm|
|43|15/6 • III|15/6 • III|Khớp điểm|
|44|14/6 • III|14/6 • III|Khớp điểm|
|45|18/6 • III|18/6 • III|Khớp điểm|
|46|18/6 • III|18/6 • III|Khớp điểm|
|47|18/6 • III|18/6 • III|Khớp điểm|
|48|14/6 • III|14/6 • III|Khớp điểm|
|49|16/6 • III|16/6 • III|Khớp điểm|
|50|20/6 • III|20/6 • III|Khớp điểm|
|51|15/6 • III|15/6 • III|Khớp điểm|
