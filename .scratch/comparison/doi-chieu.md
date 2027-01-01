# Đối chiếu 179 phiếu Thermtrol

Nguồn gồm báo cáo Word 12.12.2026, bộ dữ liệu thermtrol_2026.json và kết quả chạy ThermtrolProjectSeeder trên SQLite trong bộ kiểm thử. Số phiếu theo thứ tự bảng trong Word. Chỉ so sánh dữ liệu hiện có, chưa xác minh biên bản đo.

135 phiếu khớp tổng, số yếu tố và loại. 24 phiếu lệch tổng, trong đó 7 lệch loại. 20 phiếu chưa tính. Khớp tổng không bảo đảm đúng nguồn đo.

## Các trường hợp cần kiểm tra trước

- 122 ghi 102 nhịp/phút, thang 12.1 cho 6 thay vì 5. Nếu giữ các dòng khác thì 24/7 thuộc loại IV. Cần xác minh thêm thời gian màn hình 4 giờ trong mô tả và 8 giờ ở cột tiếp xúc.
- 155 tăng 7,18% tương ứng 1 điểm. Word ghi 3, phần mềm lấy cặp số khác cho 2.
- 158 nhớ đúng 4 hình ở cả hai lần, giảm 0% tương ứng 1 điểm. Nếu giữ các dòng khác thì 13/6 thuộc loại II.
- 162 nhịp tim 88 tương ứng 4 điểm, phản xạ tăng 34,46% tương ứng 4 điểm. Word ghi 5 và 3, tổng không đổi.
- 179 tăng từ 349,2 lên 463,8 ms tương ứng 32,82%, khác 9,79% ghi trong phiếu. Xác minh bản gốc.
- 97 cần kiểm tra cách đọc 1.117,4 ms trong dữ liệu nhập.

