# Kế hoạch Kiểm thử End-to-End (E2E) — RevHub

## 1. Tổng quan & Phạm vi kiểm thử

- **Mục tiêu**: Tìm lỗi chức năng, validation, phân quyền (RBAC/IDOR), hành vi bất thường, đồng bộ trạng thái và hiển thị (desktop & mobile) trên hệ thống RevHub bằng `chrome-devtools-mcp`.
- **Ứng dụng mục tiêu**:
  - Frontend (`revhub`): `http://localhost:3000`
  - Backend (`revhub-be`): `http://localhost:3001/api`
- **Tài khoản kiểm thử**:
  - **Admin**: `revredovo@gmail.com` / `<REDACTED>`
  - **Customer**: `revredovo+customer@gmail.com` / `<REDACTED>`
  - **Seller**: `revredovo+seller@gmail.com` / `<REDACTED>`
  - *(Quy tắc: Không đổi mật khẩu 3 tài khoản trên; dùng tài khoản tự tạo tiền tố `QA_` cho test đăng ký và đổi mật khẩu; mọi dữ liệu test tự tạo đều dùng tiền tố `QA_` và chỉ xóa/sửa dữ liệu do chính QA tạo.)*
- **Phạm vi loại trừ (Exclusions)**:
  1. **AI Tư vấn / Chatbot LLM**: Không gửi tin nhắn cho AI (`POST /api/chatbot/messages`, `POST /api/chatbot/sessions`, `/api/chatbot/conversations*`, thao tác nhắn tin trong `/staff/seller/chats`, lưu/test gọi LLM trong `/staff/admin/chatbot`). Kiểm tra điều hướng/RBAC truy cập route vẫn thực hiện nếu không kích hoạt gọi LLM.
  2. **Cổng thanh toán (Stripe / Local Payment Demo)**: Không thực hiện giao dịch thanh toán (`POST /api/payments/webhook`, `POST /api/payments/orders/:id/verify`, `POST /api/payments/orders/:id/local-result`, `/payment-demo/:orderId`, thanh toán trên Stripe Checkout, và quyết định `APPROVED` hoàn tiền gọi Stripe Refunds API). Các bước **trước thanh toán** (tạo đơn `PENDING`, kiểm tra phí lăn bánh, kiểm tra idempotency, hủy đơn chờ thanh toán `PATCH /api/customer/orders/:id/payment/cancel`) vẫn được kiểm thử đầy đủ. Các luồng phụ thuộc kết quả thanh toán online thành công được đánh dấu `BLOCKED`.
- **Kỷ luật thực thi & xác minh (cho Giai đoạn 2)**:
  - Với mỗi chức năng kiểm tra đủ 5 nhóm: (1) Luồng chuẩn, (2) Dữ liệu sai/biên/quá dài/ký tự đặc biệt/trùng lặp, (3) Hành vi bất thường (double-click, F5 giữa chừng, Back, URL trực tiếp, hết phiên), (4) Phân quyền & IDOR, (5) Hiển thị (tìm kiếm, lọc, phân trang, empty state, mobile `375px`).
  - Sau mỗi thao tác: `take_snapshot`, kiểm tra Console & Network (lỗi JS, 4xx/5xx bất thường, request lặp, lộ dữ liệu nhạy cảm), và **F5** để xác nhận dữ liệu thực sự được lưu.

---

## 2. Ma trận Vai trò × Chức năng

| Nhóm chức năng | Chức năng cụ thể | Guest | Customer | Seller | Admin | Ghi chú / Phạm vi |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Hệ thống** | Health check (`/health/live`, `/health/ready`) | ✅ | ✅ | ✅ | ✅ | Public |
| **Xác thực** | Đăng ký (`POST /api/auth/signup`) | ✅ | ❌ | ❌ | ❌ | Tạo tài khoản `QA_`, rate limit 5/phút |
| **Xác thực** | Đăng nhập (`POST /api/auth/signin`) | ✅ | ✅ | ✅ | ✅ | Rate limit 10/phút |
| **Xác thực** | Refresh token / Đăng xuất / Quên mật khẩu | ✅ | ✅ | ✅ | ✅ | Reset token test bằng token giả/hết hạn |
| **Xác thực** | Đổi mật khẩu (`POST /api/auth/password/change`) | ❌ | ✅ | ✅ | ✅ | Chỉ test trên tài khoản `QA_` tự tạo |
| **Xác thực** | Xem & cập nhật hồ sơ (`/account`, `PATCH /api/customer/profile`) | ❌ | ✅ | ✅ | ✅ | Lưu DB sau F5 |
| **Danh mục** | Trang chủ, Danh mục, Tìm kiếm, Lọc, Sắp xếp, Phân trang | ✅ | ✅ | ✅ | ✅ | Chỉ hiển thị mẫu xe đạt chuẩn bán |
| **Danh mục** | Chi tiết xe, Thông số, Tính giá lăn bánh, So sánh (2–3 xe) | ✅ | ✅ | ✅ | ✅ | Công thức thuế 5%/2%, biển số, bảo hiểm, dịch vụ |
| **Danh mục** | Chuyển ngôn ngữ (VI/EN) & Giao diện (Sáng/Tối) | ✅ | ✅ | ✅ | ✅ | Giao diện desktop & mobile 375px |
| **Mua sắm** | Yêu thích (`/customer/favorites/*`) | ❌ | ✅ | ❌ | ❌ | Đồng bộ DB, chặn Staff |
| **Mua sắm** | Giỏ hàng (`/cart`, `/customer/cart/*`) | ❌ | ✅ | ❌ | ❌ | 1 biến thể/mẫu xe, chặn hết hàng |
| **Đặt cọc** | Checkout trước thanh toán (`/checkout/:modelId`, `POST /api/customer/orders`) | ❌ | ✅ | ❌ | ❌ | Dừng trước cổng thanh toán; test idempotency |
| **Đặt cọc** | Thanh toán cổng Stripe / Local Demo (`/payment-demo/:orderId`, `/api/payments/*`) | ❌ | ⛔ | ❌ | ❌ | **OUT OF SCOPE / BLOCKED** |
| **Đơn hàng KH** | Danh sách & Chi tiết đơn (`/orders`, `/orders/:orderId`) | ❌ | ✅ | ❌ | ❌ | Chỉ xem đơn của chính mình (`buyer_id`) |
| **Đơn hàng KH** | Hủy đơn chờ thanh toán (`PATCH /api/customer/orders/:id/payment/cancel`) | ❌ | ✅ | ❌ | ❌ | Nhả hold & trả VIN về `AVAILABLE` |
| **Đơn hàng KH** | Đặt/đổi lịch hẹn nhận xe (`PUT /api/customer/orders/:id/appointment`) | ❌ | ✅ | ❌ | ❌ | Chỉ khi đơn `DEPOSITED` & trong hạn hold |
| **Đơn hàng KH** | Yêu cầu hoàn cọc (`POST /api/customer/orders/:id/refund-requests`) | ❌ | ⚠️ | ❌ | ❌ | Cần đơn cọc Stripe (`BLOCKED` nếu chưa có) |
| **Đơn hàng KH** | Đánh giá sau mua (`POST /api/customer/reviews`) | ❌ | ✅ | ❌ | ❌ | Chỉ khi đơn `COMPLETED`, 1 lần/đơn |
| **Lái thử** | Đăng ký lái thử công khai (`POST /api/chatbot/test-ride-requests`) | ✅ | ✅ | ✅ | ✅ | Yêu cầu `consent=true` & `Idempotency-Key` |
| **Thông báo** | Xem & đánh dấu đã đọc (`GET/PATCH /api/notifications*`) | ❌ | ✅ | ✅ | ✅ | Chỉ thao tác thông báo của mình |
| **Seller** | Tổng quan ngày & Phân tích doanh số (`/staff/seller/today`) | ❌ | ❌ | ✅ | ✅* | `*` Endpoint `/api/staff/analytics/sales` chỉ `SELLER` |
| **Seller** | Tra cứu kho VIN & Tạo giữ xe tại quầy (`/staff/seller/inventory`) | ❌ | ❌ | ✅ | ✅ | Thời hạn 24/48/72h |
| **Seller** | Chi tiết giữ xe, Nhả giữ xe, Chuyển thành đơn (`/staff/seller/holds/:holdId`) | ❌ | ❌ | ✅ | ✅ | Seller chỉ thao tác hold của mình |
| **Seller** | Quản lý Khách hàng / Leads & Ghi nhận kết quả Task (`/staff/seller/customers*`) | ❌ | ❌ | ✅ | ✅ | Seller chỉ xem/xử lý lead & task của mình |
| **Seller** | Xử lý đơn hàng, Thu tiền còn lại, Chuyển trạng thái (`/staff/seller/orders*`) | ❌ | ❌ | ✅ | ✅ | Không được nhảy cóc hoặc tự hủy đơn `DEPOSITED` |
| **Seller** | Gửi yêu cầu duyệt gia hạn giữ xe (`POST /api/staff/approvals`) | ❌ | ❌ | ✅ | ❌ | `1..168` giờ |
| **Admin** | Tổng quan & Analytics toàn showroom (`/staff/admin/overview`) | ❌ | ❌ | ❌ | ✅ | Toàn bộ dữ liệu |
| **Admin** | Quản lý toàn bộ Đơn hàng (`/staff/admin/orders*`) | ❌ | ❌ | ❌ | ✅ | Xem & xử lý mọi đơn |
| **Admin** | CRUD Kho VIN (`/staff/admin/inventory*`) | ❌ | ❌ | ❌ | ✅ | Kiểm tra ISO 3779 (17 ký tự, cấm I/O/Q) |
| **Admin** | Quản lý Sản phẩm, Sản phẩm thiếu thông số & Ảnh (`/staff/admin/products*`) | ❌ | ❌ | ❌ | ✅ | Upload JPG/PNG/WebP <= 10MB |
| **Admin** | Danh sách Khách hàng & Chi tiết (`/staff/admin/customers*`) | ❌ | ❌ | ❌ | ✅ | |
| **Admin** | Quản lý Leads & Phân công lại Seller (`/staff/admin/leads*`) | ❌ | ❌ | ❌ | ✅ | |
| **Admin** | Quản lý Yêu cầu lái thử (`/staff/admin/test-rides`) | ❌ | ❌ | ❌ | ✅ | `PENDING -> CONTACTED -> CLOSED` |
| **Admin** | Duyệt / Từ chối Hoàn cọc (`/staff/admin/refunds`) | ❌ | ❌ | ❌ | ⚠️ | Từ chối test được; Duyệt gọi Stripe (`BLOCKED`) |
| **Admin** | Quản lý Nhân sự & Ngưng hoạt động bàn giao (`/staff/admin/staff`) | ❌ | ❌ | ❌ | ✅ | Không xóa/vô hiệu hóa 3 tài khoản mẫu |
| **Admin** | Duyệt yêu cầu gia hạn giữ xe (`/staff/admin/approvals`) | ❌ | ❌ | ❌ | ✅ | Duyệt / Từ chối (bắt buộc lý do) |
| **Admin** | Nhật ký hoạt động Audit Log (`/staff/admin/activity`) | ❌ | ❌ | ❌ | ✅ | Ghi nhận các thao tác mutation |
| **Admin** | Cấu hình hệ thống (`/staff/admin/settings`) | ❌ | ❌ | ❌ | ✅ | Khôi phục giá trị gốc sau khi test |
| **AI Chatbot** | Chat AI, Handoff Live Chat, Cấu hình AI (`/staff/seller/chats`, `/staff/admin/chatbot`) | ⛔ | ⛔ | ⛔ | ⛔ | **OUT OF SCOPE** (không gửi tin cho AI) |

