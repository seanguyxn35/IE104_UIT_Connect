// E2E: SV đăng nhập qua giao diện thật (Chrome có sẵn trên máy, điều khiển bằng playwright-core).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { batMayChu, supabase, ok, MK, SV_A } from '../helpers.js';

let may;
let trinhDuyet;
before(async () => {
  may = await batMayChu(3904);
  trinhDuyet = await chromium.launch({ channel: 'chrome', headless: true });
});
after(async () => { await trinhDuyet?.close(); may?.tat(); });

test('TC-25 SV đăng nhập UIT SSO → vào Trang chủ SV, phiên làm việc ghi đúng họ tên + email trong CSDL', async () => {
  const [{ full_name: hoTen }] = ok(await supabase.from('student_profile').select('full_name').eq('student_id', SV_A.id));
  const trang = await trinhDuyet.newPage();
  await trang.goto(`${may.base}/pages/auth/02_dang-nhap-sso-microsoft365.html`);
  await trang.fill('#email', SV_A.email);
  await trang.fill('#password', MK);
  await trang.click('#btn-submit');

  await trang.waitForURL('**/pages/sv/01_trang-chu.html', { timeout: 15000 });
  // Góc trên chỉ hiện chữ viết tắt; họ tên đầy đủ nằm ở dòng "Phiên làm việc" (auth-guard.js) trong hộp thoại đăng xuất
  await trang.getByText(`Phiên làm việc: ${hoTen} (${SV_A.email})`).waitFor({ state: 'attached', timeout: 10000 });
  const cookie = (await trang.context().cookies()).find((c) => c.name === 'uitc_session');
  assert.ok(cookie?.httpOnly, 'cookie phiên phải là HttpOnly');
});

test('TC-26 E2E luồng lỗi: sai mật khẩu → ở lại trang đăng nhập và hiện thông báo lỗi', async () => {
  const trang = await trinhDuyet.newPage();
  await trang.goto(`${may.base}/pages/auth/02_dang-nhap-sso-microsoft365.html`);
  await trang.fill('#email', SV_A.email);
  await trang.fill('#password', 'Sai@12345');
  await trang.click('#btn-submit');
  await trang.getByText('Email hoặc mật khẩu không đúng').waitFor({ timeout: 10000 });
  assert.match(trang.url(), /02_dang-nhap-sso-microsoft365\.html/);
});
