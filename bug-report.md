# Báo cáo Lỗi Kiểm thử End-to-End (E2E) — RevHub

- **Ngày kiểm thử**: 16/12/2026
- **Môi trường**: Frontend `http://localhost:3000`, Backend `http://localhost:3001/api`
- **Trình duyệt / Công cụ**: Playwright Chromium (Headless `1280×800` & Mobile `375×812`) + API verification *(do máy không cài Google Chrome Stable cho `chrome-devtools-mcp`)*.
- **Tài liệu đối chiếu**: [test-plan.md](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project%20with%20AI/revhub/test-plan.md)

---

## 1. Lỗi đã xác nhận (Confirmed Bugs)

### `BUG-01` — API tạo đơn đặt cọc (`POST /api/customer/orders`) không kiểm tra rỗng & định dạng SĐT/CCCD
- **Mức độ**: **Critical**
- **Vai trò**: Customer
- **Test Case liên quan**: `TC-CUST-05`
- **Bước tái hiện**:
  1. Đăng nhập Customer (`revredovo+customer@gmail.com`).
  2. Gửi `POST /api/customer/orders` (với `Idempotency-Key` hợp lệ) cùng payload:
     `{ variantId, fullName: "", phone: "abc", identityNumber: "123", province: "", deliveryMethod: "STORE", paperworkPackage: "FULL" }`.
- **Mong đợi**: Backend trả về HTTP `400 Bad Request` kèm `fieldErrors` cho `fullName`, `phone`, `identityNumber`, `province` và không tạo đơn / không giữ VIN.
- **Thực tế**: Backend trả về HTTP **`201 Created`**, tạo thành công đơn hàng `REV-2026-C78A98FB1C` (`id: 2b3689d7-815e-425e-b044-5a0910624509`) ở trạng thái `PENDING` và khóa 1 xe VIN trong kho *(QA đã hủy lại đơn tạm này sau khi ghi nhận bằng chứng)*.
- **Bằng chứng**:
  - Request/Response log: `POST /api/customer/orders` -> `201`, `checkout_snapshot: { phone: "abc", fullName: "", province: "", identityNumber: "123" }`.
  - Ảnh màn hình checkout validation UI: `C:\Users\MSI\.gemini\antigravity\brain\09ade146-85df-475a-b28d-0c4adc7e71c0\scratch\screenshots\cust-05-checkout-validation.png`.