Căn cứ [Thông tư 03/2025/TT-BLĐTBXH](https://congbao.chinhphu.vn/van-ban/thong-tu-so-03-2025-tt-bldtbxh-44170.htm). Cột phản xạ chỉ ghi cặp đầu và cuối ca khi dòng này được đánh dấu sao. Đơn vị ms. Cột phần mềm dùng số liệu đã nhập, chưa sửa.

|Phiếu|Word|Phần mềm|Nhận xét|Phản xạ Word|Phản xạ đã nhập|
|---:|---|---|---|---|---|
|1|19/6 III|19/6 III|Khớp điểm|—|—|
|2|20/6 III|20/6 III|Khớp điểm|—|—|
|3|18/6 III|18/6 III|Khớp điểm|—|—|
|4|19/6 III|19/6 III|Khớp điểm|—|—|
|5|18/6 III|18/6 III|Khớp điểm|—|—|
|6|19/6 III|19/6 III|Khớp điểm|—|—|
|7|19/6 III|19/6 III|Khớp điểm|—|—|
|8|20/6 III|20/6 III|Khớp điểm · Kiểm tra mã 14.2|Thính 304.4 → 346.6|14.1 • 304.4 → 346.6|
|9|20/6 III|20/6 III|Khớp điểm|—|—|
|10|20/6 III|20/6 III|Khớp điểm|—|—|
|11|14/6 III|14/6 III|Khớp điểm|—|—|
|12|20/6 III|20/6 III|Khớp điểm|—|—|
|13|19/6 III|19/6 III|Khớp điểm · Kiểm tra mã 14.2|Thính 309.9 → 393.3|14.1 • 309.9 → 393.3|
|14|19/6 III|19/6 III|Khớp điểm|—|—|
|15|19/6 III|19/6 III|Khớp điểm|—|—|
|16|17/6 III|17/6 III|Khớp điểm|—|—|
|17|20/6 III|20/6 III|Khớp điểm|—|—|
|18|19/6 III|19/6 III|Khớp điểm|—|—|
|19|16/6 III|16/6 III|Khớp điểm|—|—|
|20|20/6 III|20/6 III|Khớp điểm|—|—|
|21|20/6 III|20/6 III|Khớp điểm|—|—|
|22|15/6 III|15/6 III|Khớp điểm|—|—|
|23|19/6 III|19/6 III|Khớp điểm|—|—|
|24|18/6 III|17/6 III|14.1 (2 → 1) · Khác số đo|Thị 339.5 → 388.6|14.1 • 283.3 → 296.8|
|25|20/6 III|18/6 III|14.1 (3 → 1) · Khác số đo|Thị 504.1 → 637.4|14.1 • 507.2 → 440.2|
|26|14/6 III|14/6 III|Khớp điểm|—|—|
|27|19/6 III|19/6 III|Khớp điểm|—|—|
|28|17/6 III|17/6 III|Khớp điểm|—|—|
|29|17/6 III|17/6 III|Khớp điểm|—|—|
|30|17/6 III|17/6 III|Khớp điểm|—|—|
|31|18/6 III|18/6 III|Khớp điểm|—|—|
|32|19/6 III|Nháp|Nhịp tim 85.5 nằm giữa hai mức · Khác số đo|Thị 279.1 → 338.0|14.1 • 436.0 → 279.3|
|33|15/6 III|15/6 III|Khớp điểm · Kiểm tra mã 14.2|Thính 244.2 → 289.0|14.1 • 244.2 → 289.0|
|34|23/7 III|23/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 326.3 → 689.4|14.1 • 326.3 → 689.4|
|35|21/7 III|21/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 279.1 → 369.7|14.1 • 279.1 → 369.7|
|36|17/7 III|17/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 329.1 → 380.6|14.1 • 329.1 → 380.6|
|37|15/6 III|15/6 III|Khớp điểm · Khác số đo|Thị 277.4 → 297.0|14.1 • 330.2 → 303.0|
|38|16/6 III|15/6 III|14.1 (2 → 1) · Khác số đo|Thị 324.7 → 384.9|14.1 • 365.0 → 274.1|
|39|17/7 III|17/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 493.0 → 423.5|14.1 • 493.0 → 423.5|
|40|15/6 III|15/6 III|Khớp điểm · Kiểm tra mã 14.2|Thính 274.6 → 276.8|14.1 • 274.6 → 276.8|
|41|19/6 III|19/6 III|Khớp điểm|—|—|
|42|19/6 III|19/6 III|Khớp điểm · Kiểm tra mã 14.2|Thính 264.3 → 392.5|14.1 • 264.3 → 392.5|
|43|17/6 III|17/6 III|Khớp điểm|—|—|
|44|21/7 III|21/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 223.8 → 246.4|14.1 • 223.8 → 246.4|
|45|19/6 III|19/6 III|Khớp điểm|—|—|
|46|16/6 III|16/6 III|Khớp điểm · Kiểm tra mã 14.2|Thính 279.9 → 308.7|14.1 • 279.9 → 308.7|
|47|17/6 III|17/6 III|Khớp điểm|—|—|
|48|17/6 III|17/6 III|Khớp điểm|—|—|
|49|20/7 III|20/7 III|Khớp điểm|—|—|
|50|17/6 III|17/6 III|Khớp điểm|—|—|
|51|20/7 III|19/7 III|14.1 (2 → 1) · Khác số đo|Thị 400.4 → 465.5|14.1 • 350.7 → 352.7|
|52|20/7 III|19/7 III|14.1 (2 → 1) · Khác số đo|Thị 616.9 → 696.0|14.1 • 612.3 → 572.2|
|53|23/7 III|23/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 249.0 → 334.0|14.1 • 249.0 → 334.0|
|54|19/6 III|19/6 III|Khớp điểm|—|—|
|55|20/7 III|20/7 III|Khớp điểm|—|—|
|56|18/6 III|18/6 III|Khớp điểm|—|—|
|57|20/6 III|20/6 III|Khớp điểm|—|—|
|58|20/6 III|Nháp|Nhịp tim 80.5 nằm giữa hai mức|—|—|
|59|20/6 III|20/6 III|Khớp điểm|—|—|
|60|19/6 III|19/6 III|Khớp điểm · Kiểm tra mã 14.2|Thính 409.8 → 421.8|14.1 • 409.8 → 421.8|
|61|16/6 III|18/6 III|14.1 (1 → 3) · Khác số đo|Thị 357.1 → 369.0|14.1 • 254.452 → 310.3|
|62|14/6 III|Nháp|Trùng yếu tố 23|—|—|
|63|23/7 III|22/7 III|14.1 (2 → 1) · Khác số đo|Thị 292.2 → 347.0|14.1 • 298.9 → 305.4|
|64|23/7 III|23/7 III|Khớp điểm · Khác số đo|Thị 288.9 → 290.2|14.1 • 314.9 → 305.1|
|65|23/7 III|23/7 III|Khớp điểm · Khác số đo|Thị 297.9 → 306.6|14.1 • 323.4 → 310.9|
|66|23/7 III|23/7 III|Khớp điểm|—|—|
|67|14/6 III|13/6 II|**Đổi loại** 14.1 (2 → 1) · Khác số đo|Thị 231.2 → 264.1|14.1 • 245.6 → 269.8|
|68|21/7 III|21/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 309.7 → 353.2|14.1 • 309.7 → 353.2|
|69|23/7 III|Nháp|Nhịp tim 90.5 nằm giữa hai mức · Khác số đo|Thị 392.7 → 463.7|14.1 • 351.6 → 420.6|
|70|23/7 III|22/7 III|14.1 (2 → 1) · Khác số đo|Thị 407.6 → 456.0|14.1 • 368.8 → 402.5|
|71|23/7 III|Nháp|Trùng yếu tố 15|—|—|
|72|16/6 III|16/6 III|Khớp điểm|—|—|
|73|23/7 III|23/7 III|Khớp điểm · Khác số đo|Thị 337.6 → 366.4|14.1 • 707.4 → 351.6|
|74|18/7 III|17/7 III|14.1 (2 → 1) · Khác số đo|Thị 237.2 → 270.5|14.1 • 278.7 → 274.2|
|75|20/6 III|20/6 III|Khớp điểm · Kiểm tra mã 14.2|Thính 405.6 → 491.1|14.1 • 405.6 → 491.1|
|76|14/6 III|14/6 III|Khớp điểm|—|—|
|77|17/6 III|17/6 III|Khớp điểm · Khác số đo|Thị 225.8 → 226.3|14.1 • 294.8 → 239.6|
|78|16/6 III|Nháp|Nhịp tim 90.5 nằm giữa hai mức|—|—|
|79|14/6 III|14/6 III|Khớp điểm · Khác số đo|Thị 435.6 → 451.0|14.1 • 429.4 → 388.2|
|80|16/6 III|16/6 III|Khớp điểm|—|—|
|81|17/6 III|Nháp|Nhịp tim 90.5 nằm giữa hai mức|—|—|
|82|23/7 III|23/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 542.0 → 567.8|14.1 • 542.0 → 567.8|
|83|17/6 III|Nháp|Trùng yếu tố 15|—|—|
|84|20/6 III|20/6 III|Khớp điểm · Kiểm tra mã 14.2|Thính 370.5 → 380.8|14.1 • 370.5 → 380.8|
|85|23/7 III|23/7 III|Khớp điểm|—|—|
|86|17/6 III|17/6 III|Khớp điểm|—|—|
|87|17/6 III|17/6 III|Khớp điểm · Khác số đo|Thị 303.2 → 331.7|14.1 • 301.9 → 289.2|
|88|19/6 III|Nháp|Trùng yếu tố 15|—|—|
|89|18/6 III|Nháp|Trùng yếu tố 15|—|—|
|90|17/6 III|17/6 III|Khớp điểm|—|—|
|91|17/6 III|17/6 III|Khớp điểm|—|—|
|92|23/7 III|23/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 379.1 → 505.8|14.1 • 379.1 → 505.8|
|93|18/6 III|18/6 III|Khớp điểm|—|—|
|94|20/6 III|19/6 III|14.1 (2 → 1) · Khác số đo|Thị 286.7 → 322.8|14.1 • 338.6 → 300.9|
|95|17/6 III|Nháp|Trùng yếu tố 15|—|—|
|96|17/7 III|Nháp|Trùng yếu tố 15|—|—|
|97|18/6 III|Nháp|Trùng yếu tố 15|—|—|
|98|15/6 III|15/6 III|Khớp điểm|—|—|
|99|15/6 III|15/6 III|Khớp điểm · Kiểm tra mã 14.2|Thính 309.7 → 353.2|14.1 • 309.7 → 353.2|
|100|16/7 III|Nháp|Trùng yếu tố 15|—|—|
|101|15/6 III|15/6 III|Khớp điểm|—|—|
|102|19/6 III|Nháp|Trùng yếu tố 15|—|—|
|103|15/6 III|15/6 III|Khớp điểm · Khác số đo|Thị 350.3 → 384.3|14.1 • 333.9 → 323.7|
|104|19/6 III|19/6 III|Khớp điểm · Kiểm tra mã 14.2|Thính 421.8 → 439.3|14.1 • 421.8 → 439.3|
|105|19/6 III|19/6 III|Khớp điểm · Kiểm tra mã 14.2|Thính 266.3 → 352.8|14.1 • 266.3 → 352.8|
|106|14/6 III|Nháp|Nhịp tim 85.5 nằm giữa hai mức|—|—|
|107|15/6 III|Nháp|Nhịp tim 90.5 nằm giữa hai mức · Khác số đo|Thị 292.8 → 302.0|14.1 • 304.0 → 299.7|
|108|22/7 III|22/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 264.8 → 300.2|14.1 • 264.8 → 300.2|
|109|15/6 III|15/6 III|Khớp điểm|—|—|
|110|14/6 III|14/6 III|Khớp điểm|—|—|
|111|18/6 III|18/6 III|Khớp điểm|—|—|
|112|16/6 III|16/6 III|Khớp điểm · Khác số đo|Thị 300.6 → 314.3|14.1 • 301.6 → 286.6|
|113|18/6 III|14/6 III|14.1 (5 → 1) · Khác số đo|Thị 423.9 → 597.1|14.1 • 425.2 → 342.4|
|114|16/7 III|Nháp|Trùng yếu tố 15|—|—|
|115|19/7 III|Nháp|Trùng yếu tố 15|—|—|
|116|18/6 III|18/6 III|Khớp điểm|—|—|
|117|17/6 III|17/6 III|Khớp điểm|—|—|
|118|16/6 III|16/6 III|Khớp điểm|—|—|
|119|22/7 III|22/7 III|Khớp điểm|—|—|
|120|20/7 III|20/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 262.2 → 297.4|14.1 • 262.2 → 297.4|
|121|18/7 III|18/7 III|Khớp điểm|—|—|
|122|23/7 III|24/7 IV|**Đổi loại** 12.1 (5 → 6)|—|—|
|123|19/7 III|19/7 III|Khớp điểm|—|—|
|124|22/7 III|22/7 III|Khớp điểm|—|—|
|125|17/7 III|17/7 III|Khớp điểm|—|—|
|126|20/7 III|20/7 III|Khớp điểm|—|—|
|127|16/7 III|15/7 II|**Đổi loại** 14.1 (2 → 1) · Khác số đo|Thị 264.8 → 294.6|14.1 • 328.0 → 255.4|
|128|18/7 III|Nháp|Nhịp tim 90.5 nằm giữa hai mức|—|—|
|129|20/7 III|20/7 III|Khớp điểm|—|—|
|130|17/7 III|17/7 III|Khớp điểm · Khác số đo|Thị 299.3 → 377.0|14.1 • 292.7 → 358.7|
|131|18/7 III|18/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 326.6 → 435.9|14.1 • 326.6 → 435.9|
|132|19/7 III|19/7 III|Khớp điểm|—|—|
|133|15/6 III|15/6 III|Khớp điểm|—|—|
|134|19/6 III|19/6 III|Khớp điểm|—|—|
|135|17/6 III|17/6 III|Khớp điểm|—|—|
|136|17/6 III|17/6 III|Khớp điểm|—|—|
|137|16/7 III|16/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 385.7 → 475.0|14.1 • 385.7 → 475.0|
|138|17/6 III|17/6 III|Khớp điểm|—|—|
|139|16/6 III|16/6 III|Khớp điểm|—|—|
|140|19/6 III|19/6 III|Khớp điểm|—|—|
|141|17/6 III|17/6 III|Khớp điểm|—|—|
|142|14/6 III|14/6 III|Khớp điểm|—|—|
|143|17/6 III|17/6 III|Khớp điểm|—|—|
|144|19/6 III|19/6 III|Khớp điểm|—|—|
|145|22/7 III|22/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 796.0 → 1053.5|14.1 • 796.0 → 1053.5|
|146|17/6 III|17/6 III|Khớp điểm|—|—|
|147|19/6 III|19/6 III|Khớp điểm|—|—|
|148|14/6 III|14/6 III|Khớp điểm|—|—|
|149|19/6 III|19/6 III|Khớp điểm|—|—|
|150|16/6 III|16/6 III|Khớp điểm|—|—|
|151|14/6 III|12/6 II|**Đổi loại** 14.1 (3 → 1) · Khác số đo|Thị 436.1 → 564.5|14.1 • 461.0 → 503.5|
|152|22/7 III|22/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 563.5 → 749.5|14.1 • 563.5 → 749.5|
|153|18/7 III|16/7 III|14.1 (3 → 1) · Khác số đo|Thị 367.4 → 450.3|14.1 • 321.2 → 303.4|
|154|18/7 III|18/7 III|Khớp điểm · Khác số đo|Thị 331.3 → 340.0|14.1 • 382.4 → 395.0|
|155|20/7 III|19/7 III|14.1 (3 → 2) · Khác số đo|Thị 327.4 → 350.9|14.1 • 332.9 → 367.0|
|156|18/7 III|18/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 323.9 → 436.8|14.1 • 323.9 → 436.8|
|157|17/6 III|17/6 III|Khớp điểm|—|—|
|158|16/6 III|13/6 II|**Đổi loại** 15.2 (4 → 1) · Khác số đo|Thị 278.9 → 294.4|14.1 • 329.0 → 290.0|
|159|15/6 III|13/6 II|**Đổi loại** 14.1 (3 → 1) · Khác số đo|Thị 394.3 → 506.5|14.1 • 379.5 → 406.6|
|160|17/6 III|17/6 III|Khớp điểm|—|—|
|161|20/7 III|19/7 III|14.1 (3 → 2) · Khác số đo|Thị 236.9 → 286.0|14.1 • 223.1 → 260.4|
|162|19/7 III|19/7 III|12.1 (5 → 4), 14.1 (3 → 4) · Kiểm tra mã 14.2|Thính 413.5 → 556.0|14.1 • 413.5 → 556.0|
|163|16/6 III|16/6 III|Khớp điểm|—|—|
|164|18/6 III|18/6 III|Khớp điểm|—|—|
|165|20/7 III|19/7 III|14.1 (2 → 1) · Khác số đo|Thị 242.9 → 278.5|14.1 • 235.8 → 245.0|
|166|14/6 III|14/6 III|Khớp điểm · Kiểm tra mã 14.2|Thính 256.7 → 325.9|14.1 • 256.7 → 325.9|
|167|16/7 III|16/7 III|Khớp điểm · Khác số đo|Thị 275.1 → 290.0|14.1 • 316.2 → 285.2|
|168|17/7 III|16/7 III|14.1 (2 → 1) · Khác số đo|Thị 284.8 → 317.7|14.1 • 317.7 → 317.7|
|169|17/7 III|17/7 III|Khớp điểm · Khác số đo|Thị 293.6 → 329.0|14.1 • 296.5 → 350.0|
|170|14/6 III|14/6 III|Khớp điểm|—|—|
|171|17/7 III|15/7 II|**Đổi loại** 14.1 (3 → 1) · Khác số đo|Thị 274.7 → 330.9|14.1 • 285.9 → 297.5|
|172|17/6 III|17/6 III|Khớp điểm|—|—|
|173|18/7 III|18/7 III|Khớp điểm · Khác số đo|Thị 290.2 → 300.3|14.1 • 445.8 → 410.1|
|174|19/6 III|19/6 III|Khớp điểm|—|—|
|175|17/6 III|17/6 III|Khớp điểm|—|—|
|176|16/7 III|16/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 505.3 → 635.1|14.1 • 505.3 → 635.1|
|177|18/7 III|17/7 III|14.1 (2 → 1) · Khác số đo|Thị 276.8 → 305.3|14.1 • 376.5 → 305.0|
|178|20/7 III|20/7 III|Khớp điểm · Kiểm tra mã 14.2|Thính 338.5 → 415.0|14.1 • 338.5 → 415.0|
|179|19/7 III|19/7 III|Khớp điểm · Khác số đo · Kiểm tra %|Thị 349.2 → 463.8|14.1 • 339.9 → 321.2|