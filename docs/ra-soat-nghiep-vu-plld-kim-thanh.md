# Rà soát PLLĐ-BC theo hồ sơ Kim Thành

**Mốc rà soát** — mã nguồn cục bộ `bd121a2`. Phạm vi gồm luồng dự án dùng chung trên web và desktop, đo lẻ, khảo sát, tính điểm, duyệt, báo cáo và lưu vết. Đây là đánh giá nghiệp vụ qua mã nguồn, thử hàm và bộ kiểm thử tự động. Chưa đi thực địa, chạy từng màn hình trên thiết bị thật hay kiểm định độc lập từng ô của 54 thang điểm.

**Căn cứ** — `PLLD_Tong_hop_nghiep_vu_AI.md` mục 0–9, `25122026_BC PLLĐ KIM THÀNH.docx` và [bản Công báo của Thông tư 03/2025/TT-BLĐTBXH](https://congbao.chinhphu.vn/tai-ve-van-ban-so-03-2025-tt-bldtbxh-44170-54874?format=pdf), tập trung vào Điều 4 và Phụ lục I, II. Bản Word minh họa quy trình tại Bảo Châu. Các đề xuất thiết kế, làm tròn, trạng thái và kiểm soát sau đây là khuyến nghị nghiệp vụ. Báo cáo này không xác nhận tuân thủ pháp luật hoặc tính hợp lệ của hồ sơ Kim Thành.

## Cập nhật sau rà soát — mục 2.3, phát hiện 03

Trong **Nhóm A → Thêm bộ đo**, chọn **Số đo thực tế**. Nhập ba thời điểm, chọn điều kiện áp dụng, nhập kết quả và chọn lần đại diện. Kiểm tra giới hạn hiện ra và ghi căn cứ chọn lần đo. Ví dụ tiếng ồn 8 giờ có lần đại diện 99,3 dBA và giới hạn 85 dBA thì mức vượt là 14,3 dBA, tương ứng 5 điểm gốc. Điểm cuối còn phụ thuộc thời gian tiếp xúc. Xem [cách tra và quản trị quy chuẩn](quy-chuan-nhom-a.md).

- Mã 3 và 4 dùng tỷ số nồng độ đo được trên giới hạn cùng đơn vị. Mã 1.3, 2.1, 5, 6.1, 6.2, 7.1, 7.2, 8.1, 8.2 dùng hiệu số đo và giới hạn. Với phép trừ, nếu không vượt hoặc không khớp thang điểm, hệ thống chặn lưu bộ đo để tính điểm.
- Trong mẫu Excel mới, tra mã ở trang **Tra điều kiện**. Dùng `raw` cho số đo thực tế, `converted` cho kết quả đã quy đổi. Mẫu 18 cột cũ vẫn dùng giới hạn và căn cứ nhập tay.
- Mẫu Excel 14 cột và bộ đo cũ được hiểu là đã quy đổi. Nếu từng nhập nhầm số đo tuyệt đối vào ô mức vượt thì cần kiểm tra lại biên bản và sửa thủ công khi hồ sơ cho phép. Không tự động tính lại hồ sơ đã duyệt.

## 1. Kết luận và phạm vi giữ lại

Giữ dự án, hồ sơ nghề tại từng nơi, phương án, danh mục và quy trình duyệt hiện có. Ưu tiên sửa cách xác lập giá trị của từng yếu tố trước khi cộng điểm. Hiện một kết quả nghề có thể ghép từ nhiều người khác nhau. Từng dòng có lý do chọn nhưng chưa đủ dữ liệu có cấu trúc để kiểm chứng phương pháp tổng hợp.

| Khâu | Đã có và nên giữ | Nơi kiểm tra |
|---|---|---|
| Tổ chức | Dự án, nhà máy, bộ phận, nghề, nơi đánh giá, vị trí, phân công, lịch và sao chép cấu trúc | ProjectService.php 120–149, 770–799 |
| Lấy mẫu | N theo nghề, giới hạn e theo mốc 1.000, làm tròn lên, kiểm số người và căn cứ mẫu | rules.php 212–217, engine.php 94–105, Results.jsx 54–150 |
| Phương án | 54 chỉ tiêu, 23 yếu tố, ít nhất 6 yếu tố đủ A/B/C, một mã chính mỗi yếu tố, mã tham khảo không tăng mẫu số | catalog.php, AssessmentPlan.php, engine.php 148–185 |
| Tính điểm | Tách điểm gốc, phút, mức trừ, điểm cuối. So sánh ngưỡng loại I–VI trên trung bình trước khi định dạng | rules.php 133–229, engine.php 171–186 |
| Duyệt | Tính lại, so sánh kết quả, xác nhận tính đại diện, ký, khóa, lưu danh mục và thông tin đơn vị khi duyệt | ProjectService.php 348–368, 464–495, 592–617 |
| Báo cáo | 10 lựa chọn xuất Word, Excel, PDF, có phiếu nghề, tên người ký và trạng thái | Reports.jsx, reports.js 4–83 |

Các đường dẫn PHP nghiệp vụ dưới `app/Domain/Occupation/`, giao diện dưới `src/occupation/`. Số dòng theo mốc rà soát.

## 2. Đối chiếu báo cáo thực tế

- Đọc 51 bảng chi tiết và 51 dòng tổng hợp theo thứ tự. Cộng điểm cuối ở các dòng có dấu (*), đếm số dòng, chia và so với trung bình hiển thị đến hai chữ số thập phân. Cả 51 khớp. Có 49 phiếu chọn 6 dòng và 2 phiếu chọn 7 dòng. Điểm từ 2,33 đến 3,33, đều ghi III. Phép kiểm này không xác minh tính đại diện, số đo gốc hoặc sự độc lập của từng yếu tố.
- Hai phiếu đầu cùng tên nghề và khu vực chạy đầu máy tạo sóng. Phiếu 1 có 21/7 = 3,00, nhịp tim 93,5 và chọn 15.1. Phiếu 2 có 19/7 ≈ 2,71, nhịp tim 89 và chọn 15.2. Cần xác minh nhóm, ca, nguồn nhịp tim và lý do khác mã chính. Chưa đủ cơ sở kết luận cách đo sai. Không lấy trung bình hai phiếu để suy ra kết quả nghề.
- Phiếu 1 ghi trung bình ba thời điểm, gồm nhiệt độ 29,5 °C, bụi 0,454 mg/m³ và tiếng ồn 99,3 dBA. Dữ liệu trình bày đã tổng hợp này không cho phép phục dựng ba số đo ban đầu. Khi nhập hồ sơ cũ, lưu nguồn và mức độ đầy đủ, tránh nhân bản một số thành ba lần đo.
- Trên Word, số 0 xuất hiện ở một số dòng không chọn. Khi nhập phải lưu riêng dấu chọn, điểm ghi trong tài liệu và kết quả tính lại. Không dùng số 0 để suy ra trạng thái.

## 3. Ưu tiên 1 — Trước khi dùng kết quả để duyệt nghề

| Mã | Phát hiện và ảnh hưởng | Điều chỉnh và tiêu chí nghiệm thu |
|---|---|---|
| 01 | **12.1, 14.3, 14.4 vẫn lấy từ một phiếu.** Danh mục yêu cầu ghi nguồn nhóm nhưng hàm chỉ kiểm ghi chú khác rỗng. Thử 12.1 với 93,5 và 89, ghi chú x, lần lượt được 5 và 4. 14.3 và 14.4 nhận trực tiếp tỷ lệ. Xem catalog.php 104, rules.php 138–141, engine.php 157–170. | Tạo kết quả cấp nhóm theo nghề, điều kiện và ca. 12.1 lưu thành viên, khoảng đo, cách tính bình quân nhóm suốt ca hoặc biên bản tổng hợp được xác nhận. 14.3/14.4 lưu tử số, mẫu số hợp lệ, tiêu chí và nguồn. Chặn mẫu số 0, tử vượt mẫu và nguồn nhóm chưa xác nhận. Đổi phiếu đại diện không được đổi giá trị của cùng nhóm. |
| 02 | **Thiếu bước phê duyệt cách tổng hợp từng chỉ tiêu.** Mỗi mã có thể chọn người khác. Máy chủ chỉ tải phiếu chi tiết của nguồn được chọn để tính. Có lý do, ô xác nhận và chữ ký nhưng chưa so sánh phân bố toàn mẫu. Xem OccRepository.php 272–292, Results.jsx 514–547, ProjectService.php 486–493. | Cho xem số hợp lệ, bị loại, thiếu, phân bố, khác biệt theo ca và nguồn đã chọn. Lưu phương pháp, phiên bản, bằng chứng, người xác nhận. Cho dùng nguồn đại diện khi có căn cứ phù hợp. Thiếu phương pháp hoặc còn khác biệt chưa xử lý thì chặn ký. Không tự chọn mức cao nhất, đa số hay bình quân loại. |
| 03 | **Nhóm A dễ nhập sai đại lượng.** Hàm chọn một trong ba giá trị để tra điểm. Mã 5 cần mức vượt giới hạn, trong khi Word ghi mức đo thực. Thử nhập trực tiếp 99,3 cho mã 5 được 6 điểm, Word ghi 5. Đây là khác biệt đầu vào, chưa kết luận điểm Word sai. Bụi và hơi khí cũng cần tỷ số đúng đơn vị. Xem catalog.php 20–22, engine.php 41–54, Inputs.jsx 72–77. | Tách số đo, đơn vị, giới hạn, nguồn quy chuẩn, điều kiện áp dụng, giá trị quy đổi và cách chọn đại diện. Cho nhập giá trị đã quy đổi khi có căn cứ. Kiểm thử nhập mức ồn tuyệt đối không thể tự đi vào ô mức vượt. Không mặc định bình quân số học dBA. |
| 04 | **Liên kết thời điểm chưa đủ.** Phiếu B/C có ba mốc chung và kiểm khoảng thời gian. Nhóm A ghép theo vị trí và tên ca. Thử ba ngày 01/01, 01/02, 01/03 trong cùng bộ đo A vẫn được chấm. Đổi ca hoặc danh tính nhưng giữ số phút không kích hoạt kiểm lại phiếu như khi đổi thời lượng. Xem engine.php 41–52, 128–140, rules.php 55–67, ProjectService.php 672–680. | Thêm mã ca thực tế, ngày, giờ bắt đầu/kết thúc kể cả qua đêm. So khớp người, ca, vị trí, thời gian phiên thử. Quan trắc định kỳ khác ngày cần hồ sơ đối chiếu quy mô, vị trí, thời điểm. Đổi ca/người phải rà lại liên kết. Không mặc định ba mốc là ba lượt thử trí nhớ. |
| 05 | **Trí nhớ và phép thử cặp chưa kiểm soát đầy đủ.** Hàm 15.2 nhận 4,5→2 và 9→2, đều 6 điểm dù bài tích hợp có 6 hình. Có lưu giờ hoàn tất nhưng máy chủ chưa đối chiếu hai phiên với ca. Sửa thủ công bỏ dấu vết bài thử trên câu trả lời hiện hành. Xem Survey.jsx 114–165, rules.php 122–155, ProjectService.php 619–640, src/components/Tests/MemoryTest.jsx 66–76. | Lưu số hình theo phiên bản bài, số nguyên đúng trong giới hạn, đầu > 0, cuối ≥ 0. Lưu cả tỷ lệ có dấu và cách hiển thị không suy giảm. Mỗi lần đo lại có lý do, giữ lần gốc. Phản xạ 14.1/14.2 cần cùng đơn vị, đúng thứ tự và quy trình. Không tự loại đầu ca thấp. |

## 4. Ưu tiên 2 — Hoàn thiện quy trình hiện trường và phát hành

| Mã | Khoảng trống | Việc cần làm và cách kiểm tra |
|---|---|---|
| 06 | **Nhóm điều kiện và cỡ mẫu.** Nghề tại nơi đã có căn cứ chung. Số mẫu đang đối chiếu theo danh sách, phiếu chưa xong sẽ chặn riêng. Chưa quản lý rõ số dự kiến, loại, thay thế, hợp lệ. | Bổ sung lý do phân nhóm theo quy trình, ca, tiếp xúc và lý do đại diện từng mẫu. Lưu N, e, kết quả thô, tối thiểu, kế hoạch, hợp lệ, điều tra toàn bộ. Thử N=100, e=20% cần 20, có 20 người nhưng một mẫu bị loại thì chưa đủ. Đối chiếu danh sách ký và cảnh báo trùng tên thay vì tự gộp. |
| 07 | **Thời gian tại vị trí khác thời gian tiếp xúc thực.** Tổng phút bằng ca chưa phát hiện hoạt động chồng lấn hay nghỉ. Nhóm A cộng phút từ những nguồn được chọn. Nhập giới hạn riêng sẽ thay ngưỡng theo ca. Xem engine.php 55–88, 124–127, rules.php 218–229. | Nhật ký hoạt động có từ giờ, đến giờ, vị trí, nghỉ, vận hành, di chuyển và yếu tố thực sự tiếp xúc. Tách nguồn đo đại diện khỏi tổng phút phơi nhiễm. Kiểm trùng, hở, ca qua đêm. Hiện phép trừ dùng dấu nhỏ hơn đúng biên. Trường hợp giao nhau, điểm 1 trừ 1 và yếu tố đã gồm thời gian cần quy tắc được duyệt. |
| 08 | **Trạng thái và thiết bị.** Có thiếu, chờ, không áp dụng, không hợp lệ, bằng 0. Hàm kiểm duyệt toàn bộ danh mục B/C dù chỉ một phần trong phương án. Thiết bị có cảnh báo trên giao diện. 12.1 ở 80,5 trả về không hợp lệ vì khoảng trống thang. Xem engine.php 9–39, rules.php 184–204, src/utils/measurement.mjs. | Tách không chọn, loại mẫu, chờ chuyên gia và không áp dụng. Ưu tiên chỉ tiêu trong phương án, có bước xác nhận phần còn lại. Khoảng không rõ chuyển soát xét, giữ số gốc. Kiểm hiệu lực thiết bị theo ngày đo trên máy chủ khi phương pháp yêu cầu. |
| 09 | **Phiếu cá nhân và phiếu nghề.** Báo cáo cá nhân gồm B/C và liên kết A, chưa có bảng A/B/C chấm riêng, tổng, n, trung bình và loại tạm tính. Phiếu nghề dùng các dòng nguồn đã chọn. Xem reports.js 25–67. | Thêm phiếu mẫu có mô tả công việc, khu vực, nguồn nhóm, đánh dấu (*), dòng tham khảo, thời gian, điểm và kết quả tạm tính khi đủ điều kiện. Giữ Phụ lục II theo nghề tại từng nơi. Thử hai phiếu đầu Kim Thành phải bảo toàn dữ liệu lịch sử, ghi rõ khác biệt với phương án hiện hành. |
| 10 | **Word trọn dự án.** Bản tổng hợp hiện ghép chi tiết nghề đang mở với danh sách nghề toàn dự án. Word dựng bảng ngang chung. Bảng phân bố đếm cả hồ sơ có loại chưa duyệt và ghi riêng số đã duyệt. Xem Reports.jsx 10–35, reports.js 68–100. | Xuất một bộ có trang thông tin đơn vị, địa chỉ, ngày khảo sát, phương pháp, thiết bị, mục lục, phiếu từng nghề/nơi, phụ lục cá nhân, bảng tổng hợp và chữ ký. Tách bản nháp với bản phát hành chỉ gồm phiên bản được duyệt. Thử nhiều nghề, nhiều nơi, 51 phiếu, kiểm ngắt trang, lặp tiêu đề, dấu tiếng Việt và chữ ký. |
| 11 | **Phiên bản và danh tính người.** Tạo bản mới dùng trường nơi đánh giá mới. Khóa duy nhất gồm dự án, nhà máy, bộ phận, nghề, nơi. Mã người duy nhất toàn dự án. Xem ProjectService.php 333–344 và migration 2026_01_01_000001 dòng 75, 95. | Tách phiên bản khỏi địa điểm. Dùng mã người ổn định và bản ghi lần lấy mẫu riêng. Thử đánh giá lại cùng người, cùng nơi, vẫn truy được bản cũ, tránh đổi giả tên nơi hoặc mã người và tránh đếm hai bản trong tổng hợp. |
| 12 | **Trường hợp đặc thù.** Luồng hiện dùng phương pháp tính điểm, khi thiếu 6 yếu tố hoặc nhóm thì dừng. | Giữ chặn. Thêm chuyển chuyên gia, lý do, hồ sơ xác định phạm vi khoản 2 Điều 4, thẩm quyền, ý kiến và kết quả riêng. Không tự chuyển phương pháp chỉ vì thiếu dữ liệu. |

## 5. Ưu tiên 3 — Quản trị và duy trì

- **Doanh nghiệp và cơ sở.** Chuẩn hóa mã doanh nghiệp, mã số thuế, cơ sở, địa chỉ, nghề, mô tả công việc và kỳ đánh giá. Hiện nhiều thông tin là chuỗi trong dự án và nghề. Chụp lại thông tin dùng để in tại lúc duyệt. Dùng bộ chọn theo ngữ cảnh, tránh phát sinh bản ghi khác do cách viết hoa.
- **Phân quyền.** Có phân vai thao tác và nhật ký. Quyền đọc ở ProjectService.php 143–149, 281–312 chủ yếu theo thành viên dự án. Xác định vai nào cần họ tên, dữ liệu đo, ảnh và xuất hàng loạt. Thêm bản ẩn danh, kiểm quyền phía máy chủ cho cả web và desktop, ghi người xuất, phạm vi và phiên bản. Chốt có cho cùng một quản trị viên xác nhận và duyệt hay không.
- **Lưu vết.** Lưu lý do, trước và sau khi đổi mã chính, nguồn, ca hoặc kết quả. Dự án chưa khóa có thể xóa cả nhật ký theo ProjectService.php 195–214. Xác định thời hạn lưu, cơ chế lưu trữ và phục hồi. Theo README.md mục sao lưu, JSON cá nhân không bao gồm toàn bộ dự án. Cần thử khôi phục cơ sở dữ liệu và minh chứng trên môi trường tách biệt.
- **Đo lẻ.** Duy trì tách biệt với phiếu dự án. Nếu cho liên kết lại, bắt buộc đối chiếu mã người, đúng lần lấy mẫu, ca và phiên bản phép thử. Không sử dụng nhãn xếp hạng bài thử làm loại I–VI.
- **Tài liệu nội bộ.** Cập nhật GLOSSARY.md để phân biệt phạm vi từng mã nhóm B. Đồng bộ mô tả phép tổng hợp A với lựa chọn thực tế trong engine.php. Dùng chung quy tắc trên web và desktop, tránh tính lại độc lập trong mẫu xuất.

## 6. Nghiệm thu đề xuất

1. Dựng bộ dữ liệu giả danh theo cấu trúc Kim Thành. Tách dữ liệu ghi trong báo cáo cũ và dữ liệu đủ điều kiện tính lại. Không suy ra N, e hoặc số đo thiếu từ 51 phiếu.
2. Thử 15.2 với 4→2, 3→2, 5→3, 6→3, 4→3, 4→1, 3→3. Kỳ vọng lần lượt 6, 4, 5, 6, 3, 6, 1 khi hợp lệ. Thử 2→4 lưu −100%, hiển thị không suy giảm. Đầu 0, thiếu, số lẻ và vượt bộ hình phải dừng. 15.1 cùng 15.2 chỉ được góp một điểm yếu tố.
3. Thử chọn 5 yếu tố, thiếu nhóm, trùng yếu tố, nhóm chưa xác nhận, ca sai, bản ghi thay đổi sau tính. Không cho duyệt các trường hợp này. Kiểm lại biên 25%, 50%, 1,01, 2,22, 3,37, 4,56, 5,32. Hiển thị trung bình hai chữ số, giữ độ chính xác khi phân loại.
4. So sánh web và desktop trên cùng bản dữ liệu, xuất Word, PDF, Excel, kiểm tổng và trạng thái. Thử duyệt, tạo phiên bản mới, xuất lại bản cũ và khôi phục từ sao lưu.

**Kết quả chạy hiện tại** — `composer quality` đạt Pint, PHPStan, kiểm thử miền 54 chỉ tiêu và 46 kiểm thử Laravel với 504 xác nhận. `npm test` đạt 60/60. `npm run build` thành công cho web và desktop. Các tình huống đề xuất ở trên chưa phải toàn bộ ca kiểm thử tự động hiện có.

**Cần chuyên môn chốt trước khi tự động hóa** — căn cứ chia nhóm và lấy mẫu, phương pháp tổng hợp từng mã, nguồn tham chiếu và quy đổi môi trường, quy trình đo lại và xử lý ngoại lệ, trường hợp giao nhau về thời gian, thẩm quyền duyệt và phạm vi phương pháp đặc thù.
