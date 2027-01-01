# Đối chiếu phiếu THERMTROL và KIM THÀNH

## Mốc kiểm tra

| Tệp trong Tài liệu tham khảo | Phiếu | Chọn 6 yếu tố | Chọn 7 yếu tố | Dòng trừ 1 điểm | Phiếu đầu |
|---|---:|---:|---:|---:|---|
| 12.12.2026-BC PLLD_THERMTROL.docx | 179 | 118 | 61 | 32 | 19/6 = 3,17 · III |
| 25122026_BC PLLĐ KIM THÀNH.docx | 51 | 49 | 2 | 0 | 21/7 = 3,00 · III |

Chạy `python -X utf8 tests/reference_reports.py` ở thư mục dự án để đối chiếu các dòng có dấu (*) với tổng điểm, mẫu số, trung bình và loại ghi trong hai tệp. Bài kiểm tra chỉ đọc tệp và không in tên người lao động. Nó kiểm tra phép cộng của báo cáo, không xác nhận phương pháp đo. `composer test:domain` chạy lại hai tình huống phiếu đầu bằng bộ tính của phần mềm.

## Nhập nhóm A

- Chọn lần đại diện hoặc trung bình của ba khoảng tương đương nếu biên bản cho phép. Excel dùng `avg` tại cột J. Với nhiệt độ và nồng độ dùng trung bình cộng. Với tiếng ồn chỉ gộp ba LAeq có cùng thời lượng bằng trung bình năng lượng. Không dùng ba lần đo tức thời để suy ra TWA hoặc LAeq của cả ca.
- Ghi `KPH` nguyên văn ở số đo thực tế chỉ tiêu 3 hoặc 4 khi có kết luận tương ứng. Dòng đại diện KPH hiển thị 0 điểm và được loại khỏi trung bình. Không gán nồng độ 0 hay lấy trung bình có KPH. Xác minh giới hạn phát hiện trong biên bản.
- Tiếng ồn thực đo không vượt giới hạn hiển thị 0 và được loại khỏi trung bình theo hai báo cáo. Với nồng độ, giữ [quy ước đã chốt](quy-chuan-nhom-a.md). THERMTROL có 104 dòng nồng độ dưới giới hạn ghi 2 điểm, đều không có dấu (*).
- Nhập nhiều chất cùng vị trí và thời điểm trong Excel bằng các mã điều kiện khác nhau. Kiểm tra kỳ đo, đơn vị và căn cứ. Không gộp các chất khác nhau thành một nồng độ.

## Nhập nhóm B

- 12.1 có hai nguồn. Nếu có bình quân nhóm trong biên bản, nhập trực tiếp và ghi căn cứ. Nếu có số liệu riêng từng người, đánh dấu **Số đo cá nhân** trên từng phiếu và chọn **Tính từ từng người cùng ca** trong bước chọn nguồn tính điểm. Chỉ dùng khi tất cả mẫu cùng nghề, cùng ca, cùng thời lượng và có trọng số bằng nhau. Phần mềm ghi các mã phiếu, phiên bản và số đo trong truy vết.
- Khi giá trị `12.1` (hoặc bất kỳ chỉ tiêu định lượng nào) là số thập phân rơi vào khoảng trống giữa hai bậc thang điểm trong Phụ lục I (ví dụ `80,5` · `85,5` · `90,5` nhịp/phút — trạng thái `GAP`) hoặc thuộc đồng thời nhiều mức (`OVERLAP`), phần mềm **không tự làm tròn ngầm**, giữ nguyên hồ sơ ở trạng thái nháp và chuyển qua luồng **Phê duyệt chuyên môn** (`ExpertReview` 3 bước độc lập: đề xuất → soát xét → phê duyệt cho riêng hồ sơ hoặc ban hành quy tắc chung có ngày hiệu lực).
- 14.3 và 14.4 có thể tính từ số người và quy mô mẫu. 16.1 cho phép nhập độ rọi yêu cầu, độ rọi thực đo và căn cứ. 16.3 kiểm tra thời gian nhìn màn hình trong ca. 17.2 có thể tính tỷ lệ từ số phút tập trung.
- 15.2 nhận số hình đúng nguyên, đầu ca dương. Bài tích hợp có 6 hình. Bài thủ công có thể khai báo số hình. Khi cải thiện ở 14.1, 14.2, 15.2 hoặc 17.3, lưu biến đổi gốc và dùng 0% bất lợi để đối chiếu thang. Không tự gán 0 điểm cho 0% thay đổi.

## Nhập nhóm C

- 18, 20.1, 20.2 tính theo số lần và số phút. 19.1 dùng tổng số giây chia số chu kỳ. 19.2 cần số thao tác nguyên.
- 21.4 ghi góc cúi và số phút, đối chiếu tỷ lệ trong ca để chọn mức. 21.6 kiểm tra điều kiện trên 25% ca nếu khai báo thời gian thao tác.
- Chọn 22.1 theo chế độ luân ca và làm đêm. 22.2 có thể lấy số giờ từ thời lượng ca trên danh sách. Kiểm tra riêng khi mô tả ca khác số giờ tiếp xúc như phiếu 26 KIM THÀNH.

## Kiểm tra trước khi xuất

Trong **Xuất báo cáo**, chọn **Phiếu đối chiếu A, B, C theo từng người lao động** để xem nguồn và kết quả khảo sát từng người. Dấu (*) chỉ nguồn được chọn cho điểm nghề. Các mẫu nhịp tim cùng ca đóng góp vào một yếu tố. Xếp loại chung theo nghề và nơi đánh giá. Tệp tổng hợp dự án hiển thị tổng điểm, số yếu tố, trung bình và loại. Nếu thiếu nguồn hoặc chưa đủ điều kiện, hoàn tất kiểm tra trước khi phát hành.

Đối chiếu [Thông tư 03/2025/TT-BLĐTBXH](https://congbao.chinhphu.vn/van-ban/thong-tu-so-03-2025-tt-bldtbxh-44170.htm) và biên bản gốc khi có khác biệt. Các quy ước hiển thị của phần mềm không thay thế kết luận chuyên môn.