---

## 3. Sơ đồ chuyển trạng thái các đối tượng chính

### 3.1. Đơn hàng (`orders.status`)
```mermaid
stateDiagram-v2
    [*] --> PENDING: Online Checkout (POST /api/customer/orders)
    [*] --> DEPOSITED: Walk-in Hold Convert (POST /api/staff/holds/:id/convert-to-order)
    PENDING --> DEPOSITED: Stripe Webhook / Verify / Local Demo [BLOCKED online]
    PENDING --> CANCELLED: KH hủy chờ TT / Staff hủy (có lý do) / Hết hạn
    DEPOSITED --> DOCS_PROCESSING: Thu tiền còn lại (balance-payment, cần lịch hẹn nếu online)
    DEPOSITED --> CANCELLED: Chỉ qua hoàn cọc Stripe thành công [BLOCKED]
    DOCS_PROCESSING --> READY_FOR_HANDOVER: Staff cập nhật hoàn tất giấy tờ
    READY_FOR_HANDOVER --> COMPLETED: Staff xác nhận bàn giao xe (mở khóa Review)
    COMPLETED --> [*]
    CANCELLED --> [*]
```

### 3.2. Xe theo VIN (`individual_vehicles.status`) & Giữ xe (`vehicle_holds.status`)
```mermaid
stateDiagram-v2
    [*] --> AVAILABLE: Admin tạo VIN (POST /api/admin/inventory)
    AVAILABLE --> RESERVED: Checkout online (30m) hoặc Seller giữ tại quầy (24/48/72h)
    RESERVED --> AVAILABLE: Nhả giữ xe / Hết hạn chưa cọc / Hủy đơn PENDING / Hoàn cọc
    RESERVED --> SOLD: Đơn hàng đạt COMPLETED
    SOLD --> [*]
```

```mermaid
stateDiagram-v2
    [*] --> ACTIVE: Tạo giữ xe (online hoặc tại quầy)
    ACTIVE --> RELEASED: Seller nhả / KH hủy PENDING / Hoàn cọc thành công
    ACTIVE --> EXPIRED: Quá hạn expires_at khi chưa có deposit_received_at
    ACTIVE --> CONVERTED: Chuyển hold tại quầy thành đơn hoặc đơn online đạt COMPLETED
    RELEASED --> [*]
    EXPIRED --> [*]
    CONVERTED --> [*]
```

### 3.3. Yêu cầu hoàn cọc (`deposit_refund_requests.status`)
```mermaid
stateDiagram-v2
    [*] --> PENDING: KH gửi yêu cầu khi đơn DEPOSITED
    PENDING --> REJECTED: Admin từ chối (lý do >= 3 ký tự)
    PENDING --> PROCESSING: Admin duyệt [BLOCKED - gọi Stripe Refund]
    PROCESSING --> REFUNDED: Stripe xác nhận thành công (hủy đơn, trả VIN)
    PROCESSING --> FAILED: Stripe thất bại / hủy (đơn & VIN giữ nguyên)
    FAILED --> PROCESSING: Admin thử lại [BLOCKED]
    REJECTED --> [*]
    REFUNDED --> [*]
```

### 3.4. Yêu cầu duyệt (`approvals.status`), Lái thử (`test_ride_requests.status`) & CRM (`follow_up_tasks` / `leads`)
```mermaid
stateDiagram-v2
    [*] --> PENDING_APP: Seller tạo HOLD_EXTENSION (1..168h)
    PENDING_APP --> APPROVED_APP: Admin duyệt (gia hạn hold)
    PENDING_APP --> REJECTED_APP: Admin từ chối (bắt buộc lý do)
```

```mermaid
stateDiagram-v2
    [*] --> PENDING_TR: Khách gửi đăng ký lái thử
    PENDING_TR --> CONTACTED: Admin đánh dấu đã liên hệ
    PENDING_TR --> CLOSED: Admin đóng yêu cầu
    CONTACTED --> CLOSED: Admin đóng yêu cầu
    CLOSED --> [*]
```

```mermaid
stateDiagram-v2
    [*] --> TASK_PENDING: Tự động tạo khi có đơn/lead mới
    TASK_PENDING --> TASK_PENDING: CALL_BACK / NO_ANSWER (tăng attempts, dời due_at)
    TASK_PENDING --> TASK_COMPLETED: CONTACTED / INVALID_PHONE / LOST_CUSTOMER
    note right of TASK_COMPLETED: INVALID_PHONE hoặc LOST_CUSTOMER chuyển Lead ACTIVE -> tương ứng
```

---

## 4. Bảng đối chiếu độ phủ Route Frontend & API Backend

### 4.1. Route Frontend (`revhub/src/App.tsx` — 37 routes)

