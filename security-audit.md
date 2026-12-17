# Báo cáo Kiểm toán Bảo mật & Luồng Ngoại lệ (Defensive Security & Exception-Flow Audit)

**Dự án:** RevHub (`revhub` Frontend + `revhub-be` Backend)  
**Phương pháp:** Đọc mã nguồn phòng thủ (read-only static code & architecture review) đối với xác thực, phân quyền, kiểm soát đầu vào, giới hạn tốc độ, trạng thái nghiệp vụ, xử lý ngoại lệ và cạn kiệt tài nguyên. Không thay đổi mã nguồn, cơ sở dữ liệu hay tài liệu LaTeX.

---

## 1. Tổng quan & Kiểm soát đã có sẵn

### Bảng tổng hợp mức độ phát hiện

| Mã | Mức độ | Nhóm vấn đề | Phạm vi chính |
| :--- | :--- | :--- | :--- |
| **HIGH-01** | High | Vượt giới hạn tốc độ (Rate-Limit Bypass) & thiếu rate limit trên endpoint Auth | `revhub-be/src/auth/auth.service.ts`, `auth.controller.ts` |
| **HIGH-02** | High | SSE stream không giới hạn, `idempotent` Map toàn cục, `req.ip` thiếu `trust proxy`, `bind-legacy` không giới hạn | `revhub-be/src/chatbot/chatbot-realtime.service.ts`, `chatbot.controller.ts`, `chatbot-conversations.service.ts` |
| **HIGH-03** | High | Tự nhập `province` dạng chuỗi tự do cho phép sai lệch thuế trước bạ & phí biển số phía server | `revhub-be/src/orders/orders.service.ts`, `checkout.dto.ts` |
| **MEDIUM-01** | Medium | Đổi/khôi phục mật khẩu không thu hồi session cũ & lưu JWT trong `localStorage` | `revhub-be/src/auth/auth.service.ts`, `revhub/src/services/apiClient.ts` |
| **MEDIUM-02** | Medium | Rò rỉ bộ nhớ `PaymentsService.requestTimes` & buffer upload ảnh lớn trên heap | `revhub-be/src/payments/payments.service.ts`, `staff/admin.controller.ts` |
| **MEDIUM-03** | Medium | Thiếu chặn biên / validation trên một số DTO và query (`pageSize=1000`, `q`, `sellerId`, rating `0`, profile rỗng, `basePrice`) | `inventory.dto.ts`, `admin.controller.ts`, `staff.repository.ts`, `customer.dto.ts`, `staff.dto.ts`, `analytics.controller.ts` |
| **LOW-01** | Low | Chưa kiểm tra giao thức URL `http:`/`https:` ở phía frontend khi render `href={source}` | `revhub/src/features/chatbot/ChatWidget.tsx` |
| **LOW-02** | Low | Cửa sổ TOCTOU khi seller chuyển trạng thái chat & N+1 call không giới hạn trong `staffList` | `revhub-be/src/chatbot/chatbot-conversations.service.ts`, `staff/staff.repository.ts` |

### Các lớp phòng thủ tốt đã được triển khai sẵn
- **HTTP & Validation toàn cục (`revhub-be/src/main.ts`):** Bật `helmet()`, `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true, enableImplicitConversion: false })`, giới hạn body JSON `64kb` (raw webhook `256kb`), CORS chặt theo `WEB_ORIGIN` (`credentials: false`).
- **Xác thực JWT & RBAC (`revhub-be/src/common/auth/auth.policy.ts`):** Xác thực token trực tiếp qua `supabase.auth.getUser(token)` và truy vấn bảng `user_profiles` có kiểm tra `.is('deleted_at', null)` để lấy `role`.
- **Stripe Webhook & Thanh toán (`revhub-be/src/payments/payments.service.ts`):** Kiểm tra chữ ký HMAC-SHA256 với `timingSafeEqual` và cửa sổ chống replay `300s`; `PAYMENT_SKIP_VERIFY=true` bị chặn khi `NODE_ENV=production`.
- **Kiểm tra file ảnh upload (`revhub-be/src/staff/staff.service.ts`):** Kiểm tra magic bytes thực tế cho JPEG, PNG, WebP (không chỉ tin `mimetype`) và giới hạn kích thước từng ảnh `10 MB`.
- **Lọc tìm kiếm PostgREST (`revhub-be/src/inventory/inventory.dto.ts`, `revhub-be/src/staff/staff.repository.ts`):** `CatalogQueryDto.q` có regex chặt `^[\p{L}\p{N} .'-]+$`; `StaffRepository` loại bỏ các ký tự điều khiển `%_,().` trước khi ghép vào `.or(...)`.

