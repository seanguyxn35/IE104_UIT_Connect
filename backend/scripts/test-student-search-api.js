// Kiểm thử API tìm gộp ở trang chủ SV (SV-01): GET /api/student-search và /options.
// Điều kiện: seed.sql, seed_auth.sql; máy chủ đang chạy. Chạy: cd backend && npm run test:student-search
// Ca 401 / 403 chỉ kiểm khi máy chủ và script cùng đặt AUTH_MODE=session.
// Script tạo hai tài nguyên tạm 9453 (Published) và 9454 (Draft), tiêu đề có từ khóa riêng, rồi tự xóa.
import { supabase } from '../src/db.js';
import { config } from '../src/config.js';

const BASE = (process.env.BASE_URL || `http://localhost:${config.port}`) + '/api';
const URL_ = `${BASE}/student-search`;
const MARK = '[TEST-AUTO]';
const KEY = 'zqtimkiemgop'; // từ khóa riêng có trong cả hai tài nguyên tạm
const MK = 'MatKhau@123';
const IDS = [9453, 9454];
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

async function dangNhap(email, portal = 'uit') {
  const res = await fetch(`${BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: MK, portal }) });
  if (res.status !== 200) throw new Error(`Không đăng nhập được ${email} (đã chạy seed_auth.sql?)`);
  return res.headers.get('set-cookie').split(';')[0];
}

async function donDuLieu() {
  const cu = ok(await supabase.from('academic_resource').select('resource_id, title').in('resource_id', IDS));
  if (cu.some((t) => !t.title.startsWith(MARK))) throw new Error('Tài nguyên 9453–9454 không phải dữ liệu của script này, dừng lại.');
  ok(await supabase.from('academic_resource').delete().in('resource_id', IDS).like('title', `${MARK}%`));
}

const tim = (cookie, query) => goi(`${URL_}?${new URLSearchParams(query)}`, cookie);
const resIds = (r) => (r.data.groups?.resources?.items ?? []).map((i) => i.resourceId);

async function chay() {
  console.log(`Máy chủ: ${BASE}   AUTH_MODE (máy chủ test): ${config.authMode}\n`);
  await donDuLieu();
  const sv = ok(await supabase.from('account').select('email').eq('account_id', 9102).single()).email;
  const gv = ok(await supabase.from('account').select('email').eq('role', 'Lecturer').eq('email', 'test.gv@uit.edu.vn').maybeSingle())?.email;
  const [khoa] = ok(await supabase.from('faculty').select('faculty_id').order('faculty_id').limit(2));
  const khoaKhac = ok(await supabase.from('faculty').select('faculty_id').neq('faculty_id', khoa.faculty_id).limit(1))[0];

  ok(await supabase.from('academic_resource').insert([
    { resource_id: 9453, created_by_account_id: 9102, type: 'Paper', title: `${MARK} Nghiên cứu ${KEY} thị giác`, status: 'Published', faculty_id: khoa.faculty_id, published_at: new Date().toISOString() },
    { resource_id: 9454, created_by_account_id: 9102, type: 'Paper', title: `${MARK} Bản nháp ${KEY}`, status: 'Draft', faculty_id: khoa.faculty_id },
  ]));

  try {
    const cookie = await dangNhap(sv);

    console.log('Ca dương');
    const a = await tim(cookie, { q: KEY });
    kiem('200 và đủ 4 nhóm kết quả', la(a, 200) && ['resources', 'topics', 'lecturers', 'businesses'].every((k) => a.data.groups?.[k]), a);
    kiem('chỉ tài nguyên Published xuất hiện, bản Draft thì không', resIds(a).includes(9453) && !resIds(a).includes(9454), resIds(a));
    kiem('total bằng tổng các nhóm', a.data.total === Object.values(a.data.groups).reduce((s, g) => s + g.total, 0), a.data.total);
    kiem('không phân biệt hoa thường', resIds(await tim(cookie, { q: KEY.toUpperCase() })).includes(9453));
    kiem('không phân biệt dấu tiếng Việt', resIds(await tim(cookie, { q: `${KEY} thi giac` })).includes(9453));
    kiem('mọi từ phải xuất hiện (thêm từ lạ thì không còn)', resIds(await tim(cookie, { q: `${KEY} khongcotukhoanay` })).length === 0);
    kiem('lọc đúng khoa vẫn thấy', resIds(await tim(cookie, { q: KEY, faculty: String(khoa.faculty_id) })).includes(9453));
    if (khoaKhac) kiem('lọc khoa khác thì không thấy', !resIds(await tim(cookie, { q: KEY, faculty: String(khoaKhac.faculty_id) })).includes(9453));
    const lim = await tim(cookie, { q: 'ai', limit: '1' });
    kiem('limit=1 thì mỗi nhóm tối đa 1 kết quả', la(lim, 200) && Object.values(lim.data.groups).every((g) => g.items.length <= 1), lim.data.total);
    const none = await tim(cookie, { q: 'zzkhongtontaiabc' });
    kiem('không khớp thì total = 0', la(none, 200) && none.data.total === 0, none.data.total);
    const opt = await goi(`${URL_}/options`, cookie);
    kiem('options trả khoa và lĩnh vực', la(opt, 200) && opt.data.faculties?.length > 0 && Array.isArray(opt.data.fields), opt.status);

    console.log('Ca âm: dữ liệu vào');
    kiem('thiếu q → 400', la(await tim(cookie, {}), 400, 'INVALID_INPUT'));
    kiem('q 1 ký tự → 400', la(await tim(cookie, { q: 'a' }), 400, 'INVALID_INPUT'));
    kiem('q toàn khoảng trắng → 400', la(await tim(cookie, { q: '   ' }), 400, 'INVALID_INPUT'));
    kiem('q 101 ký tự → 400', la(await tim(cookie, { q: 'a'.repeat(101) }), 400, 'INVALID_INPUT'));
    kiem('khoa không phải số → 400', la(await tim(cookie, { q: KEY, faculty: 'abc' }), 400, 'INVALID_INPUT'));
    kiem('lĩnh vực = 0 → 400', la(await tim(cookie, { q: KEY, field: '0' }), 400, 'INVALID_INPUT'));
    kiem('limit = 0 → 400', la(await tim(cookie, { q: KEY, limit: '0' }), 400, 'INVALID_INPUT'));
    kiem('limit = 11 → 400', la(await tim(cookie, { q: KEY, limit: '11' }), 400, 'INVALID_INPUT'));
    kiem('q lặp hai lần (mảng) → 400', la(await goi(`${URL_}?q=ab&q=cd`, cookie), 400, 'INVALID_INPUT'));

    console.log('Ca âm: phiên và vai trò (cần AUTH_MODE=session)');
    if (config.authMode === 'session') {
      kiem('không đăng nhập → 401', la(await tim(null, { q: KEY }), 401));
      kiem('options không đăng nhập → 401', la(await goi(`${URL_}/options`, null), 401));
      if (gv) kiem('giảng viên → 403', la(await tim(await dangNhap(gv), { q: KEY }), 403));
    } else {
      console.log('  (bỏ qua: máy chủ chạy AUTH_MODE=test)');
    }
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