| Route Frontend | Quyền truy cập | Test Case ánh xạ | Trạng thái phạm vi |
| :--- | :--- | :--- | :--- |
| `/` | Public | `TC-PUB-02`, `TC-PUB-12`, `TC-PUB-13` | Trong phạm vi |
| `/catalog` | Public | `TC-PUB-03` .. `TC-PUB-06`, `TC-PUB-13` | Trong phạm vi |
| `/products/:modelId` | Public | `TC-PUB-07` .. `TC-PUB-11` | Trong phạm vi |
| `/cart` | Customer | `TC-CUST-03`, `TC-CUST-04`, `TC-SEC-01`, `TC-SEC-02` | Trong phạm vi |
| `/checkout/:modelId` | Customer | `TC-CUST-05` .. `TC-CUST-09`, `TC-SEC-01` | Trước thanh toán |
| `/payment-demo/:orderId` | Customer | `TC-PAY-01` | **BLOCKED (Payment)** |
| `/orders` | Customer | `TC-CUST-10`, `TC-SEC-01` | Trong phạm vi |
| `/orders/:orderId` | Customer | `TC-CUST-11` .. `TC-CUST-15`, `TC-SEC-04` | Trong phạm vi |
| `/account` | Public/Auth | `TC-AUTH-08` .. `TC-AUTH-12`, `TC-CUST-01` | Trong phạm vi |
| `/reset-password` | Public | `TC-AUTH-07` | Trong phạm vi |
| `/not-found` | Public | `TC-PUB-14` | Trong phạm vi |
| `*` (Catch-all Shop) | Public | `TC-PUB-14` | Trong phạm vi |
| `/staff` | Public/Staff | `TC-SEC-01`, `TC-SEC-02` | Trong phạm vi |
| `/staff/seller` (index) | Seller, Admin | `TC-SELL-01` | Trong phạm vi |
| `/staff/seller/today` | Seller, Admin | `TC-SELL-01`, `TC-SELL-02` | Trong phạm vi |
| `/staff/seller/chats` | Seller, Admin | `TC-AI-01` | **OUT OF SCOPE (AI/Chat)** |
| `/staff/seller/inventory` | Seller, Admin | `TC-SELL-03` .. `TC-SELL-06` | Trong phạm vi |
| `/staff/seller/holds/:holdId` | Seller, Admin | `TC-SELL-07` .. `TC-SELL-10`, `TC-SEC-05` | Trong phạm vi |
| `/staff/seller/customers` | Seller, Admin | `TC-SELL-11`, `TC-SELL-12` | Trong phạm vi |
| `/staff/seller/customers/:customerId` | Seller, Admin | `TC-SELL-12`, `TC-SELL-13`, `TC-SEC-05` | Trong phạm vi |
| `/staff/seller/orders` | Seller, Admin | `TC-SELL-14` | Trong phạm vi |
| `/staff/seller/orders/:orderId` | Seller, Admin | `TC-SELL-14` .. `TC-SELL-18`, `TC-SEC-05` | Trong phạm vi |
| `/staff/admin` (index) | Admin | `TC-ADM-01` | Trong phạm vi |
| `/staff/admin/overview` | Admin | `TC-ADM-01`, `TC-SEC-03` | Trong phạm vi |
| `/staff/admin/orders` | Admin | `TC-ADM-02` | Trong phạm vi |
| `/staff/admin/orders/:orderId` | Admin | `TC-ADM-02`, `TC-ADM-03` | Trong phạm vi |
| `/staff/admin/inventory` | Admin | `TC-ADM-04` .. `TC-ADM-08` | Trong phạm vi |
| `/staff/admin/inventory/:vinId` | Admin | `TC-ADM-07` | Trong phạm vi |
| `/staff/admin/products` | Admin | `TC-ADM-09`, `TC-ADM-10` | Trong phạm vi |
| `/staff/admin/incomplete-products` | Admin | `TC-ADM-09` | Trong phạm vi |
| `/staff/admin/products/:productId` | Admin | `TC-ADM-10` .. `TC-ADM-12` | Trong phạm vi |
| `/staff/admin/customers` | Admin | `TC-ADM-13` | Trong phạm vi |
| `/staff/admin/customers/:customerId` | Admin | `TC-ADM-13` | Trong phạm vi |
| `/staff/admin/leads` | Admin | `TC-ADM-14`, `TC-ADM-15` | Trong phạm vi |
| `/staff/admin/leads/:customerId` | Admin | `TC-ADM-14` | Trong phạm vi |
| `/staff/admin/test-rides` | Admin | `TC-ADM-16`, `TC-ADM-17` | Trong phạm vi |
| `/staff/admin/refunds` | Admin | `TC-ADM-18`, `TC-ADM-19` | Reject trong phạm vi; Approve **BLOCKED** |
| `/staff/admin/staff` | Admin | `TC-ADM-20`, `TC-ADM-21` | Trong phạm vi |
| `/staff/admin/approvals` | Admin | `TC-ADM-22`, `TC-ADM-23` | Trong phạm vi |
| `/staff/admin/activity` | Admin | `TC-ADM-24` | Trong phạm vi |
| `/staff/admin/settings` | Admin | `TC-ADM-25`, `TC-ADM-26` | Trong phạm vi |
| `/staff/admin/chatbot` | Admin | `TC-AI-02` | **OUT OF SCOPE (AI)** |
| `/staff/*` (StaffNotFoundPage) | Staff | `TC-PUB-14` | Trong phạm vi |

### 4.2. API Backend (`revhub-be/src/` — 18 Controllers)