---

## 2. Chi tiết các lỗ hổng & điểm yếu ngoại lệ

### HIGH-01 — Vượt giới hạn tốc độ (Rate-Limit Bypass) & thiếu rate limit trên endpoint Auth
- **Vị trí:**
  - `revhub-be/src/auth/auth.service.ts` (dòng 37–46, 70–79, 80–104)
  - `revhub-be/src/auth/auth.controller.ts` (dòng 15–21)
- **Cơ chế & Tác động:**
  1. Trong `enforceAuthRateLimit`, khi kích thước `this.rateBuckets` vượt quá `2000`, code gọi `this.rateBuckets.clear()`. Nếu gửi request với hơn 2.000 email khác nhau, toàn bộ bộ đếm giới hạn tốc độ của tất cả tài khoản đang bị khóa/theo dõi sẽ bị xóa sạch, cho phép đặt lại hạn mức thử mật khẩu hoặc spam `password-reset` / `signup`.
  2. Giới hạn tốc độ chỉ gắn theo `email` (`signin:${email}`, `signup:${email}`, `reset:${normalized}`), chưa có giới hạn theo IP hoặc toàn cục cho từng endpoint.
  3. Hai endpoint `POST /api/auth/refresh` và `POST /api/auth/password/change` không gọi `enforceAuthRateLimit`, tạo bề mặt thử lặp mật khẩu hiện tại (khi có session) hoặc thử `refreshToken`.
  4. Lưu trữ `Map` trong bộ nhớ tiến trình đơn lẻ sẽ mất trạng thái khi restart và không đồng bộ nếu chạy nhiều replica.
- **Khuyến nghị khắc phục:**
  - Chuyển sang `@nestjs/throttler` dùng store dùng chung (Redis) hoặc ít nhất thay `clear()` bằng cơ chế dọn dẹp theo TTL + LRU có giới hạn dung lượng, không bao giờ xóa trắng toàn bộ bucket.
  - Áp dụng cả hai lớp rate-limit: theo **IP** và theo **email/userId**, bổ sung rate-limit cho `password/change` và `refresh`.

---

### HIGH-02 — SSE stream không giới hạn, `idempotent` Map toàn cục, `req.ip` thiếu `trust proxy` và `bind-legacy` không rate limit
- **Vị trí:**
  - `revhub-be/src/chatbot/chatbot-realtime.service.ts` (dòng 53–91, 104–129)
  - `revhub-be/src/chatbot/chatbot.controller.ts` (dòng 38–39, 51, 55, 62–67, 118–126)
  - `revhub-be/src/chatbot/chatbot-conversations.service.ts` (dòng 41–51)
  - `revhub-be/src/main.ts`
- **Cơ chế & Tác động:**
  1. **Cạn kiệt kết nối & khuếch đại truy vấn DB qua SSE:** Các stream `customerStream`, `staffInboxStream`, `staffConversationStream` không giới hạn số lượng kết nối SSE đồng thời trên mỗi user hay toàn hệ thống, và không tự hết hạn/kiểm tra lại JWT định kỳ (token bị thu hồi hoặc hết hạn vẫn giữ stream mở). Ngoài ra, mỗi event trong `this.changes` chạy một truy vấn Supabase riêng cho từng subscriber đang kết nối (`customerStillOwns`, `staffCanSee`, `staffConversationEvent`), dễ gây bão truy vấn DB khi nhiều kết nối mở song song.
  2. **DoS toàn cục qua `ChatbotController.idempotent`:** `this.idempotent` giữ tối đa `10_000` khóa trong `30 phút` (`1_800_000` ms). Khi đạt 10.000 mục chưa hết hạn, dòng `if (this.idempotent.size >= 10_000) throw 429` từ chối tin nhắn chat của **mọi người dùng khác**.
  3. **Khóa `perIp` phụ thuộc `req.ip` khi chưa cấu hình `trust proxy`:** `main.ts` chưa thiết lập `app.set('trust proxy', ...)`. Khi triển khai sau reverse proxy/load balancer, `req.ip` là IP của proxy; chỉ cần một người chạm ngưỡng `20` req/phút tại `limit(req)` sẽ làm toàn bộ người dùng khác nhận `429`.
  4. **`bind-legacy` không có `this.limit(req)`:** Endpoint `POST /api/chatbot/conversations/:id/bind-legacy` (dòng 51) không gọi rate limiter.
  5. **`createForCustomer` không giới hạn số cuộc trò chuyện đang mở:** Tạo hội thoại với `expires_at: null` mà không giới hạn số phiên tối đa trên mỗi `customer_id`, có thể làm phình bảng dữ liệu.
