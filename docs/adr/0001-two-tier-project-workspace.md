# Không gian làm việc hai cấp tách biệt quản trị hệ thống và nghiệp vụ dự án

Hệ thống tổ chức giao diện và phân quyền thành hai cấp tách biệt: Cấp hệ thống (quản lý doanh nghiệp, danh mục dự án, lịch khảo sát, danh mục chuẩn 54 chỉ tiêu, nhân sự) và Cấp không gian dự án (khởi tạo nghề, lập phương án, nhập dữ liệu A/B/C, tính điểm, phê duyệt, xuất báo cáo). Người dùng bắt buộc phải đi vào một dự án cụ thể trước khi thao tác với người lao động, bộ đo hoặc phiếu khảo sát, ngăn chặn triệt để nguy cơ ghi nhầm số liệu đo giữa các nhà máy và các kỳ đánh giá hằng năm.

## Considered Options

- **Menu phẳng một cấp cho toàn bộ phân hệ A/B/C** — nhanh cho đơn vị chỉ làm một dự án duy nhất, nhưng khi triển khai song song nhiều doanh nghiệp và tái đánh giá qua các năm sẽ gây lẫn lộn danh sách lao động, vị trí đo và kỳ báo cáo.
- **Tách cơ sở dữ liệu riêng cho từng dự án (multi-tenant DB)** — cô lập tuyệt đối nhưng làm phức tạp việc triển khai trên hạ tầng hosting chia sẻ (iNET), cản trở thống kê toàn đơn vị và dùng chung danh mục thiết bị, tài khoản khảo sát viên.
