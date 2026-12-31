# Tra và cập nhật quy chuẩn nhóm A

## Ghi nhận phép đo

Vào **Dự án → Nhóm A → Thêm bộ đo A**. Khi nhập số đo thực tế, kiểm tra ngày, điều kiện, đại lượng, đơn vị và giới hạn hiện ra. Căn cứ chọn lần đại diện và thông tin biên bản vẫn do người thực hiện ghi. Ba thời điểm phải thuộc cùng một phiên bản quy chuẩn. Trước khi nhập ngày, màn hình xem trước dùng ngày hiện tại tại Việt Nam.

| Chỉ tiêu | Cách chọn |
|---|---|
| 1.1.1a–c, 1.1.2, 2.2, 9, 10.1, 10.2 | Dùng thang trực tiếp của [Phụ lục I, Thông tư 03/2025/TT-BLĐTBXH](https://congbao.chinhphu.vn/tai-ve-van-ban-so-03-2025-tt-bldtbxh-44170-54874?format=pdf). Độ ẩm và tốc độ gió là thông tin điều chỉnh nhiệt độ. |
| 1.3 | Chọn tỷ lệ diện tích cơ thể tiếp xúc theo [QCVN 26:2016/BYT](https://datafiles.chinhphu.vn/cpp/files/vbpq/2016/10/26-byt.signed.pdf#page=7). |
| 2.1 | Đo áp suất tuyệt đối bằng atm, so với 1 atm. Nếu biên bản ghi sẵn mức vượt thì chọn đã quy đổi. |
| 3 | Tìm theo tên, số CAS (khi có), mã điều kiện hoặc kỳ đo. Chọn đúng chất, dạng tồn tại và kỳ đo. TWA là giới hạn trung bình ca, STEL là giới hạn ngắn hạn. Xem các bảng hóa chất bên dưới. |
| 4 | Chọn loại bụi và phân đoạn toàn phần hoặc hô hấp theo [QCVN 02:2019/BYT](https://luatvietnam.vn/y-te/quy-chuan-ky-thuat-quoc-gia-qcvn-02-2019-byt-gioi-han-cho-phep-bui-tai-noi-lam-viec-172426-d3.html). Với silic chọn đúng nồng độ silic tự do. |
| 5 | [QCVN 24:2016/BYT](https://luatvietnam.vn/y-te/quy-chuan-viet-nam-qcvn-24-2016-byt-bo-y-te-155934-d3.html). Mặc định LAeq 8 giờ. Chọn lại theo thời gian tiếp xúc hoặc vị trí. Không dùng thời lượng ca để tự suy ra số phút thực sự tiếp xúc. |
| 6.1, 6.2 | Chọn rung cục bộ hoặc toàn thân và điều kiện đo theo [QCVN 27:2016/BYT](https://luatvietnam.vn/y-te/quy-chuan-viet-nam-qcvn-27-2016-byt-bo-y-te-155929-d3.html). Kiểm tra vận tốc theo cm/s. |
| 7.1, 7.2 | Chọn dải tần và nhập MHz khi công thức phụ thuộc tần số theo [QCVN 21:2016/BYT](https://congbao.chinhphu.vn/tai-ve-van-ban-so-21-2016-tt-byt-20683-15139?format=pdf#page=5). |
| 8.1, 8.2 | [QCVN 25:2016/BYT](https://www.atld.vn/law/480/content). Điện trường dùng công thức theo thời gian trong khoảng 30–480 phút. Từ trường chọn đúng mốc quy định. |

Khi không có điều kiện tương ứng, yêu cầu quản trị viên đối chiếu tài liệu và bổ sung. Không chọn điều kiện gần nhất, không dùng một phép đo tức thời thay cho TWA hoặc LAeq. Chế độ **Giá trị đã quy đổi** dành cho biên bản đã xác định mức vượt hoặc tỷ số. Hệ thống không tự tính lại kết quả từ các lần đo riêng lẻ thành trung bình cả ca.

## Quy ước tính điểm chỉ tiêu 3 và 4 của PLLĐ-BC

Gọi C là nồng độ đo được và G là giới hạn dương cùng đơn vị đã áp dụng theo điều kiện đo. Với **Giá trị đã quy đổi**, nhập tỷ số C/G, chưa trừ 1.

- Khi C ≤ G, dòng kết quả ghi 0 điểm, không trừ điểm thời gian và không tính vào số yếu tố lấy trung bình.
- Khi C > G, đối chiếu phần vượt `(C − G) / G` với thang điểm. Ví dụ C bằng 1,5 lần G thì phần vượt là 0,5 lần. Nếu đủ điều kiện tổng hợp nhiều vị trí, tính tỷ số bình quân theo phút trước khi xác định phần vượt.
- Phương án cần đủ 6 yếu tố được tính điểm, có đủ ba nhóm. Hồ sơ đã duyệt giữ kết quả đã lưu. Kết quả KPH cần được xử lý theo biên bản, không tự chuyển thành nồng độ bằng 0.

Đây là quy ước nghiệp vụ của phần mềm. Bảng đầu trong báo cáo KIM THÀNH dùng 7 yếu tố có dấu (*), tổng 21 điểm, trung bình 3,00 và xếp loại III.

## Chọn bụi cho chỉ tiêu 4

Chọn **Loại bụi** theo biên bản. Với bụi không chứa silic, chọn tiếp **Nhóm bụi theo thành phần** và **Phân đoạn và giới hạn gốc**. Nếu biên bản chỉ ghi “bụi toàn phần”, cần xác minh thành phần trước khi chọn nhóm. Nhóm 4 chỉ áp dụng cho bụi hữu cơ hoặc vô cơ không có quy định khác.

| Nhóm theo [Bảng 3, QCVN 02:2019/BYT](https://luatvietnam.vn/y-te/quy-chuan-ky-thuat-quoc-gia-qcvn-02-2019-byt-gioi-han-cho-phep-bui-tai-noi-lam-viec-172426-d3.html) | Toàn phần (mg/m³) | Hô hấp (mg/m³) |
|---|---:|---:|
| 1 | 2 | 1 |
| 2 | 4 | 2 |
| 3 | 6 | 3 |
| 4 | 8 | 4 |

Ví dụ khi đã xác định nhóm 4 và áp dụng TWA gốc, bụi toàn phần có tỷ số 0,454 / 8 = 0,05675 lần. Trong Excel dùng mã `dust-4-0` cho toàn phần và `dust-4-1` cho hô hấp. Bụi silic, than, bông và amiăng có bảng riêng.

## Căn cứ cho chỉ tiêu 3

| Bảng 1 | Phạm vi trong phần mềm | Mốc tra theo ngày đo |
|---|---|---|
| [Quyết định 3733/2002/QĐ-BYT, mục XXI](https://luatvietnam.vn/y-te/quyet-dinh-3733-2002-qd-byt-bo-y-te-78980-d1.html) | 306 dòng lịch sử sau khi loại 50 dòng đã thay thế. Giữ số thứ tự gốc. | Từ 01/04/2025 trong phạm vi hồ sơ PLLĐ. Các dòng được thay thế sau đó có ngày ngừng riêng. |
| [QCVN 03:2019/BYT](https://luatvietnam.vn/y-te/quy-chuan-qcvn-03-2019-byt-gia-tri-gioi-han-tiep-xuc-cho-phep-50-yeu-to-hoa-hoc-noi-lam-viec-176200-d3.html) | 50 yếu tố | Từ 01/04/2025 trong phạm vi hồ sơ PLLĐ |
| [QCVN 01:2025/BYT, Thông tư 09/2025/TT-BYT](https://vanban.chinhphu.vn/?docid=213564&pageid=27160) | 70 yếu tố | Từ 01/10/2025 |
| [QCVN 31:2026/BYT](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/10/38-byt-kem.pdf#page=17) | 80 yếu tố | Từ [09/04/2027 theo Thông tư 38/2026/TT-BYT](https://vanban.chinhphu.vn/?docid=219925&orggroupid=4&pageid=27160) |

Số dòng bao gồm các dạng bụi, hơi, hợp chất và các phiên bản thay thế. Một chất có thể có nhiều dòng. Không cộng các bảng để đếm chất riêng biệt. Khi bảng chỉ quy định một kỳ đo, phần mềm chỉ tạo mã cho kỳ đó. Một số dòng cũ chồng lấn hoặc chưa rõ định danh được đánh dấu **Chỉ tra cứu**. Phải xác minh trước khi quản trị viên lập điều kiện mới có căn cứ.

Ví dụ, Acrolein STEL dùng `qd-1-STEL` đến hết 30/09/2025 và `q01-1-STEL` từ 01/10/2025. NaOH giữ mã `naoh` cho TWA, đổi từ 0,5 sang 2 mg/m³ ngày 09/04/2027. Mã `naoh-short` ngừng từ cùng ngày.

Số CAS chỉ hỗ trợ tìm kiếm. Các mã của [benzen](https://www.cdc.gov/niosh/npg/npgd0049.html), [phenol](https://www.cdc.gov/niosh/npg/npgd0493.html), [diazinon](https://www.cdc.gov/niosh/npg/npgd0181.html) và [diboran](https://www.cdc.gov/niosh/npg/npgd0183.html) đã được đối chiếu với NIOSH. Giới hạn lấy theo bảng Việt Nam. Cùng số CAS có thể có các giới hạn khác nhau cho dạng hơi và dạng bụi.

### Các dòng cũ cần đối chiếu

Với ngày đo 30/12/2026 và danh mục mặc định, có 356 dòng theo số thứ tự trong từng bảng. Trong đó, 347 dòng cho phép chọn ít nhất một kỳ đo và 9 dòng còn lại chỉ để tra cứu. Các dòng sau thuộc [mục XXI, Bảng 1 của Quyết định 3733](https://luatvietnam.vn/y-te/quyet-dinh-3733-2002-qd-byt-bo-y-te-78980-d1.html). Trạng thái chỉ tra cứu là biện pháp kiểm soát của phần mềm. Việc xác định hiệu lực pháp lý cho từng mẫu cần căn cứ vào chất, dạng tồn tại và phương pháp đo.

| STT | Nội dung cần đối chiếu |
|---|---|
| 57 | Cađimi octa đecanoat. Xác định phạm vi của nhóm cadmi và hợp chất tại QCVN 03, STT 11. |
| 96 | Số oxy hóa trong tên tiếng Việt và tiếng Anh không thống nhất. Xác nhận loại hợp chất crom và độ tan. |
| 140 | Hợp chất đồng. Phân biệt bụi với hơi, khói theo QCVN 03, STT 23–24. |
| 159 và 308 | Hai dòng có công thức C₂Cl₄ nhưng mức cũ khác nhau. Từ ngày 09/04/2027, đối chiếu thêm QCVN 31, STT 72. |
| 184 | Đối chiếu định danh với phosphin, STT 269. |
| 211 | Đối chiếu tên metan thiol với metyl mercaptan, STT 221. |
| 285 | Đối chiếu tên rượu fufuryl với STT 168. |
| 325 | Phân biệt bụi titan đioxit tổng số với phân đoạn hô hấp tại STT 324. |

Nếu tra hồ sơ trước 01/10/2025, STT 109 cũng cần xác nhận thành phần thạch anh và phân đoạn bụi talc. Từ 09/04/2027, STT 308 ngừng hiển thị trong danh mục đang áp dụng. Dùng **Xem mọi phiên bản** để tra lịch sử.

## Điều kiện đo cần xác nhận

- **Ca kéo dài**. Với TWA có công thức theo quy chuẩn, chọn cơ sở ngày hoặc tuần rồi nhập số giờ tiếp xúc thực tế. Nếu trên 8 giờ/ngày, hệ số là `8/h × (24−h)/16`. Nếu trên 40 giờ/tuần, hệ số là `40/H × (168−H)/128`. Khi cả hai điều kiện cùng xảy ra, người phụ trách xác nhận cơ sở áp dụng và ghi vào biên bản. Không nhân hai hệ số. STEL không có lựa chọn này.
- **Hơi hoặc khí đo bằng ppm**. Chỉ dùng khi đủ căn cứ quy đổi ở 25 °C, 1 atm. Nhập phân tử lượng theo g/mol. Phần mềm đổi giới hạn từ mg/m³ sang ppm bằng cách nhân 24,45 rồi chia cho phân tử lượng. Không dùng cho bụi, sương, khói hoặc hỗn hợp chưa xác định thành phần.
- **Bụi amiăng**. Theo [QCVN 02:2019/BYT, Bảng 1](https://luatvietnam.vn/y-te/quy-chuan-ky-thuat-quoc-gia-qcvn-02-2019-byt-gioi-han-cho-phep-bui-tai-noi-lam-viec-172426-d3.html), chrysotile dùng 0,1 sợi/mL. Amphibole có giới hạn bằng 0 nên chỉ tra cứu và chuyển đánh giá chuyên môn.
- **Hỗn hợp, nhiều giai đoạn tiếp xúc, kết quả dưới ngưỡng phát hiện**. Xác định phương pháp và kết quả đại diện trong biên bản trước khi nhập. Phần mềm không tự gộp nhiều chất, suy ra TWA từ ba lần đo hoặc gán 0 cho kết quả dưới ngưỡng phát hiện.

## Thay đổi quy định

Trong **Quản trị → Quy chuẩn nhóm A** hoặc **Danh mục chuẩn → Quy chuẩn nhóm A**, chọn chỉ tiêu, ngày tra cứu và điều kiện. Bấm **Cập nhật** để thêm phiên bản cùng mã. Bấm **Thêm điều kiện** khi có trường hợp mới cần giới hạn riêng. Ghi nguồn, đơn vị, ngày bắt đầu và giá trị. Đánh dấu ngừng áp dụng để dừng một mã từ ngày hiệu lực. Xem mọi phiên bản để kiểm tra các lần thay đổi và các mốc trong tương lai.

- Các mặc định khởi đầu từ ngày 01/04/2025 theo phạm vi sử dụng Thông tư 03. Cùng mã và ngày hiệu lực thì ưu tiên lần lưu mới nhất. Chỉ quản trị viên được ghi. Hệ thống lưu người cập nhật và thời điểm lưu.
- Bộ đo đã lưu giữ căn cứ ban đầu. Khi chỉnh sửa, chọn **Tra lại theo ngày đo** để áp dụng phiên bản mới. Sửa thời điểm của một bộ đo tự động sẽ tra lại. Hồ sơ đã khóa giữ nguyên.
- Khi thêm hóa chất, tạo mã riêng cho mỗi kỳ đo và ghi số CAS nếu có. Chỉ bật điều chỉnh theo giờ cho TWA khi văn bản quy định. Chỉ bật đổi ppm với hơi, khí có giới hạn mg/m³ và đủ căn cứ quy đổi. Mã đã hết hạn giữ nguyên lịch sử.
- Tệp Excel mới có trang **Tra điều kiện**. Cột S là mã điều kiện, T là tham số (MHz, phút hoặc giờ). Nếu điều chỉnh TWA, ghi `day` hoặc `week` ở U và số giờ ở T. Cột V chỉ ghi phân tử lượng khi đo hơi hoặc khí bằng ppm. Để trống chế độ hoặc ghi `raw` cho số đo thực tế. Khi dùng `converted`, để trống S–V. Vẫn nhận mẫu cũ 14, 18 và 20 cột. Tải mẫu mới sau khi thay đổi danh mục.
- Cấu hình này điều chỉnh căn cứ và giới hạn đầu vào. Thang điểm của hồ sơ nghề vẫn dùng phiên bản quy tắc riêng. Thay đổi thuật toán ngoài các công thức có sẵn cần cập nhật phần mềm. Hệ thống không tự tải văn bản pháp luật mới.