- **Khuyến nghị khắc phục:**
  - Giới hạn số SSE stream đồng thời theo `userId` (ví dụ 3–5 tab) và tổng số stream toàn server; đặt TTL tối đa cho kết nối SSE (client tự reconnect kèm xác thực lại JWT).
  - Chuyển idempotency sang DB/Redis hoặc áp dụng quota riêng theo `userId` với TTL ngắn hơn (ví dụ 2–5 phút), tránh chặn chéo giữa các user.
  - Cấu hình `trust proxy` đúng với hạ tầng proxy thực tế; thêm `this.limit(req)` cho `bind-legacy`; giới hạn số hội thoại `AI_ACTIVE`/`WAITING_FOR_SELLER` tối đa mỗi khách hàng.

---

### HIGH-03 — `province` dạng chuỗi tự do cho phép sai lệch thuế trước bạ & phí biển số phía server
- **Vị trí:**
  - `revhub-be/src/orders/orders.service.ts` (dòng 60–82)
  - `revhub-be/src/orders/checkout.dto.ts`
- **Cơ chế & Tác động:**
  - Phí trước bạ (`5%` so với `2%`) và phí cấp biển số (`1.000.000` / `2.000.000` / `4.000.000` VND tại Hà Nội/TP.HCM so với `150.000` VND ở khu vực khác) được suy luận bằng cách so khớp chuỗi con trên `checkout.province` do client gửi lên (ví dụ kiểm tra `'ho chi minh'`, `'ha noi'`, `'tp'`, `'thanh pho'`).
  - Nếu client gửi chuỗi viết sai quy cách hoặc tên rút gọn không nằm trong danh sách khớp chuỗi con, đơn hàng sẽ được tính mức phí thấp hơn thực tế (2% và 150.000 VND).
- **Khuyến nghị khắc phục:**
  - Chuẩn hóa `province` thành danh sách enum/mã tỉnh thành cố định của Việt Nam trong `CheckoutDto` (ví dụ `@IsIn(...)` theo danh mục chuẩn) và ánh xạ trực tiếp từ mã tỉnh chuẩn sang vùng phí ở server.

---

### MEDIUM-01 — Đổi/khôi phục mật khẩu không thu hồi session cũ & lưu JWT trong `localStorage`
- **Vị trí:**
  - `revhub-be/src/auth/auth.service.ts` (dòng 61–79, 105–111)
  - `revhub/src/services/apiClient.ts` (dòng 5, 12–15)
- **Cơ chế & Tác động:**
  1. `completePasswordReset` và `changePassword` cập nhật mật khẩu bằng `supabase.client.auth.admin.updateUserById(...)` nhưng không thu hồi các refresh token / session đang hoạt động ở thiết bị khác; `signOut` cũng dùng phạm vi `'local'`. Nếu tài khoản từng bị lộ token trước khi người dùng đổi mật khẩu, phiên cũ vẫn có thể làm mới (`refresh`) đến khi hết hạn tự nhiên.
  2. Frontend lưu cả `access_token` và `refresh_token` trong `localStorage` (`revhub.auth.session`). Mọi lỗ hổng XSS (nếu phát sinh ở thư viện bên thứ ba hoặc UI) đều có thể đọc trực tiếp token.
