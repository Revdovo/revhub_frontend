import { BeforeAll, AfterAll, Before, After } from '@cucumber/cucumber';
import { chromium } from 'playwright';

let sharedBrowser;

const MOCK_MODELS = [
  {
    id: 'm-vision-1',
    slug: 'honda-vision-2026',
    name: 'Honda Vision 2026',
    brand: 'Honda',
    category: 'SCOOTER',
    base_price: 36500000,
    model_year: 2026,
    is_active: true,
    description: 'Xe tay ga đô thị nhẹ, tiết kiệm xăng.',
    specs: {
      engineCc: 110,
      seatHeightMm: 761,
      curbWeightKg: 94,
      fuelTankL: 4.9,
      lengthMm: 1871,
      widthMm: 686,
      heightMm: 1101,
      wheelbaseMm: 1255,
      groundClearanceMm: 130,
      frontTire: '80/90-16',
      rearTire: '90/90-14',
      ridingStyle: 'commuter',
    },
    product_images: [{ id: 'img-v1', source_url: 'https://placehold.co/600x400?text=Honda+Vision', sort_order: 0 }],
    product_variants: [
      { id: 'v-vision-black', color: 'Đen Nhám', sku: 'HON-VIS-BLK', availableCount: 3 },
      { id: 'v-vision-white', color: 'Trắng Ngọc', sku: 'HON-VIS-WHT', availableCount: 2 },
    ],
  },
  {
    id: 'm-vario-2',
    slug: 'honda-vario-160-2026',
    name: 'Honda Vario 160',
    brand: 'Honda',
    category: 'SCOOTER',
    base_price: 51900000,
    model_year: 2026,
    is_active: true,
    description: 'Xe tay ga thể thao động cơ eSP+ 160cc.',
    specs: {
      engineCc: 157,
      seatHeightMm: 778,
      curbWeightKg: 117,
      fuelTankL: 5.5,
      lengthMm: 1929,
      widthMm: 679,
      heightMm: 1088,
      wheelbaseMm: 1277,
      groundClearanceMm: 140,
      frontTire: '100/80-14',
      rearTire: '120/70-14',
      ridingStyle: 'sport',
    },
    product_images: [{ id: 'img-va1', source_url: 'https://placehold.co/600x400?text=Honda+Vario+160', sort_order: 0 }],
    product_variants: [
      { id: 'v-vario-red', color: 'Đỏ Đen', sku: 'HON-VAR-RED', availableCount: 2 },
    ],
  },
  {
    id: 'm-weaver-3',
    slug: 'dat-bike-weaver-pp',
    name: 'Dat Bike Weaver++',
    brand: 'Dat Bike',
    category: 'ELECTRIC',
    base_price: 65900000,
    model_year: 2026,
    is_active: true,
    description: 'Xe máy điện hiệu năng cao quãng đường 200km.',
    specs: {
      engineCc: 0,
      seatHeightMm: 790,
      curbWeightKg: 130,
      fuelTankL: 0,
      lengthMm: 2000,
      widthMm: 720,
      heightMm: 1120,
      wheelbaseMm: 1320,
      groundClearanceMm: 145,
      frontTire: '100/80-17',
      rearTire: '120/70-17',
      ridingStyle: 'electric',
    },
    product_images: [{ id: 'img-we1', source_url: 'https://placehold.co/600x400?text=Dat+Bike+Weaver', sort_order: 0 }],
    product_variants: [
      { id: 'v-weaver-blue', color: 'Xanh Đen', sku: 'DB-WVR-BLU', availableCount: 2 },
    ],
  },
];

BeforeAll(async () => {
  sharedBrowser = await chromium.launch({ headless: true });
});

AfterAll(async () => {
  if (sharedBrowser) await sharedBrowser.close();
});

