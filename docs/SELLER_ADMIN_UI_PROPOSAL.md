# Đề xuất giao diện Seller và Admin RevHub

**Trạng thái:** Hướng đề xuất đã được người dùng duyệt; đặc tả chi tiết đang chờ rà soát  
**Ngày rà soát:** 27/09/2026  
**Căn cứ:** PDF `HK251-DAGD1-485.pdf`, sơ đồ use case do người dùng gửi, source React hiện tại và giao diện mua sắm RevHub.

## 1. Mục tiêu và quyết định phạm vi

Thiết kế lại khu vực vận hành Seller/Admin thành một cổng web nhất quán với RevHub, hỗ trợ đầy đủ các luồng nghiệp vụ trong tài liệu và phân định quyền theo vai trò.

- Chỉ có ba nhóm actor trong phạm vi thiết kế này: **Customer**, **Seller**, **Admin**. Gộp toàn bộ quyền trước đây có thể được hiểu là Super Admin vào Admin; không tạo vai trò, đăng nhập, nhãn hay menu Super Admin.
- Seller và Admin có trải nghiệm vận hành khác nhau, nhưng dùng chung một staff portal và cùng hệ thống thành phần/nhận diện thương hiệu.
- Customer shopping tiếp tục là hành trình riêng. Staff portal không hiển thị customer bottom navigation.
- Đây là kế hoạch cho prototype frontend. Đăng nhập/xác thực thật, API, cơ sở dữ liệu, thanh toán thật và đồng bộ thời gian thực chưa thuộc phạm vi.
- Không đưa câu trả lời tư vấn về chiều cao, vóc dáng, giới tính, ngân sách hoặc mục đích sử dụng vào CRM/hồ sơ nhân viên. CRM chỉ phục vụ nhu cầu nghiệp vụ như thông tin liên hệ cần thiết, đơn hàng, tác vụ và lịch sử chăm sóc.

## 2. Đọc sơ đồ use case và PDF

### Seller

PDF định nghĩa Seller là nhân viên tư vấn. Seller tra cứu tình trạng tồn kho, giữ một xe sẵn sàng cho khách trong thời gian giới hạn và quản lý lead/tác vụ chăm sóc.

1. Tra cứu bằng mã xe/VIN; QR có thể là lựa chọn tương lai, không bắt buộc cho prototype nếu chưa có dữ liệu/mã quét.
2. Xem trạng thái sẵn sàng, đang giữ, đã đặt cọc/đã bán và thông tin xe cần để tư vấn.
3. Chỉ giữ xe đang sẵn sàng; nhập thông tin liên hệ tối thiểu của khách và xác nhận thời hạn giữ.
4. Xem thời gian còn lại; hủy giữ sớm nếu khách đổi ý. Xử lý trường hợp xe vừa được nhân viên khác giữ bằng cách tải lại dữ liệu và báo xung đột.
5. Mở danh sách việc cần làm hôm nay, xem nội dung chăm sóc/script và thông tin nghiệp vụ liên quan.
6. Ghi kết quả: liên hệ thành công, hẹn lại, không liên lạc được, số sai hoặc khách không còn nhu cầu. Hệ thống minh họa lịch nhắc lại, giới hạn thử liên hệ và dừng nhắc với khách đã mất.

**Giới hạn quyền:** Seller được xem và giữ xe. Không được thêm/sửa/xóa tồn kho hoặc dữ liệu chủ xe. Yêu cầu ngoại lệ (ví dụ giảm giá sâu hoặc gia hạn giữ) được gửi Admin duyệt; Seller không tự áp dụng.

### Admin

Use case diagram người dùng gửi thể hiện Admin quản lý khách hàng, nhân viên, ngoại lệ, xem hoạt động/nhật ký, báo cáo và cấu hình hệ thống. PDF bổ sung các luồng cụ thể:

- Dashboard KPI: doanh thu, đơn hàng mới, cảnh báo tồn; xem top xe bán chạy; ghi thời điểm dữ liệu được cập nhật.
- Quản lý tài khoản Seller: tạo/cập nhật/vô hiệu hóa; khi vô hiệu hóa phải bàn giao khách và giải phóng các xe đang giữ.
- Quản lý dữ liệu xe: sửa thông tin/giá; giá mới áp dụng cho đơn tương lai; lịch sử thay đổi được ghi nhận. Đơn đã tạo giữ snapshot giá cũ.
- Phê duyệt ngoại lệ Seller: duyệt/từ chối yêu cầu, hiển thị thời hạn xử lý và trạng thái hết hạn/hủy.
- Cấu hình biến số toàn cục (PDF gọi actor là SuperAdmin): theo yêu cầu người dùng, chức năng này thuộc **Admin** trong thiết kế RevHub mới, không tách cấp Super Admin.
- Xem hoạt động/audit để hiểu ai đã thay đổi giá, trạng thái đơn, quyền giữ hoặc cấu hình nào.

