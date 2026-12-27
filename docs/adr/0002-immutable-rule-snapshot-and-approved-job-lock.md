# Snapshot bất biến danh mục quy tắc theo hồ sơ nghề và khóa cứng sau phê duyệt

Mỗi dự án và mỗi hồ sơ nghề lưu trữ bản chụp (snapshot) độc lập của bộ quy tắc 54 chỉ tiêu tại thời điểm đánh giá, và khi hồ sơ nghề chuyển sang trạng thái đã phê duyệt (`approved`), toàn bộ phương án, số liệu đo A/B/C cùng kết quả phân loại bị khóa bất biến. Khi cần đánh giá bổ sung hoặc cập nhật quy chuẩn cho kỳ mới, hệ thống tạo phiên bản hồ sơ nghề mới (`forkJob`) hoặc sao chép cấu trúc dự án (`clone`) thay vì sửa đè lên hồ sơ đã phê duyệt, đảm bảo tính toàn vẹn pháp lý cho biên bản đã phát hành theo Thông tư `03/2025/TT-BLĐTBXH`.

## Consequences

- Thay đổi ngưỡng quy chuẩn trong danh mục dùng chung không làm biến dạng kết quả lịch sử của các hồ sơ nghề đã tính điểm hoặc đã phê duyệt; muốn áp dụng quy tắc mới cho hồ sơ đang soạn phải gọi thao tác đồng bộ quy tắc tường minh kèm kiểm tra phiên bản (`revision`).