- **Khuyến nghị khắc phục:**
  - Sau khi `changePassword` hoặc `completePasswordReset` thành công, thu hồi các phiên hiện có (hoặc toàn bộ phiên khác) qua Supabase Admin API.
  - Về dài hạn, cân nhắc chuyển `refresh_token` sang `HttpOnly; Secure; SameSite=Lax` cookie kèm cơ chế chống CSRF.

---

### MEDIUM-02 — Rò rỉ bộ nhớ `PaymentsService.requestTimes` & buffer upload ảnh lớn trên heap
- **Vị trí:**
  - `revhub-be/src/payments/payments.service.ts` (dòng 13, 21–27)
  - `revhub-be/src/staff/admin.controller.ts` (dòng 24)
- **Cơ chế & Tác động:**
  1. `PaymentsService.requestTimes` (`Map<string, number[]>`) chỉ cập nhật lại mảng timestamp khi cùng một `key` gọi lại, không bao giờ xóa các key cũ không hoạt động nữa -> tăng bộ nhớ tuyến tính theo thời gian vận hành.
  2. `FilesInterceptor('files', 8, { limits: { fileSize: 10 * 1024 * 1024, files: 8 } })` dùng memory storage mặc định của Multer, có thể giữ tới `80 MB` buffer trên RAM cho mỗi request upload đồng thời.
- **Khuyến nghị khắc phục:**
  - Dọn dẹp định kỳ các entry quá hạn `60_000` ms trong `requestTimes` (hoặc dùng rate limiter dùng chung).
  - Giảm kích thước ảnh tối đa (ví dụ `5 MB`, tối đa 4–5 ảnh/lần) hoặc dùng disk/temp stream / signed upload URL trực tiếp lên Supabase Storage.

---

### MEDIUM-03 — Thiếu chặn biên & validation trên một số DTO/Query
- **Vị trí & Chi tiết:**
  1. `revhub-be/src/inventory/inventory.dto.ts` (dòng 13): `CatalogQueryDto.pageSize` cho phép tối đa `1000` (trong khi các endpoint khác giới hạn `100`), kết hợp join lồng `variants -> individual_vehicles` và `images` trên endpoint public làm tăng chi phí DB/băng thông.
  2. `revhub-be/src/staff/admin.controller.ts` (dòng 18–19): `@Query('q')` truyền thẳng chuỗi thô không qua DTO `@MaxLength`.
  3. `revhub-be/src/staff/staff.repository.ts` (dòng 50, 308, 324): `.replace(/[%_,().]/g, '')` chưa loại bỏ ký tự `*` (ký tự wildcard tương đương `%` trong cú pháp filter của PostgREST `ilike`).
  4. `revhub-be/src/customer/customer.dto.ts` (dòng 6–8, 17–20) & `revhub-be/src/customer/customer.service.ts` (dòng 18–25): `CreateReviewDto` cho phép điểm đánh giá `@Min(0)` thay vì `@Min(1)`; `CustomerProfilePatchDto` cho phép gửi `{}` rỗng hoặc chuỗi chỉ có khoảng trắng (`fullName`, `phone`) vì thiếu `@Transform(trim)` và `@IsNotEmpty()`.
  5. `revhub-be/src/staff/staff.dto.ts` (dòng 26, 31, 64): `ProductPatchDto.basePrice` cho phép `0` và chưa có `@Max`; `specs` nhận object tùy ý không giới hạn dung lượng/độ sâu ngoài giới hạn body `64kb`; `SettingsPatchDto.minDepositAmount` chưa có `@Max`.
  6. `revhub-be/src/analytics/analytics.controller.ts` (dòng 12): `@Query('sellerId')` không được kiểm tra định dạng UUID trước khi truyền xuống truy vấn DB.