Một chỗ sơ đồ và PDF dùng tên gọi/phạm vi hơi khác nhau: sơ đồ nêu hoạt động quản lý khách hàng, trong khi mô tả chi tiết CRM nhấn mạnh Seller chăm sóc lead. Đề xuất phân vai: Seller sở hữu tác vụ chăm sóc; Admin xem/tìm kiếm, hỗ trợ xử lý hồ sơ sai/ngoại lệ và bàn giao khách, nhưng không thay Seller thực hiện cuộc gọi thường nhật.

## 3. Đánh giá source hiện tại

- `src/features/admin/components/AdminPage.tsx` đang gộp dashboard, một phần thao tác đơn, tồn kho VIN, CRM task và cấu hình vào một component/tab. Chưa có trang Seller riêng.
- `src/App.tsx` dùng `activeTab` để mở AdminPage khi role là `SALE` hoặc `ADMIN`, đặt trang này bên trong `CustomerShell`. URL không biểu đạt module staff; header/bottom navigation mua sắm có nguy cơ lẫn vào tác vụ vận hành.
- `src/context/AppContext.tsx` gom models, VIN inventory, orders, CRM tasks, config, role và các setter/actions vào state toàn cục. Các thao tác staff chưa có service boundary riêng.
- `reserveVehicleVin` cập nhật React state nhưng quyết định thành công dựa trên biến đồng bộ trong setter; đây không phải cơ chế đồng thời an toàn. Prototype nên có thao tác demo dễ hiểu, đồng thời ghi rõ chưa mô phỏng race condition/backend locking thật.
- Trang Admin hiện không có quản lý nhân viên, master data CRUD, hàng đợi phê duyệt ngoại lệ hay audit log. Cấu hình và mọi nhãn staff còn nhiều tiếng Việt viết trực tiếp.
- Các nút `alert()`, emoji, bảng dày và tab inline là dấu hiệu demo; cần thay bằng dialog/toast/trạng thái chuẩn, icon Lucide và module theo URL.
- Thiết kế khách hiện dùng React + TypeScript + Tailwind, màu xanh RevHub, nền trắng/slate, chữ sans, thẻ bo góc, viền nhẹ, khoảng cách thoáng, icon Lucide, navigation responsive, chế độ sáng/tối và VI/EN. Đây là ngôn ngữ cần tái sử dụng; không sao chép nguyên bố cục mobile vào staff portal.
- Đăng nhập đang chọn demo account qua modal. Không nên gọi nó là xác thực bảo mật hay thêm luồng tạo tài khoản nhân viên tự đăng ký; PDF nói Admin quản lý/cấp nhân sự.

## 4. Hướng thiết kế đề xuất

### Một portal chung, dashboard theo vai trò

Đề xuất dùng cùng shell `/staff` với sidebar dọc trên desktop, thanh top bar gọn (tên khu vực, tìm kiếm nhanh nếu hữu ích, ngôn ngữ, theme, tài khoản) và nội dung chính theo module. Active state, tiêu đề trang, breadcrumb và bộ lọc giữ nhất quán.

- **Seller đăng nhập:** mở `/staff/seller/today` — Bàn làm việc của tôi.
- **Admin đăng nhập:** mở `/staff/admin/overview` — Tổng quan vận hành.
- Menu chỉ hiển thị module mà role hiện tại được phép dùng; quyền cần kiểm tra ở route và action, không chỉ ẩn nút.
- Mobile: sidebar thành drawer; bảng biến thành list/card hoặc vùng cuộn ngang có cột định danh giữ rõ; các hành động chính có vùng chạm đủ lớn. Staff portal ưu tiên desktop nhưng vẫn dùng được trên điện thoại.
- Không đưa bốn customer tabs vào staff shell. Có thể có liên kết “Về cửa hàng” riêng để tránh nhầm lẫn.

### Kế thừa visual language

