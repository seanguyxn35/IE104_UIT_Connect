// Kiểm thử API kho tài nguyên (SV-02): GET /api/student-resources.
// Điều kiện: seed.sql, seed_auth.sql; máy chủ đang chạy. Chạy: cd backend && npm run test:student-resources
// Ca 401/403 chỉ kiểm khi máy chủ và script cùng đặt AUTH_MODE=session.
// Script tạo tài nguyên tạm 9340–9344 (tiêu đề có từ khóa riêng) rồi tự xóa.
import { supabase } from '../src/db.js';
import { config } from '../src/config.js';

const BASE = (process.env.BASE_URL || `http://localhost:${config.port}`) + '/api';
const URL_ = `${BASE}/student-resources`;
const MARK = '[TEST-AUTO]';
const KEY = 'zqkhotainguyen';
const MK = 'MatKhau@123';
const IDS = [9340, 9341, 9342, 9343, 9344];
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
async function goi(url, cookie) {
  const res = await fetch(url, { headers: cookie ? { Cookie: cookie } : {} });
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
  if (cu.some((t) => !t.title.startsWith(MARK))) throw new Error('Tài nguyên 9340–9344 không phải dữ liệu của script này, dừng lại.');
  ok(await supabase.from('academic_resource').delete().in('resource_id', IDS).like('title', `${MARK}%`));
}
const tim = (cookie, query) => goi(`${URL_}?${new URLSearchParams({ q: KEY, pageSize: '24', ...query })}`, cookie);
const ids = (r) => (r.data.items ?? []).map((i) => i.resourceId);

async function chay() {
  console.log(`Máy chủ: ${BASE}   AUTH_MODE (máy chạy test): ${config.authMode}\n`);
  await donDuLieu();
  const goc = { created_by_account_id: 9101, status: 'Published', field_id: 1, faculty_id: 1 };
  const luc = (n) => new Date(Date.now() - n * 1000).toISOString();
  ok(await supabase.from('academic_resource').insert([
    { ...goc, resource_id: 9340, type: 'Product', title: `${MARK} Sản phẩm ${KEY} một`, trl_level: 6, keywords: 'PyTorch, ZqCongNghe', published_at: luc(1) },
    { ...goc, resource_id: 9341, type: 'Paper', title: `${MARK} Bài báo ${KEY} hai`, trl_level: 9, keywords: 'ZqCongNghe', published_at: luc(2) },
    { ...goc, resource_id: 9342, type: 'Paper', title: `${MARK} Bài báo ${KEY} ba`, keywords: null, published_at: luc(3) },
    { ...goc, resource_id: 9343, type: 'Paper', title: `${MARK} Bài báo ${KEY} nháp`, status: 'Draft' },
    { ...goc, resource_id: 9344, type: 'Paper', title: `${MARK} Bài báo ${KEY} chờ duyệt`, status: 'Pending_Review' },
  ]));

  try {
    const sv = await dangNhap(9101);
    const dn = await dangNhap(9501, 'business').catch(() => null);

    console.log('Truy cập');
    if (config.authMode === 'session') {
      kiem('không đăng nhập → 401', la(await goi(URL_), 401));
      if (dn) kiem('tài khoản doanh nghiệp → 403', la(await goi(URL_, dn), 403));
    } else console.log('  (bỏ qua 401/403: máy chạy test không ở AUTH_MODE=session)');

    console.log('Tìm và lọc');
    const all = await tim(sv);
    kiem('chỉ trả bài Published (không có nháp, chờ duyệt)', la(all, 200) && ids(all).join() === '9340,9341,9342', ids(all));
    kiem('không lộ đường dẫn tệp', !JSON.stringify(all.data.items).includes('file_url') && !('fileUrl' in (all.data.items[0] ?? {})));
    kiem('lọc loại Product', ids(await tim(sv, { type: 'Product' })).join() === '9340');
    kiem('lọc nhiều loại (HOẶC)', ids(await tim(sv, { type: 'Product,Paper' })).length === 3);
    kiem('lọc từ khóa công nghệ, không phân biệt hoa thường', ids(await tim(sv, { keywords: 'zqcongnghe' })).join() === '9340,9341');
    kiem('hai từ khóa phải cùng có (VÀ)', ids(await tim(sv, { keywords: 'zqcongnghe,pytorch' })).join() === '9340');
    kiem('lọc TRL 7–9 loại bài chưa có TRL', ids(await tim(sv, { trlMin: '7', trlMax: '9' })).join() === '9341');
    kiem('sắp xếp theo TRL, bài thiếu TRL xuống cuối', ids(await tim(sv, { sort: 'trl' })).join() === '9341,9340,9342');
    kiem('lọc khoa không có bài → rỗng', ids(await tim(sv, { faculty: '2147483647' })).length === 0);
    const trang = await tim(sv, { pageSize: '2', page: '99' });
    kiem('trang vượt quá → trả trang cuối', trang.data.page === 2 && ids(trang).length === 1, trang.data);
    kiem('số đếm theo loại có trong câu trả lời', Array.isArray(all.data.types) && all.data.types.find((t) => t.type === 'Paper')?.count === 2);

    console.log('Tải PDF gốc (SV-03)');
    const pdfPath = `9340/${'0'.repeat(8)}-0000-0000-0000-${'0'.repeat(12)}.pdf`;
    ok(await supabase.storage.from('papers').upload(pdfPath, Buffer.from('%PDF-1.4 test'), { contentType: 'application/pdf', upsert: true }));
    ok(await supabase.from('academic_resource').update({ file_url: pdfPath }).eq('resource_id', 9340));
    const f = (id, c) => goi(`${URL_}/${id}/file`, c);
    const co = await f(9340, sv);
    kiem('Published có tệp → 200 kèm url ký', la(co, 200) && /^https?:\/\//.test(co.data.url ?? ''), co.data);
    kiem('Published chưa có tệp → 404 FILE_NOT_FOUND', la(await f(9341, sv), 404, 'FILE_NOT_FOUND'));
    kiem('bản nháp → 404 RESOURCE_NOT_FOUND', la(await f(9343, sv), 404, 'RESOURCE_NOT_FOUND'));
    kiem('mã không có → 404', la(await f(2147483647, sv), 404, 'RESOURCE_NOT_FOUND'));
    kiem('mã chữ → 400', la(await f('abc', sv), 400, 'INVALID_INPUT'));
    if (config.authMode === 'session') {
      kiem('tải tệp không đăng nhập → 401', la(await f(9340), 401));
      if (dn) kiem('tải tệp bằng tài khoản doanh nghiệp → 403', la(await f(9340, dn), 403));
    }
    await supabase.storage.from('papers').remove([pdfPath]);

    console.log('Đầu vào sai → 400');
    for (const [ten, query] of [
      ['loại không có', { type: 'Video' }], ['mã khoa 0', { faculty: '0' }], ['mã lĩnh vực chữ', { field: 'abc' }],
      ['TRL 0', { trlMin: '0' }], ['TRL 10', { trlMax: '10' }], ['TRL min > max', { trlMin: '8', trlMax: '4' }],
      ['sắp xếp lạ', { sort: 'random' }], ['trang 0', { page: '0' }], ['pageSize 25', { pageSize: '25' }],
      ['từ khóa tìm 101 ký tự', { q: 'a'.repeat(101) }], ['từ khóa công nghệ 51 ký tự', { keywords: 'x'.repeat(51) }],
    ]) kiem(`${ten} → 400`, la(await tim(sv, query), 400, 'INVALID_INPUT'));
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
