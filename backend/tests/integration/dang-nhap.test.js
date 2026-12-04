// Integration: POST /api/auth/login, GET /api/auth/me và phân quyền theo vai trò, qua máy chủ thật + CSDL test.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { batMayChu, goi, dangNhap, supabase, ok, MK, SV_A, SV_B } from '../helpers.js';

let may;
before(async () => { may = await batMayChu(3901); });
after(() => may?.tat());

test('TC-11 đăng nhập đúng: 200, cookie HttpOnly, không trả mật khẩu; phiên dùng được và được lưu bản băm', async () => {
  const r = await goi(may.base, 'POST', '/api/auth/login', { body: { email: SV_A.email, password: MK, portal: 'uit' } });
  assert.equal(r.status, 200);
  assert.deepEqual({ id: r.data.user.accountId, role: r.data.user.role }, { id: SV_A.id, role: 'Student' });
  assert.ok(!JSON.stringify(r.data).match(/password|scrypt/i));
  const cookie = r.headers.get('set-cookie');
  assert.match(cookie, /^uitc_session=[^;]+;.*HttpOnly/i);

  const token = cookie.split(';')[0].split('=')[1];
  const phien = ok(await supabase.from('login_session').select('token_hash').eq('account_id', SV_A.id));
  assert.ok(phien.length > 0 && phien.every((p) => p.token_hash !== token)); // chỉ lưu bản băm

  const me = await goi(may.base, 'GET', '/api/auth/me', { cookie: cookie.split(';')[0] });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, SV_A.email);
});

test('TC-12 sai mật khẩu và email không tồn tại trả cùng 401, cùng thông báo (không lộ email nào có tài khoản)', async () => {
  const sai = await goi(may.base, 'POST', '/api/auth/login', { body: { email: SV_A.email, password: 'Sai@12345', portal: 'uit' } });
  const khongCo = await goi(may.base, 'POST', '/api/auth/login', { body: { email: '23599999@gm.uit.edu.vn', password: MK, portal: 'uit' } });
  assert.equal(sai.status, 401);
  assert.equal(sai.data.code, 'INVALID_CREDENTIALS');
  assert.deepEqual(khongCo.data, sai.data);
  assert.equal(sai.headers.get('set-cookie'), null);
});

test('TC-13 bảng quyết định trạng thái tài khoản: chưa xác thực email → 403 EMAIL_NOT_VERIFIED, bị khóa → 403 ACCOUNT_DISABLED', async () => {
  const chuaXacThuc = await goi(may.base, 'POST', '/api/auth/login', { body: { email: '23529103@gm.uit.edu.vn', password: MK, portal: 'uit' } });
  const biKhoa = await goi(may.base, 'POST', '/api/auth/login', { body: { email: '23529104@gm.uit.edu.vn', password: MK, portal: 'uit' } });
  assert.deepEqual([chuaXacThuc.status, chuaXacThuc.data.code], [403, 'EMAIL_NOT_VERIFIED']);
  assert.deepEqual([biKhoa.status, biKhoa.data.code], [403, 'ACCOUNT_DISABLED']);
});

test('TC-14 phân quyền: chưa đăng nhập gọi API SV → 401; DN gọi API SV → 403', async () => {
  const khach = await goi(may.base, 'GET', '/api/advisor-requests');
  assert.equal(khach.status, 401);
  const dn = await dangNhap(may.base, 'test.dn@vtech-global.example', MK, 'business');
  const r = await goi(may.base, 'GET', '/api/advisor-requests', { cookie: dn });
  assert.equal(r.status, 403);
});

test('TC-15 chuyển trạng thái: sai 5 lần liên tiếp → lần 6 bị khóa 429 dù nhập đúng mật khẩu', async () => {
  for (let i = 1; i <= 5; i++) {
    const r = await goi(may.base, 'POST', '/api/auth/login', { body: { email: SV_B.email, password: `Sai@${i}2345`, portal: 'uit' } });
    assert.equal(r.status, 401, `lần sai thứ ${i}`);
  }
  const r = await goi(may.base, 'POST', '/api/auth/login', { body: { email: SV_B.email, password: MK, portal: 'uit' } });
  assert.deepEqual([r.status, r.data.code], [429, 'TOO_MANY_ATTEMPTS']);
});
