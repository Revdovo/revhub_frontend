# Ghi chú cấu trúc RevHub

Ghi chú này chỉ mô tả mã nguồn chính của hai ứng dụng. Frontend nằm trong thư mục `revhub`; backend là dự án riêng ở thư mục anh em `revhub-be`.

## Frontend (`revhub`)

- `src/App.tsx`: khai báo router, quyền truy cập theo khu vực và tải lười các trang.
- `src/main.tsx`: điểm khởi động React.
- `src/components/`: khung giao diện dùng chung của cửa hàng và các thành phần UI.
- `src/context/`: trạng thái dùng chung của ứng dụng, gồm tài khoản, ngôn ngữ và giao diện.
- `src/features/`: các màn hình theo nghiệp vụ: catalog, đặt xe, giỏ hàng, đơn hàng, tài khoản, chatbot và cổng nhân viên.
  - `features/staff/layout/`: vỏ trang, thanh điều hướng và thanh đầu trang cho nhân viên.
  - `features/staff/shared/`: màn hình nghiệp vụ dùng chung, kiểm soát quyền và trang không tìm thấy.
  - `features/staff/seller/` và `features/staff/admin/`: màn hình riêng cho nhân viên bán hàng và quản trị.
- `src/services/`: hợp đồng và triển khai gọi API; mỗi miền có adapter API và adapter dữ liệu demo.
  - `services/customer/`: dịch vụ cửa hàng dành cho khách.
  - `services/staff/`: dịch vụ vận hành; `apiStaffServices.ts` chuyển dữ liệu API, `adminCustomers.ts` xử lý danh bạ khách thật, `paginateAll.ts` tải đủ các trang.
- `src/data/`: dữ liệu demo cục bộ.
- `src/hooks/`: hook tái sử dụng cho trạng thái bất đồng bộ.
- `src/utils/`: định dạng, tính toán và bản dịch giao diện.
- `src/types.ts`: kiểu dữ liệu nghiệp vụ dùng chung.
- `test/`: kiểm tra các tiện ích và hành vi dịch vụ phía frontend.

## Backend (`revhub-be`)

- `src/main.ts`: cấu hình và khởi động HTTP server.
- `src/app.module.ts`: ghép các module nghiệp vụ.
- `src/auth/`: đăng nhập và xác thực tài khoản.
- `src/catalog/`: danh mục xe và dữ liệu thông số.
- `src/chatbot/`: hội thoại chatbot, công cụ tra cứu và cấu hình quản trị.
- `src/customer/`: API hồ sơ và đơn hàng của khách.
- `src/orders/`: đơn hàng, luồng đặt xe và trạng thái đơn.
- `src/inventory/`: tồn kho xe và giữ chỗ.
- `src/staff/`: API vận hành, CRM leads, duyệt yêu cầu, khách hàng và nhật ký quản trị.
- `src/health/`: kiểm tra tình trạng dịch vụ.
- `src/common/`: thành phần dùng chung.
  - `common/auth/`: guard, decorator và chính sách quyền.
  - `common/dto/`: kiểu dữ liệu request dùng chung, gồm phân trang.
  - `common/errors/`: chuẩn hóa lỗi HTTP và lỗi từ dịch vụ dữ liệu.
  - `common/supabase/`: kết nối dữ liệu và thao tác lưu trữ ảnh.
- `src/config/`: nạp và kiểm tra cấu hình lúc chạy.
- `supabase/migrations/`: thay đổi schema được áp dụng theo thứ tự migration.
- `test/`: unit test và kiểm tra chính sách, xác thực, cấu hình.