- **File code nghi ngờ**:
  - [checkout.dto.ts](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project%20with%20AI/revhub-be/src/orders/checkout.dto.ts#L5-L8): Các trường `fullName`, `phone`, `identityNumber`, `province` chỉ có `@IsString()` và `@MaxLength()`, thiếu `@IsNotEmpty()`, `@MinLength()`, và `@Matches()` kiểm tra SĐT / CCCD 9–12 số.

---

### `BUG-02` — API Admin cập nhật sản phẩm và cập nhật cấu hình hệ thống bị lỗi `503 UNAVAILABLE`
- **Mức độ**: **High**
- **Vai trò**: Admin
- **Test Case liên quan**: `TC-ADM-10`, `TC-ADM-26`
- **Bước tái hiện**:
  1. Đăng nhập Admin (`revredovo@gmail.com`).
  2. Gửi `PATCH /api/admin/products/:id` với `{ "basePrice": 198000000 }`.
  3. Gửi `PATCH /api/admin/settings` với `{ "avgGasPricePerLiter": 23600 }`.
- **Mong đợi**: Cả hai API trả HTTP `200 OK`, cập nhật thành công trong DB và giữ nguyên sau khi F5.
- **Thực tế**: Cả hai API đều trả HTTP **`503 Service Unavailable`** với body `{"statusCode":503,"code":"UNAVAILABLE","message":"The service is temporarily unavailable."}`, khiến Admin không thể sửa sản phẩm và không thể lưu cấu hình hệ thống (`avg_gas_price_per_liter` vẫn giữ nguyên `23500` sau F5).
- **Bằng chứng**:
  - Backend log (`ApiExceptionFilter`): `statusCode: 503, code: "UNAVAILABLE", errorType: "UnknownError"` (`requestId: e81c76ef-400c-478c-b81f-1529eebd2c2d`, `db371631-4b12-4eb0-9fbb-172bb0b28c74`).
- **File code nghi ngờ**:
  - [staff.repository.ts](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project%20with%20AI/revhub-be/src/staff/staff.repository.ts#L87-L91) (`revhub_admin_update_product`) và [staff.repository.ts](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project%20with%20AI/revhub-be/src/staff/staff.repository.ts#L183-L191) (`revhub_staff_mutation` cho `update_settings`) + [supabase-error.mapper.ts](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project%20with%20AI/revhub-be/src/common/errors/supabase-error.mapper.ts).

---

### `BUG-03` — Đăng ký lái thử (`POST /api/chatbot/test-ride-requests`) từ chối `productModelId` hợp lệ từ Catalog
- **Mức độ**: **High**
- **Vai trò**: Guest / Customer
- **Test Case liên quan**: `TC-TR-01`, `TC-E2E-02`
- **Bước tái hiện**:
  1. Lấy 1 mẫu xe hợp lệ từ `GET /api/catalog/models` (ví dụ `id: "d83b7251-0476-63bc-176a-4e095a36c764"`).
  2. Gửi `POST /api/chatbot/test-ride-requests` kèm `productModelId` đó và `consent: true`, `Idempotency-Key` UUIDv4.
- **Mong đợi**: HTTP `201 Created`, lưu yêu cầu lái thử gắn với mẫu xe đã chọn.
- **Thực tế**: HTTP **`400 Bad Request`** với thông báo `{"fieldErrors":{"productModelId":["productModelId must be a UUID"]}}`. Nguyên nhân: dữ liệu seed `product_models.id` có ký tự phiên bản `6` (`-63bc-`), không phải UUID v4/v1–v5 mà `@IsUUID()` mặc định của `class-validator` yêu cầu. (Khi bỏ trống `productModelId` thì tạo được `201`.)
- **Bằng chứng**:
  - Response: `400 {"statusCode":400,"code":"VALIDATION","message":"The request is invalid.","fieldErrors":{"productModelId":["productModelId must be a UUID"]}}`.
- **File code nghi ngờ**:
  - [chatbot.controller.ts](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project with AI/revhub-be/src/chatbot/chatbot.controller.ts#L22) (`@IsOptional() @IsUUID() productModelId?: string;`). Lưu ý tương tự ở [chatbot-conversations.controller.ts](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project with AI/revhub-be/src/chatbot/chatbot-conversations.controller.ts#L10).

---

### `BUG-04` — Tìm kiếm trên giao diện `/catalog` hiển thị 0 kết quả dù API trả về 33 mẫu xe
- **Mức độ**: **High**
- **Vai trò**: Guest / Customer
- **Test Case liên quan**: `TC-PUB-03`
- **Bước tái hiện**:
  1. Mở `http://localhost:3000/catalog` (hiển thị đủ 78 mẫu xe).
  2. Nhập `"Honda"` vào ô tìm kiếm (hoặc mở trực tiếp `http://localhost:3000/catalog?q=Honda`).
- **Mong đợi**: Hiển thị các thẻ xe Honda (API `GET /api/catalog/models?q=Honda&pageSize=1000` trả về `33` mẫu xe).
- **Thực tế**: Giao diện không render thẻ xe nào (`article` count = `0`), dừng ở trạng thái đang tải / trống dù không có lỗi console hay HTTP 4xx/5xx.
- **Bằng chứng**:
  - Playwright check trên `/catalog?q=Honda`: `initialArticles: 78`, `afterHonda: 0`, `consoleErrors: []`, `networkIssues: []`.
  - Ảnh màn hình: `C:\Users\MSI\.gemini\antigravity\brain\09ade146-85df-475a-b28d-0c4adc7e71c0\scratch\screenshots\pub-03-catalog-empty.png`.
- **File code nghi ngờ**:
  - [CatalogPage.tsx](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project%20with%20AI/revhub/src/features/catalog/components/CatalogPage.tsx#L30-L45) và [apiCustomerServices.ts](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project%20with%20AI/revhub/src/services/customer/apiCustomerServices.ts#L48-L79).

---

### `BUG-05` — Trang `/account` tự bật `LoginModal` đè lên giao diện ngay cả khi đã đăng nhập
- **Mức độ**: **Medium**
- **Vai trò**: Customer / Seller / Admin
- **Test Case liên quan**: Phát hiện trong `TC-AUTH-08`
- **Bước tái hiện**:
  1. Đăng nhập thành công trên hệ thống.
  2. Truy cập lại `/account` (tải trang mới / chuyển từ route khác khi `AppContext` đang nạp `currentUser`).
- **Mong đợi**: Khi có session hợp lệ, trang `/account` chờ `authReady` rồi hiển thị thông tin tài khoản, không bật `LoginModal`.
- **Thực tế**: Ở lần render đầu tiên khi `currentUser` còn `null` (chưa nạp xong `/auth/me`), `AccountPage` gọi `setActiveModal('login')` và **không tự đóng** modal sau khi `currentUser` nạp xong, khiến `LoginModal` che toàn bộ trang và chặn thao tác click nút Đăng xuất.
- **Bằng chứng**:
  - Playwright click timeout log tại `/account`: `<div role="presentation" class="fixed inset-0 z-[70] ..."> intercepts pointer events` đè lên nút `Đăng xuất`.
- **File code nghi ngờ**:
  - [AccountPage.tsx](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project%20with%20AI/revhub/src/features/account/components/AccountPage.tsx#L31-L38).

---

### `BUG-06` — Chế độ Dark Mode không được lưu lại sau khi F5
- **Mức độ**: **Low**
- **Vai trò**: Guest / Tất cả vai trò
- **Test Case liên quan**: `TC-PUB-12`
- **Bước tái hiện**:
  1. Mở `/catalog`, bấm nút chuyển sang chế độ tối (`Đổi giao diện`).
  2. Nhấn F5 tải lại trang.
- **Mong đợi**: Chế độ tối (`class="dark"` trên `<html>`) được giữ nguyên sau F5.
- **Thực tế**: Trước F5 `document.documentElement.className === "dark"`, sau F5 reset về `""` (Light Mode).
- **Bằng chứng**:
  - `TC-PUB-12` log: `classBefore="dark", classAfter=""`.
- **File code nghi ngờ**:
  - [AppContext.tsx](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project%20with%20AI/revhub/src/context/AppContext.tsx#L79-L80) (`useState<boolean>(false)` không đọc/ghi `localStorage`).

---

### `BUG-07` — Tính năng "Chat mới" (`+ Mới` / Dropdown) tái sử dụng session cũ và làm hiện lại toàn bộ tin nhắn cũ
- **Mức độ**: **High**
- **Vai trò**: Customer
- **Test Case liên quan**: `TC-AI-03`
- **Bước tái hiện**:
  1. Đăng nhập Customer, mở `ChatWidget`, đã có cuộc trò chuyện `Conv 1` (19 tin nhắn, đang `AI_ACTIVE`).
  2. Bấm nút `+ Mới` trên header của `ChatWidget` (giao diện xóa sạch tin nhắn về màn hình chào).
  3. Nhập `"QA_NEW_CHAT_MSG_1"` và gửi.
  4. Chờ kết nối SSE `onOpen` kích hoạt đồng bộ lại tin nhắn.
- **Mong đợi**: Hệ thống tạo `sessionId` mới hoàn toàn, chỉ hiển thị tin nhắn mới `"QA_NEW_CHAT_MSG_1"` và câu trả lời mới; khi chọn `"Cuộc trò chuyện mới"` ở dropdown `#chat-history` và F5 thì không tự nạp lại `Conv 1`.
- **Thực tế**:
  1. `POST /api/chatbot/sessions` **trả về lại đúng `sessionId` cũ của `Conv 1`** (`6c057918-8851-48a4-8a39-2ff6f7d129aa`) do backend truy vấn bất kỳ hội thoại nào `status != 'CLOSED'` và trả về luôn thay vì tạo mới!
  2. Ngay khi `setSession(currentSession)` chạy, `useEffect` SSE (`onOpen`) gọi `loadConversation(session, false)` -> `mergeWireMessages(result.messages)` -> **toàn bộ tin nhắn cũ của `Conv 1` hiện lại trong khung chat "mới"**.
  3. Ngoài ra, khi chọn `"Cuộc trò chuyện mới"` trong dropdown `#chat-history`, frontend không xóa `localStorage` (`revhub-chat-session:<userId>` vẫn giữ `6c057918-...`), nên F5 lại mở đúng cuộc trò chuyện cũ.
- **Bằng chứng**:
  - `TC-AI-03` log: `conv1Id=6c057918-8851-48a4-8a39-2ff6f7d129aa, newSessId=6c057918-8851-48a4-8a39-2ff6f7d129aa, reusedOldSession=true, oldMsgReappeared=true, lsAfterDropdownNew=6c057918-8851-48a4-8a39-2ff6f7d129aa`.
  - Ảnh màn hình: `C:\Users\MSI\.gemini\antigravity\brain\09ade146-85df-475a-b28d-0c4adc7e71c0\scratch\screenshots\ai-03-after-click-new.png` và `ai-03-new-chat-after-send.png`.
- **File code nghi ngờ**:
  - [chatbot-conversations.service.ts](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project%20with%20AI/revhub-be/src/chatbot/chatbot-conversations.service.ts#L41-L61) (`createForCustomer` tái sử dụng bản ghi cũ `neq('status', 'CLOSED')` thay vì tạo mới khi người dùng yêu cầu).
  - [ChatWidget.tsx](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project%20with%20AI/revhub/src/features/chatbot/ChatWidget.tsx#L220-L238) (SSE `onOpen` gọi `loadConversation(session, false)`), [ChatWidget.tsx](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project%20with%20AI/revhub/src/features/chatbot/ChatWidget.tsx#L260-L273), và [ChatWidget.tsx](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project%20with%20AI/revhub/src/features/chatbot/ChatWidget.tsx#L401) (dropdown chọn `""` không xóa `localStorage`).

---

### `BUG-08` — Prompt `"Gặp chuyên viên tư vấn trực tiếp"` không kích hoạt handoff ở chế độ Mock (`LLM_PROVIDER=mock`)
- **Mức độ**: **Medium**
- **Vai trò**: Customer ↔ Seller
- **Test Case liên quan**: `TC-AI-07`
- **Bước tái hiện**:
  1. Ở cấu hình `LLM_PROVIDER=mock`, gửi tin nhắn đúng theo gợi ý có sẵn: `"Gặp chuyên viên tư vấn trực tiếp"`.
- **Mong đợi**: `status` chuyển sang `WAITING_FOR_SELLER` để Seller thấy trong hộp thư `/staff/seller/chats`.
- **Thực tế**: API trả về `201` với `status: "AI_ACTIVE"`, không chuyển tiếp sang Seller.
- **File code nghi ngờ**:
  - [chatbot.service.ts](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project with AI/revhub-be/src/chatbot/chatbot.service.ts) / [llm.provider.ts](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project with AI/revhub-be/src/chatbot/llm.provider.ts).

---

## 2. Nghi vấn cần hỏi lại nghiệp vụ (Business Questions)

1. **`Q-01` (`TC-AUTH-02`) — Đăng ký bằng email đã tồn tại trả về HTTP `201`**:
   - Khi gọi `POST /api/auth/signup` với email đã đăng ký (`revredovo+customer@gmail.com`), hệ thống trả HTTP `201` với `{ user: {...}, session: null, needsEmailConfirmation: true }` (hành vi chống dò email mặc định của Supabase Auth). Cần xác nhận nghiệp vụ muốn giữ chống dò email hay thông báo rõ cho người dùng biết email đã tồn tại.
   - File liên quan: [auth.service.ts](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project%20with%20AI/revhub-be/src/auth/auth.service.ts#L80-L89).
2. **`Q-02` (`TC-ADM-06`) — Xóa VIN ở trạng thái `RESERVED` khi không còn hold `ACTIVE`**:
   - Khi test `DELETE /api/admin/inventory/:id` trên 1 VIN vừa tạo hold `ACTIVE`, backend chặn đúng với `409 Conflict`. Tuy nhiên trên 1 bản ghi VIN `RESERVED` cũ có sẵn trong DB (hold đã hết hạn hoặc không còn `ACTIVE`), `DELETE` lại trả về `200`. Cần xác nhận nghiệp vụ có nên chạy `expire_holds()` trước khi kiểm tra hoặc chặn xóa mọi VIN đang `RESERVED` hay không.
3. **`Q-03` (`TC-ADM-17`) — Chuyển trạng thái Test-Ride đã `CLOSED`**:
   - Khi gọi `PATCH /api/staff/test-ride-requests/:id/status` trên bản ghi đã `CLOSED`, backend trả `404` thay vì `409 Conflict` (khác với `CONTACTED -> CONTACTED` trả `409`). Cần xác nhận chuẩn mã lỗi mong muốn.
4. **`Q-04` (`TC-CUST-11`) — Hiển thị CCCD trên trang Chi tiết đơn hàng Khách hàng**:
   - `apiCustomerServices.ts` có map trường `userCccd` dạng che (`••••••1234`), nhưng [OrderDetailPage.tsx](file:///c:/Users/MSI/Desktop/Nihongo/Fun%20Project%20with%20AI/revhub/src/features/orders/components/OrderDetailPage.tsx) không hiển thị trường này. Cần xác nhận có chủ đích ẩn hoàn toàn CCCD trên chi tiết đơn hay không.

---

## 3. Tổng kết kiểm thử (Sau khi sửa triệt để lỗi AI & Live Chat)

| Trạng thái | Số lượng | Tỷ lệ | Ghi chú |
| :--- | :---: | :---: | :--- |
| **PASS** | **106** | 97.2% | Toàn bộ 9/9 ca AI & Live Chat (`TC-AI-01`–`TC-AI-09`) và toàn bộ luồng Stripe Sandbox đều đã **PASS** |
| **FAIL** | **1** | 0.9% | `TC-AUTH-02` (nghi vấn `Q-01`: signup email trùng trả `201` theo cơ chế chống dò email của Supabase) |
| **BLOCKED** | **2** | 1.8% | `TC-AUTH-11`, `TC-AUTH-12` (tài khoản `QA_` tự tạo cần xác nhận email trước khi đăng nhập) |
| **NOT RUN** | **0** | 0.0% | |
| **Tổng cộng** | **109** | **100%** | |

> **Trạng thái sửa lỗi**: Tất cả **8 lỗi đã xác nhận (`BUG-01` – `BUG-08`)** đã được sửa trong mã nguồn và xác minh lại thành công trên môi trường thực tế.
> **Lưu ý vận hành LLM**: Trong cấu hình DB `chatbot_settings`, model `openrouter/deepseek-v4-flash:free` hiện trả `403` từ provider và `google/gemini-flash-latest` bị timeout ~25s trước khi rơi về fallback template nội bộ; khuyến nghị chuyển `chatbot_settings` sang `mock` khi test offline hoặc cập nhật model ID còn hoạt động trên OpenRouter/Google.

### Danh sách phần chưa test / bị `BLOCKED`
1. **Đổi mật khẩu trên tài khoản tự tạo (`TC-AUTH-11`, `TC-AUTH-12`)**: Tài khoản `QA_` tự đăng ký yêu cầu xác nhận email (`needsEmailConfirmation: true`) nên không thể đăng nhập để test đổi mật khẩu.