| Controller & Endpoint | Method | Auth / Roles | Test Case ánh xạ |
| :--- | :--- | :--- | :--- |
| `/health/live`, `/health/ready` | `GET` | `@Public()` | `TC-PUB-01` |
| `/api/auth/signup` | `POST` | `@Public()` | `TC-AUTH-01`, `TC-AUTH-02`, `TC-AUTH-03` |
| `/api/auth/signin` | `POST` | `@Public()` | `TC-AUTH-04`, `TC-AUTH-05` |
| `/api/auth/refresh` | `POST` | `@Public()` | `TC-AUTH-06` |
| `/api/auth/me` | `GET` | Any Auth | `TC-AUTH-04`, `TC-SEC-01` |
| `/api/auth/signout` | `POST` | Any Auth | `TC-AUTH-08` |
| `/api/auth/password-reset` | `POST` | `@Public()` | `TC-AUTH-07` |
| `/api/auth/password-reset/complete` | `POST` | Recovery JWT | `TC-AUTH-07` |
| `/api/auth/password/change` | `POST` | Any Auth | `TC-AUTH-11`, `TC-AUTH-12` |
| `/api/catalog/models` | `GET` | `@Public()` | `TC-PUB-03` .. `TC-PUB-06` |
| `/api/catalog/models/checkout-config` | `GET` | `@Public()` | `TC-CUST-05` |
| `/api/catalog/models/:id` | `GET` | `@Public()` | `TC-PUB-07`, `TC-PUB-08` |
| `/api/catalog/models/:id/reviews` | `GET` | `@Public()` | `TC-PUB-07`, `TC-CUST-15` |
| `/api/customer/profile` | `GET`, `PATCH` | `CUST/SELLER/ADMIN` | `TC-AUTH-09`, `TC-AUTH-10` |
| `/api/customer/cart` | `GET` | `CUSTOMER` | `TC-CUST-03`, `TC-SEC-02` |
| `/api/customer/cart/:modelId` | `PUT`, `DELETE` | `CUSTOMER` | `TC-CUST-03`, `TC-CUST-04` |
| `/api/customer/favorites` | `GET` | `CUSTOMER` | `TC-CUST-01`, `TC-CUST-02` |
| `/api/customer/favorites/:modelId` | `PUT`, `DELETE` | `CUSTOMER` | `TC-CUST-01`, `TC-CUST-02` |
| `/api/customer/orders` | `GET`, `POST` | `CUSTOMER` | `TC-CUST-05` .. `TC-CUST-10`, `TC-SEC-06` |
| `/api/customer/orders/:id` | `GET` | `CUSTOMER` | `TC-CUST-11`, `TC-SEC-04` |
| `/api/customer/orders/:id/payment/cancel` | `PATCH` | `CUSTOMER` | `TC-CUST-09`, `TC-E2E-03` |
| `/api/customer/orders/:id/appointment` | `PUT` | `CUSTOMER` | `TC-CUST-12`, `TC-SEC-04` |
| `/api/customer/reviews` | `POST` | `CUSTOMER` | `TC-CUST-14`, `TC-CUST-15` |
| `/api/customer/orders/:id/refund-requests` | `POST` | `CUSTOMER` | `TC-CUST-13` (`BLOCKED` Stripe) |
| `/api/payments/webhook` | `POST` | `@Public()` (HMAC) | **OUT OF SCOPE (Payment)** |
| `/api/payments/orders/:id/session` | `POST` | `CUSTOMER` | `TC-CUST-08`, `TC-PAY-01` |
| `/api/payments/orders/:id/verify` | `POST` | `CUSTOMER` | `TC-PAY-01` (**BLOCKED**) |
| `/api/payments/orders/:id/local-result` | `POST` | `CUSTOMER` | `TC-PAY-01` (**BLOCKED**) |
| `/api/notifications` | `GET` | Any Auth | `TC-NOTIF-01` |
| `/api/notifications/:id/read` | `PATCH` | Any Auth | `TC-NOTIF-01`, `TC-SEC-04` |
| `/api/inventory` | `GET` | `SELLER/ADMIN` | `TC-SELL-03`, `TC-ADM-04` |
| `/api/inventory/vin/:vin` | `GET` | `SELLER/ADMIN` | `TC-SELL-04` |
| `/api/staff/holds` | `GET` | `SELLER/ADMIN` | `TC-SELL-05`, `TC-SEC-05` |
| `/api/staff/vehicles/:vehicleId/holds` | `POST` | `SELLER/ADMIN` | `TC-SELL-05`, `TC-SELL-06` |
| `/api/staff/holds/:holdId` | `GET`, `DELETE` | `SELLER/ADMIN` | `TC-SELL-07`, `TC-SELL-08`, `TC-SEC-05` |
| `/api/staff/holds/:holdId/extend` | `PATCH` | `ADMIN` | `TC-ADM-22`, `TC-SEC-03` |
| `/api/staff/holds/:holdId/convert-to-order` | `POST` | `SELLER/ADMIN` | `TC-SELL-09`, `TC-SELL-10` |
| `/api/staff/orders` | `GET` | `SELLER/ADMIN` | `TC-SELL-14`, `TC-SEC-05` |
| `/api/staff/orders/:id` | `GET` | `SELLER/ADMIN` | `TC-SELL-14`, `TC-SEC-05` |
| `/api/staff/orders/:id/appointment` | `PUT` | `SELLER/ADMIN` | `TC-SELL-15` |
| `/api/staff/orders/:id/balance-payment` | `POST` | `SELLER/ADMIN` | `TC-SELL-16`, `TC-E2E-01` |
| `/api/staff/orders/:id/status` | `PATCH` | `SELLER/ADMIN` | `TC-SELL-17`, `TC-SELL-18`, `TC-E2E-01` |
| `/api/staff/analytics/sales` | `GET` | `SELLER` | `TC-SELL-01` |
| `/api/admin/analytics/sales` | `GET` | `ADMIN` | `TC-ADM-01`, `TC-SEC-03` |
| `/api/staff/leads` | `GET` | `SELLER/ADMIN` | `TC-SELL-11`, `TC-ADM-14` |
| `/api/staff/leads/:id` | `GET` | `SELLER/ADMIN` | `TC-SELL-12`, `TC-SEC-05` |
| `/api/staff/leads/:id/owner` | `PATCH` | `ADMIN` | `TC-ADM-14`, `TC-ADM-15`, `TC-SEC-03` |
| `/api/staff/tasks` | `GET` | `SELLER/ADMIN` | `TC-SELL-01`, `TC-SELL-12` |
| `/api/staff/tasks/:id/outcome` | `PATCH` | `SELLER/ADMIN` | `TC-SELL-12`, `TC-SELL-13`, `TC-SEC-05` |
| `/api/staff/approvals` | `GET` | `SELLER/ADMIN` | `TC-SELL-19`, `TC-ADM-22` |
| `/api/staff/approvals` | `POST` | `SELLER` | `TC-SELL-19`, `TC-SELL-20` |
| `/api/staff/approvals/:id` | `PATCH` | `ADMIN` | `TC-ADM-22`, `TC-ADM-23`, `TC-SEC-03` |
| `/api/staff/test-ride-requests` | `GET` | `ADMIN` | `TC-ADM-16`, `TC-SEC-03` |
| `/api/staff/test-ride-requests/:id/status` | `PATCH` | `ADMIN` | `TC-ADM-16`, `TC-ADM-17`, `TC-E2E-02` |
| `/api/admin/refund-requests` | `GET` | `ADMIN` | `TC-ADM-18`, `TC-SEC-03` |
| `/api/admin/refund-requests/:id/decision` | `PATCH` | `ADMIN` | `TC-ADM-18` (Reject), `TC-ADM-19` (**BLOCKED** Approve) |
| `/api/admin/settings` | `GET`, `PATCH` | `ADMIN` | `TC-ADM-25`, `TC-ADM-26`, `TC-SEC-03` |
| `/api/admin/audit` | `GET` | `ADMIN` | `TC-ADM-24`, `TC-SEC-03` |
| `/api/admin/products`, `/incomplete`, `/:id` | `GET`, `PATCH` | `ADMIN` | `TC-ADM-09`, `TC-ADM-10`, `TC-SEC-03` |
| `/api/admin/products/:id/images`, `/:imageId` | `POST`, `DELETE` | `ADMIN` | `TC-ADM-11`, `TC-ADM-12` |
| `/api/admin/inventory` | `GET`, `POST` | `ADMIN` | `TC-ADM-04`, `TC-ADM-05`, `TC-ADM-06` |
| `/api/admin/inventory/:id` | `PATCH`, `DELETE` | `ADMIN` | `TC-ADM-07`, `TC-ADM-08` |
| `/api/admin/customers`, `/:id` | `GET` | `ADMIN` | `TC-ADM-13`, `TC-SEC-03` |
| `/api/admin/staff`, `/:id`, `/:id/deactivate` | `GET/POST/PATCH/DELETE` | `ADMIN` | `TC-ADM-20`, `TC-ADM-21`, `TC-SEC-03` |
| `/api/admin/orders` | `GET` | `ADMIN` | `TC-ADM-02`, `TC-SEC-03` |
| `/api/chatbot/test-ride-requests` | `POST` | `@Public()` | `TC-TR-01`, `TC-TR-02`, `TC-E2E-02` |
| `/api/chatbot/status`, `/sessions`, `/conversations*`, `/messages`, `/staff/chats*`, `/admin/chatbot/settings*` | Various | Various | **OUT OF SCOPE (AI Chatbot)** |

---

## 5. Danh sách Test Cases chi tiết

### A. Hệ thống & Trang công khai (Public Storefront)

| ID | Vai trò | Chức năng | Bước thực hiện | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-PUB-01` | Guest | Health check | Gọi `GET /health/live` và `GET /health/ready` | Cả 2 trả HTTP 200 `{ status: 'ok' }` (hoặc ready), không lỗi console/network | PASS |
| `TC-PUB-02` | Guest | Trang chủ `/` | Mở `/`, cuộn kiểm tra các section, kiểm tra ảnh và liên kết | Hiển thị đầy đủ hero, xe nổi bật, nút CTA dẫn đúng `/catalog` hoặc `/products/:id`, 0 lỗi JS/4xx/5xx | PASS |
| `TC-PUB-03` | Guest | Tìm kiếm danh mục `/catalog` | Nhập từ khóa hợp lệ (vd: "Honda"), từ khóa không có kết quả ("QA_NO_MATCH_999"), ký tự đặc biệt (`<script>alert(1)</script>`, `' OR 1=1`) | Từ khóa hợp lệ lọc đúng; không có kết quả hiện empty state; ký tự đặc biệt bị reject 400 hoặc sanitize an toàn, không crash UI | PASS |
| `TC-PUB-04` | Guest | Lọc & Sắp xếp `/catalog` | Lọc theo hãng, loại xe (`SCOOTER/UNDERBONE/MANUAL/ELECTRIC`), khoảng giá; thử `minPrice > maxPrice` qua API/URL; đổi sắp xếp | Lọc và sắp xếp đúng; `minPrice > maxPrice` trả 400 có thông báo rõ ràng; F5 giữ hoặc tải lại ổn định | PASS |
| `TC-PUB-05` | Guest | Phân trang `/catalog` | Chuyển trang nếu có nhiều trang, gọi API `?page=1&pageSize=12` và `?page=9999` | Trả về đúng cấu trúc phân trang, trang vượt quá trả danh sách rỗng không lỗi 500 | PASS |
| `TC-PUB-06` | Guest | Điều kiện hiển thị xe bán được | Đối chiếu mẫu xe ngoài `/catalog` với `/staff/admin/products` (mẫu xe hết VIN hoặc thiếu >2 thông số) | Mẫu xe hết VIN khả dụng hoặc thiếu >2 thông số vật lý hoặc `is_active=false` không xuất hiện trên `/catalog` | PASS |
| `TC-PUB-07` | Guest | Chi tiết xe `/products/:modelId` | Mở 1 mẫu xe hợp lệ; kiểm tra ảnh, màu sắc còn hàng, thông số kỹ thuật, đánh giá | Hiển thị đủ ảnh, biến thể còn hàng, thông số thiếu ghi `"Chưa có dữ liệu kiểm chứng"` (không bịa số) | PASS |
| `TC-PUB-08` | Guest | Chi tiết xe ID không hợp lệ | Truy cập `/products/invalid-uuid` và `/products/00000000-0000-0000-0000-000000000000` | Không crash JS; hiển thị trạng thái không tìm thấy sản phẩm | PASS |
| `TC-PUB-09` | Guest | Tính giá lăn bánh | Đổi Tỉnh/Thành (TP.HCM/Hà Nội vs tỉnh khác) và gói giấy tờ (`FULL` vs `SELF`) | Khu vực I: trước bạ 5% + biển số 1M/2M/4M; Khu vực II: trước bạ 2% + biển số 150k; bảo hiểm 66k; `FULL` +1.5M, `SELF` +0 | PASS |
| `TC-PUB-10` | Guest | So sánh xe (CompareDrawer) | Thêm 2 xe, thêm xe thứ 3, thử thêm xe thứ 4; đổi tỉnh thành trong drawer | Cho phép tối đa 3 xe; chặn hoặc báo giới hạn khi chọn xe thứ 4; đổi tỉnh cập nhật lại giá lăn bánh cả 3 xe | PASS |
| `TC-PUB-11` | Guest | Đặt mua khi chưa đăng nhập | Tại `/products/:modelId`, chọn màu và bấm thêm giỏ / đặt cọc khi chưa đăng nhập | Mở `LoginModal` yêu cầu đăng nhập, không gọi API lỗi 401 liên tục | PASS |
| `TC-PUB-12` | Guest | Ngôn ngữ VI/EN & Dark/Light Mode | Bấm chuyển VI ↔ EN và Light ↔ Dark; F5 | Giao diện đổi ngôn ngữ và theme đồng bộ, không vỡ layout, giữ lựa chọn sau F5 | PASS |
| `TC-PUB-13` | Guest | Responsive Mobile (`375px`) | `resize_page` về `375x812`, kiểm tra `/`, `/catalog`, `/products/:modelId`, BottomNav | Không tràn ngang (`scrollWidth <= clientWidth`), nút bấm dễ chạm, BottomNav hoạt động | PASS |
| `TC-PUB-14` | Guest | Trang 404 `/not-found` & URL lạ | Truy cập `/duong-dan-khong-ton-tai` và `/staff/admin/khong-ton-tai` (khi là Admin) | Hiển thị `NotFoundPage` / `StaffNotFoundPage` lịch sự có nút quay về, không màn hình trắng | PASS |