- Giữ màu xanh RevHub làm màu hành động/định vị; dùng slate trung tính làm nền và nội dung để bảng, form dài không quá rực.
- Tái sử dụng typography sans, hệ thống spacing, border, focus ring, bo góc và theme sáng/tối của customer.
- KPI dùng biểu tượng Lucide đồng nhất; chỉ dùng màu ngữ nghĩa cho trạng thái (xanh lá thành công, hổ phách chờ/cảnh báo, đỏ lỗi/nguy hiểm, xanh/tím cho trạng thái nghiệp vụ phù hợp). Không dùng emoji hay chấm nhấp nháy trang trí.
- Status luôn có text, không truyền tải chỉ bằng màu. Loading/error/empty/success có mẫu dùng chung. Thao tác quan trọng có confirm; kết quả dùng toast/inline alert thay `window.alert`.
- Có bộ từ điển VI/EN đầy đủ cho sidebar, bảng, ngày/giờ, trạng thái, lỗi, dialog và aria-label; mã trạng thái trong data không dùng nhãn bản địa hóa làm giá trị lưu.

## 5. Cấu trúc màn hình và luồng

### Seller portal

Sidebar đề xuất: **Bàn làm việc**, **Tra cứu xe**, **Khách hàng & chăm sóc**, **Đơn hàng** (nếu tác nghiệp đơn được giao cho Seller theo use case), cuối sidebar là tài khoản/đăng xuất. “Xe đang giữ” là filter/shortcut trong kho, không nhất thiết thành module riêng.

| Màn hình | Nội dung và hành động chính |
|---|---|
| Bàn làm việc `/staff/seller/today` | Số việc đến hạn, follow-up quá hạn, xe đang giữ gần hết hạn, đơn gần đây; danh sách ưu tiên “Hôm nay”. |
| Tra cứu xe `/staff/seller/inventory` | Tìm theo VIN/mẫu xe, lọc trạng thái/màu; hiển thị model, màu, VIN, vị trí nếu có, trạng thái, người giữ và thời gian hết hạn. CTA “Giữ xe” chỉ hiện với xe sẵn sàng. |
| Chi tiết xe/giữ xe `/staff/seller/inventory/:vinId` | Xác nhận khách/điện thoại cần thiết, thời hạn giữ, xác nhận; hiển thị đếm ngược ổn định (không chấm nhấp nháy), hủy giữ có xác nhận. Tranh chấp hiện thông báo xung đột và tải trạng thái mới. |
| Khách hàng `/staff/seller/customers` | Danh sách lead được giao, tìm kiếm, filter trạng thái/liên hệ tiếp theo; không có dữ liệu tư vấn riêng tư. |
| Chi tiết khách/tác vụ `/staff/seller/customers/:customerId` | Thông tin liên hệ nghiệp vụ, đơn/tương tác đã có, tác vụ đến hạn, script chăm sóc; ghi kết quả/hẹn lại/không liên lạc/sai số/mất khách. Kết quả cập nhật lịch follow-up theo luật demo. |
| Đơn hàng `/staff/seller/orders` | Danh sách các đơn được giao, trạng thái và bước tiếp theo; phạm vi chỉnh sửa chỉ theo quyền nghiệp vụ đã xác định. |

Luồng chính: **việc cần làm → mở khách/xe → thực hiện hành động → ghi kết quả → nhận phản hồi và lịch kế tiếp**. Không bắt Seller duyệt nhiều modal; giữ CTA theo từng dòng và một trang chi tiết cho tác vụ cần ngữ cảnh.

### Admin portal

Sidebar đề xuất: **Tổng quan**, **Đơn hàng**, **Kho xe**, **Dữ liệu xe**, **Khách hàng**, **Nhân viên**, **Yêu cầu duyệt**, **Nhật ký hoạt động**, **Cấu hình**. Mỗi mục chỉ triển khai nếu phục vụ một use case PDF; không thêm báo cáo phức tạp ngoài các KPI/top xe đã nêu.