Before(async function () {
  this.browser = sharedBrowser;
  this.context = await sharedBrowser.newContext({ viewport: { width: 1440, height: 900 } });
  this.page = await this.context.newPage();

  const state = this.state;

  await this.page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

    if (path === '/api/catalog/models/checkout-config') {
      return json({ depositAmount: 2000000, checkoutHoldMinutes: 30 });
    }
    if (path === '/api/catalog/models' && method === 'GET') {
      let items = [...MOCK_MODELS];
      const q = url.searchParams.get('q')?.toLowerCase();
      const cat = url.searchParams.get('category');
      const brand = url.searchParams.get('brand');
      if (q) items = items.filter((m) => m.name.toLowerCase().includes(q) || m.brand.toLowerCase().includes(q));
      if (cat && cat !== 'ALL') items = items.filter((m) => m.category === cat);
      if (brand && brand !== 'ALL') items = items.filter((m) => m.brand === brand);
      return json({ data: items, page: 1, pageSize: 20, total: items.length });
    }
    if (path.match(/^\/api\/catalog\/models\/[^/]+\/reviews$/)) {
      return json([]);
    }
    if (path.match(/^\/api\/catalog\/models\/[^/]+$/) && method === 'GET') {
      const id = path.split('/').pop();
      const found = MOCK_MODELS.find((m) => m.id === id || m.slug === id);
      return found ? json(found) : json({ message: 'Not found' }, 404);
    }

    if (path === '/api/auth/signin' && method === 'POST') {
      const body = req.postDataJSON() || {};
      if (body.password === 'WrongPass1!') {
        return json({ message: 'Email hoặc mật khẩu không chính xác' }, 401);
      }
      const role = body.email?.includes('seller') ? 'SELLER' : body.email?.includes('admin') ? 'ADMIN' : 'CUSTOMER';
      state.user = { id: `u-${role.toLowerCase()}`, email: body.email, role, full_name: `E2E ${role}`, phone: '0900000009' };
      return json({ user: state.user, session: { access_token: 'e2e-jwt-token', refresh_token: 'e2e-refresh' } });
    }
    if (path === '/api/auth/signup' && method === 'POST') {
      const body = req.postDataJSON() || {};
      state.user = { id: 'u-new-customer', email: body.email, role: 'CUSTOMER', full_name: body.fullName, phone: body.phone };
      return json({ user: state.user, session: { access_token: 'e2e-jwt-token', refresh_token: 'e2e-refresh' }, needsEmailConfirmation: false });
    }
    if (path === '/api/auth/me' && method === 'GET') {
      return state.user ? json(state.user) : json({ message: 'Authentication required' }, 401);
    }
    if (path === '/api/auth/signout' && method === 'POST') {
      state.user = null;
      return json({ signedOut: true });
    }

    if (path === '/api/customer/favorites' && method === 'GET') return json(state.favorites);
    if (path.startsWith('/api/customer/favorites/') && method === 'PUT') {
      const id = path.split('/').pop();
      if (!state.favorites.includes(id)) state.favorites.push(id);
      return json({ productModelId: id, saved: true });
    }
    if (path === '/api/customer/cart' && method === 'GET') return json(state.cart);
    if (path.startsWith('/api/customer/cart/') && method === 'PUT') {
      const modelId = path.split('/').pop();
      const body = req.postDataJSON() || {};
      state.cart = [...state.cart.filter((c) => c.product_model_id !== modelId), { product_model_id: modelId, variant_id: body.variantId }];
      return json({ product_model_id: modelId, variant_id: body.variantId });
    }
    if (path === '/api/notifications') return json({ data: [], page: 1, pageSize: 20, total: 0 });

    if (path === '/api/chatbot/status') return json({ enabled: true, configured: true });
    if (path === '/api/chatbot/conversations') return json([]);
    if (path === '/api/chatbot/sessions' && method === 'POST') return json({ id: 'sess-e2e-1' });
    if (path === '/api/chatbot/messages' && method === 'GET') {
      return json({ session: { id: 'sess-e2e-1', status: 'AI_ACTIVE' }, messages: state.chatMessages });
    }
    if (path === '/api/chatbot/messages' && method === 'POST') {
      const body = req.postDataJSON() || {};
      const text = String(body.message || '');
      const userMsg = { id: `cm-${Date.now()}-u`, sender_role: 'CUSTOMER', content: text, created_at: new Date().toISOString() };
      let reply = 'Dạ, với nhu cầu của bạn, RevHub gợi ý mẫu Honda Vision 2026 (yên 761mm, nặng 94kg) rất dễ chống chân.';
      if (/không đủ|ngoài phạm vi|bay lên/i.test(text)) {
        reply = 'Dạ hiện tại RevHub chưa hỗ trợ dòng xe hoặc yêu cầu này; bạn có thể trao đổi trực tiếp với nhân viên tư vấn.';
      } else if (/chồng|bạn|em gái|1m78|1m55/i.test(text)) {
        reply = 'Dạ đã cập nhật hồ sơ người lái mới. Với chiều cao này, Honda Vario 160 hoặc Honda Vision 2026 đều cân đối ạ.';
      }
      const botMsg = {
        id: `cm-${Date.now()}-a`,
        sender_role: 'AI',
        content: reply,
        metadata: { recommendations: [{ id: 'm-vision-1', name: 'Honda Vision 2026', price: 36500000 }] },
        created_at: new Date().toISOString(),
      };
      state.chatMessages.push(userMsg, botMsg);
      return json({ sessionId: 'sess-e2e-1', message: botMsg, reply });
    }

    if (path === '/api/customer/orders' && method === 'POST') {
      const body = req.postDataJSON() || {};
      const order = {
        id: 'ord-e2e-1',
        buyer_id: 'u-customer',
        order_code: 'REV-2026-E2E001',
        status: 'PENDING',
        total_amount: 39891000,
        deposit_amount: 2000000,
        checkout_snapshot: body,
        created_at: new Date().toISOString(),
        appointments: [],
        deposit_refund_requests: [],
        order_status_history: [{ id: 'h-1', new_status: 'PENDING', created_at: new Date().toISOString() }],
        order_items: [
          {
            id: 'oi-1',
            product_id: 'm-vision-1',
            product_name_snapshot: 'Honda Vision 2026',
            variant_snapshot: { color: 'Đen Nhám' },
            base_price: 36500000,
            fees_snapshot: { registration: 1825000, licensePlate: 1000000, insurance: 66000, service: 0, delivery: 0 },
            total_amount: 39391000,
            vehicle: { vin: 'RVH26E2EVIN000001' },
          },
        ],
        paymentUrl: '/payment-demo/ord-e2e-1',
        paymentMode: 'local',
      };
      state.orders = [order];
      return json(order, 201);
    }
    if (path === '/api/customer/orders' && method === 'GET') {
      return json({ data: state.orders, page: 1, pageSize: 20, total: state.orders.length });
    }
    if (path.match(/^\/api\/customer\/orders\/[^/]+$/) && method === 'GET') {
      const id = path.split('/').pop();
      const found = state.orders.find((o) => o.id === id);
      return found ? json(found) : json({ message: 'Order not found' }, 404);
    }
    if (path.match(/^\/api\/customer\/orders\/[^/]+\/payment\/cancel$/) && method === 'PATCH') {
      const id = path.split('/')[4];
      const ord = state.orders.find((o) => o.id === id);
      if (ord) ord.status = 'CANCELLED';
      return json(ord || { status: 'CANCELLED' });
    }
    if (path.match(/^\/api\/payments\/orders\/[^/]+\/local-result$/) && method === 'POST') {
      const id = path.split('/')[4];
      const result = url.searchParams.get('result');
      const ord = state.orders.find((o) => o.id === id);
      if (ord && result === 'success') ord.status = 'DEPOSITED';
      return json({ status: ord?.status || 'DEPOSITED', settled: result === 'success' });
    }
    if (path === '/api/staff/orders' && method === 'GET') {
      return json({ data: state.orders, page: 1, pageSize: 20, total: state.orders.length });
    }
    if (path.match(/^\/api\/staff\/orders\/[^/]+\/status$/) && method === 'PATCH') {
      const id = path.split('/')[4];
      const body = req.postDataJSON() || {};
      const ord = state.orders.find((o) => o.id === id);
      if (ord) ord.status = body.status;
      return json(ord || { id, status: body.status });
    }
    if (path === '/api/inventory' && method === 'GET') {
      return json({ data: [{ id: 'veh-1', vin: 'RVH26E2EVIN000001', status: 'AVAILABLE', product_variants: { color: 'Đen Nhám', product_models: MOCK_MODELS[0] }, vehicle_holds: [] }], page: 1, pageSize: 20, total: 1 });
    }

    return json({});
  });
});

After(async function () {
  if (this.context) await this.context.close();
});