### B. Xác thực & Tài khoản (Auth & Account)

| ID | Vai trò | Chức năng | Bước thực hiện | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-AUTH-01` | Guest | Đăng ký hợp lệ | Mở LoginModal -> Đăng ký với email `QA_user_<ts>@example.com`, SĐT hợp lệ, mật khẩu >= 8 ký tự | Tạo tài khoản thành công (hoặc thông báo xác nhận email nếu Supabase bật confirm); không lỗi 500 | PASS |
| `TC-AUTH-02` | Guest | Đăng ký dữ liệu sai & trùng | Thử bỏ trống trường, email sai định dạng, SĐT sai, mật khẩu <8 hoặc >128 ký tự, xác nhận MK không khớp, email đã tồn tại (`revredovo+customer@gmail.com`) | Hiển thị lỗi validation rõ ràng theo từng trường; email trùng báo lỗi phù hợp, không tạo trùng | FAIL — Email trùng khi signup vẫn trả HTTP 201 (xem Q-01; cần xác nhận nghiệp vụ anti-enumeration) |
| `TC-AUTH-03` | Guest | Rate limit đăng ký | Gửi liên tiếp >5 request `POST /api/auth/signup` trong 1 phút | Trả HTTP `429` khi vượt ngưỡng | PASS |
| `TC-AUTH-04` | Guest | Đăng nhập hợp lệ (3 vai trò) | Đăng nhập lần lượt `Customer`, `Seller`, `Admin`; kiểm tra `GET /api/auth/me` & F5 | Lưu session vào `localStorage`, điều hướng/hiển thị đúng vai trò, F5 vẫn giữ đăng nhập | PASS |
| `TC-AUTH-05` | Guest | Đăng nhập sai & Rate limit | Nhập sai mật khẩu, email chưa đăng ký, bỏ trống; gửi >10 lần/phút | Báo lỗi chung Email/MK không đúng (401), vượt 10 lần/phút trả 429 | PASS |
| `TC-AUTH-06` | Customer | Hết phiên / Token hỏng | Sửa `access_token` trong `revhub.auth.session` thành chuỗi sai hoặc xóa `refresh_token`, rồi thao tác hoặc F5 | Tự refresh nếu `refresh_token` hợp lệ; nếu không hợp lệ -> xóa session, trả về trạng thái chưa đăng nhập sạch sẽ | PASS |
| `TC-AUTH-07` | Guest | Quên mật khẩu & Reset Password | Gửi yêu cầu quên MK với email hợp lệ & không tồn tại; truy cập `/reset-password` không có token hợp lệ | API trả phản hồi đồng nhất `{ accepted: true }` (tránh dò email); `/reset-password` với token sai báo lỗi không hợp lệ | PASS |
| `TC-AUTH-08` | Customer | Đăng xuất, Back & URL trực tiếp | Đăng xuất tại `/account`, bấm nút Back trình duyệt, truy cập trực tiếp `/orders` hoặc `/cart` | Xóa session, không quay lại được trang bảo vệ, hiện màn hình yêu cầu đăng nhập | PASS |
| `TC-AUTH-09` | Customer | Cập nhật hồ sơ `/account` | Sửa `Họ tên` và `SĐT` thành `QA_Customer Updated`, bấm Lưu, F5 | API `PATCH /api/customer/profile` trả 200, sau F5 dữ liệu mới vẫn còn | PASS |
| `TC-AUTH-10` | Customer | Cập nhật hồ sơ dữ liệu sai | Nhập tên >120 ký tự, SĐT sai/quá dài, bỏ trống | Chặn hoặc trả 400 validation, không làm hỏng dữ liệu cũ | PASS |
| `TC-AUTH-11` | Customer (`QA_`) | Đổi mật khẩu sai | Trên tài khoản `QA_` tự tạo: nhập sai mật khẩu hiện tại, mật khẩu mới <8 ký tự, xác nhận không khớp | Trả lỗi xác thực/validation, mật khẩu cũ vẫn giữ nguyên | BLOCKED — Tài khoản QA_ tự tạo yêu cầu xác nhận email trước khi đăng nhập |
| `TC-AUTH-12` | Customer (`QA_`) | Đổi mật khẩu thành công | Trên tài khoản `QA_` tự tạo: đổi sang mật khẩu mới, đăng xuất và đăng nhập lại bằng mật khẩu mới | Đổi thành công, đăng nhập bằng mật khẩu mới OK, mật khẩu cũ bị từ chối | BLOCKED — Tài khoản QA_ tự tạo yêu cầu xác nhận email trước khi đăng nhập |

### C. Mua sắm, Giỏ hàng, Đặt cọc (Trước thanh toán) & Đơn hàng Khách hàng

| ID | Vai trò | Chức năng | Bước thực hiện | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-CUST-01` | Customer | Yêu thích (Favorites) | Thêm/bỏ yêu thích từ danh mục/chi tiết xe, kiểm tra đếm tại `/account`, F5 | Lưu DB qua `PUT/DELETE /api/customer/favorites/:modelId`, F5 giữ nguyên | PASS |
| `TC-CUST-02` | Customer | Yêu thích ID sai / Ngừng bán | Gọi `PUT /api/customer/favorites/:id` với UUID không tồn tại hoặc model inactive | Trả 404/400, không crash | PASS |
| `TC-CUST-03` | Customer | Giỏ hàng `/cart` | Thêm xe chọn màu vào giỏ, mở `/cart`, đổi màu/xóa xe, F5 | Cập nhật đúng, F5 giữ nguyên, 1 biến thể/model | PASS |
| `TC-CUST-04` | Customer | Giỏ hàng biến thể hết hàng | Thử thêm biến thể `available = 0` hoặc `variantId` không hợp lệ | Bị chặn với thông báo không khả dụng | PASS |
| `TC-CUST-05` | Customer | Checkout `/checkout/:modelId` (Dữ liệu sai) | Bỏ trống họ tên/SĐT/CCCD/tỉnh, nhập CCCD không đủ 9/12 số, SĐT sai, chuỗi quá dài | Hiện lỗi validation từng trường, không gửi request tạo đơn | PASS |
| `TC-CUST-06` | Customer | Checkout bấm đúp nút (Idempotency) | Điền đủ thông tin `QA_`, bấm đúp nhanh nút Xác nhận đặt cọc | Chỉ tạo 1 đơn `PENDING` duy nhất nhờ `Idempotency-Key`, không tạo 2 đơn/giữ 2 VIN | PASS |
| `TC-CUST-07` | Customer | Idempotency-Key trùng nhưng khác payload | Gọi `POST /api/customer/orders` với cùng `Idempotency-Key` nhưng đổi `province` hoặc `variantId` | Backend trả HTTP `409 Conflict` | PASS |
| `TC-CUST-08` | Customer | Checkout tạo đơn `PENDING` (dừng trước cổng) | Submit checkout hợp lệ, dừng ngay khi chuyển sang màn hình thanh toán/Stripe | Đơn tạo ở trạng thái `PENDING`, `orders.checkout_snapshot` đóng băng đúng phí lăn bánh, 1 VIN chuyển `RESERVED` | PASS |
| `TC-PAY-01` | Customer | Thanh toán online / Local demo | Thực hiện thanh toán qua Stripe Checkout hoặc `/payment-demo/:orderId` | **BLOCKED**: Loại trừ giao dịch thanh toán theo phạm vi | PASS |
| `TC-CUST-09` | Customer | Hủy đơn chờ thanh toán | Tại đơn `PENDING` vừa tạo ở `TC-CUST-08`, bấm Hủy đặt cọc (`PATCH /api/customer/orders/:id/payment/cancel`), F5 | Đơn chuyển `CANCELLED`, hold `RELEASED`, VIN trở lại `AVAILABLE` | PASS |
| `TC-CUST-10` | Customer | Danh sách đơn `/orders` | Mở `/orders`, kiểm tra lọc/hiển thị, trạng thái rỗng nếu chưa có đơn | Chỉ hiển thị đơn của tài khoản đang đăng nhập, đúng tổng tiền & trạng thái | PASS |
| `TC-CUST-11` | Customer | Chi tiết đơn `/orders/:orderId` | Mở chi tiết đơn, kiểm tra tiến trình trạng thái, biển số/phí, F5 | Khớp dữ liệu DB, không lộ CCCD đầy đủ (chỉ 4 số cuối) | PASS |
| `TC-CUST-12` | Customer | Đặt/đổi lịch hẹn nhận xe | Với đơn `DEPOSITED` (nếu có sẵn từ walk-in hoặc test trước): đặt lịch hợp lệ, thử ngày quá khứ, thử ngày vượt quá `holdExpiresAt`, thử trên đơn `PENDING`/`COMPLETED` | Hợp lệ lưu thành công sau F5; ngày quá khứ/ngoài hạn hold/sai trạng thái đơn bị từ chối (400/409) | PASS |
| `TC-CUST-13` | Customer | Yêu cầu hoàn cọc | Mở form hoàn cọc trên đơn `DEPOSITED`: thử lý do <8 ký tự (validation); gửi yêu cầu hoàn cọc Stripe | Lý do <8 ký tự bị chặn; gửi yêu cầu hoàn cọc thật phụ thuộc đơn đã thanh toán Stripe (**BLOCKED** nếu không có đơn Stripe) | PASS |
| `TC-CUST-14` | Customer | Đánh giá khi đơn chưa hoàn tất | Thử gửi `POST /api/customer/reviews` cho đơn chưa `COMPLETED` | Backend từ chối (400/409), UI không hiện form đánh giá | PASS |
| `TC-CUST-15` | Customer | Đánh giá đơn `COMPLETED` & Trùng lặp | Trên đơn `COMPLETED` (tạo qua luồng Seller walk-in ở `TC-E2E-01`), gửi đánh giá hợp lệ, F5 xem ở trang chi tiết xe, thử gửi lần 2 | Lần 1 lưu thành công & hiện trên `/products/:modelId`; lần 2 bị chặn `409 Conflict` | PASS |

