// Kiểm thử Cài đặt tài khoản (/api/account/*) cho SV và DN: thông tin, công tắc thông báo, đổi mật khẩu.
// Điều kiện: máy chủ chạy AUTH_MODE=session và DANG_NHAP_CHO_MS=800 (rút ngắn thời gian chờ sau khi nhập sai); đã chạy migrations/023 (ca cuối).
// Chạy: cd backend && npm run test:tai-khoan        (BASE_URL mặc định http://localhost:3000)
// Dùng SV 9102 (công tắc thông báo), DN 9511 (đổi mật khẩu rồi đặt lại MatKhau@123), DN 9501 + Admin 9001 (thông báo tôn trọng công tắc). Dọn dữ liệu "[TEST TK]" khi xong.
import { config } from '../src/config.js';
import { supabase } from '../src/db.js';

const BASE = process.env.BASE_URL || `http://localhost:${config.port}`;
const MK = 'MatKhau@123', MK2 = 'MatKhau@456!';
let dat = 0, truot = 0;
const kiem = (ten, dk, ct) => {
  if (dk) { dat++; console.log(`  ĐẠT   ${ten}`); } else { truot++; console.log(`  TRƯỢT ${ten}${ct !== undefined ? ` → ${JSON.stringify(ct).slice(0, 300)}` : ''}`); }
};
async function goi(method, duong, { body, cookie } = {}) {
  const res = await fetch(BASE + duong, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json().catch(() => ({})), cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}
const vao = async (email, portal, mk = MK) => goi('POST', '/api/auth/login', { body: { email, password: mk, portal } });
const ok = ({ data, error }) => { if (error) throw error; return data; };
const cho = (ms) => new Promise((r) => setTimeout(r, ms));
const DN = 'test.dn9511@rd-partner.example';

async function chay() {
  console.log(`Máy chủ: ${BASE}\n`);
  const sv = (await vao('23529102@gm.uit.edu.vn', 'uit')).cookie;
  const dn = (await vao(DN, 'business')).cookie;
  const ad = (await vao('admin.uitconnect@uit.edu.vn', 'uit')).cookie;
  const goc = ok(await supabase.from('notification_setting').select('category,is_enabled').in('account_id', [9102, 9501]));
  const gocTheoTk = ok(await supabase.from('notification_setting').select('account_id,category,is_enabled').in('account_id', [9102, 9501]));
  void goc;
  try {
    console.log('1. Phân quyền và thông tin');
    kiem('Chưa đăng nhập → 401', (await goi('GET', '/api/account/settings')).status === 401 && (await goi('POST', '/api/account/password', { body: {} })).status === 401);
    kiem('Admin → 403', (await goi('GET', '/api/account/settings', { cookie: ad })).status === 403);
    let r = await goi('GET', '/api/account/settings', { cookie: sv });
    kiem('SV: email đúng, có đủ 4 loại thông báo, không lộ mật khẩu', r.status === 200 && r.data.email === '23529102@gm.uit.edu.vn' && Object.keys(r.data.notifications).sort().join() === 'Connection,Review,System,Team' && !JSON.stringify(r.data).includes('hash'), r.data);
    r = await goi('GET', '/api/account/settings', { cookie: dn });
    kiem('DN: có 3 loại (không có Team)', r.status === 200 && Object.keys(r.data.notifications).sort().join() === 'Connection,Review,System', r.data);

    console.log('\n2. Công tắc thông báo');
    const dat1 = (cookie, body) => goi('PUT', '/api/account/notifications', { cookie, body });
    kiem('Loại sai → 400', (await dat1(sv, { category: 'X', enabled: false })).status === 400);
    kiem('enabled không phải boolean → 400', (await dat1(sv, { category: 'Team', enabled: 'false' })).status === 400);
    kiem('DN bật / tắt loại Team → 400', (await dat1(dn, { category: 'Team', enabled: false })).status === 400);
    r = await dat1(sv, { category: 'Team', enabled: false });
    kiem('Tắt Team → 200', r.status === 200 && r.data.enabled === false, r.data);
    kiem('Đọc lại: Team tắt, loại khác vẫn bật', (await goi('GET', '/api/account/settings', { cookie: sv })).data.notifications.Team === false && (await goi('GET', '/api/account/settings', { cookie: sv })).data.notifications.Connection === true);
    kiem('Tắt lần hai không lỗi (ghi đè)', (await dat1(sv, { category: 'Team', enabled: false })).status === 200);
    await dat1(sv, { category: 'Team', enabled: true });
    kiem('Bật lại → đọc lại true', (await goi('GET', '/api/account/settings', { cookie: sv })).data.notifications.Team === true);

    console.log('\n3. Đổi mật khẩu');
    const doi = (cookie, body) => goi('POST', '/api/account/password', { cookie, body });
    kiem('Thiếu mật khẩu hiện tại → 400', (await doi(dn, { newPassword: MK2 })).status === 400);
    kiem('Mật khẩu mới yếu → 400 WEAK_PASSWORD', (await doi(dn, { currentPassword: MK, newPassword: 'abc12345' })).data.code === 'WEAK_PASSWORD');
    kiem('Mật khẩu mới trùng mật khẩu cũ → 400 SAME_PASSWORD', (await doi(dn, { currentPassword: MK, newPassword: MK })).data.code === 'SAME_PASSWORD');
    r = await doi(dn, { currentPassword: 'SaiMatKhau@1', newPassword: MK2 });
    kiem('Sai mật khẩu hiện tại → 400 (không phải 401)', r.status === 400 && r.data.code === 'WRONG_CURRENT_PASSWORD', r.data);
    kiem('Thử lại ngay → 429 chờ', (await doi(dn, { currentPassword: MK, newPassword: MK2 })).status === 429);
    await cho(1200);
    const khac = (await vao(DN, 'business')).cookie; // phiên thứ hai (thiết bị khác)
    r = await doi(dn, { currentPassword: MK, newPassword: MK2 });
    kiem('Đổi đúng → 200', r.status === 200, r.data);
    kiem('Phiên đang dùng vẫn còn, phiên thiết bị khác bị đăng xuất', (await goi('GET', '/api/auth/me', { cookie: dn })).status === 200 && (await goi('GET', '/api/auth/me', { cookie: khac })).status === 401);
    const cuVao = (await vao(DN, 'business', MK)).status;
    await cho(1200);
    kiem('Mật khẩu cũ không đăng nhập được, mật khẩu mới được', cuVao === 401 && (await vao(DN, 'business', MK2)).status === 200, cuVao);
    await cho(1200);
    r = await doi(dn, { currentPassword: MK2, newPassword: MK });
    kiem('Đặt lại mật khẩu gốc → 200 và đăng nhập được', r.status === 200 && (await vao(DN, 'business', MK)).status === 200, r.data);

    console.log('\n4. Thông báo của Admin tôn trọng công tắc (cần migration 023)');
    const bai = ok(await supabase.from('business_problem').insert([1, 2].map((i) => ({ business_id: 9501, title: `[TEST TK] Bài ${i}`, problem_type: 'Open_Call', status: 'Pending_Approval' }))).select('problem_id'));
    const dn1 = (await vao('test.dn@vtech-global.example', 'business')).cookie;
    await dat1(dn1, { category: 'Review', enabled: false });
    await goi('POST', `/api/admin/problems/${bai[0].problem_id}/decision`, { cookie: ad, body: { decision: 'Approved' } });
    let tb = ok(await supabase.from('notification').select('notification_id').eq('account_id', 9501).like('content', '[TEST TK]%'));
    kiem('Tắt "Duyệt & xác minh" → Admin duyệt không tạo thông báo', tb.length === 0, tb.length);
    await dat1(dn1, { category: 'Review', enabled: true });
    await goi('POST', `/api/admin/problems/${bai[1].problem_id}/decision`, { cookie: ad, body: { decision: 'Approved' } });
    tb = ok(await supabase.from('notification').select('notification_id').eq('account_id', 9501).like('content', '[TEST TK]%'));
    kiem('Bật lại → thông báo được tạo', tb.length === 1, tb.length);
  } finally {
    const ids = ok(await supabase.from('business_problem').select('problem_id').like('title', '[TEST TK]%')).map((p) => p.problem_id);
    if (ids.length) {
      ok(await supabase.from('moderation_log').delete().eq('target_table', 'business_problem').in('target_id', ids));
      ok(await supabase.from('business_problem').delete().in('problem_id', ids));
    }
    ok(await supabase.from('notification').delete().eq('account_id', 9501).like('content', '[TEST TK]%'));
    ok(await supabase.from('notification_setting').delete().in('account_id', [9102, 9501]));
    if (gocTheoTk.length) ok(await supabase.from('notification_setting').insert(gocTheoTk));
  }
  console.log(`\nKết quả: ${dat} đạt, ${truot} trượt`);
  process.exit(truot ? 1 : 0);
}
chay().catch((e) => { console.error(e); process.exit(1); });