- **Khuyến nghị khắc phục:**
  - Hạ `CatalogQueryDto.pageSize` xuống `@Max(100)`; tạo DTO có `@MaxLength(80)` cho admin product search `q`; dùng `ParseUUIDPipe({ optional: true })` hoặc DTO UUID cho `sellerId`.
  - Bổ sung `*` vào regex làm sạch search term (`/[%_* ,().]/g` tùy ngữ cảnh, giữ khoảng trắng hợp lệ: `/[%_*,().]/g`).
  - Sửa `CreateReviewDto` thành `@Min(1)`; thêm kiểm tra không rỗng sau `trim()` cho `CustomerProfilePatchDto`; bổ sung `@Min(1)` / `@Max(...)` hợp lý cho `basePrice` và `minDepositAmount`.

---

### LOW-01 — Thiếu kiểm tra giao thức URL ở phía frontend khi render `href={source}`
- **Vị trí:** `revhub/src/features/chatbot/ChatWidget.tsx` (dòng 560)
- **Cơ chế & Tác động:**
  - Thẻ `<a key={source} href={source} target="_blank" rel="noreferrer">` render trực tiếp giá trị từ `fitAssessment.stopReach.sources` mà chưa kiểm tra protocol `http:`/`https:` ở phía client. Hiện backend (`StaffService.updateProduct`) đã kiểm tra `http:`/`https:` cho `measurementSourceUrl`, nhưng nếu dữ liệu trong DB bị sửa trực tiếp hoặc phát sinh nguồn dữ liệu khác trong tương lai, UI sẽ thiếu lớp phòng thủ chiều sâu (defense-in-depth).
- **Khuyến nghị khắc phục:**
  - Tạo helper `safeHttpUrl(value)` ở frontend chỉ cho phép `http:` và `https:`, trả về `null` nếu không hợp lệ, và dùng `rel="noopener noreferrer"`.

---

### LOW-02 — Cửa sổ TOCTOU khi seller chuyển trạng thái chat & N+1 trong `staffList`
- **Vị trí:**
  - `revhub-be/src/chatbot/chatbot-conversations.service.ts` (dòng 286–309)
  - `revhub-be/src/staff/staff.repository.ts` (dòng 266–270)
- **Cơ chế & Tác động:**
  1. `returnToAi` và `close` gọi `requireSellerOwner(...)` ở bước `SELECT` trước, sau đó mới chạy `.update(...)` chỉ lọc theo `id` và `status = 'HUMAN_ACTIVE'` mà không kèm `.eq('assigned_seller_id', sellerId)` khi `!isAdmin`. Nếu cuộc trò chuyện bị chuyển quyền giữa hai lệnh, có cửa sổ race nhỏ.
  2. `staffList()` gọi `Promise.all(rows.map(... auth.admin.getUserById(profile.id)))` không giới hạn concurrency; khi số nhân sự tăng lên có thể gây nghẽn kết nối tới Supabase Auth.
- **Khuyến nghị khắc phục:**
  - Gắn điều kiện `.eq('assigned_seller_id', sellerId)` (khi `!isAdmin`) trực tiếp vào câu lệnh `UPDATE` (hoặc đưa vào RPC atomic).
  - Giới hạn concurrency (ví dụ batch 10) hoặc dùng `listUsers` phân trang cho `staffList`.

---

## 3. Lộ trình khắc phục & Kết quả xác minh

1. **P0 (Đã vá):** `HIGH-01`, `HIGH-02`, `HIGH-03`.
2. **P1 (Đã vá):** `MEDIUM-01` (đã thu hồi session `'others'` khi đổi/reset mật khẩu; giữ ghi chú kiến trúc `localStorage` -> `HttpOnly` cookie cho giai đoạn nâng cấp hạ tầng), `MEDIUM-02`, `MEDIUM-03`.
3. **P2 (Đã vá):** `LOW-01`, `LOW-02`.

### Xác minh sau khi vá
- `revhub-be`: `npm run lint` (`tsc --noEmit`), `npm run build` (`nest build`) thành công; `npm test` đạt **21/21 suites, 236/236 unit tests PASS** (không bỏ qua file nào, đã sửa lỗi retry trong `llm.provider.ts` giúp `llm.provider.spec.ts` xanh 16/16).
- `revhub`: `npm run lint` (`tsc --noEmit`), `npm run build` (`vite build`) thành công; `npm test` đạt **11/11 suites, 109/109 unit tests PASS**; `npm run test:integration` đạt **5/5 suites, 18/18 integration tests PASS**.
