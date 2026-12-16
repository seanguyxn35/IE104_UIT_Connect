// Kiểm thử API Hộp thư kết nối của doanh nghiệp (DN-08): /api/business-inbox.
// Điều kiện: seed_dn.sql, seed_sv_rd.sql, seed_auth.sql, migration 026 và 027; máy chủ chạy AUTH_MODE=session (ca 401).
// Chạy: cd backend && npm run test:dn-hop-thu
// Tạo proposal tạm 9990 (DN 9501) và 9991 (DN 9511), tự xóa ở cuối. Không đụng proposal mẫu.
import { supabase } from '../src/db.js';
import { config } from '../src/config.js';

const BASE = (process.env.BASE_URL || `http://localhost:${config.port}`) + '/api';
const IDS = [9990, 9991];
const MARK = '[TEST-AUTO] DN08';
let dat = 0;
let truot = 0;

function kiem(ten, dieuKien, chiTiet) {
  if (dieuKien) { dat++; console.log(`  ĐẠT   ${ten}`); }
  else { truot++; console.log(`  TRƯỢT ${ten} → ${JSON.stringify(chiTiet)?.slice(0, 300)}`); }
}
function ok({ data, error }) {
  if (error) throw error;
  return data;
}
async function goi(duong, cookie, method = 'GET', json) {
  const res = await fetch(BASE + duong, {
    method,
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(json ? { 'Content-Type': 'application/json' } : {}) },
    body: json ? JSON.stringify(json) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => ({})), res };
}
async function dangNhap(accountId, portal) {
  const { email } = ok(await supabase.from('account').select('email').eq('account_id', accountId).single());
  const r = await goi('/auth/login', null, 'POST', { email, password: 'MatKhau@123', portal });
  if (r.status !== 200) throw new Error(`Không đăng nhập được tài khoản ${accountId}: ${r.status}`);
  return r.res.headers.get('set-cookie').split(';')[0];
}
async function don() {
  ok(await supabase.from('connection_request').delete().in('request_id', IDS).like('title', `${MARK}%`));
}

async function chay() {
  await don();
  const baiKhac = ok(await supabase.from('business_problem').select('problem_id').eq('business_id', 9511).limit(1).single());
  const chung = { student_id: 9601, initiated_by: 'Student', status: 'Submitted', proposal_content: 'Nội dung thử' };
  ok(await supabase.from('connection_request').insert([
    { ...chung, request_id: 9990, business_id: 9501, problem_id: 9084, title: `${MARK} của DN 9501` },
    { ...chung, request_id: 9991, business_id: 9511, problem_id: baiKhac.problem_id, title: `${MARK} của DN khác` },
  ]));
  const dn = await dangNhap(9501, 'business');
  const sv = await dangNhap(9102, 'uit');
  const url = (id, viec) => `/business-inbox/${id}/${viec}`;
  const lam = (viec, json, id = 9990) => goi(url(id, viec), dn, 'POST', json);
  const la = (r, status, code) => r.status === status && (!code || r.data.code === code);
  const xem = async () => (await goi('/business-inbox', dn)).data.requests.find((r) => r.id === 9990);

  console.log('Quyền truy cập');
  for (const [method, duong] of [['GET', '/business-inbox'], ['POST', url(9990, 'accept')], ['POST', url(9990, 'decline')], ['POST', url(9990, 'reopen')]]) {
    let r = await goi(duong, null, method);
    kiem(`${method} ${duong}: không phiên → 401`, la(r, 401), r);
    r = await goi(duong, sv, method);
    kiem(`${method} ${duong}: sinh viên → 403`, la(r, 403), r);
  }

  console.log('Danh sách');
  const ds = await goi('/business-inbox', dn);
  kiem('200, có proposal của mình, không có của DN khác', la(ds, 200) && ds.data.requests.some((r) => r.id === 9990) && !ds.data.requests.some((r) => r.id === 9991), ds.data);
  let yc = await xem();
  kiem('chờ phản hồi: mới, chưa lộ email sinh viên', yc.status === 'Submitted' && yc.isNew && yc.leader.email === null, yc);

  console.log('Từ chối và hoàn tác');
  let r = await lam('reopen');
  kiem('hoàn tác khi chưa từ chối → 409', la(r, 409, 'INVALID_STATE'), r);
  r = await lam('decline', { reason: 'x'.repeat(501) });
  kiem('lý do quá 500 ký tự → 400', la(r, 400, 'INVALID_INPUT'), r);
  r = await lam('decline', { reason: 'Chưa phù hợp' });
  yc = await xem();
  kiem('từ chối → 200, lưu lý do, không lộ email', la(r, 200) && yc.status === 'Declined' && yc.declineReason === 'Chưa phù hợp' && yc.leader.email === null, yc);
  r = await lam('accept');
  kiem('chấp nhận proposal đã từ chối → 409', la(r, 409, 'INVALID_STATE'), r);
  r = await lam('reopen');
  yc = await xem();
  kiem('hoàn tác → 200, về chờ phản hồi, xóa lý do', la(r, 200) && yc.status === 'Submitted' && yc.declineReason === null, yc);

  console.log('Chấp nhận');
  for (const viec of ['accept', 'decline', 'reopen']) {
    r = await lam(viec, undefined, 9991);
    kiem(`${viec} proposal của DN khác → 404`, la(r, 404, 'REQUEST_NOT_FOUND'), r);
  }
  r = await lam('accept', undefined, 'abc');
  kiem('mã chữ → 400', la(r, 400, 'INVALID_INPUT'), r);
  const haiLan = (await Promise.all([lam('accept'), lam('decline')])).map((x) => x.status).sort().join();
  kiem('chấp nhận và từ chối cùng lúc → chỉ một bên được', haiLan === '200,409', haiLan);
  ok(await supabase.from('connection_request').update({ status: 'Submitted' }).eq('request_id', 9990));
  r = await lam('accept');
  yc = await xem();
  kiem('chấp nhận → 200, In_Discussion', la(r, 200) && yc.status === 'In_Discussion', yc);
  kiem('đã chấp nhận thì có email liên hệ', /^\d+@gm\.uit\.edu\.vn$/.test(yc.leader.email ?? ''), yc.leader);
  for (const viec of ['accept', 'decline', 'reopen']) {
    r = await lam(viec);
    kiem(`${viec} sau khi đã chấp nhận → 409`, la(r, 409, 'INVALID_STATE'), r);
  }
  r = await goi(url(9990, 'attachments/1'), dn);
  kiem('tệp không thuộc proposal → 404', la(r, 404, 'ATTACHMENT_NOT_FOUND'), r);

  console.log('Đã bỏ');
  r = await goi(url(9990, 'meetings'), dn, 'POST', {});
  kiem('API hẹn trao đổi không còn → 404', la(r, 404), r);
}

try {
  await chay();
} catch (e) {
  truot++;
  console.error('Lỗi khi chạy:', e.message ?? e);
} finally {
  await don();
}
console.log(`\nKết quả: ${dat} đạt, ${truot} trượt`);
process.exitCode = truot ? 1 : 0;
