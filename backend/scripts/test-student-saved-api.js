// Kiểm thử API kho tài nguyên đã lưu (SV-12): /api/student-saved-resources và GET /api/student-resources/:id (SV-03).
// Điều kiện: seed.sql, seed_auth.sql; máy chủ đang chạy với AUTH_MODE=session. Chạy: cd backend && npm run test:student-saved
// Ca 401/403 chỉ kiểm khi máy chủ và script cùng đặt AUTH_MODE=session.
// Script tạo tài nguyên tạm 9345–9348 (tiêu đề có từ khóa riêng) rồi tự xóa cùng các dòng saved_resource của chúng.
import { supabase } from '../src/db.js';
import { config } from '../src/config.js';

const BASE = (process.env.BASE_URL || `http://localhost:${config.port}`) + '/api';
const URL_ = `${BASE}/student-saved-resources`;
const MARK = '[TEST-AUTO]';
const KEY = 'zqkhodaluu';
const MK = 'MatKhau@123';
const IDS = [9345, 9346, 9347, 9348];
let dat = 0;
let truot = 0;

function kiem(ten, dieuKien, chiTiet) {
  if (dieuKien) { dat++; console.log(`  ĐẠT   ${ten}`); }
  else { truot++; console.log(`  TRƯỢT ${ten}${chiTiet !== undefined ? ` → ${JSON.stringify(chiTiet).slice(0, 300)}` : ''}`); }
}
const la = (r, status, code) => r.status === status && (!code || r.data?.code === code);
function ok({ data, error }) {
  if (error) throw error;
  return data;
}
async function goi(url, cookie, method = 'GET', body) {
  const res = await fetch(url, {
    method,
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
async function dangNhap(accountId, portal = 'uit') {
  const { email } = ok(await supabase.from('account').select('email').eq('account_id', accountId).single());
  const res = await fetch(`${BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: MK, portal }) });
  if (res.status !== 200) throw new Error(`Không đăng nhập được tài khoản ${accountId} (đã chạy seed_auth.sql?)`);
  return res.headers.get('set-cookie').split(';')[0];
}
async function donDuLieu() {
  const cu = ok(await supabase.from('academic_resource').select('resource_id, title').in('resource_id', IDS));
  if (cu.some((t) => !t.title.startsWith(MARK))) throw new Error('Tài nguyên 9345–9348 không phải dữ liệu của script này, dừng lại.');
  ok(await supabase.from('saved_resource').delete().in('resource_id', IDS));
  ok(await supabase.from('academic_resource').delete().in('resource_id', IDS).like('title', `${MARK}%`));
}
const tim = (cookie, query) => goi(`${URL_}?${new URLSearchParams({ q: KEY, ...query })}`, cookie);
const ids = (r) => (r.data.items ?? []).map((i) => i.resourceId);

async function chay() {
  console.log(`Máy chủ: ${BASE}   AUTH_MODE (máy chạy test): ${config.authMode}\n`);
  await donDuLieu();
  const goc = { created_by_account_id: 9101, status: 'Published', field_id: 1, faculty_id: 1, published_at: new Date().toISOString() };
  ok(await supabase.from('academic_resource').insert([
    { ...goc, resource_id: 9345, type: 'Product', title: `${MARK} ${KEY} sản phẩm`, page_count: 3 },
    { ...goc, resource_id: 9346, type: 'Paper', title: `${MARK} ${KEY} bài báo`, page_count: 12 },
    { ...goc, resource_id: 9347, type: 'Thesis', title: `${MARK} ${KEY} luận văn` },
    { ...goc, resource_id: 9348, type: 'Paper', title: `${MARK} ${KEY} nháp`, status: 'Draft', published_at: null },
  ]));

  try {
    const sv = await dangNhap(9101);
    const sv2 = await dangNhap(9102);

    if (config.authMode === 'session') {
      console.log('Truy cập');
      const dn = await dangNhap(9501, 'business');
      const admin = await dangNhap(9001); // Admin dùng cổng UIT
      for (const [ten, url, method, body] of [
        ['xem kho', URL_, 'GET'], ['lưu', `${URL_}/9345`, 'PUT'], ['đánh dấu đọc sau', `${URL_}/9345`, 'PATCH', { isReadLater: true }],
        ['bỏ lưu', URL_, 'DELETE', { resourceIds: [9345] }], ['chi tiết tài liệu', `${BASE}/student-resources/9345`, 'GET'],
      ]) {
        kiem(`${ten}: không đăng nhập → 401`, la(await goi(url, null, method, body), 401));
        kiem(`${ten}: doanh nghiệp → 403`, la(await goi(url, dn, method, body), 403));
      }
      kiem('xem kho: Admin → 403', la(await goi(URL_, admin), 403));
    } else console.log('(bỏ qua 401/403: máy chạy test không ở AUTH_MODE=session)');

    console.log('Chi tiết tài liệu và lưu (SV-03)');
    const ct = (id, c = sv) => goi(`${BASE}/student-resources/${id}`, c);
    const truoc = await ct(9345);
    kiem('chi tiết → 200, chưa lưu, không lộ đường dẫn tệp', la(truoc, 200) && truoc.data.saved === false && truoc.data.hasFile === false
      && truoc.data.faculty?.name && !JSON.stringify(truoc.data).includes('file_url'), truoc.data);
    kiem('chi tiết bản nháp → 404', la(await ct(9348), 404, 'RESOURCE_NOT_FOUND'));
    kiem('chi tiết mã chữ → 400', la(await ct('abc'), 400, 'INVALID_INPUT'));
    for (const id of [9345, 9346, 9347]) kiem(`lưu ${id} → 200`, la(await goi(`${URL_}/${id}`, sv, 'PUT'), 200));
    kiem('chi tiết sau khi lưu: saved = true', (await ct(9345)).data.saved === true);
    kiem('SV khác không thấy là đã lưu', (await ct(9345, sv2)).data.saved === false);
    kiem('lưu bản nháp → 404', la(await goi(`${URL_}/9348`, sv, 'PUT'), 404, 'RESOURCE_NOT_FOUND'));
    kiem('lưu mã không có → 404', la(await goi(`${URL_}/2147483647`, sv, 'PUT'), 404, 'RESOURCE_NOT_FOUND'));

    console.log('Đọc sau');
    const sau = (id, v, c = sv) => goi(`${URL_}/${id}`, c, 'PATCH', { isReadLater: v });
    kiem('bật Đọc sau → 200', la(await sau(9346, true), 200));
    ok(await supabase.from('saved_resource').update({ saved_at: '2026-01-02T03:04:05Z' }).eq('account_id', 9101).eq('resource_id', 9346));
    const luuLai = await goi(`${URL_}/9346`, sv, 'PUT');
    const muc = (await tim(sv, { readLater: '1' })).data.items?.[0];
    kiem('lưu lại lần nữa → 200, giữ ngày lưu và "Đọc sau"', la(luuLai, 200) && muc?.resourceId === 9346 && new Date(muc.savedAt).toISOString() === '2026-01-02T03:04:05.000Z', muc);
    kiem('SV khác bật trên mục của mình chưa lưu → 404 NOT_SAVED', la(await sau(9346, false, sv2), 404, 'NOT_SAVED'));
    kiem('giá trị không phải boolean → 400', la(await sau(9346, 'true'), 400, 'INVALID_INPUT'));

    console.log('Tìm, lọc, sắp xếp');
    kiem('đủ 3 tài liệu đã lưu', ids(await tim(sv)).sort().join() === '9345,9346,9347');
    kiem('kho của SV khác trống với từ khóa này', ids(await tim(sv2)).length === 0);
    kiem('lọc Bài báo + Luận văn', ids(await tim(sv, { type: 'Paper,Thesis' })).sort().join() === '9346,9347');
    kiem('tìm không dấu', ids(await tim(sv, { q: `${KEY} luan van` })).join() === '9347');
    kiem('sắp xếp số trang, thiếu số trang xuống cuối', ids(await tim(sv, { sort: 'pages' })).join() === '9346,9345,9347');
    kiem('lĩnh vực không có → rỗng', ids(await tim(sv, { field: '2147483647' })).length === 0);
    const tr = await tim(sv, { pageSize: '2', page: '99' });
    kiem('trang vượt quá → trang cuối', tr.data.page === 2 && ids(tr).length === 1, tr.data);
    ok(await supabase.from('academic_resource').update({ status: 'Hidden' }).eq('resource_id', 9347));
    kiem('tài nguyên bị ẩn sau khi lưu → không hiện trong kho', ids(await tim(sv)).sort().join() === '9345,9346');
    ok(await supabase.from('academic_resource').update({ status: 'Published' }).eq('resource_id', 9347));
    for (const [ten, q] of [['loại lạ', { type: 'Video' }], ['lĩnh vực chữ', { field: 'a' }], ['sắp xếp lạ', { sort: 'trl' }],
      ['trang 0', { page: '0' }], ['pageSize 25', { pageSize: '25' }], ['từ khóa 101 ký tự', { q: 'a'.repeat(101) }]]) {
      kiem(`${ten} → 400`, la(await tim(sv, q), 400, 'INVALID_INPUT'));
    }

    console.log('Bỏ lưu');
    const bo = (resourceIds, c = sv) => goi(URL_, c, 'DELETE', { resourceIds });
    kiem('SV khác bỏ lưu không đụng kho của mình', (await bo([9345, 9346], sv2)).data.removed === 0 && ids(await tim(sv)).length === 3);
    for (const [ten, v] of [['rỗng', []], ['không phải mảng', 9345], ['mã là chuỗi', ['9345']], ['mã 0', [0]], ['201 mã', Array(201).fill(9345)]]) {
      kiem(`danh sách ${ten} → 400`, la(await bo(v), 400, 'INVALID_INPUT'));
    }
    kiem('bỏ lưu nhiều mục', (await bo([9345, 9346])).data.removed === 2 && ids(await tim(sv)).join() === '9347');
    kiem('bỏ lưu lần hai → 200, removed = 0', (await bo([9345])).data.removed === 0);
    kiem('chi tiết sau khi bỏ lưu: saved = false', (await ct(9345)).data.saved === false);
  } finally {
    await donDuLieu();
  }
  console.log(`\nKết quả: ${dat} đạt, ${truot} trượt`);
  process.exit(truot ? 1 : 0);
}

chay().catch(async (e) => {
  console.error(e);
  await donDuLieu().catch(() => {});
  process.exit(1);
});
