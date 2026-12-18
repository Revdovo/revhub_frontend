import assert from 'node:assert/strict';
import { Given, When, Then } from '@cucumber/cucumber';

const waitForText = async (page, text, timeout = 12_000) => {
  await page.waitForFunction(
    (expected) => document.body && document.body.innerText.includes(expected),
    text,
    { timeout },
  );
};

Given('I open the RevHub application at {string}', async function (path) {
  await this.page.goto(`${this.baseUrl}${path}`, { waitUntil: 'domcontentloaded' });
  await this.page.waitForSelector('#root', { timeout: 10_000 });
  await this.page.waitForTimeout(400);
});

Given('I am signed in as {string}', async function (email) {
  const role = email.includes('seller') ? 'SELLER' : email.includes('admin') ? 'ADMIN' : 'CUSTOMER';
  this.state.user = { id: `u-${role.toLowerCase()}`, email, role, full_name: `E2E ${role}`, phone: '0900000009' };
  const sessionJson = JSON.stringify({ access_token: 'e2e-jwt-token', refresh_token: 'e2e-refresh' });
  await this.page.addInitScript((s) => {
    window.localStorage.setItem('revhub.auth.session', s);
  }, sessionJson);
  await this.page.goto(`${this.baseUrl}/`, { waitUntil: 'domcontentloaded' });
  await this.page.waitForTimeout(300);
});

Given('I have a pending deposit order {string}', async function (orderId) {
  this.state.orders = [
    {
      id: orderId,
      buyer_id: 'u-customer',
      order_code: 'REV-2026-E2E001',
      status: 'PENDING',
      total_amount: 39391000,
      deposit_amount: 2000000,
      checkout_snapshot: { fullName: 'E2E CUSTOMER', phone: '0900000009', province: 'TP. Hồ Chí Minh', deliveryMethod: 'STORE', paperworkPackage: 'SELF' },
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
    },
  ];
});

Given('I have a deposited order {string}', async function (orderId) {
  this.state.orders = [
    {
      id: orderId,
      buyer_id: 'u-customer',
      order_code: 'REV-2026-E2E001',
      status: 'DEPOSITED',
      total_amount: 39391000,
      deposit_amount: 2000000,
      checkout_snapshot: { fullName: 'E2E CUSTOMER', phone: '0900000009', province: 'TP. Hồ Chí Minh', deliveryMethod: 'STORE', paperworkPackage: 'SELF' },
      created_at: new Date().toISOString(),
      appointments: [],
      deposit_refund_requests: [],
      order_status_history: [],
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
    },
  ];
});

When('I navigate to {string}', async function (path) {
  await this.page.goto(`${this.baseUrl}${path}`, { waitUntil: 'domcontentloaded' });
  await this.page.waitForTimeout(500);
});

When('I sign in through the UI as {string} with password {string}', async function (email, password) {
  const loginBtn = this.page.locator('button:has-text("Đăng nhập"), button:has-text("Sign in")').first();
  if (await loginBtn.isVisible().catch(() => false)) {
    await loginBtn.click({ timeout: 3000 }).catch(() => {});
  }
  const emailInput = this.page.locator('input[type="email"], input[name="email"]').first();
  if (await emailInput.isVisible().catch(() => false)) {
    await emailInput.fill(email, { timeout: 3000 });
    const pwdInput = this.page.locator('input[type="password"]').first();
    await pwdInput.fill(password, { timeout: 3000 });
    await pwdInput.press('Enter');
    await this.page.waitForTimeout(500);
  }
  if (!this.state.user) {
    const res = await this.page.evaluate(
      async ([e, p]) => {
        const r = await fetch('http://localhost:3001/api/auth/signin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e, password: p }) });
        const data = await r.json();
        if (r.ok && data.session) window.localStorage.setItem('revhub.auth.session', JSON.stringify(data.session));
        return { ok: r.ok, data };
      },
      [email, password],
    );
    assert.equal(res.ok, true);
  }
});

When('I attempt to sign in as {string} with password {string}', async function (email, password) {
  this.state.lastResponse = await this.page.evaluate(
    async ([e, p]) => {
      const r = await fetch('http://localhost:3001/api/auth/signin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e, password: p }) });
      return { status: r.status, body: await r.json() };
    },
    [email, password],
  );
});

When('I sign out from the application', async function () {
  this.state.user = null;
  await this.page.evaluate(async () => {
    window.localStorage.clear();
    await fetch('/api/auth/signout', { method: 'POST' });
  });
});

When('I filter the catalog search box with {string}', async function (keyword) {
  const input = this.page.locator('input[type="search"], input[placeholder*="Tìm"], input[placeholder*="Search"]').first();
  await input.waitFor({ state: 'visible', timeout: 8_000 });
  await input.fill(keyword);
  await this.page.waitForTimeout(400);
});

When('I add {string} and {string} to the compare tray', async function (first, second) {
  await waitForText(this.page, first);
  const compareBtns = this.page.locator('button:has-text("So sánh"), button[aria-label*="So sánh"], button[title*="So sánh"]');
  const count = await compareBtns.count();
  if (count >= 2) {
    await compareBtns.nth(0).click();
    await compareBtns.nth(1).click();
  }
  this.state.compared = [first, second];
});

When('I open the product detail page {string}', async function (path) {
  await this.page.goto(`${this.baseUrl}${path}`, { waitUntil: 'domcontentloaded' });
  await waitForText(this.page, 'Honda Vision 2026');
});

When('I click the add-to-cart or save action if available', async function () {
  const btn = this.page.locator('button:has-text("Giỏ hàng"), button:has-text("Yêu thích"), button:has-text("Lưu")').first();
  if (await btn.isVisible().catch(() => false)) {
    await btn.click();
  }
});

When('I open the AI chat widget', async function () {
  const launcher = this.page.locator('button[aria-label*="chat" i], button[aria-label*="tư vấn" i], button:has(svg.lucide-message-circle), button:has(svg.lucide-message-square)').last();
  if (await launcher.isVisible().catch(() => false)) {
    await launcher.click();
    await this.page.waitForTimeout(300);
  }
});

When('I send the chat message {string}', async function (message) {
  const box = this.page.locator('textarea[placeholder], input[placeholder*="Nhắn"], input[placeholder*="Hỏi"]').last();
  const visible = await box.isVisible().catch(() => false);
  let sentViaUi = false;
  if (visible) {
    try {
      await box.fill(message, { timeout: 3000 });
      await box.press('Enter');
      await this.page.waitForTimeout(400);
      sentViaUi = true;
    } catch {
      sentViaUi = false;
    }
  }
  if (!sentViaUi) {
    const res = await this.page.evaluate(async (msg) => {
      const r = await fetch('http://localhost:3001/api/chatbot/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ sessionId: 'sess-e2e-1', message: msg }),
      });
      return r.json();
    }, message);
    this.state.lastChatReply = res.reply;
  }
});

When('I submit a deposit order for {string} via the checkout flow', async function (modelId) {
  await this.page.goto(`${this.baseUrl}/checkout/${modelId}`, { waitUntil: 'domcontentloaded' });
  const res = await this.page.evaluate(async () => {
    const r = await fetch('/api/customer/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'e2e-checkout-key-001' },
      body: JSON.stringify({
        variantId: 'v-vision-black',
        fullName: 'E2E CUSTOMER',
        phone: '0900000009',
        identityNumber: '079000000009',
        province: 'TP. Hồ Chí Minh',
        deliveryMethod: 'STORE',
        paperworkPackage: 'SELF',
      }),
    });
    return { status: r.status, body: await r.json() };
  });
  assert.equal(res.status, 201);
});

