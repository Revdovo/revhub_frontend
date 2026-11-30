# RevHub — Tóm tắt dự án và kế hoạch triển khai

RevHub hiện là prototype thương mại điện tử xe máy, gồm trải nghiệm mua sắm Customer và cổng nghiệp vụ Seller/Admin. Dữ liệu vẫn là mock trong bộ nhớ; chưa có API, database, đăng nhập bảo mật hay thanh toán thật.

## 1. Cấu trúc thư mục và file chính

- `src/` — mã nguồn React/TypeScript.
  - `App.tsx`, `main.tsx`, `index.css` — định tuyến/khung ứng dụng, điểm khởi chạy và giao diện toàn cục.
  - `components/` — thành phần dùng chung, shell Customer và UI cơ bản.
  - `features/` — các màn hình theo nghiệp vụ: `home`, `catalog`, `cart`, `booking`, `orders`, `account`, `auth`, `onboarding`, `shared`, `staff`.
  - `features/staff/` — portal Seller/Admin, layout, kiểm soát route và các trang quản trị/vận hành.
  - `services/customer/`, `services/staff/` — hợp đồng dịch vụ, provider và mock adapter; đây là điểm thay mock bằng API.
  - `data/` — dữ liệu mẫu xe, tài khoản và nhân viên.
  - `context/`, `hooks/`, `utils/` — state ứng dụng, tải dữ liệu bất đồng bộ, dịch thuật, định dạng và tính toán.
  - `types.ts` — kiểu dữ liệu dùng chung.
- `docs/` — tài liệu hiện có: `BACKEND_INTEGRATION.md` (ranh giới tích hợp API), `STAFF_PORTAL_PROTOTYPE.md` (luồng Seller/Admin), `SELLER_ADMIN_UI_PROPOSAL.md` (đề xuất nghiệp vụ/giao diện), cùng đặc tả và kế hoạch trong `docs/superpowers/specs/` và `docs/superpowers/plans/`.
- `assets/` — tài nguyên giao diện.
- `index.html` — trang HTML gốc; `vite.config.ts` — cấu hình Vite; `tsconfig.json` — cấu hình TypeScript.
- `package.json`, `package-lock.json`, `bun.lock` — khai báo và khóa dependency cho npm/Bun; `.gitignore` — loại trừ file khỏi Git.
- `README.md` — giới thiệu prototype, cách chạy và giới hạn hiện tại; `metadata.json` — metadata dự án.
- `dist/` — bundle build sẵn; `node_modules/` — dependency đã cài. Đây là thư mục sinh ra/được cài đặt, không phải mã nguồn nghiệp vụ.

## 2. Kế hoạch database

PDF đã phác thảo PostgreSQL làm nguồn dữ liệu chính (có schema theo module và JSONB cho thuộc tính linh hoạt) cùng Redis cho cache/Pub/Sub. ERD trong PDF là nền tảng khởi đầu, chưa phải schema hoàn chỉnh có thể triển khai nguyên trạng: cần chuẩn hóa quan hệ, kiểu/constraint, lịch sử trạng thái, dữ liệu thanh toán và nghiệp vụ vận hành trước khi viết migration. Nạp dữ liệu mẫu có thể lặp lại, thêm index và ràng buộc sau khi chốt schema.

Các nhóm bảng MVP:

1. **Đã có trong phác thảo PDF:** `USERS` (UUID, email, role, `profile_data` JSONB) và `SYSTEM_CONFIGS` (cấu hình khóa-giá trị); `PRODUCT_MODELS` (tên, giá gốc, trạng thái, `specs` JSONB); `INDIVIDUAL_VEHICLES` (VIN duy nhất, trạng thái AVAILABLE/RESERVED/SOLD, người giữ, thời hạn giữ); `ORDERS` (người mua, xe, trạng thái PENDING/PAID/REFUNDED, options JSONB); `TRANSACTIONS` (nhiều giao dịch DEPOSIT/REFUND cho một đơn); `APPOINTMENTS` (lái thử/bàn giao); `REVIEWS` (đánh giá nhiên liệu/thoải mái).
2. **Cần hoàn thiện quanh các bảng trên:** hồ sơ người dùng/customer/staff tách khỏi thông tin xác thực; RBAC nếu một tài khoản có nhiều vai trò; ảnh, màu/phiên bản và thuộc tính catalog; lịch sử giá và snapshot giá/thuế/phí trong `ORDER_ITEMS`; lịch sử trạng thái đơn, xe và giao dịch; `vehicle_holds` riêng hoặc constraint tương đương để lưu người giữ/lý do/expiry và lịch sử gia hạn/giải phóng; idempotency và webhook/payment reference cho giao dịch.
3. **Thiếu cho các luồng hiện có:** giỏ hàng, mục giỏ, yêu thích; CRM lead/khách hàng, phân công Seller, task và outcome; yêu cầu phê duyệt ngoại lệ; nhân viên/bàn giao công việc; audit log; thông báo; cấu hình và lịch sử thay đổi cấu hình.
4. Chốt chính sách giỏ khách, quan hệ khách/lead, vòng đời đơn và giữ xe, dữ liệu bắt buộc khi checkout, thời hạn lưu/xóa dữ liệu cá nhân, tiền tệ và các khoản phí. Không coi tiền cọc demo là giao dịch thật.