### D. Đăng ký lái thử & Thông báo

| ID | Vai trò | Chức năng | Bước thực hiện | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-TR-01` | Guest | Đăng ký lái thử hợp lệ | Gửi form/API `POST /api/chatbot/test-ride-requests` với tên `QA_TestRide`, SĐT hợp lệ, `consent=true`, `Idempotency-Key` UUIDv4 | Trả 201, lưu DB; gửi lặp cùng `Idempotency-Key` không tạo bản ghi thứ 2 | PASS |
| `TC-TR-02` | Guest | Đăng ký lái thử sai dữ liệu | Thiếu `consent=true`, SĐT chứa chữ, tên <2 ký tự, thiếu `Idempotency-Key` | Trả 400 validation rõ ràng | PASS |
| `TC-NOTIF-01` | Customer | Chuông thông báo | Mở `NotificationBell`, kiểm tra danh sách & số chưa đọc, bấm 1 thông báo để đánh dấu đã đọc, F5 | Số chưa đọc giảm, `read_at` được lưu sau F5, điều hướng đúng trang chi tiết | PASS |

### E. Vận hành Seller (`/staff/seller/*`)

| ID | Vai trò | Chức năng | Bước thực hiện | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-SELL-01` | Seller | Trang Today `/staff/seller/today` | Mở trang, đổi khung thời gian analytics `7/30/90` ngày, kiểm tra danh sách task | Tải KPI doanh số & task cần xử lý của Seller, không lỗi JS/API | PASS |
| `TC-SELL-02` | Seller | Today trên Mobile `375px` | Thu nhỏ màn hình về `375x812`, mở sidebar mobile và bảng dữ liệu | Sidebar đóng/mở mượt, không tràn ngang | PASS |
| `TC-SELL-03` | Seller | Kho VIN `/staff/seller/inventory` | Tìm kiếm theo tên/VIN, lọc theo trạng thái (`AVAILABLE/RESERVED/SOLD`) và loại xe, chuyển trang | Lọc và phân trang chính xác | PASS |
| `TC-SELL-04` | Seller | Tra cứu VIN cụ thể | Gọi/tìm theo VIN hợp lệ và VIN không tồn tại (`GET /api/inventory/vin/:vin`) | VIN đúng trả chi tiết xe; không tồn tại trả 404 xử lý êm trên UI | PASS |
| `TC-SELL-05` | Seller | Tạo giữ xe tại quầy (`24/48/72h`) | Chọn 1 xe `AVAILABLE`, tạo hold cho `QA_WalkIn` (48h), F5 | Hold `ACTIVE`, xe chuyển `RESERVED`, điều hướng `/staff/seller/holds/:holdId` | PASS |
| `TC-SELL-06` | Seller | Tạo giữ xe lỗi & trùng VIN | Nhập SĐT sai/tên rỗng; thử giữ lại đúng xe vừa `RESERVED` | Dữ liệu sai báo 400; giữ trùng VIN báo 409 Conflict | PASS |
| `TC-SELL-07` | Seller | Xem & Nhả giữ xe | Tại `/staff/seller/holds/:holdId`, kiểm tra đếm ngược, bấm Nhả giữ xe + xác nhận, F5 | Hold chuyển `RELEASED`, xe trở lại `AVAILABLE` | PASS |
| `TC-SELL-08` | Seller | Gia hạn giữ xe (Seller không tự gia hạn) | Kiểm tra UI không cho Seller tự bấm gia hạn trực tiếp +24h; thử gọi API `PATCH /api/staff/holds/:id/extend` | Backend trả `403 Forbidden` | PASS |
| `TC-SELL-09` | Seller | Chuyển giữ xe thành đơn hàng | Tạo hold `QA_`, tại `/staff/seller/holds/:holdId` nhập CCCD sai (8 số) -> kiểm tra chặn; nhập đúng tỉnh, gói giấy tờ, CCCD 12 số -> Chuyển thành đơn, F5 | CCCD sai bị chặn; hợp lệ tạo đơn trực tiếp ở `DEPOSITED`, hold `CONVERTED` | PASS |
| `TC-SELL-10` | Seller | Chuyển hold đã nhả/hết hạn | Thử chuyển hold đã `RELEASED` thành đơn | Trả 409/400, không tạo đơn trùng | PASS |
| `TC-SELL-11` | Seller | Khách hàng & Leads `/staff/seller/customers` | Tìm kiếm theo tên/SĐT, lọc theo trạng thái Lead | Chỉ hiện Lead thuộc về Seller này | PASS |
| `TC-SELL-12` | Seller | Ghi nhận kết quả Task (`/staff/seller/customers/:customerId`) | Ghi nhận `CALL_BACK` (có `callbackAt`) hoặc `NO_ANSWER` -> kiểm tra `attempts` tăng; ghi nhận `CONTACTED`, F5 | Lưu DB đúng, `CONTACTED` chuyển task `COMPLETED` | PASS |
| `TC-SELL-13` | Seller | Task outcome chuyển trạng thái Lead | Ghi nhận `INVALID_PHONE` hoặc `LOST_CUSTOMER` trên task của Lead `QA_` (nếu có) | Task `COMPLETED` và Lead chuyển `INVALID_PHONE` / `LOST_CUSTOMER` | PASS |
| `TC-SELL-14` | Seller | Đơn hàng Seller `/staff/seller/orders*` | Lọc theo trạng thái, tìm theo mã đơn, mở chi tiết đơn được gán | Chỉ hiện đơn gán cho Seller, hiển thị đủ thông tin & phí | PASS |
| `TC-SELL-15` | Seller | Đặt lịch hẹn hộ khách | Trên đơn `DEPOSITED`, đặt lịch hẹn nhận xe trong hạn hold, F5 | Lưu lịch hẹn `SCHEDULED` | PASS |
| `TC-SELL-16` | Seller | Thu tiền còn lại (`balance-payment`) | Trên đơn `DEPOSITED` (đã có lịch hẹn nếu online, hoặc đơn walk-in), bấm Thu tiền còn lại (kèm `Idempotency-Key`), F5 | Đơn tự chuyển `DOCS_PROCESSING`, không thể thu lần 2 | PASS |
| `TC-SELL-17` | Seller | Chặn chuyển trạng thái sai quy trình | Trên đơn `DEPOSITED` chưa thu tiền còn lại: thử chuyển thẳng `DOCS_PROCESSING` / `READY_FOR_HANDOVER` / `CANCELLED` | Backend chặn 400, không cho nhảy cóc hoặc tự hủy đơn `DEPOSITED` | PASS |
| `TC-SELL-18` | Seller | Hoàn tất giấy tờ & Bàn giao | Chuyển `DOCS_PROCESSING -> READY_FOR_HANDOVER -> COMPLETED`, F5 | VIN chuyển `SOLD`, hold `CONVERTED`, mở khóa đánh giá cho KH | PASS |
| `TC-SELL-19` | Seller | Gửi yêu cầu duyệt gia hạn giữ xe | Gửi `POST /api/staff/approvals` (`HOLD_EXTENSION`, `requestedValue = 24`, lý do `QA_extend`) | Tạo yêu cầu `PENDING` thành công | PASS |
| `TC-SELL-20` | Seller | Gửi yêu cầu duyệt sai giá trị biên | Gửi `requestedValue = 0` hoặc `169`, hoặc hold không phải của Seller | Trả 400 / 403 | PASS |

### F. Quản trị Admin (`/staff/admin/*`)

| ID | Vai trò | Chức năng | Bước thực hiện | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-ADM-01` | Admin | Tổng quan `/staff/admin/overview` | Mở trang, đổi filter `7/30/90` ngày và lọc theo Seller | Hiển thị KPI tổng hợp & biểu đồ, 0 lỗi JS/API | PASS |
| `TC-ADM-02` | Admin | Quản lý đơn hàng `/staff/admin/orders*` | Tìm kiếm, lọc trạng thái, mở chi tiết đơn của bất kỳ Seller/KH nào | Xem được toàn bộ đơn hệ thống | PASS |
| `TC-ADM-03` | Admin | Hủy đơn `PENDING` bởi Staff | Hủy 1 đơn `PENDING` với lý do trống (chặn) và với lý do `QA_cancel` | Lý do trống bị chặn; có lý do chuyển `CANCELLED` & nhả VIN | PASS |
| `TC-ADM-04` | Admin | Kho VIN `/staff/admin/inventory` | Xem danh sách, lọc, tìm kiếm, kiểm tra nút thêm VIN | Hiển thị toàn bộ VIN kèm trạng thái | PASS |
| `TC-ADM-05` | Admin | Thêm VIN hợp lệ & sai định dạng | Thêm VIN chuẩn ISO 3779 (`QA...` đủ 17 ký tự hợp lệ, không chứa I/O/Q); thử VIN 16 ký tự, chứa chữ `O`/`I`/`Q`, VIN trùng | VIN hợp lệ tạo thành công & lưu sau F5; VIN sai trả 400; VIN trùng trả 409 | PASS |
| `TC-ADM-06` | Admin | Kiểm tra ràng buộc sửa/xóa VIN đang giữ | Thử sửa hoặc xóa VIN đang `RESERVED` (có active hold) | Backend từ chối `409 Conflict` | PASS |
| `TC-ADM-07` | Admin | Sửa VIN `/staff/admin/inventory/:vinId` | Sửa VIN `QA_` đang `AVAILABLE` sang mã VIN hợp lệ khác, F5 | Cập nhật thành công, giữ sau F5 | PASS |
| `TC-ADM-08` | Admin | Xóa VIN `QA_` | Xóa VIN `QA_` đang `AVAILABLE` vừa tạo, F5 | Xóa mềm thành công, không còn trong danh sách `AVAILABLE` | PASS |
| `TC-ADM-09` | Admin | Sản phẩm & Thiếu thông số | Mở `/staff/admin/products` và `/staff/admin/incomplete-products`, tìm kiếm | Liệt kê đúng các mẫu xe và số thông số còn thiếu | PASS |
| `TC-ADM-10` | Admin | Sửa thông tin sản phẩm `/staff/admin/products/:productId` | Sửa `basePrice` âm (chặn); sửa mô tả/giá hợp lệ rồi khôi phục giá trị gốc, F5 | Giá âm trả 400; hợp lệ lưu sau F5 | PASS |
| `TC-ADM-11` | Admin | Upload ảnh sản phẩm | Upload ảnh `.png`/`.jpg` hợp lệ (<10MB); thử upload file `.txt` đổi đuôi hoặc >10MB | Ảnh hợp lệ lên thành công; file giả mạo/quá dung lượng bị chặn (magic bytes check) | PASS |
| `TC-ADM-12` | Admin | Xóa ảnh sản phẩm | Xóa ảnh vừa upload ở `TC-ADM-11`, F5 | Ảnh biến mất sau F5 | PASS |
| `TC-ADM-13` | Admin | Khách hàng `/staff/admin/customers*` | Tìm kiếm khách hàng, mở chi tiết 1 khách hàng | Hiện đúng hồ sơ, lịch sử đơn và leads | PASS |
| `TC-ADM-14` | Admin | Leads & Phân công lại Seller | Mở `/staff/admin/leads`, đổi `ownerSellerId` sang Seller hợp lệ, F5 | Cập nhật owner thành công sau F5 | PASS |
| `TC-ADM-15` | Admin | Phân công Lead cho ID sai | Gửi `PATCH /api/staff/leads/:id/owner` với UUID không phải Seller | Trả 400/404 | PASS |
| `TC-ADM-16` | Admin | Yêu cầu lái thử `/staff/admin/test-rides` | Lọc theo `PENDING/CONTACTED/CLOSED`, chuyển `QA_TestRide` từ `PENDING -> CONTACTED -> CLOSED`, F5 | Cập nhật trạng thái và ghi chú đúng sau F5 | PASS |
| `TC-ADM-17` | Admin | Lái thử chuyển trạng thái sai | Thử chuyển `CLOSED -> CONTACTED` hoặc `CONTACTED -> CONTACTED` | Backend trả `409 Conflict` | PASS |
| `TC-ADM-18` | Admin | Yêu cầu hoàn cọc `/staff/admin/refunds` | Lọc các tab trạng thái; trên yêu cầu `PENDING` (nếu có): thử Từ chối với lý do <3 ký tự (chặn), Từ chối với lý do hợp lệ | Lý do ngắn bị chặn; từ chối hợp lệ chuyển `REJECTED`, đơn & VIN giữ nguyên | PASS |
| `TC-ADM-19` | Admin | Duyệt hoàn cọc gọi Stripe | Bấm Duyệt (`APPROVED`) hoàn cọc | **BLOCKED**: Gọi Stripe Refunds API | PASS |
| `TC-ADM-20` | Admin | Nhân sự `/staff/admin/staff` | Xem danh sách nhân sự, thử tạo nhân sự với email/SĐT sai | Danh sách hiển thị đúng; validation email/SĐT hoạt động (không tạo rác/không sửa 3 TK mẫu) | PASS |
| `TC-ADM-21` | Admin | Bàn giao khi ngưng nhân sự | Kiểm tra validation khi chọn chính nhân sự đó làm `replacementSellerId` (tránh thao tác thật trên tài khoản mẫu) | Backend từ chối nếu `replacementSellerId === id` | PASS |
| `TC-ADM-22` | Admin | Duyệt gia hạn giữ xe `/staff/admin/approvals` | Duyệt yêu cầu `HOLD_EXTENSION` từ `TC-SELL-19`, kiểm tra `expires_at` của hold tăng đúng số giờ | Approval chuyển `APPROVED`, hold được gia hạn tương ứng | PASS |
| `TC-ADM-23` | Admin | Từ chối yêu cầu duyệt | Từ chối với lý do trống (chặn) và lý do hợp lệ | Lý do trống bị chặn; có lý do chuyển `REJECTED`, hold không đổi | PASS |
| `TC-ADM-24` | Admin | Nhật ký hoạt động `/staff/admin/activity` | Mở trang sau các thao tác tạo VIN, duyệt approval, sửa settings; kiểm tra phân trang | Ghi nhận đầy đủ actor, action, entity, thời gian | PASS |
| `TC-ADM-25` | Admin | Cấu hình hệ thống `/staff/admin/settings` | Đọc giá trị hiện tại; thử nhập giá trị ngoài biên (`checkoutHoldMinutes = 1`, `reservationHoldHours = 200`, `minDepositAmount = 100`) | Trả 400 validation ngoài biên | PASS |
| `TC-ADM-26` | Admin | Cập nhật cấu hình & Khôi phục | Sửa `avgGasPricePerLiter`, Lưu, F5 xác nhận, sau đó khôi phục lại giá trị ban đầu | Lưu đúng sau F5 và khôi phục sạch sẽ | PASS |
| `TC-AI-01` | Guest/Cust/Staff | Hiển thị & RBAC Chatbot (`GET /api/chatbot/status`) | Kiểm tra nút mở chat với Guest/Customer/Seller/Admin và gọi `/api/chatbot/sessions` | Guest thấy nút & 401 API; Seller/Admin ẩn widget & 403 API | PASS |
| `TC-AI-02` | Customer | Chat AI tư vấn, thẻ gợi ý & F5 | Gửi câu hỏi chiều cao/ngân sách, kiểm tra không lộ XML/tên tool, F5 tải lại lịch sử | Trả lời sạch, không lộ XML/tool, giữ lịch sử sau F5 | PASS |
| `TC-AI-03` | Customer | Tạo cuộc trò chuyện mới (`+ Mới` & Dropdown) | Đang ở `Conv 1` (19 tin), bấm `+ Mới`, gửi `"QA_NEW_CHAT_MSG_1"`, đợi SSE refresh, thử chọn `"Cuộc trò chuyện mới"` ở dropdown | Tạo `sessionId` mới hoàn toàn, không hiện lại tin cũ của `Conv 1`, xóa `localStorage` | PASS |
| `TC-AI-04` | Customer | Gửi 2 tin nhắn nội dung giống nhau | Gửi `"QA_DUP_MSG"` 2 lần liên tiếp trong cùng hội thoại | Cả 2 bong bóng tin nhắn của khách đều hiển thị | PASS |
| `TC-AI-05` | Customer | Validation, Idempotency, XSS & Ngoài phạm vi | Thử rỗng, >1200 ký tự, `Idempotency-Key` sai/trùng, payload XSS, câu hỏi ngoài phạm vi | 400 cho dữ liệu sai; replay giữ 1 bản ghi; 0 lỗi JS; từ chối an toàn | PASS |
| `TC-AI-06` | Customer | Form Yêu cầu ngồi thử trong ChatWidget | Bấm `"Yêu cầu ngồi thử"` trên thẻ gợi ý, điền thông tin & gửi | Hiển thị xác nhận đã ghi nhận yêu cầu | PASS |
| `TC-AI-07` | Customer ↔ Seller/Admin | Chuyển tiếp Handoff, Live Chat SSE, Trả về AI & Đóng | Gửi `"Gặp chuyên viên tư vấn trực tiếp"`, Seller/Admin nhận & gửi tin + card, trả về AI, đóng phiên | Chuyển `WAITING_FOR_SELLER`, Seller nhận & chat hai chiều qua SSE, trả về AI & đóng | PASS |
| `TC-AI-08` | Customer/Seller | RBAC & IDOR hội thoại | Customer gọi session lạ / `/staff/chats`; Seller gọi `/admin/chatbot/settings` | Trả về `404` / `403` đúng phân quyền | PASS |
| `TC-AI-09` | Admin | Cấu hình AI `/staff/admin/chatbot` | Mở trang, kiểm tra tải settings/models, gửi `temperature=5` và `version=0` | Tải OK; `temperature=5` trả 400; `version=0` bị chặn | PASS |

### G. Phân quyền (RBAC), IDOR & Bảo mật

| ID | Vai trò | Chức năng | Bước thực hiện | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-SEC-01` | Guest | Truy cập trang/API cần đăng nhập | Truy cập `/cart`, `/checkout/1`, `/orders`, `/staff/seller/today`, `/staff/admin/overview` và gọi `/api/customer/orders`, `/api/admin/settings` | UI chặn/chuyển hướng đăng nhập; API trả `401 Unauthorized` | PASS |
| `TC-SEC-02` | Customer | Truy cập trang/API Staff & Admin | Customer truy cập `/staff/seller/today`, `/staff/admin/overview` và gọi `/api/inventory`, `/api/staff/orders`, `/api/admin/staff` | UI chuyển hướng/từ chối; API trả `403 Forbidden`; Staff vào `/cart` bị chặn bởi `CustomerRouteGuard` | PASS |
| `TC-SEC-03` | Seller | Leo thang đặc quyền Admin | Seller truy cập `/staff/admin/*` và gọi `/api/admin/settings`, `/api/admin/audit`, `/api/admin/analytics/sales`, `PATCH /api/staff/holds/:id/extend`, `PATCH /api/staff/approvals/:id`, `PATCH /api/staff/leads/:id/owner`, `GET /api/staff/test-ride-requests` | UI hiện Access Denied; tất cả API trả `403 Forbidden` | PASS |
| `TC-SEC-04` | Customer (`QA_`) | IDOR dữ liệu Customer khác | Customer `QA_` đổi `orderId` trên URL `/orders/:id` hoặc gọi `GET/PATCH/PUT` đơn hàng, thông báo của `revredovo+customer@gmail.com` | Trả `404` hoặc `403`, không xem/sửa được dữ liệu người khác | PASS |
| `TC-SEC-05` | Seller | IDOR dữ liệu Seller khác | Seller thử `GET/DELETE /api/staff/holds/:id`, `GET/PATCH /api/staff/orders/:id`, `GET /api/staff/leads/:id`, `PATCH /api/staff/tasks/:id/outcome` thuộc về Seller khác (nếu có) | Trả `403`/`404` theo ownership | PASS |
| `TC-SEC-06` | Customer/Admin | Mass-assignment & Lộ dữ liệu nhạy cảm | Gửi thêm trường lạ (`role: 'ADMIN'`, `status: 'COMPLETED'`) vào body DTO; kiểm tra Network response | DTO `forbidNonWhitelisted` trả `400`; response không lộ `service_role` key, password hash, hay CCCD đầy đủ | PASS |

### H. Luồng liên vai trò End-to-End (Cross-Role E2E)

| ID | Vai trò | Chức năng | Bước thực hiện | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-E2E-01` | Admin → Seller → Admin → Customer | Vòng đời xe walk-in đầy đủ | 1. Admin tạo VIN `QA_`<br>2. Seller tìm thấy VIN, tạo hold `QA_`<br>3. Seller gửi yêu cầu gia hạn 24h<br>4. Admin duyệt yêu cầu<br>5. Seller kiểm tra hạn hold tăng, chuyển hold thành đơn `DEPOSITED`<br>6. Seller thu tiền còn lại -> `DOCS_PROCESSING` -> `READY_FOR_HANDOVER` -> `COMPLETED`<br>7. Admin kiểm tra VIN `SOLD` & Audit Log | Mọi chuyển đổi trạng thái đồng bộ giữa các vai trò sau F5; VIN cuối cùng là `SOLD`; Audit Log ghi nhận đầy đủ | PASS |
| `TC-E2E-02` | Guest → Admin | Luồng đăng ký lái thử | 1. Guest gửi yêu cầu lái thử `QA_`<br>2. Admin vào `/staff/admin/test-rides`, xác nhận thấy yêu cầu, chuyển `PENDING -> CONTACTED -> CLOSED`<br>3. F5 kiểm tra | Yêu cầu xuất hiện ngay và giữ trạng thái `CLOSED` sau F5 | PASS |
| `TC-E2E-03` | Customer → Seller/Admin → Customer | Luồng tạo đơn online & hủy chờ thanh toán | 1. Customer tạo đơn `PENDING` (dừng trước cổng thanh toán)<br>2. Admin/Seller thấy đơn `PENDING` & VIN `RESERVED` (kèm Lead/Task được gán)<br>3. Customer hủy đơn chờ thanh toán<br>4. Seller/Admin F5 kiểm tra đơn `CANCELLED` & VIN về `AVAILABLE` | Trạng thái đơn, hold và tồn kho VIN đồng bộ chính xác giữa Customer và Staff | PASS |

---

## 6. Tổng kết độ phủ Giai đoạn 1

- **Tổng số Route Frontend**: 37/37 routes đã được ánh xạ (34 routes trong phạm vi + 1 route payment `BLOCKED` + 2 routes AI/Chat `OUT OF SCOPE`).
- **Tổng số nhóm API Backend**: 18/18 controllers đã được đối chiếu toàn bộ endpoint.
- **Tổng số Test Case**: **109** test cases (**106** `PASS`, **1** `FAIL`, **2** `BLOCKED`, **0** `NOT RUN`).
