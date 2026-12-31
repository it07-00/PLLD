# PLLĐ-BC • Kiểm toán logic phân loại lao động

**Kết luận ngày 31/12/2026 — cần soát xét trước khi dùng để phát hành.** Bảng mặc định có đủ 23 yếu tố, 54 mã có thể chấm (A 19, B 20, C 15) và một phép điều chỉnh 1.2. Các cột điểm khớp bản Công báo trong phạm vi kiểm tra. Rủi ro lớn nhất nằm ở cách đưa số đo vào bảng, điều kiện chấp nhận phiếu và việc trộn kết quả cũ với phép tính hiện hành.

**Ưu tiên xử lý** — Giữ nguyên hồ sơ đã duyệt và số đo gốc. Đánh dấu hồ sơ khác phiên bản, đối chiếu chứng từ trước khi sử dụng, nhất là 3, 4, 12.1 và 15.2. Chưa có căn cứ để tự đổi điểm, điền khoảng trống, quy đổi ngược số cũ hay làm tròn đồng loạt. Mọi đề xuất bên dưới đều chưa triển khai.

- [Bốn ca cần kiểm tra](#bon-ca) · [Đối chiếu MySQL](#db) · [Phát hiện và đề xuất](#loi)
- [Ma trận 23 yếu tố](#bang) · [Mẫu, thời gian và phân loại](#tong-hop) · [Kiểm thử và kết quả](#test) · [Danh sách chờ duyệt](#duyet)

### Phạm vi và cách đọc

Rà soát tại `C:\laragon\www\plld-bc`, dùng CodeGraph để lần từ danh mục qua phép đo, khảo sát, phương án, tính, duyệt, báo cáo. Lúc bắt đầu HEAD là `8ad790a` có thay đổi phần xuất. Khi kiểm thử, HEAD đã là `20323f868dfe8db05e0f0bdd6daae25480f88a99`. Các dòng dẫn theo mốc sau. Kiểm tra nguồn nghiệp vụ trong kho, kể cả seeder, migration, mã dùng chung, React, nhập Excel, hai đường Word và dữ liệu MySQL cục bộ. Không chỉnh mã, seed, di trú, ghi DB, build, commit hay triển khai. Không suy diễn dữ liệu hosting từ máy này. Không thẩm định lại toàn bộ trị số của từng hóa chất, hồ sơ hiệu chuẩn, tính đại diện ngoài hiện trường, thư viện phụ thuộc hay tệp nhị phân đã phát hành.

- **PL** là nội dung đối chiếu tại [Công báo 347 + 348, tr. 38–56, PDF](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2025/2/44170/54874-1-2025347-34803-2025-tt-bldtbxh.pdf?download=1) và [trang văn bản Chính phủ](https://vanban.chinhphu.vn/?docid=212777&pageid=27160). Thông tư ban hành 11/02/2025, hiệu lực từ 01/04/2025. Điều 3 và Điều 4 tr. 38–42, Phụ lục I tr. 44–55, Phụ lục II tr. 56. Đã xem hình công thức và cột điểm trong PDF. Ưu tiên bản này khi [bản HTML đối chiếu](https://pbgdpl.quangninh.gov.vn/thong-tu-so-03-2025-tt-bldtbxh-quy-dinh-tieu-chuan-phan-loai-lao-dong-theo-dieu-kien-lao-dong/) mất nét bằng ở 1.3 và 16.1.
- **NB** là hành vi phần mềm hoặc quy ước tại `Tài liệu tham khảo/Quy-tac-tinh-diem-va-phan-loai-lao-dong.md`. Tệp `Thong-tu-03-2025-TT-BLDTBXH-Phu-luc-I.md` cùng thư mục là bản tham khảo. Test qua chỉ xác nhận hành vi. **Chờ duyệt** cần căn cứ và phê duyệt của người có thẩm quyền chuyên môn trước khi đổi cách chấm. Phê duyệt nội bộ không thay thế văn bản pháp luật.
- **Rất cao** có thể làm thay đổi loại, tư cách đủ điều kiện hoặc khả năng tái lập hồ sơ đã duyệt. **Cao** có thể sai điểm, sai nguồn hoặc gây hiểu sai báo cáo. **Vừa** thiếu truy vết hoặc kiểm tra chéo. **Thấp** chưa phát hiện sai lệch riêng ở cột điểm. Mức nêu ở từng phát hiện áp dụng cho các mã dẫn chiếu.
- Tên tệp PHP viết gọn trong báo cáo nằm tại `app/Domain/Occupation/`. Ký hiệu **K** = `catalog.php::occCatalog`, **R** = `rules.php`, **E** = `engine.php`, **P** = `ProjectService.php`, **O** = `OccRepository.php`, **W** = `src/utils/wordTemplate.mjs`, **B** khi kèm số dòng báo cáo = `src/occupation/reports.js`. Dấu hai chấm sau tên tệp chỉ số dòng.

<a id="bon-ca"></a>
## 1. Bốn ca bắt buộc đã chạy

| Ca | Đầu vào và kết quả backend trước trừ thời gian | Đối chiếu và quyết định |
|---|---|---|
| T01 · 12.1 | Nhóm 85,5 nhịp/phút hoặc hai người 85 và 86 cùng ca. `shiftPulse` trả 171/2 = 85,5. `matchBands(85.5)` ra GAP. `scoreAnswer` giữ value 85,5 nhưng tra 86 → **4**. | PL I tr. 47 dừng mức 3 ở 85, bắt đầu mức 4 ở 86. Không thấy lệnh làm tròn. Chờ duyệt F03. Phiếu cá nhân đơn lẻ ở trạng thái sample chưa có điểm. |
| T02 · 4 | Bụi C = 0,454 và G = 8 cùng mg/m³. R = 0,05675, tức 5,675% G. `measureResult` raw → **0, excluded**, không trừ, không tính n và không đại diện nhóm A. | PL I tr. 45 có cột 2 cho đại lượng dưới 1 lần nhưng tiêu đề nói về mức vượt. Tra trực tiếp 0,05675 ở bảng sẽ ra 2. Cách định nghĩa đại lượng và loại khỏi n là NB, chờ duyệt F02. G = 8 do ca thử cung cấp, chưa xác định loại bụi. |
| T03 · 5 | Tiếng ồn 99,3 dBA, giả định LAeq áp dụng G = 85 dBA cho 8 giờ. Vượt 14,3 dBA thuộc (10,15] → **5**. G = 88 → 11,3 → 5. G = 100 → không vượt, phần mềm loại. Nhập 99,3 dưới dạng đã quy đổi sẽ ra 6. | PL I tr. 45 chấm phần vượt. Cần biết điều kiện, thời lượng, nguồn G và thời gian cho phép trước khi chốt điểm cuối. [QCVN 24:2016/BYT, bảng 1](https://thuvienphapluat.vn/TCVN/Linh-vuc-khac/QCVN-24-2016-BYT-muc-tiep-xuc-cho-phep-tieng-on-tai-noi-lam-viec-915791.aspx) và `EnvironmentDefaults.php:86–90`. Không dùng 85 cho mọi ca. |
| T04 · 15.2 | Đầu 4 hình, cuối 2 hình → (4 − 2) × 100 / 4 = **50% → 6**. Ca thử có 6 hình. | PL I tr. 49, giảm trên 45%. Mẫu số là số đúng đầu ca. Không lấy 2/6, không trừ hai tỷ lệ hiển thị đã làm tròn. Đầu bằng 0 phải dừng. |

<a id="db"></a>
## 2. Kết quả kiểm tra MySQL tại máy cục bộ

Truy vấn SELECT trong giao dịch READ ONLY rồi rollback trên `plld_bc`. Có 1 dự án, 6 nghề, 1.500 người, 1.500 phiếu, 1.500 phân bổ và 60 bộ đo A đều ở chế độ quy đổi hoặc mặc định quy đổi. Số người, trạng thái và các giá trị đặc trưng khớp cấu hình `database/seeders/SampleProjectSeeder.php:474–706`. Xem đây là **dữ liệu có dấu hiệu là mẫu**, không suy rộng thành lỗi trên hồ sơ khách hàng. 7 bản danh mục đều có 54 mã, không thấy lệch ở bands, short, min/max, type, unit, version, weight, evidence, options so với K. Việc khớp danh mục không bảo đảm cùng thuật toán.

| Hồ sơ ẩn danh theo số người | Mẫu tối thiểu | Lưu trong DB, tổng/n và loại | Chạy E trên đủ phiếu, tổng/n và loại | Nguyên nhân quan sát |
|---|---:|---|---|---|
| 420 · đã duyệt | 81 | 16/8 = 2 · II | 12/6 · bị chặn | 4 có R=0,4 từ 2 → loại. 15.2 mất dòng 2 điểm. 420 phiếu có số hình lẻ. |
| 260 · đã xác nhận | 73 | 25/8 = 3,125 · III | 24/8 · bị chặn | 4 có R=1,3 từ 3 → 2. 260 phiếu lỗi 15.2. |
| 240 · đã tính | 71 | 35/9 ≈ 3,88889 · IV | 33/9 · bị chặn | 3 có R=1,7 từ 4 → 2. 240 phiếu lỗi 15.2. |
| 210 · đã duyệt | 68 | 45/9 = 5 · V | 44/9 ≈ 4,88889 · V | 3 có R=2,8 từ 5 → 4. Mã 4 đổi giá trị tra 7,2 → 6,2, giữ 5 điểm. |
| 170 · nháp | 63 | Chưa có tổng | 25/6 · bị chặn | 170 phiếu lỗi 15.2, 37 phiếu còn thiếu các mã từ 17.4 đến 23.2. |
| 200 · đã duyệt | 67 | 17/8 = 2,125 · II | 15/7 · bị chặn | 4 có R=0,2 từ 2 → loại. 200 phiếu lỗi 15.2. |

**Cách hiểu** — Các tổng khi bị chặn chỉ là tổng tạm, mean và level thực sự là null. Năm bản có điểm cũ đều tự khớp tổng, số dòng tính và loại, không có trường counted và không có dòng excluded. Chạy lại cho tổng khác ở cả 5. Bốn trong năm mất điều kiện phân loại, một giữ loại V. Không có bằng chứng ứng dụng đã ghi đè kết quả duyệt. Với 3 bản approved không có identity trong result, chưa suy ra thiếu bản dự phòng trong settings.

**Cách tái hiện chỉ đọc** — Nạp rules, population, margin, result.plan theo mỗi nghề. Giải mã payload và missing, liên kết theo worker, position_id, shift. Chạy `inspectSurvey` cho mọi phiếu rồi `inspectJob` trong bộ nhớ. So sánh từng dòng bằng code, value, base, minutes, minus, score, excluded. Lặp lại bằng cách chỉ giữ payload của đại diện như O:273–299 (giữ tất cả khi chọn shift). Số lỗi cấp nghề theo thứ tự bảng là **421/260/240/0/171/200** khi nạp đủ và **2/1/1/0/39/1** khi nạp chọn lọc. Kết quả lần hai là mô phỏng nhánh tính, không phải số lỗi UI chắc chắn hiển thị cho bản đã duyệt. P:748–750 ưu tiên bản lưu đã duyệt.

<a id="loi"></a>
## 3. Phát hiện, ảnh hưởng và đề xuất

### 3.1. Kết quả lịch sử, mẫu số và số liệu đầu vào

| ID · mức | Mã, hành vi và bằng chứng | Đề xuất và ca nghiệm thu |
|---|---|---|
| F01 · Rất cao | **3, 4, 15.2, mọi nghề.** Cùng nhãn 03.2025 vẫn tính khác. P:317–346, 513–531, 732–753 giữ tổng approved nhưng `reportPage` chấm lại B/C. O:304–314 lấy kết quả lưu cho danh sách kể cả nghề chưa duyệt. Báo cáo chi tiết có thể chứa cả phiếu mới bị đánh invalid và tổng cũ có loại. Khi confirm/approve, P:524 chặn nếu kết quả không khớp. | Phiên bản hóa riêng thuật toán, ý nghĩa converted và biểu mẫu. Tách rõ bản phát hành với bản tính thử. Khóa tham chiếu thiết bị, danh mục và số liệu tại thời điểm duyệt. Dùng 6 dòng mục 2 làm ca hồi quy, đối chiếu cả danh sách, phụ lục và bản duyệt. Không chạy tính lại ghi đè. |
| F02 · Rất cao, chờ duyệt | **3, 4, 5.** E:67–80, 120–158, 329–348. NB dùng R=C/G rồi tra R−1 cho 3,4. Nếu R≤1, KPH của 3,4 hoặc raw 5 không vượt, tạo 0 và loại khỏi n, nhóm. PL I tr. 45 và Điều 4 khoản 1 điểm b bước 3–4 không ghi cụ thể phép trừ 1, cách xử lý KPH hay quy tắc excluded. Gán 0 khác với một ô không có thang điểm. | Lập biên bản quyết định riêng về R hay phần vượt, KPH, bằng G, dưới G và điều kiện được tính n. Tách số đo, tỷ số, giá trị tra và lý do loại. T02, T03, A01–A03, N01. |
| F03 · Rất cao, chờ duyệt | **12.1.** R:243–247 và E:213–244 luôn làm tròn nửa lên khi có phần lẻ. Không chỉ lấp khoảng trống. 73,5 thuộc <74 nhưng ra 2 thay vì 1. 100,1 và 100,4 thuộc >100 nhưng ra 5 thay vì 6. Với 6 yếu tố, 5 yếu tố còn lại tổng 15, 100,4 làm tổng 20 thay vì 21, có thể đổi IV thành III. | Đối chiếu giá trị gốc trước. Đề xuất giữ kết quả duy nhất theo bảng, treo trường hợp GAP, chỉ áp dụng quy ước đã duyệt và lưu cả giá trị tra. T01, ma trận 12.1. |
| F04 · Cao | **15.2 và B/C.** R:218–228 yêu cầu số hình đúng nguyên. Seeder:215–229, 433, 493, 531, 570, 649, 686 lại dùng 4,5 / 4,2 / 3,5 / 3,6 / 4,6. 1.290/1.500 phiếu không qua kiểm tra này, kể cả khi 15.2 chỉ tham khảo. Seeder kiểm tra những phiếu đầu và có nhánh ném lỗi. Chưa chạy seeder. | Xác minh đó là số hình cá nhân hay bình quân. Không làm tròn 4,5 thành 5. Phân kiểu và giữ chứng từ khi có dữ liệu nhóm. Bổ sung kiểm thử dữ liệu mẫu và đối chiếu missing theo phiên bản. T04, B01. |
| F05 · Cao | **1.1.1c, 1.3, 6.1, 6.2, 16.1, 12.1.** E:112–130, 153–159, R:123–133, 211–217, 297–306. Đầu vào đã quy đổi (converted) bằng 0 vẫn cho 3 điểm ở 1.3/6.1/6.2 dù raw bằng G bị chặn. Chênh nhiệt 0 cho 2. Thiếu sáng trực tiếp 0 cho 1 và không đòi căn cứ kỹ thuật, trong khi cặp lux bằng nhau bị chặn. Nhịp nhóm nhập 0 cho 1, nhịp cá nhân 0 bị chặn. | Kiểm điều kiện áp dụng trước dò khoảng, thống nhất hai đường nhập. Không chặn mọi số 0 vì 21.2 bằng 0 là hợp lệ. A03, B02, N02. |
| F06 · Cao | **21.4, 21.6, 17.2.** E:25–43 chỉ soát thời lượng khi được cung cấp. Tái hiện `21.4 = mức 6, góc 1°, 1/480 phút` vẫn được 6. `21.6 = 5 km` không có phút vẫn được 2, khai đúng 120/480 thì bị từ chối. Ràng buộc >25% bị bỏ qua khi để trống. | Yêu cầu dữ liệu hoặc chứng cứ đủ kiểm điều kiện. Kiểm chéo góc, thời gian, mức chọn, phần trăm. Không tự phân xử mô tả giao nhau. C01–C03. |
| F07 · Cao | **Mã định tính và chỉ tiêu nhóm.** R:125–129, 181–210. Kiểm số cột và ghi chú chưa thể xác thực nội dung. 14.3/14.4 cho nhập % kèm note mà thiếu tử/mẫu. 18 kiểm scope nhưng không xác minh nghề. 10.1/10.2, 17.4, 21.1, 21.3–5, 22.1 cần phân biệt điều kiện lồng nhau. | Thu bằng chứng phân nhóm, tiêu chí chọn và danh sách mẫu, kiểm cả lựa chọn và dữ liệu quan sát. Dùng bộ ca định tính mục 6, không tự chọn mức cao nhất. |
| F08 · Vừa đến cao sát biên | **Số thập phân.** R:34–40 ép qua chuỗi rồi float, R:151 và E:70–75 dùng 15 chữ số có nghĩa, E:108 dùng 14 cho bình quân. Đã tái hiện với đầu vào số 100 → 110,000000000001 ở 14.1, trả 10%, điểm 1. Đây là mất độ phân giải trong phép tính, chưa chứng minh payload bị sửa. | Ghi độ phân giải phương tiện, giữ số gốc và đơn vị. So sánh bằng số thập phân hoặc phân số theo quy tắc được phê duyệt. Không cộng epsilon vào mọi ranh. B03. |
| F09 · Cao, chờ duyệt | **Thời gian và đại diện.** E:164–211, 313–336. Thời gian A bằng tổng phút tại các nguồn được chọn. Bỏ một vị trí cũng có thể đổi mức trừ. Phút B/C độc lập với số phút quan sát và thời lượng thực tế từng chỉ tiêu. Tái hiện 22.2 = 8 giờ, ca 480 nhưng phương án 0 phút vẫn giảm 2 → 1. | Tách căn cứ chọn số đo đại diện khỏi lịch tiếp xúc. Soát chênh và yêu cầu lý do với phút bằng 0, chỉ tiêu toàn ca hay đã dùng thời gian trong bảng. D01–D04. |
| F10 · Cao | **Mọi mã.** `AssessmentPlan.php:28–39` giới hạn limit 1–1440 khi lưu. P:492–514, 696–729 và R:331–339 cho tính trực tiếp với limit ≥ 0,000001 và reference, thiếu kiểm tra nguồn giới hạn phù hợp. Thử E với limit 2.000 trên ca 480 cho trừ 1. Danh mục ồn có 30 giây, phép lưu phút nguyên không biểu diễn được. | Chuẩn hóa đơn vị và cùng bộ kiểm tra tại lưu/tính/duyệt. Liên kết căn cứ có hiệu lực, tránh tự đặt giới hạn. D02–D03. |
| F11 · Cao | **Mọi mã.** R:56–66, E:54–62, 83–110, 288–302. Ba mốc tăng dần và một ghi chú chưa chứng minh ba quan sát phù hợp. B/C chỉ kiểm khoảng cách mốc đầu–cuối ≤ độ dài ca. A ghép theo vị trí và tên ca, không kiểm ngày thực tế hay thời lượng bằng nhau khi lấy trung bình. | Ghi mã ca/ngày, độ dài từng khoảng và đường dẫn biên bản. Phân biệt đo định kỳ có giải trình theo Điều 4 với đo trực tiếp. S03. |
| F12 · Vừa | **Danh mục và cấu hình.** R:87–121 kiểm cú pháp, không tự soát toàn bộ khoảng, cho thay type/unit/bands và weight trong giới hạn. P:80–86, 282–295, 399–418 lưu các cấp độc lập. R:153–157 nhận diện ngoại lệ lạnh theo đúng chuỗi riêng. | Lập bảng thay đổi theo mã và bản có hiệu lực. Chạy lại bộ biên trên mỗi bản, kiểm đổi khoảng trắng ở 1.1.1b và phân biệt mã pháp lý với hậu tố nội bộ. |

### 3.2. Sự đồng nhất giữa các lớp

| ID · mức | Đường dữ liệu, sai lệch | Đề xuất và test |
|---|---|---|
| F13 · Cao | **Trung bình I–VI.** B:88–94, `src/occupation/ui.jsx:9` tối đa 5 số lẻ. W:130–139, 363, 409 ép 2 số lẻ cho trung bình, tối đa 4 cho trị số. Đã tạo rồi đọc lại XLSX, XML của cả hai DOCX trong bộ nhớ. Với 20/9, Excel và Word thường in 2,22222, Word Bảo Châu in 2,22 loại III dù W:266–267 quy định 2,22 thuộc II. | In tổng/n và đủ chữ số phân biệt ngưỡng, ghi rõ hiển thị xấp xỉ. Giữ nguyên phân loại từ giá trị chưa làm tròn. X01. |
| F14 · Cao | **Đơn vị tại ngày duyệt.** P:195–200, 337–343, 528 lưu hoặc dùng identity cho từng nghề. P:646–685 và W:278–291, 525–529 lấy project hiện tại cho mọi nghề. Thử OLDQA đã lưu và NEWQA hiện tại cho Word dự án chỉ ra NEWQA. `approvedOnly` chỉ lọc trạng thái. W:8–12 còn có giá trị mặc định cho bên đánh giá. | Dùng thông tin đúng phiên bản được duyệt cho từng phiếu, cảnh báo thiếu hoặc khác đơn vị. Không điền thông tin chưa xác minh. X02. |
| F15 · Cao | **n và xuất tệp.** `src/utils/observation.mjs:24–32` kiểm tổng, số dòng không loại và sai số 1e−9, bỏ qua nếu mean null. Đã thử thay level thành I cho 20/9, vẫn qua. Không kiểm n≥6, ba nhóm, yếu tố trùng hay mức trừ. W:487–529 không gọi verifySummary. `wordTemplate.test.mjs:42–50` dùng mẫu approved n=3. Đây là lỗ hổng kiểm tra xuất, chưa chứng minh backend duyệt được n=3. | Một bộ kiểm tra chung cho dữ liệu đầu ra, không tự chữa báo cáo. X03. |
| F16 · Vừa | **Thời gian, dòng loại, số 0.** W:253 thiếu nhánh 50% thời gian cho phép, W:343 để trống ghi chú dòng excluded dù công thức có thể còn lý do. B:89–91 có ghi chú loại và bảng diễn giải ở loại 8/9. Nếu thiếu counted, O:310, B:50/90, `Results.jsx:465` đếm mọi dòng, W:362 và verifySummary lọc excluded. Chưa gặp bản cũ vừa thiếu counted vừa có excluded trong 5 tổng đã lưu. | Ghi rõ “loại khỏi n” cạnh từng dòng. Dùng chung phép đếm và căn cứ trừ. Kiểm X04 và D02. |
| F17 · Vừa | **Excel và xem trước.** `src/occupation/Inputs.jsx:83–128` dùng sheet đầu, cell.text, chặn công thức, mẫu 14 cột coi là converted. `src/utils/environment.mjs:136–201` có bộ so khoảng riêng, không diễn đạt đủ toán tử R:69–86. B:8–9, 137–171 xuất tất cả thành chuỗi. XLSX thử nghiệm trả kiểu String kể cả tổng và n. | Cảnh báo tệp cũ nhập mức đo thay vì mức vượt. Nếu cần tính tiếp trong Excel, tách cột số gốc, số tra và đơn vị. X05. |
| F18 · Vừa | **Kết quả bài thử.** `src/components/Tests/ReactionTest.jsx:76,102` làm tròn từng lượt thành ms rồi lấy trung bình. `AttentionTest.jsx:113,187` lưu giây đến 0,01. `MemoryTest.jsx:72` làm tròn % hiển thị. `src/utils/measurement.mjs:1` và `Survey.jsx:164–205` lấy seconds/avg/score. R:220–227 so score trí nhớ khi có bài thử, chưa tái tính chuỗi phản xạ từ từng lượt. | Xác định độ phân giải đo, bảo toàn chuỗi lượt và bằng chứng sửa tay. Không đưa xếp hạng bài thử độc lập từ `src/utils/ranking.js` vào I–VI. B03. |
| F19 · Cao | **1.1.2 và 9.** B:57–58, `src/utils/environment.mjs:190` ghép đáp án định tính với °C hoặc mSv/năm. X06 tái hiện số đo không có trong nguồn. | Với lựa chọn, xuất tên mức ở cả ba lần và cột đại diện. Không suy ra liều hoặc nhiệt độ từ số điểm. |

**Cấu trúc lưu** — `database/migrations/2026_01_01_000001_adopt_plld_business_tables.php:44–151` khai báo rules/result và payload khảo sát dạng longText, đo A dạng text, phút nguyên, margin decimal(6,3). E:354–361 chuyển JSON. P:289–295, 787–799 giới hạn e tối đa 3 chữ số thập phân khi tạo và sửa. P:760–780 lưu nguyên form và trạng thái, P:830–857 và 894–901 kiểm phép đo trước lưu. `src/occupation/Reports.jsx:12–39` xuất từng nghề từ report, đọc reportPage theo 50 người cho 2/8/10, Word trọn dự án dùng projectReport. Một nghề tại nhiều nơi cần phiếu riêng từng nơi theo chú thích PL II. Mô hình job có site, B:25 và W:285–299 ghi nơi trên phiếu. Không gộp các nơi thành một điểm.

<a id="bang"></a>
## 4. Ma trận đối chiếu Phụ lục I

Số sau **tr.** là trang in trên Công báo. K chỉ dòng định nghĩa. Dãy sáu ô theo thứ tự **1 → 6** là chuẩn đối chiếu độc lập đọc từ PDF, đã viết lại theo ký hiệu toán học. Dấu ngoặc vuông gồm đầu mút, ngoặc tròn loại đầu mút, dấu chấm trong dãy là thập phân, dấu phẩy tách hai đầu. **—** là ô không có điểm, **?** là ký hiệu cần giải thích. Cột “chọn” ghi những mức có mô tả. Mỗi hàng liên kết với bộ ca cùng mã tại mục 6. Mức **chờ** chỉ áp dụng cho vùng chưa rõ, không kết luận sai cho cả mã.

**Cách hiểu** — Các tổng khi bị chặn chỉ là tổng tạm, mean và level thực sự là null. Năm bản có điểm cũ đều tự khớp tổng, số dòng tính và loại, không có trường counted và không có dòng excluded. Chạy lại cho tổng khác ở cả 5. Bốn trong năm mất điều kiện phân loại, một giữ loại V. Không có bằng chứng ứng dụng đã ghi đè kết quả duyệt. Với 3 bản approved không có identity trong result, chưa suy ra thiếu bản dự phòng trong settings.

**Đường hàm** — K:70–105 ghép đơn vị và kiểu theo thứ tự, suy nhóm từ phần nguyên của mã. R:69–86, 123–178 dò khoảng, R:179–282 tính đầu vào, R:283–317 trả trạng thái. Nhóm A đi qua E:83–163, nhóm B/C qua E:9–65. Mọi mã chính đi qua E:246–352. Với Δ, giá trị tra là số đo trừ G hoặc mức vượt đã quy đổi. R trong biểu thức nồng độ là tỷ số C/G. Dấu “trống” chỉ thiếu khoảng ở miền đang xét, không phải 0 điểm. Đề xuất chung cho khoảng thiếu hoặc trùng là giữ đầu vào, báo lý do và chờ duyệt. Với mã không có sai lệch riêng, giữ đúng dấu theo bảng và khóa bằng ca biên.

### A · Môi trường lao động, yếu tố 1–10

| Mã · tên · đơn vị | PL I tr. / K | Cột điểm 1 → 6 hoặc mức chọn | Logic, ngoại lệ, test trọng tâm | Mức |
|---|---|---|---|---|
| **1.1.1a** Nóng trong nhà · °C | 44 / 12 | `[20,22] / (22,27] / (27,32] / (32,40] / (40,46] / >46` | 20–22 ở mức 1. Dưới 20 không có cột nóng. Không tự chuyển nhánh. | Thấp |
| **1.1.1b** Lạnh trong nhà · °C | 44 / 13 | `[20,22] / [18,20) / [11,18) / [0,11) / ? / <-10` | Trên 22 trống. Vùng [−10,0) mơ hồ, R:153–157 dừng, kể cả −10. Không suy ra dấu âm. | Vừa · chờ |
| **1.1.1c** Chênh trong–ngoài · °C | 44 / 14 | `— / <1 / [1,5] / (5,8] / (8,14] / >14` | Phải là trong cao hơn ngoài. 0 vẫn ra 2, F05. Không dùng nhiệt độ tuyệt đối. | Cao |
| **1.1.2** Ngoài trời · °C | 44 / 15 | Chọn 4 | Chỉ mức 4 trước 1.2. Giá trị chọn 4 không phải 4°C. Không dùng avg cho lựa chọn. X06. | Cao |
| **1.2** Ẩm và gió · % và m/s | 44 / 16 | Điều chỉnh +1 | R:264–271 nếu ẩm >90 và gió =0. Không có dòng riêng trong n. Áp cả 1.1.1c và 1.1.2, quá 6 thì dừng. A04. | Cao · chờ phạm vi |
| **1.3** Bức xạ nhiệt · W/m² | 44 / 17 | `— / — / ≤10 / (10,20] / (20,50] / >50` | Δ, đúng 10 ra 3 theo PDF. 0 converted ra 3, F05. | Cao |
| **2.1** Áp suất vượt chuẩn · atm | 44 / 18 | `— / — / [0.2,0.6] / [0.7,1.8] / [1.9,3] / >3` | Δ. Trống dưới 0,2 và (0,6;0,7), (1,8;1,9). Thử 0,65 và 1,85. | Thấp |
| **2.2** Độ cao · m | 45 / 19 | `=100 / (100,500] / (500,1000] / (1000,2000] / (2000,4000] / >4000` | 100 là điểm đơn. Dưới 100 trống. Việc áp ngưỡng 25% cho cả độ cao cần xác nhận. | Vừa · chờ |
| **3** Hơi khí độc · lần | 45 / 20 | `— / <1 / [1,1.5] / (1.5,2] / (2,3] / >3` | Tra E=R−1 khi R>1. F01–02. Thử R=1,7 → E=0,7 → 2. | Rất cao |
| **4** Bụi · lần | 45 / 21 | `— / <1 / [1,2] / (2,5] / (5,10] / >10` | Tra E=R−1 khi R>1. F01–02. T02, R=2 → E=1 → 3. | Rất cao |
| **5** Ồn · dBA | 45 / 22 | `— / — / [1,5] / (5,10] / (10,15] / >15` | Δ, (0;1) trống. Không đưa 99,3 tuyệt đối vào cột mức vượt. F02, T03. | Rất cao |
| **6.1** Rung gia tốc · m/s² | 45 / 23 | `— / — / <1 / [1,1.4] / (1.4,2] / (2,2.8]` | Δ. Trên 2,8 trống, không kéo dài mức 6. F05. | Cao |
| **6.2** Rung vận tốc · cm/s | 45 / 24 | `— / — / <1 / (1,2] / (2,3] / >3` | Δ. Chính xác 1 trống. Kiểm m/s sang cm/s. F05. | Cao |
| **7.1** Điện trường radio · V/m | 45 / 25 | `— / — / [1,5] / (5,10] / (10,20] / >20` | Δ. Dưới 1 trống, đúng 1 ra 3. | Vừa · chờ |
| **7.2** Từ trường radio · A/m | 45 / 26 | `— / — / [1,5] / (5,10] / (10,20] / >20` | Δ. Dưới 1 trống, không đổi A/m thành V/m. | Vừa · chờ |
| **8.1** Điện trường công nghiệp · kV/m | 45 / 27 | `— / — / (1,5] / (5,10] / (10,15] / >15` | Δ. Đến hết 1 trống, đúng 1 khác 7.1. 1 kV/m = 1.000 V/m. | Vừa · chờ |
| **8.2** Từ trường công nghiệp · A/m | 45 / 28 | `— / — / (1,5] / (5,10] / (10,15] / >15` | Δ. Đến hết 1 trống, 15 ra 5. | Vừa · chờ |
| **9** Ion hóa · mSv/năm | 46 / 29 | Chọn 6 | Chọn tiếp xúc trực tiếp ra 6. Giá trị chọn không phải liều 6 mSv. Kiểm Điều 4 khoản 2 và X06. | Cao · chờ |
| **10.1** Nguồn lây · mức | 46 / 30 | Chọn 2, 3, 4, 5, 6 | 2 chưa rõ nguy cơ, 3 có nguy cơ, 4–6 theo C/B/A. Cần xác minh nhóm, F07. | Cao |
| **10.2** Sinh vật khác · mức | 46 / 31 | Chọn 2, 3, 4, 5, 6 | Loại trừ trường hợp 10.1. Xét nguy cơ, mức bệnh, khả năng phòng chữa. F07. | Cao |

### B · Tâm sinh lý, yếu tố 11–17

| Mã · tên · đơn vị | PL I tr. / K | Cột điểm 1 → 6 hoặc mức chọn | Logic, ngoại lệ, test trọng tâm | Mức |
|---|---|---|---|---|
| **11** Năng lượng · kcal/ca | 47 / 32 | `<900 / [900,1270] / [1271,1790] / [1791,2180] / [2181,2350] / >2350` | Trống (1270;1271), (1790;1791), (2180;2181). Đầu vào cả ca, không phải kcal/giờ. | Thấp |
| **12.1** Nhịp tim nhóm · nhịp/phút | 47 / 33 | `<74 / [74,80] / [81,85] / [86,90] / [91,100] / >100` | Trống (80;81), (85;86), (90;91). HALF_UP còn đổi vùng rõ, F03, T01. | Rất cao |
| **12.2** Tăng HA tâm thu · mmHg | 47 / 34 | `≤10 / [11,20] / [21,30] / [31,40] / [41,50] / ≥51` | Cuối trừ đầu. Trống (10;11), (20;21), (30;31), (40;41), (50;51). | Thấp |
| **12.3** Tăng áp lực mạch · mmHg | 47 / 35 | `≤40 / [41,45] / [46,50] / [51,55] / [56,60] / ≥61` | Cuối trừ đầu của áp lực mạch. Trống (40;41), (45;46), (50;51), (55;56), (60;61). Không tự suy từ HA tâm thu. | Thấp |
| **13** Sức bền lực cơ · % | 47 / 36 | `≤20 / (20,30] / (30,40] / (40,50] / (50,70] / >70` | % giảm. Tăng sức bền sinh số âm, vẫn vào mức 1. Khác cách lưu cải thiện của 15.2. | Thấp |
| **14.1** Phản xạ thị giác · % | 47 / 37 | `≤10 / (10,20] / (20,30] / (30,40] / (40,50] / >50` | % tăng. Dùng cùng đơn vị đầu–cuối. Cải thiện chuyển 0, F08, F18. | Cao |
| **14.2** Phản xạ thính giác · % | 47 / 38 | `≤10 / (10,20] / (20,30] / (30,40] / (40,50] / >50` | % tăng. Từ 100 đến 150 đúng 50%, mức 5. F18. | Cao |
| **14.3** Giảm CFF · % | 47 / 39 | `≤10 / (10,30] / (30,50] / (50,70] / (70,90] / >90` | % người giảm. Không dùng % giảm tần số một cá nhân. F07. | Cao |
| **14.4** Trội giao cảm · % | 48 / 40 | `≤10 / (10,30] / (30,50] / (50,70] / (70,90] / >90` | % người trong mẫu. Kiểm phân nhóm, không dùng nhịp/phút. F07. | Cao |
| **15.1** Hoạt động não lực · mức | 48 / 41 | Chọn 1, 2, 3, 4, 5, 6 | Phức tạp, tìm thông tin, áp lực, phối hợp và trách nhiệm. F07. | Cao |
| **15.2** Giảm trí nhớ · % | 49 / 42 | `≤5 / (5,15] / (15,25] / (25,35] / (35,45] / >45` | % giảm theo số đúng đầu ca. Không chấm trên % số hình đúng đã làm tròn. F04, T04. | Cao |
| **16.1** Thiếu sáng · lux | 49 / 43 | `≤30 / (30,50] / (50,100] / (100,150] / (150,200] / >200` | Thiếu = yêu cầu − đo. 30 thuộc 1. Đòi lý do công nghệ/kỹ thuật. F05. | Cao |
| **16.2** Chi tiết nhìn · mm | 49 / 44 | `>5 / [1,5] / [0.5,1) / [0.3,0.5) / [0.1,0.3) / <0.1` | Thang giảm. 5 và 1 cùng mức 2. 0 vẫn vào mức 6, cần kiểm kích thước dương. | Vừa · chờ |
| **16.3.1** Màn hình chữ, số · giờ | 49 / 45 | `<1 / [1,2) / [2,3) / [3,4) / [4,6] / >6` | 1, 2, 3, 4 chuyển mức. 6 vẫn 5. E:48 kiểm không quá ca. | Thấp |
| **16.3.2** Màn hình đồ thị · giờ | 49 / 46 | `<1 / [1,3) / [3,5) / [5,6) / [6,7] / >7` | 1, 3, 5, 6 chuyển mức. 7 vẫn 5. Không dùng ngưỡng chữ. | Thấp |
| **17.1** Đối tượng đồng thời · đối tượng | 49 / 47 | `<5 / [5,10] / [11,25] / [26,30] / [30,50] / >50` | Nguyên. 30 trùng 4 và 5. (10;11), (25;26) là khoảng giữa số nguyên. | Vừa · chờ |
| **17.2** Tập trung chú ý · % | 49 / 48 | `<25 / [25,50] / [51,75] / [76,90] / [91,95] / >95` | 100×phút/ca. Trống (50;51), (75;76), (90;91). F06. | Cao |
| **17.3** Thử chú ý · % | 49 / 49 | `≤10 / (10,20] / (20,30] / (30,40] / (40,50] / >50` | % tăng thời gian. Số lỗi không tham gia công thức. F18. | Cao |
| **17.4** Nghe lời và tín hiệu · mức | 49–50 / 50 | Chọn 1, 2, 3, 4, 5, 6 | Phải xét nhiễu, tỷ lệ và khoảng cách. Mốc 70 chạm hai mô tả, 90–99 cần soát. F07. | Cao |
| **17.5** Phải nói · giờ/tuần | 50 / 51 | `<8 / [8,16) / [16,20) / [20,25) / [25,30) / >30` | Đúng 30 giờ trống, 29,999 ra 5, 30,001 ra 6. Không có chặn trên theo tuần. | Vừa · chờ |

### C · Ecgônômi và tổ chức lao động, yếu tố 18–23

| Mã · tên · đơn vị | PL I tr. / K | Cột điểm 1 → 6 hoặc mức chọn | Logic, ngoại lệ, test trọng tâm | Mức |
|---|---|---|---|---|
| **18** Tiếp nhận tín hiệu · tín hiệu/giờ | 50 / 52 | `<25 / [25,75] / [76,175] / [176,300] / [301,400] / >400` | Chỉ cơ yếu, bưu điện viễn thông, tin học. Trống (75;76), (175;176), (300;301). F07. | Cao |
| **19.1** Lặp thao tác · giây | 50 / 53 | `>40 / [30,40] / [20,29] / [10,19] / [6,9] / <5` | Giây/chu kỳ. Trống [5;6), (9;10), (19;20), (29;30). 0 trực tiếp vẫn ra 6. | Vừa · chờ |
| **19.2** Số thao tác · thao tác | 50 / 54 | `>15 / [10,15] / [6,9] / [3,5] / [2,3] / <2` | Nguyên. 3 trùng 4 và 5. (5;6), (9;10) không có số nguyên. 0 vẫn ra 6. | Vừa · chờ |
| **20.1** Chuyển động nhỏ · động tác/giờ | 50 / 55 | `<1000 / [1000,2000] / (2000,3000] / (3000,4000] / (4000,5000] / >5000` | Quy về giờ. 2.000 còn ở mức 2. Xác định đúng nhóm ngón, cổ tay, cẳng tay. | Thấp |
| **20.2** Chuyển động lớn · động tác/giờ | 50 / 56 | `<250 / [250,500] / (500,750] / (750,1000] / (1000,1500] / >1500` | Quy về giờ. 1.500 còn ở 5. Tách vai, cánh tay, cẳng chân. | Thấp |
| **21.1** Giá cao, dây treo · mức | 51 / 57 | Chọn 2, 3, 4, 5, 6 | 2 và 5 m đều mức 3. Trên 5 xét treo người, không gian hạn chế. F07. | Cao |
| **21.2** Địa hình dốc · độ | 51 / 58 | `=0 / (0,10] / (10,15] / (15,30] / (30,45] / >45` | 0 ra 1. Phần mềm giới hạn 0–90°, không nhập tỷ lệ dốc phần trăm. | Thấp |
| **21.3** Tư thế làm việc · mức | 51 / 59 | Chọn 1, 2, 3, 4, 5, 6 | Đối chiếu vật nặng, mức gò bó và tỷ lệ ca. F07. | Cao |
| **21.4** Cúi khom · mức | 52 / 60 | Chọn 1, 2, 3, 4, 5, 6 | Đối chiếu cả góc và phần ca. Điều kiện “dưới” và “tới” lồng nhau. F06. | Cao |
| **21.5** Cúi gập nhiều lần · mức | 52 / 61 | Chọn 1, 2, 3, 4, 5, 6 | Đối chiếu cả góc và số lần trong ca, không dùng tỷ lệ thời gian thay số lần. F07. | Cao |
| **21.6** Đi lại · km/ca | 52 / 62 | `=4 / (4,7] / (7,10] / (10,17] / (17,25] / >25` | 4 là điểm đơn. Dưới 4 trống. Bắt buộc kiểm >25% ca thao tác. F06. | Cao |
| **22.1** Ca kíp · mức | 53 / 63 | Chọn 3, 4, 5, 6 | Hai ca không đêm → 3. Xét ca đêm, >70%, thay ca bất ổn. F07, F09. | Cao |
| **22.2** Giờ lao động · giờ | 53 / 64 | `— / ≤8 / [9,11] / =12 / — / —` | Trống (8;9), (11;12) và trên 12. E:51 bắt khớp ca, chưa bắt khớp phút chọn. F09. | Cao |
| **23.1** Nội dung công việc · mức | 53–54 / 65 | Chọn 1, 2, 3, 4, 5, 6 | Đối chiếu quyền quyết định, khẩn cấp, nguy hiểm, trách nhiệm. F07. | Cao |
| **23.2** Trách nhiệm · mức | 54 / 66 | Chọn 1, 2, 3, 4, 5, 6 | Đối chiếu trách nhiệm cá nhân, tập thể, hậu quả và bí mật. F07. | Cao |

<a id="tong-hop"></a>
## 5. Công thức, mẫu và điều kiện chốt kết quả

### 5.1. Từ phép đo đến điểm gốc

- **A** — E:83–163 kiểm 3 thời điểm, 3 kết quả và basis. Chọn một lần 1/2/3 hoặc avg trong trường hợp hỗ trợ. NB bình quân số học nhiệt độ, nồng độ đo thô. Với ồn ba khoảng bằng nhau dùng `10 log10[(Σ 10^(Li/10))/3]` có chuẩn hóa theo cực đại. Không lấy trung bình số học dBA. Với 3,4 chế độ converted đã là R, không chia G lần nữa. KPH chỉ có nhánh đặc biệt cho 3,4 raw. Không trộn KPH vào avg. Một bộ đo có KPH ở lần không chọn cũng chặn ghép nhiều nguồn theo E:190–191.
- **Giới hạn và đơn vị** — `EnvironmentStandards.php:90–187` tra hiệu lực theo mã, điều kiện và ngày, giữ bản cũ khi thuộc tính nhận diện khớp. Đường nhập tay/khách cũ thiếu standardId có thể bỏ kiểm danh mục. Hệ số ngày/tuần là `(h0/h)×(T−h)/(T−h0)` với (8,24) hoặc (40,168). ppm được tính bằng `G×24,45/M` cho cấu hình phù hợp. Các nhánh khác chia hằng số cho tần số MHz hoặc `(phút/60+2)`. Đối chiếu JS `environment.mjs:72–119`. Đây là các phép tính của mô-đun quy chuẩn liên quan, không gán chúng cho PL I. Kiểm thử đề xuất G=10, h=12 ngày → 5. M=24,45 giữ trị số. Kiểm 0,065/1/10 MHz, 30/480 phút và hai phía, ba mốc qua ngày thay phiên bản. Xác minh đơn vị, loại bụi, chủng hóa chất, khoảng lấy mẫu, giới hạn thời gian và căn cứ riêng trước khi dùng thực tế.
- **B/C** — R:194–241. Với D đầu, C cuối, 12.2/12.3 dùng C−D. 14.1/14.2/17.3 dùng `100(C−D)/D`, 13/15.2 dùng `100(D−C)/D`, các tỷ lệ này cần D>0. NB nếu cải thiện, 14.1/14.2/15.2/17.3 giữ rawChange nhưng đánh giá mức bất lợi 0%. 13 và chênh lệch huyết áp giữ dấu âm. 14.3/14.4 dùng `100×số người đạt điều kiện/số người khảo sát`. 17.2 dùng tỷ lệ thời gian ca. 18, 20.1 và 20.2 dùng `số lần×60/phút`. 19.1 dùng `giây/số chu kỳ`. Với trường dẫn xuất, chênh ≥10⁻⁶ so với giá trị cung cấp bị từ chối, nhưng có thể nhập trực tiếp nếu không có hai trường nguồn. Riêng 16.1 và 17.2 sau kiểm vẫn tra value do khách gửi, nên cần thử sai lệch 0,0000005 quanh ngưỡng.
- **Ghi nhận** — PL I tr. 55 yêu cầu ba thời điểm thích hợp, nhóm tâm sinh lý cùng ca và có thiết kế thử, dụng cụ đáp ứng yêu cầu. Không suy ra yêu cầu lấy trung bình cộng mọi chỉ tiêu. Đối chiếu E:9–65, R:56–66, `src/occupation/Survey.jsx:115–159,210–214`. F11 nêu giới hạn của kiểm tra tự động.

### 5.2. Ba mẫu số khác nhau

| Đại lượng | PL và cách triển khai | Kết luận |
|---|---|---|
| Số người cần lấy mẫu | Điều 4.1.a tr. 39–40. `n_mẫu = N/(1+N×e²)` với e dạng tỷ phần. Doanh nghiệp có N<1.000 cho phép tới 20%, N≥1.000 tới 10%, toàn ngành tới 10%. R:325–330 nhận e theo %, chia 100 và dùng ceil sau khi trừ 10⁻¹⁰. E:250–262 yêu cầu từ cỡ mẫu này đến N người. | Công thức doanh nghiệp khớp. Làm tròn lên và ngưỡng chống sai số là NB. Không thấy cờ toàn ngành ở nhánh này, nên không dùng mốc 20% cho toàn ngành. Số lượng đủ chưa chứng minh đại diện loại hình, quy mô, vùng, miền. |
| Số người của chỉ tiêu | 12.1 yêu cầu bình quân nhóm trong ca. E:213–244 chọn các phiếu cùng tên ca, cùng số phút, đã hoàn tất, đánh dấu cá nhân, trọng số bằng nhau. Hoặc dùng nhóm đã ghi sẵn trên một phiếu có note. 14.3/14.4 dùng mẫu riêng. | NB lựa chọn đại diện và cách chứng minh nhóm. Ca khác không tự gộp. Không dùng số người làm mẫu số điểm nghề. Chưa đối chiếu sample với danh sách người và thời điểm thực đo. |
| n yếu tố của nghề tại một nơi | Điều 4.1.b bước 1–4. Ít nhất 6 yếu tố khác nhau đủ A/B/C. Mỗi yếu tố 1 chỉ tiêu chính. `AssessmentPlan.php:48–88` và E:304–349 kiểm trùng, phụ cùng yếu tố chỉ tham khảo. E dùng số dòng không excluded. | Không lấy trung bình các loại cá nhân, không cộng chỉ tiêu phụ, không tự lấy mức xấu nhất. Nghề được chấm từ một nguồn đại diện có lý do cho từng mã, có thể là các người khác nhau. Việc chọn ai, ca nào và loại dòng nào cần chứng cứ và phê duyệt. |

**Nhóm nghề** — B:96–113 thống kê số hồ sơ từng loại theo nhà máy/bộ phận/tên nghề. Không phải phép bình quân nghề. Cần tách nơi đánh giá, phân biệt các phiên bản cùng nơi khi đếm. P:368–378 cho tạo phiên bản mới, P:649 lấy tất cả hồ sơ thỏa bộ lọc. Kiểm tình huống cùng nghề có hai nơi và một nơi có hai phiên bản đã duyệt để tránh hiểu số phiếu là số nghề duy nhất. Với trường hợp đặc thù thuộc Điều 4 khoản 2 (kể cả nguy cơ nghiêm trọng thiếu yếu tố/nhóm hoặc các trường hợp điểm c), chuyển xem xét theo phương pháp và thẩm quyền tương ứng. Không lấp đủ sáu bằng cách thêm điểm 0.

### 5.3. Giá trị 0, trạng thái và thời gian tiếp xúc

| Trạng thái | Hành vi hiện tại | Được tính n? |
|---|---|---|
| value=0 hợp lệ | R:306 trả zero. 21.2 địa hình 0° được 1. 15.2 không giảm được 1. | Có nếu làm chính, có điểm và không excluded. |
| base=1, minus=1 | PL II cột 7 bằng cột 4 trừ cột 6. E:336 cho score=0, không tự nâng lên 1. | Có, vẫn góp nhóm. Không đồng nhất với dòng bị loại. |
| KPH hoặc không vượt ở các nhánh F02 | base=0, excluded=true, cưỡng chế minus=0. | Không theo NB. Cần duyệt. |
| na | Phải có note. Tính vào số mục đã xử lý B/C. Không có base. | Không. Nếu được chọn chính sẽ bị chặn. |
| pending, empty, invalid | Chưa đánh giá, thiếu hoặc không hợp lệ, gồm GAP/OVERLAP. E:58–62 chặn hoàn tất ngay cả ngoài phương án chính. | Không. Không đổi thành 0. |
| sample | 12.1 cá nhân dương, có nguồn. Phiếu có thể hoàn tất. | Không riêng lẻ. Kết quả nhóm chỉ tính một lần. |

**Thời gian** — Điều 4.1.b bước 3 tr. 40, R:118, 331–339, K:102. Dùng dấu **<**. Mặc định 50% ca. Hóa chất độc, điện từ trường, rung, ồn, bức xạ ion hóa, thay đổi áp suất, nguy cơ gây bệnh truyền nhiễm áp 25%. Mã short của phần mềm là cả yếu tố 2, 3, 5, 6, 7, 8, 9 và riêng 10.1. Bụi 4 và 10.2 mặc định 50%. Nếu có thời gian cho phép L, phần mềm ưu tiên L/2 thay ngưỡng theo ca và chỉ trừ một lần. Việc xác định đúng L, trường hợp điều kiện đồng thời, 2.2, 10.2 có nguy cơ lây, giảm thêm cho mã đã chứa thời gian cần soát chuyên môn. Không tự cộng hai lần trừ. A phân bổ mỗi vị trí từ 1 phút, tổng phải khớp ca. B/C nhận 0 đến số phút ca. Trường limit tách biệt standardLimit (nồng độ, tiếng ồn hoặc đại lượng vật lý).

### 5.4. Trung bình và loại

PL II và Điều 4.1.b bước 4–5. E:342–351 dùng tổng điểm đã trừ chia n. Có lỗi thì không tính trung bình và loại. R:318–324 không làm tròn trước phân loại. Điều 3 xếp I–III vào nhóm thông thường, IV nặng nhọc, độc hại, nguy hiểm và V–VI mức đặc biệt.

| Biên b | grade(b−0,00001) | grade(b) | grade(b+0,00001) |
|---:|---|---|---|
| 1,01 | I | I | II |
| 2,22 | II | II | III |
| 3,37 | III | III | IV |
| 4,56 | IV | IV | V |
| 5,32 | V | V | VI |

15 phép gọi grade đều khớp. Các biên trên là kiểm thử hàm, không phải mọi phân số đều tạo được từ 6–23 điểm nguyên. grade dùng độc lập không chặn giá trị phi lý như −1 hoặc 7. Đề xuất chặn đầu ra ngoài miền có thể đạt trước phát hành.

<a id="test"></a>
## 6. Bộ ca kiểm thử và biên bản chạy

**Đã chạy, không tạo tệp test.** `php tests/occupation.php` thành công. `node --test --test-reporter=dot` với `src/utils/{observation,environment,assessmentPlan,wordTemplate}.test.mjs` qua 16 bài. Kiểm tra bổ sung qua PHP CLI và Node trong bộ nhớ, không gọi thao tác ghi của ứng dụng. Không chạy lại toàn bộ Laravel, không kiểm giao diện trình duyệt hoặc mở Office để duyệt bố cục in. Không chạy build vì phạm vi chỉ audit.

### 6.1. Kết quả biên của từng mã

Tự dựng chuẩn khoảng tại mục 4 từ ảnh Công báo, độc lập với hàm PHP. **1.209 lượt M** qua `matchBands` cho 41 mã định lượng và 13 mã chọn. 978 trúng đúng một cột, 225 GAP, 2 OVERLAP và 4 trường hợp lạnh dừng bằng ngoại lệ. Không lệch chuẩn đối chiếu đã ghi, trong đó ký hiệu lạnh được đánh dấu chưa rõ. **1.209 lượt P** chạy lại với cùng con số qua `measureResult` cho A và `scoreAnswer` cho B/C. Có 210 lượt khác M, bao gồm chặn đầu vào, đổi đại lượng 3/4 và làm tròn 12.1. Không coi 210 lượt này là 210 lỗi. M bỏ qua điều kiện đầu vào. P chưa xét ca, trạng thái và điều kiện duyệt toàn nghề.

**Cách đọc và tái tạo test** — Mỗi hàng dưới là một bộ test có ID bằng mã chỉ tiêu. Với mỗi mốc b trong cột thứ hai, chạy lần lượt b−0.001, b, b+0.001. Mỗi bộ ba dưới cột M và P theo đúng thứ tự đó, ngăn cách bằng dấu cách. Ví dụ `3G4` là dưới biên ra 3, đúng biên trống, trên biên ra 4. **O** trùng 4 và 5, **?** lạnh cần đối chiếu, **X** chặn do đầu vào/điều kiện, **0** là loại ở P. Với mã chọn, từng ký tự tương ứng một giá trị trong danh sách, kể cả 0, 7, 2.5 và mọi ô gạch chéo. **=** tức P giống M. Cột cuối là điểm giữa từng cặp mốc tăng dần và cuối cùng 100000, mỗi ký tự là một phép thử, dạng M / P. Gộp đầu vào trùng khi đếm.

Mốc 0, −273.15, 90, 100 còn được thêm khi là giới hạn miền phần mềm. Cho A nhập ba giá trị giống nhau, pick=1, converted, ẩm 50, gió 1, ba mốc đúng thứ tự và basis. Với 3/4 cột M coi số là đại lượng tra, P coi chính số đó là R nên phải đọc cùng F02. Với 12.2/12.3 lấy đầu 1000, cuối 1000+x. Với % tăng/giảm dùng đầu 1000, cuối 1000±10x để dựng đúng x, làm sạch phép dựng đầu vào thử đến 5 số lẻ. Đây là dữ liệu toán học để thử hàm, không phải mẫu sinh lý. Mã 15.2 có thể bị X vì số hình không nguyên. B/C có note, mã 18 có scope hợp lệ. Kỳ vọng PL cho mức duy nhất là cột M khi đã bảo đảm điều kiện và đúng đại lượng. Nếu trống, mâu thuẫn hoặc thiếu căn cứ, yêu cầu giữ số gốc, chờ quyết định, không lấy P làm chuẩn pháp lý.

| Mã | Mốc hoặc giá trị chọn | M · bảng | P · đường nhập | Giữa và xa M / P |
|---|---|---|---|---|
| 1.1.1a | 0 20 22 27 32 40 46 | `GGG G11 112 223 334 445 556` | `XGG G11 112 223 334 445 556` | `G123456 / =` |
| 1.1.1b | -273.15 -10 0 11 18 20 22 | `666 6?? ?44 433 322 211 11G` | `X66 6XX X44 433 322 211 11G` | `6?4321G / 6X4321G` |
| 1.1.1c | 0 1 5 8 14 | `222 233 334 445 556` | `X22 233 334 445 556` | `23456 / =` |
| 1.1.2 | 0 1 2 3 4 5 6 7 2.5 | `GGGG4GGGG` | `XXXX4XXXX` | — |
| 1.3 | 0 10 20 50 | `333 334 445 556` | `X33 334 445 556` | `3456 / =` |
| 2.1 | 0 0.2 0.6 0.7 1.8 1.9 3 | `GGG G33 33G G44 44G G55 556` | `XGG G33 33G G44 44G G55 556` | `G3G4G56 / =` |
| 2.2 | 0 100 500 1000 2000 4000 | `GGG G12 223 334 445 556` | `XGG G12 223 334 445 556` | `G23456 / =` |
| 3 | 0 1 1.5 2 3 | `222 233 334 445 556` | `X00 002 222 233 445` | `23456 / 02236` |
| 4 | 0 1 2 5 10 | `222 233 334 445 556` | `X00 002 233 444 555` | `23456 / 02456` |
| 5 | 0 1 5 10 15 | `GGG G33 334 445 556` | `XGG G33 334 445 556` | `G3456 / =` |
| 6.1 | 0 1 1.4 2 2.8 | `333 344 445 556 66G` | `X33 344 445 556 66G` | `3456G / =` |
| 6.2 | 0 1 2 3 | `333 3G4 445 556` | `X33 3G4 445 556` | `3456 / =` |
| 7.1 | 0 1 5 10 20 | `GGG G33 334 445 556` | `XGG G33 334 445 556` | `G3456 / =` |
| 7.2 | 0 1 5 10 20 | `GGG G33 334 445 556` | `XGG G33 334 445 556` | `G3456 / =` |
| 8.1 | 0 1 5 10 15 | `GGG GG3 334 445 556` | `XGG GG3 334 445 556` | `G3456 / =` |
| 8.2 | 0 1 5 10 15 | `GGG GG3 334 445 556` | `XGG GG3 334 445 556` | `G3456 / =` |
| 9 | 0 1 2 3 4 5 6 7 2.5 | `GGGGGG6GG` | `XXXXXX6XX` | — |
| 10.1 | 0 1 2 3 4 5 6 7 2.5 | `GG23456GG` | `XX23456XX` | — |
| 10.2 | 0 1 2 3 4 5 6 7 2.5 | `GG23456GG` | `XX23456XX` | — |
| 11 | 0 900 1270 1271 1790 1791 2180 2181 2350 | `111 122 22G G33 33G G44 44G G55 556` | `X11 122 22G G33 33G G44 44G G55 556` | `12G3G4G56 / =` |
| 12.1 | 0 73.5 74 80 80.5 81 85 85.5 86 90 90.5 91 100 100.5 | `111 111 122 22G GGG G33 33G GGG G44 44G GGG G55 556 666` | `X11 122 222 222 233 333 333 344 444 444 455 555 555 566` | `112GG3GG4GG566 / 12223334445556` |
| 12.2 | 0 10 11 20 21 30 31 40 41 50 51 | `111 11G G22 22G G33 33G G44 44G G55 55G G66` | = | `1G2G3G4G5G6 / =` |
| 12.3 | 0 40 41 45 46 50 51 55 56 60 61 | `111 11G G22 22G G33 33G G44 44G G55 55G G66` | = | `1G2G3G4G5G6 / =` |
| 13 | 0 20 30 40 50 70 | `111 112 223 334 445 556` | = | `123456 / 12345X` |
| 14.1 | 0 10 20 30 40 50 | `111 112 223 334 445 556` | = | `123456 / =` |
| 14.2 | 0 10 20 30 40 50 | `111 112 223 334 445 556` | = | `123456 / =` |
| 14.3 | 0 10 30 50 70 90 100 | `111 112 223 334 445 556 666` | `X11 112 223 334 445 556 66X` | `1234566 / 123456X` |
| 14.4 | 0 10 30 50 70 90 100 | `111 112 223 334 445 556 666` | `X11 112 223 334 445 556 66X` | `1234566 / 123456X` |
| 15.1 | 0 1 2 3 4 5 6 7 2.5 | `G123456GG` | `X123456XX` | — |
| 15.2 | 0 5 15 25 35 45 | `111 112 223 334 445 556` | `X1X X1X X2X X3X X4X X5X` | `123456 / 12345X` |
| 16.1 | 0 30 50 100 150 200 | `111 112 223 334 445 556` | `X11 112 223 334 445 556` | `123456 / =` |
| 16.2 | 0 0.1 0.3 0.5 1 5 | `666 655 544 433 322 221` | `X66 655 544 433 322 221` | `654321 / =` |
| 16.3.1 | 0 1 2 3 4 6 | `111 122 233 344 455 556` | `X11 122 233 344 455 556` | `123456 / =` |
| 16.3.2 | 0 1 3 5 6 7 | `111 122 233 344 455 556` | `X11 122 233 344 455 556` | `123456 / =` |
| 17.1 | 0 5 10 11 25 26 30 50 | `111 122 22G G33 33G G44 4O5 556` | `X1X X2X X2X X3X X3X X4X XOX X5X` | `12G3G456 / XXX3X456` |
| 17.2 | 0 25 50 51 75 76 90 91 95 100 | `111 122 22G G33 33G G44 44G G55 556 666` | `X11 122 22G G33 33G G44 44G G55 556 66X` | `12G3G4G566 / 12G3G4G56X` |
| 17.3 | 0 10 20 30 40 50 | `111 112 223 334 445 556` | = | `123456 / =` |
| 17.4 | 0 1 2 3 4 5 6 7 2.5 | `G123456GG` | `X123456XX` | — |
| 17.5 | 0 8 16 20 25 30 | `111 122 233 344 455 5G6` | `X11 122 233 344 455 5G6` | `123456 / =` |
| 18 | 0 25 75 76 175 176 300 301 400 | `111 122 22G G33 33G G44 44G G55 556` | `X11 122 22G G33 33G G44 44G G55 556` | `12G3G4G56 / =` |
| 19.1 | 0 5 6 9 10 19 20 29 30 40 | `666 6GG G55 55G G44 44G G33 33G G22 221` | `X66 6GG G55 55G G44 44G G33 33G G22 221` | `6G5G4G3G21 / =` |
| 19.2 | 0 2 3 5 6 9 10 15 | `666 655 5O4 44G G33 33G G22 221` | `X6X X5X XOX X4X X3X X3X X2X X2X` | `654G3G21 / 6X4XXXX1` |
| 20.1 | 0 1000 2000 3000 4000 5000 | `111 122 223 334 445 556` | `X11 122 223 334 445 556` | `123456 / =` |
| 20.2 | 0 250 500 750 1000 1500 | `111 122 223 334 445 556` | `X11 122 223 334 445 556` | `123456 / =` |
| 21.1 | 0 1 2 3 4 5 6 7 2.5 | `GG23456GG` | `XX23456XX` | — |
| 21.2 | 0 10 15 30 45 90 | `G12 223 334 445 556 666` | `X12 223 334 445 556 66X` | `234566 / 23456X` |
| 21.3 | 0 1 2 3 4 5 6 7 2.5 | `G123456GG` | `X123456XX` | — |
| 21.4 | 0 1 2 3 4 5 6 7 2.5 | `G123456GG` | `X123456XX` | — |
| 21.5 | 0 1 2 3 4 5 6 7 2.5 | `G123456GG` | `X123456XX` | — |
| 21.6 | 0 4 7 10 17 25 | `GGG G12 223 334 445 556` | `XGG G12 223 334 445 556` | `G23456 / =` |
| 22.1 | 0 1 2 3 4 5 6 7 2.5 | `GGG3456GG` | `XXX3456XX` | — |
| 22.2 | 0 8 9 11 12 | `222 22G G33 33G G4G` | `X22 22G G33 33G G4G` | `2G3GG / =` |
| 23.1 | 0 1 2 3 4 5 6 7 2.5 | `G123456GG` | `X123456XX` | — |
| 23.2 | 0 1 2 3 4 5 6 7 2.5 | `G123456GG` | `X123456XX` | — |

### 6.2. Ca tích hợp, miền thực tế và điều kiện định tính

**Đã chạy thêm** — 226 cặp PHP `measureResult` và JS `readingText` cho 11 mã raw 1.3, 2.1, 3, 4, 5, 6.1–6.2, 7.1–7.2, 8.1–8.2. Dùng G=1 làm chuẩn thử, C=1+x với x thuộc bộ biên, giữa, xa của từng mã và x ngay dưới/bằng/trên 0. Kết quả đồng nhất ở mức “có điểm nào hoặc không có điểm”, không so khớp thông báo lỗi. 324 ca `adjustment` = 54 mã × có/không L=120 × dưới/đúng/trên ngưỡng một phút, ca 480, đều cho 1/0/0 theo cờ short của từng mã. Chưa xác nhận căn cứ cho mọi cách gán cờ.

Ký hiệu **Đ** đã gọi hàm hoặc kiểm tệp. **TK** là kịch bản thiết kế thêm, chưa khẳng định đã chạy. Các điểm trong cột hành vi NB chỉ phục vụ tái hiện. Khi chưa có căn cứ, tiêu chí an toàn đề xuất là chặn kết luận tự động và chuyển đối chiếu.

| ID | Dữ liệu | Kết quả cần kiểm |
|---|---|---|
| A01 · TK | 3 và 4, G=8, C lần lượt KPH, 0, 7,999, 8, 8,001, 16. Lặp với converted R=C/8 khi là số. | NB loại bốn ca đầu, 8,001 ra 2, 16 ra 3. Thử G=0, thiếu G, đơn vị khác nhau, C âm, ký hiệu KPH khi converted → phải soát/chặn. |
| A02 · TK | C/G ở hai phía và đúng từng b của 3 là 1, 2, 2,5, 3, 4. Với 4 là 1, 2, 3, 6, 11. Dùng ±0,001. | Theo NB, bộ ba điểm 3 là 002, 233, 334, 445, 556. Mã 4 cũng vậy tại dãy b riêng. 0 là loại. So với dãy M nếu có ý kiến dùng trực tiếp R. |
| A03 · Đ/TK | Đ ồn G=85 và C=85,5 → GAP, 99,3 → 5. TK C=84,999/85/85,001/86/90/95/100/100,001. So sánh raw bằng G với converted 0 ở các mã Δ. | NB ồn lần lượt loại/loại/GAP/3/3/4/5/6. Với Δ khác ồn, raw không vượt bị chặn. Chỉ áp dụng cột điểm khi đủ điều kiện. |
| A04 · Đ | 1.2 trên 1.1.1a=47, 1.1.1b=12, 1.1.1c=2 và ngoài trời. Ẩm/gió lần lượt 90/0, 90,001/0, 91/0,001, 100/0, 101/0. | Không cộng, cộng 1, không cộng, cộng 1, từ chối. Nếu 6+1 thì dừng. TK thêm ẩm −0,001, gió âm, bỏ từng trường và ẩm 89,999. |
| A05 · TK | A ba mốc, các mức ồn 80/90/100 dBA, chọn avg so với pick=3. Đổi thời lượng từng khoảng, thêm KPH vào nồng độ, chọn 0/4. | LAeq ba khoảng bằng nhau ≈95,68202, khác 90. Không tự áp dụng khi độ dài không bằng nhau. Không avg KPH, chặn pick sai. |
| B01 · Đ/TK | Đ 15.2 từ 4 → 2, 2 → 4. TK 4 → 4, 4 → 0, 0 → 0, 0 → 2, 4,5 → 2, 7 → 2 với shapeCount=6, score bài thử khác số nhập. | Đ ra 6 và 1 (rawChange −100%). TK 1, 6, sau đó chặn cả năm ca. So 13 từ 2 → 4 có giá trị −100%, điểm 1. |
| B02 · Đ/TK | Đ 12.1 nhóm=0, 16.1 trực tiếp=0. TK 14.3/4 số người 0/10, 1/10, 10/10, 11/10, 1/0, 1,5/10. Lux 300−270, 300−300, 300−301. | Đ hiện cùng ra 1, cần kiểm điều kiện. TK % lần lượt 1,1,6 rồi chặn 3 ca, lux thiếu 30 → 1 có note, hai ca còn lại không phải thiếu sáng. |
| B03 · TK | 14.1/2, 17.3 dùng đầu 100, cuối 109,999/110/110,001. Đổi dấu chấm sang phẩy, chuỗi rỗng, null, NaN, 1e3 dạng chuỗi, lẫn hai dấu, khác đơn vị. | 1/1/2, hai dấu thập phân đơn tương đương. Trống là thiếu, định dạng hỏng bị chặn. Cần soát sai đơn vị và so sánh với dữ liệu từng lượt. |
| B04 · TK | 16.3.1/2 ca 480 phút thử 7,999/8/8,001 giờ. 17.2 thử 240/241/245 phút trên 480, 101%, giá trị khai lệch với số phút. | 6/6/chặn. Tập trung 50% ra 2, 50,208… GAP, 51,041… ra 3, các ca sai chặn. |
| B05 · TK | 17.4 thử 0/30/50/70/90/99/100% và hai phía ±0,001 điểm %, có/không nhiễu, khoảng cách 1/1,5/2/3,5 m và ±0,001 m. | Tách mức 1 “luôn hiểu” khỏi mức 2 khi không nhiễu. So mức 3–6 theo điều kiện kép. 70% nghe ở 2 m có thể trùng, 95% không có khoảng số rõ. Không suy mức chỉ từ %. |
| C01 · Đ | 21.6, 5 km trên ca 480, thiếu phút / 120 / 121. 21.4 chọn 6 nhưng 1° trong 1 phút. | Hiện 2 / chặn / 2 và 6. Cần chặn thiếu chứng cứ và mâu thuẫn. TK thêm 119,999/120,001 phút. |
| C02 · TK | 21.1 thử ngay dưới, bằng và trên 2/5 m, tổ hợp treo dây và không gian hạn chế. 21.3 vật 5 kg ±0,001 và 50% ca ±0,001 điểm %. | 21.1 dưới 2 → 2, 2–5 → 3, >5 xét 4/5/6 theo điều kiện bổ sung. 21.3 phải kiểm thêm tư thế, đúng 5 chưa phải trên 5, đúng 50 chưa phải quá 50. |
| C03 · TK | 21.4 tổ hợp 0/30/60/90° và ±0,001°, tỷ lệ 0/25/50/100% và hai phía, ngoài miền −1°, 181°, quá ca. 21.5 góc 30/60/90° và hai phía với 0/30/50/51/100/200/300 lần và ±1. | Không cúi → 1 ở 21.4. 90° quá 50% → 6. 21.5 xét riêng 30° dưới 30, 30–50, 51–300, trên 300. Tại 60° so 100 và 300, tại 90° so 100 và 200. Trên 200 lần ở 90° → 6. Chặn âm, số lần lẻ, điều kiện không đủ hoặc trùng thì chờ duyệt. |
| C04 · TK | 22.1 một/hai/ba ca, đêm có/không, 69,999/70/70,001%, thay ca ổn định/bất ổn. 22.2 ca 480/481/540/660/661/720/721 phút. | Không gán mức 1/2 cho 22.1. Điều kiện >70 chỉ đúng ở 70,001. Cần xử lý khi đồng thời thỏa nhiều mô tả. 22.2 nếu khớp ca lần lượt 2/GAP/3/3/GAP/4/GAP. |
| C05 · TK | 18, 20.1/2 ghi 100 lần trong 30 phút, 19.1 ghi 10 chu kỳ/50 giây. Lặp với thời gian 0, dài hơn ca, số lần lẻ và scope 18 ngoài danh sách. | 200/giờ → 4,1,1. 5 giây → GAP. Chặn mẫu sai. 19.1 số chu kỳ 0 phải chặn. |
| Q01 · TK | Với 9, 10.1/2, 15.1, 23.1/2 lập ca riêng mỗi cột khả dụng theo mô tả PL, một ca thiếu bằng chứng, một ca mâu thuẫn với cột đã chọn. | 9 cần tiếp xúc trực tiếp. 10.1 phân biệt C/B/A → 4/5/6 và không đếm 10.2 lần hai. 15.1, 23.1, 23.2 thử từng cặp mô tả kề nhau, đặc biệt 5/6. Người thẩm định phải đối chiếu nội dung, không chỉ số thứ tự cột. |
| D01 · Đ | Ca 480, không L. Mã short thử 119/120/121 phút. Còn lại 239/240/241. | Trừ 1/0/0. TK ca 481 để bảo đảm không cắt phần lẻ ngưỡng 120,25 và 240,5. |
| D02 · Đ/TK | Đ L=120, 59/60/61 phút. TK 90 phút khi L=120, thiếu reference hoặc thiếu L, L=0, L=0,5. | Đ 1/0/0. Với 90 không trừ theo L, dù theo ca có thể bị trừ. Thiếu reference khi có L phải chặn. Bỏ L trở lại theo ca. Đối chiếu F10. |
| D03 · Đ | Ca 480, 22.2=8 giờ nhưng phút kế hoạch bằng 0. Mã 5 tiếp xúc 480, L=2.000 có reference. | Cả hai thử riêng đều mất 1 điểm ở E. Yêu cầu phát hiện mâu thuẫn, kiểm lại qua savePlan và calculate trước khi thay đổi. |
| D04 · TK | Hai vị trí 90+390 phút cùng ca có ồn. Chọn nguồn đầu, nguồn sau, cả hai, cùng vị trí hai bộ hoặc sai ca. | NB thời lượng 90 và 390 cho mức trừ khác nhau. Không ghép tuyến tính dBA. Mặc định weight rỗng, từ chối ghép nhiều nguồn. Với rule được phép ghép, kiểm Σ(vᵢtᵢ)/Σtᵢ, cùng đơn vị/G/scope, không KPH. |
| S01 · Đ | sampleSize với N=0/1/999/1000/1001, mỗi N thử e=0/10/10,001/20/20,001%. | N=0 bị chặn. e=0 lấy đủ N. 999 ở 20% → 25, 1000 ở 10% → 91. 1000 và 1001 từ 10,001% bị chặn. TK thêm e âm, N lẻ, 999 người ở phạm vi toàn ngành. |
| S02 · Đ/TK | Đ nhịp 85 và 86 → 85,5. TK thêm người khác ca, cùng ca khác phút, cùng ca chưa hoàn tất, trộn số cá nhân với số nhóm. | Khác ca không tham gia. Ba ca không đồng nhất sau phải dừng. Không dùng sample đơn làm điểm nghề. |
| S03 · TK | Hai, ba, bốn mốc. Mốc trùng, đảo, ngày không hợp lệ, ca đêm qua ngày, cách nhau 480 và 481 phút, sai ca, biên bản trống, thiết bị ngoài hạn. | Ba mốc hợp lệ tăng dần, B/C không vượt ca theo phần mềm. Cần chứng minh đúng ca và thiết bị. `DeviceCatalog.php::attach` kiểm hiệu chuẩn khi có thiết bị và yêu cầu hoàn tất. |
| N01 · Đ | 1 người, 480 phút, cùng vị trí. Dùng T02, T03 G=85, 11=800 trong 239 phút, T01 nhóm nhập, T04, 21.2=0°, 22.2=8 giờ. Các phút khác đủ ca, mã ngoài phương án na có lý do. | Điểm theo thứ tự 0 loại, 5, 0 có tính, 4, 6, 1, 2. **18/6=3, III**. Bỏ 5 → 13/5 và thiếu A, bỏ riêng 22.2 → 16/5, cả hai null. |
| N02 · TK | N01 thay riêng một dòng bằng empty/pending/na có hoặc thiếu lý do/invalid. Thêm 23.1 rồi bỏ 5 để vẫn có 6 dòng tính nhưng thiếu A. Thêm 12.2 làm chính trùng 12.1 rồi thử làm phụ. | Không dùng dòng thiếu làm 0, na có note chỉ thỏa hoàn tất. Không đủ A phải chặn. Trùng chính bị chặn, phụ không đổi tổng/n. |
| X01 · Đ | Bộ dữ liệu thử tổng 20, 9 yếu tố, loại III. Gọi buildReport(5), excel, word và buildBaoChauWordZip. Đọc lại workbook và word/document.xml. | F13. TK mở rộng 41/18, 64/19, 73/16, 101/19, kiểm số hiển thị so với phân số chính xác và bảng giải thích. |
| X02 · Đ/TK | Đ phát Word mẫu với identity khác project. TK thay tên đơn vị sau duyệt trên dữ liệu thử cô lập, xuất cả hai Word và Excel, nhiều nơi, cả phiên bản cũ và mới. | Đ tái hiện dùng project hiện tại ở mẫu. Yêu cầu giữ đúng danh tính từng phiếu, nêu phiên bản, không gộp nơi. |
| X03 · Đ/TK | Đ verifySummary với 20/9 gắn I. TK sửa từng trường sum, counted, score, nhóm, factor, level hoặc để mean null nhưng còn level. | Đ mức sai vẫn qua. Chặn phát hành bản mâu thuẫn. Nháp phải có nhãn và không đưa vào kết luận chính thức. |
| X04 · TK | 7 dòng, 1 excluded, 1 zero có tính, bỏ counted. So với cùng dữ liệu có counted=6. | Cả hai phải ra n=6 nhất quán. Kiểm trên danh sách, bản nghề, Word mẫu, dòng gắn (*) và diễn giải thời gian. |
| X06 · Đ | A chọn 1.1.2 mức 4, mã 9 mức 6, ba lần đều cùng đáp án. Gọi buildReport(1) ở đường xuất bảng đo A. | Đã tái hiện cả ba lần và cột đại diện đều in 4 °C hoặc 6 mSv/năm từ mã lựa chọn. Phiếu PL II dùng x.band ở B:89. Yêu cầu dùng mô tả và tách riêng trị số vật lý nếu có. |
| X05 · TK | Excel số 0,454, chuỗi 0,454 và 0.454, 85,5, 99,3, 4/2 ở hai trường, ô công thức, ngày dạng Excel, mã 3 dạng số, mẫu 14/18/20 cột và mẫu hiện hành. | So dữ liệu trước nhập và JSON sau đọc. Chặn nhầm raw/converted, không tự sửa thập phân hay suy diễn đơn vị. Mẫu nhập A không phải mẫu nhập B/C. Thử 4/2 ở phiếu B/C và bản xuất. |

<a id="duyet"></a>
## 7. Danh sách quyết định chờ phê duyệt

1. **Chủ trì chuyên môn** xác định đại lượng tra cho 3/4, chứng từ giới hạn, xử lý KPH, không vượt và n. Phân biệt 0 sau trừ với dòng loại, giải quyết ý nghĩa dữ liệu converted cũ trước mọi chuyển đổi.
2. **Chủ trì chuyên môn** quyết định độ phân giải từng chỉ tiêu, nhất là 12.1. Xin giải thích vùng lạnh, mọi GAP/OVERLAP trong ma trận và các điều kiện định tính giao nhau. Không nội suy, tự chốt cột cao/thấp, thay dấu hay làm tròn chung.
3. **Người phụ trách đo** xác nhận cách chọn người, ca, vị trí, thời gian đại diện, quy tắc cho 1.2, giới hạn cho phép, các yếu tố đã chứa thời gian và trường hợp cần dùng phương pháp khác. Đối chiếu 15.2 với bản ghi ban đầu.
4. **Người có thẩm quyền phát hành** quyết định cách ghi phiên bản, cách trình bày điểm sát biên, xử lý báo cáo cũ và quy trình tái thẩm định. Chỉ xem xét thay đổi số liệu đã duyệt sau khi có căn cứ riêng và bảo toàn bản gốc.

**Điều kiện nghiệm thu sau này** — Mỗi quyết định phải có căn cứ, người duyệt, ngày áp dụng, phạm vi phiên bản và kết quả mong đợi cho các ca liên quan. Dùng đối chiếu song song trên bản sao, giải thích từng chênh lệch tổng/n/loại giữa DB, API, giao diện, Excel và Word. Đợt này chỉ lập báo cáo.