Đặt khóa ngoại, `created_at`/`updated_at`, enum trạng thái ổn định và chỉ mục cho VIN, mã đơn, tài khoản, trạng thái, người phụ trách và thời hạn giữ. Chốt chính sách thu thập/lưu/xóa số điện thoại, địa chỉ và giấy tờ trước khi lưu dữ liệu thật; tách dữ liệu tư vấn khỏi dữ liệu giao dịch.

## 3. Kế hoạch backend

- Dựng REST API theo module `auth`, `catalog/inventory`, `cart/favorites`, `checkout/orders`, `staff/CRM`, `approvals`, `admin/settings` và `audit`.
- Theo PDF: Node.js + NestJS theo kiến trúc Modular Monolith; chia module Users/Auth, Catalog, Inventory, Sales/Orders, Transactions/Payments, CRM, Recommendations và Admin/Config. Dùng PostgreSQL và Redis. Đây là stack mục tiêu trong báo cáo, chưa được cài đặt trong repo hiện tại.
- Dùng PostgreSQL migration, validation request/response và OpenAPI để frontend tích hợp nhanh; Redis dùng cho cache và Pub/Sub khi cần, không thay nguồn dữ liệu giao dịch chính.
- Thực hiện đăng nhập/session an toàn và phân quyền Customer/Seller/Admin ở middleware/service; kiểm tra quyền trên từng thao tác, không dựa vào ẩn menu hoặc route phía client.
- Dùng transaction cho checkout và giữ VIN; có idempotency key khi tạo đơn, hết hạn hold phía server, quy tắc chuyển trạng thái đơn và mã lỗi ổn định.
- Tạo adapter API thay `mockCustomerServices`/`mockStaffServices`, giữ DTO backend tách khỏi domain model và component; cấu hình API origin theo môi trường.
- Bổ sung phân trang/tìm kiếm, log/audit, xử lý lỗi, CORS, timeout, backup, secret management và SPA fallback khi refresh URL trực tiếp.
- Tích hợp thanh toán, SMS/email hoặc QR chỉ sau khi có nhà cung cấp, yêu cầu bảo mật và luồng nghiệp vụ được chốt.

## 4. Lộ trình MVP trong 1 tuần

| Ngày | Công việc | Kết quả cần có |
|---|---|---|
| 1 | Chốt MVP, vai trò, trạng thái đơn/xe, dữ liệu bắt buộc và hợp đồng API; tạo schema/migration | Phạm vi cố định, sơ đồ bảng, API draft |
| 2 | Khởi tạo backend, PostgreSQL, migration/seed; catalog, đăng nhập và phân quyền cơ bản | API chạy được, dữ liệu mẫu, quyền theo vai trò |
| 3 | API danh mục, lọc/tồn kho, cart/favorites; kết nối Customer qua service adapter | Duyệt xe và giỏ dùng dữ liệu server |
| 4 | Checkout/đơn hàng, snapshot giá; transaction và khóa/hold VIN có hạn | Tạo đơn và xem đơn an toàn ở mức MVP |
| 5 | Seller: tra cứu VIN, giữ/nhả xe, danh sách khách/việc cần làm; Admin: quản lý catalog/tồn kho | Luồng vận hành cốt lõi dùng API |
| 6 | Approval, audit, cấu hình tối thiểu; xử lý lỗi/loading, responsive và kiểm tra quyền | Các thao tác quản trị quan trọng có lịch sử |
| 7 | Chạy kiểm thử luồng chính, sửa lỗi chặn, cấu hình môi trường, backup và triển khai staging/production | Bản MVP triển khai được, hướng dẫn vận hành và danh sách giới hạn |

Để giữ mốc một tuần: giới hạn ở luồng catalog → giỏ → đơn/giữ xe và nghiệp vụ Seller/Admin cốt lõi; thanh toán thật, tích hợp CRM bên ngoài, QR, báo cáo nâng cao và tư vấn AI để sau. Mốc này giả định có người phụ trách frontend/backend/triển khai và môi trường hosting sẵn; nếu một người làm toàn bộ, cần giảm phạm vi hoặc coi ngày 7 là staging demo.

## 5. Công nghệ

**Đã xác nhận trong source hiện tại:** React 19, TypeScript, Vite 6, Tailwind CSS 4, React Router 7, Lucide React; npm/Bun cho dependency. `npm run dev` chạy prototype, `npm run build` tạo bundle, `npm run lint` chạy kiểm tra TypeScript.

**Theo PDF cho phần mục tiêu chưa xây:** Node.js/NestJS, Modular Monolith, PostgreSQL, Redis; mobile khách hàng React Native; web quản trị React; Docker, GitHub Actions, SonarQube và Sentry. **Repo hiện tại** mới triển khai web React 19 + TypeScript + Vite 6 + Tailwind CSS 4 + React Router 7 + Lucide React, không phải React Native. NestJS/database/Redis/DevOps trong PDF chưa được tích hợp vào source. PDF nhắc VNPay/MoMo cho luồng thanh toán minh họa; cần xác nhận lựa chọn và hợp đồng tích hợp trước khi dùng thật.

**Tham chiếu PDF:** `HK251-DAGD1-485.pdf` (báo cáo đồ án, 12/2025), đặc biệt các mục ERD 4.1, kiến trúc 4.2 và stack 5.1. Tài liệu mô tả mục tiêu hệ thống rộng hơn prototype hiện tại: có ứng dụng khách hàng đa nền tảng, chatbot/gợi ý AI và thanh toán trực tuyến. Sơ đồ database mới ở mức khái niệm; cần bổ sung các thực thể nghiệp vụ đang thiếu, ràng buộc và quy tắc đồng thời trước khi triển khai.