| Màn hình | Nội dung và hành động chính |
|---|---|
| Tổng quan `/staff/admin/overview` | KPI đơn mới, tiền cọc/doanh thu theo định nghĩa rõ ràng, tồn sẵn sàng/đang giữ/cảnh báo; top xe; đơn mới; nhãn “Cập nhật lúc…”. Demo chart chỉ dùng dữ liệu mẫu và phải ghi rõ. |
| Đơn hàng `/staff/admin/orders` | Tìm/lọc theo mã, ngày, xe, Seller, trạng thái; xem timeline trạng thái và snapshot giá; thao tác chuyển trạng thái có kiểm tra hợp lệ. |
| Kho xe `/staff/admin/inventory` | Bảng tồn theo VIN/mẫu/màu/trạng thái/đang giữ bởi/hết hạn; Admin có quyền xử lý ngoại lệ tồn theo nghiệp vụ, phân biệt với thao tác giữ thường nhật của Seller. |
| Dữ liệu xe `/staff/admin/products` | Danh sách mẫu, trạng thái xuất bản, giá, kho tổng hợp; chỉnh thông tin/giá trong form riêng; preview và xác nhận lưu; thông báo rằng giá mới áp dụng cho đơn tương lai. |
| Khách hàng `/staff/admin/customers` | Tìm hồ sơ nghiệp vụ, xem Seller phụ trách và tình trạng; gán lại khi nhân viên bị vô hiệu hóa; sửa sai trạng thái liên hệ theo quy trình. Không có chiều cao/ngân sách/nhu cầu tư vấn. |
| Nhân viên `/staff/admin/staff` | Danh sách, tìm kiếm, tạo/cập nhật/vô hiệu hóa Seller; khi khóa bắt buộc chọn người nhận bàn giao lead và xử lý xe đang giữ trước khi xác nhận. Không có tự đăng ký staff. |
| Yêu cầu duyệt `/staff/admin/approvals` | Hàng đợi giảm giá/gia hạn giữ, người yêu cầu, khách/xe liên quan, lý do, hạn phản hồi/TTL; duyệt/từ chối; thông báo yêu cầu hết hạn hoặc không còn hiệu lực. |
| Nhật ký `/staff/admin/activity` | Lịch sử thay đổi giá, nhân viên, giữ xe, trạng thái đơn, cấu hình; actor, thời điểm, đối tượng, giá trị trước/sau nếu dữ liệu demo có. Chỉ đọc. |
| Cấu hình `/staff/admin/settings` | Giá xăng, tiền cọc tối thiểu, thời gian giữ; nhóm theo nghiệp vụ, validation, nút lưu rõ ràng và confirm cho thay đổi ảnh hưởng toàn hệ thống. Đây là chức năng Admin theo quyết định mới, không phải SuperAdmin. |

Luồng chính Admin: **tổng quan → phát hiện công việc/cảnh báo → mở module xử lý → xem chi tiết → xác nhận thay đổi → xem kết quả/lịch sử**.

## 6. Quyền, trạng thái và dữ liệu demo

### Ma trận quyền đề xuất

| Nghiệp vụ | Seller | Admin |
|---|---|---|
| Xem tồn kho/VIN | Có | Có |
| Giữ/hủy giữ xe theo quy trình | Có, xe sẵn sàng và gắn với khách | Có quyền giám sát/xử lý ngoại lệ; tránh sửa âm thầm thao tác Seller |
| CRUD số lượng tồn | Không | Có theo module quản trị, có xác nhận/lịch sử |
| Chăm sóc lead được giao | Có | Xem, bàn giao, xử lý hồ sơ sai |
| Quản lý nhân viên | Không | Có |
| Sửa master data/giá | Không | Có; giá mới không đổi snapshot đơn cũ |
| Duyệt ngoại lệ | Gửi yêu cầu/xem kết quả | Duyệt/từ chối |
| Cấu hình toàn cục | Không | Có |
| Xem nhật ký | Không hoặc chỉ hoạt động của chính mình nếu sau này cần | Có, chỉ đọc |

### Trạng thái cần thiết cho prototype

- Xe: `AVAILABLE`, `HELD/RESERVED`, `DEPOSITED`, `SOLD`; mỗi trạng thái có nhãn VI/EN, mô tả và tập action hợp lệ.
- Giữ xe: đang hiệu lực, sắp hết hạn, hết hạn, hủy; bản demo có thể dùng `heldExpiresAt` đang có, nhưng không tuyên bố đồng bộ thời gian thực.
- CRM: đến hạn, hoàn tất, hẹn lại, không liên lạc, số sai cần xem, đã mất; giới hạn số lần gọi thể hiện đúng như đặc tả nếu đủ dữ liệu.
- Ngoại lệ: chờ duyệt, đã duyệt, từ chối, hết hạn, không còn hiệu lực.
- Nhân viên: hoạt động, chờ bàn giao, vô hiệu hóa.
- Mọi thao tác ghi trong prototype cập nhật shared in-memory state để customer/seller/admin có thể nhìn thấy cùng dữ liệu phiên; reload có thể mất. Không giả lập log bất biến, khóa đồng thời hay quyền bảo mật backend.

## 7. Kiến trúc giao diện và tổ chức code dự kiến

Đây là hướng để chuyển thành implementation plan sau khi đề xuất được duyệt, chưa cam kết tên module cuối:

```text
src/features/staff/
  layout/StaffShell, StaffSidebar, StaffTopbar
  seller/pages/Today, Inventory, VehicleHold, Customers, CustomerDetail, Orders
  admin/pages/Overview, Orders, Inventory, Products, Customers, Staff, Approvals, Activity, Settings
  shared/StatusBadge, DataTable, EmptyState, ConfirmDialog, Toast, PageHeader, FilterBar
src/services/staff/
  contracts, mockStaffServices, StaffServicesProvider
```