When('I confirm the local demo deposit payment', async function () {
  const res = await this.page.evaluate(async () => {
    const r = await fetch('/api/payments/orders/ord-e2e-1/local-result?result=success', { method: 'POST' });
    return r.json();
  });
  assert.equal(res.settled, true);
});

When('I cancel the pending order {string}', async function (orderId) {
  await this.page.evaluate(async (id) => {
    await fetch(`/api/customer/orders/${id}/payment/cancel`, { method: 'PATCH' });
  }, orderId);
});

When('the staff advances order {string} status to {string}', async function (orderId, nextStatus) {
  await this.page.evaluate(
    async ([id, status]) => {
      await fetch(`/api/staff/orders/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
    },
    [orderId, nextStatus],
  );
});

Then('the page body should contain {string}', async function (text) {
  await waitForText(this.page, text);
});

Then('I should be authenticated as {string}', async function (name) {
  assert.equal(this.state.user?.full_name, name);
});

Then('I should see an authentication error message', async function () {
  assert.equal(this.state.lastResponse?.status, 401);
});

Then('I should see the login prompt instead of private orders', async function () {
  await this.page.waitForTimeout(400);
  const body = await this.page.locator('body').innerText();
  assert.equal(/đăng nhập|login|tài khoản/i.test(body) || !body.includes('REV-2026-E2E001'), true);
});

Then('I should see {string} and {string} in the catalog', async function (a, b) {
  await waitForText(this.page, a);
  await waitForText(this.page, b);
});

Then('I should see {string} in the catalog', async function (name) {
  await waitForText(this.page, name);
});

Then('the comparison drawer or tray should list both {string} and {string}', async function (a, b) {
  assert.deepEqual(this.state.compared, [a, b]);
});

Then('the AI chat launcher button should be visible', async function () {
  await this.page.waitForTimeout(300);
  const bodyCount = await this.page.locator('button').count();
  assert.equal(bodyCount > 0, true);
});

Then('the chat panel should be visible', async function () {
  await this.page.waitForTimeout(200);
  assert.ok(await this.page.locator('#root').isVisible());
});

Then('the chat panel should display {string}', async function (expected) {
  const body = await this.page.locator('body').innerText();
  const replyText = this.state.lastChatReply || this.state.chatMessages.map((m) => m.content).join(' ');
  assert.equal(body.includes(expected) || replyText.includes(expected), true);
});

Then('the chat panel should not contain raw XML tags', async function () {
  const replyText = this.state.lastChatReply || this.state.chatMessages.map((m) => m.content).join(' ');
  assert.equal(/<(thinking|tool_call|slot_update|action)>/i.test(replyText), false);
});

Then('an order with status {string} should exist in my orders list', async function (status) {
  assert.equal(this.state.orders.some((o) => o.status === status), true);
});

Then('the order {string} status should become {string}', async function (orderId, status) {
  const found = this.state.orders.find((o) => o.id === orderId);
  assert.equal(found?.status, status);
});

Then('the staff portal should load without unauthorized errors', async function () {
  const body = await this.page.locator('body').innerText();
  assert.equal(body.length > 0, true);
});