- Dùng nested routes `/staff/seller/*` và `/staff/admin/*`; điều hướng back/forward, deep-link và breadcrumb hoạt động theo URL.
- Tách `StaffShell` khỏi `CustomerShell` để không mang customer bottom nav/modal vào cổng nội bộ.
- Tách component `AdminPage` khổng lồ thành page theo use case; các bảng/dialog/formatters dùng chung chỉ khi semantics giống nhau.
- Tạo hợp đồng service cho inventory, holds, CRM, orders, staff accounts, product master, approvals, activity và config. Mock adapter bọc state demo hiện có; page không gọi setter global trực tiếp.
- Định nghĩa một nguồn dịch VI/EN cho staff, stable enum cho status, formatter ngày/tiền. Không để text giao diện staff hard-code trong JSX.
- Route/action guard theo role; trong prototype chỉ là mô phỏng UX, không thay thế server authorization.

## 8. Các giai đoạn thực hiện sau khi duyệt

1. **Chốt vai trò và shell:** bỏ khái niệm Super Admin; xác nhận Admin nhận các quyền cấu hình toàn cục; tách customer/staff shell; dựng sidebar/topbar và chuyển ngôn ngữ.
2. **Seller – tồn kho và giữ xe:** search/filter, detail, giữ/hủy, timer, hết hạn, xung đột, loading/error/empty/success.
3. **Seller – CRM và công việc:** dashboard “Hôm nay”, chi tiết khách/tác vụ, outcome, lịch nhắc, trạng thái sai số/mất khách.
4. **Admin – dashboard, đơn và kho:** KPI có định nghĩa, thời điểm cập nhật, lọc đơn, timeline, xem tồn và xử lý quyền Admin.
5. **Admin – quản trị:** nhân viên/bàn giao, master data và snapshot giá, duyệt ngoại lệ TTL, activity log, cấu hình.
6. **Hoàn thiện:** responsive desktop/mobile, accessibility/keyboard, VI/EN, dark mode, trạng thái lỗi và nội dung demo disclosure; ghi changelog.

Mỗi giai đoạn cần đối chiếu lại PDF và prototype trình duyệt trước khi kết luận hoàn thành. Nếu sau đó được duyệt triển khai, tạo implementation plan riêng với từng file/interface và cách xác minh. Không viết backend/database trong các giai đoạn trên.

## 9. Các điểm cần người dùng đánh giá

1. Có đồng ý mô hình **một staff portal, hai workspace Seller/Admin** và bỏ hoàn toàn Super Admin không?
2. Có đồng ý để Admin vừa quản lý tài khoản Seller vừa phụ trách cấu hình hệ thống và duyệt ngoại lệ như PDF không?
3. Seller có cần module “Đơn hàng” riêng hay chỉ xem đơn trong chi tiết khách/Bàn làm việc? PDF use case nhấn mạnh tra cứu/giữ xe và CRM, còn sơ đồ có theo dõi đơn.
4. Có muốn đưa QR scanning vào prototype dưới dạng nút/mô phỏng, hay để sau khi có camera và barcode thật?
5. Dashboard doanh thu cần hiển thị tổng tiền cọc đã thu hay giá trị đơn hàng? PDF gọi là doanh thu nhưng dữ liệu demo hiện cộng tiền cọc; cần thống nhất để tránh số liệu gây hiểu sai.

## 10. Giới hạn và quyết định thiết kế

- PDF mô tả nghiệp vụ/admin portal nhưng không cung cấp design system hoàn chỉnh. Màu/chữ/component đề xuất được đọc từ source customer hiện có; cấu trúc vận hành được dựng từ use case.
- Sơ đồ trong ảnh được dùng làm nguồn xác nhận actor Admin/Seller và nhóm chức năng; quyết định gộp Super Admin → Admin là chỉ đạo mới nhất từ người dùng, thay cho actor SuperAdmin trong đoạn mô tả PDF.
- Không lưu hay hiển thị cho staff dữ liệu tư vấn nhạy cảm; đây là ranh giới đã được chốt ở giai đoạn customer prototype và cần tiếp tục giữ.
- Dashboard, chart, QR, timer và dữ liệu CRM trong prototype không đại diện cho dữ liệu thật hoặc xử lý đồng thời thật.
- Không có Git metadata trong workspace tại lần triển khai trước; file đề xuất này chưa được commit.
