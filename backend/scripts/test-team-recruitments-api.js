// Kiểm thử tin tuyển quân ở Chợ ghép nhóm (SV-07): GET /api/team-recruitments, POST .../:id/applications.
// Điều kiện: seed.sql, seed_auth.sql; máy chủ đang chạy. Chạy: cd backend && npm run test:team-recruitments
// Ca 401 chỉ kiểm khi máy chủ và script cùng đặt AUTH_MODE=session.
// Tạo nhóm tạm 9540 (SV 9101 trưởng nhóm) và tin 9541–9545 rồi tự xóa. Cần migration 025 (hàm nop_don_tin_tuyen).
import { supabase } from '../src/db.js';
import { config } from '../src/config.js';

const BASE = (process.env.BASE_URL || `http://localhost:${config.port}`) + '/api';
const URL_ = `${BASE}/team-recruitments`;
const MARK = '[TEST-AUTO]';
const KEY = 'zqtuyenquan';
const MK = 'MatKhau@123';
const TEAM = 9540;
const IDS = [9541, 9542, 9543, 9544, 9545];
let dat = 0;
let truot = 0;
const phien = [];

function kiem(ten, dieuKien, chiTiet) {
  if (dieuKien) { dat++; console.log(`  ĐẠT   ${ten}`); }
  else { truot++; console.log(`  TRƯỢT ${ten}${chiTiet !== undefined ? ` → ${JSON.stringify(chiTiet).slice(0, 300)}` : ''}`); }
}
const la = (r, status, code) => r.status === status && (!code || r.data?.code === code);
const ok = ({ data, error }) => { if (error) throw error; return data; };

async function goi(url, cookie, body) {
  const res = await fetch(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

async function dangNhap(accountId, portal = 'uit') {
  const { email } = ok(await supabase.from('account').select('email').eq('account_id', accountId).single());
  const res = await fetch(`${BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: MK, portal }) });
  if (res.status !== 200) throw new Error(`Không đăng nhập được tài khoản ${accountId} (đã chạy seed_auth.sql?)`);
  const cookie = res.headers.get('set-cookie').split(';')[0];
  phien.push(cookie);
  return cookie;
}

async function donDuLieu() {
  const cu = ok(await supabase.from('student_team').select('team_id, team_name').eq('team_id', TEAM));
  if (cu.some((t) => !t.team_name.startsWith(MARK))) throw new Error('Nhóm 9540 không phải dữ liệu của script này, dừng lại.');
  ok(await supabase.from('recruitment_application').delete().in('recruit_id', IDS));
  ok(await supabase.from('notification').delete().like('content', `%${MARK} Nhóm tuyển quân%`)); // thông báo "đơn được chấp nhận"
  ok(await supabase.from('team_recruitment').delete().in('recruit_id', IDS));
  ok(await supabase.from('team_member').delete().eq('team_id', TEAM));
  ok(await supabase.from('student_team').delete().eq('team_id', TEAM).like('team_name', `${MARK}%`));
}

const ngay = (offset) => new Date(Date.now() + 7 * 3600000 + offset * 86400000).toISOString().slice(0, 10);
const tim = (cookie, query = {}) => goi(`${URL_}?${new URLSearchParams({ q: KEY, ...query })}`, cookie);
const nop = (cookie, id, body = {}) => goi(`${URL_}/${id}/applications`, cookie, body);
const ids = (r) => (r.data.items ?? []).map((i) => i.recruitId);

async function chay() {
  console.log(`Máy chủ: ${BASE}   AUTH_MODE (máy chủ test): ${config.authMode}\n`);
  await donDuLieu();
  ok(await supabase.from('student_team').insert({ team_id: TEAM, team_name: `${MARK} Nhóm tuyển quân`, max_members: 10, semester: 'HK1 2026-2027' }));
  ok(await supabase.from('team_member').insert({ team_id: TEAM, student_id: 9101, role_in_team: 'Leader', joined_at: '2026-01-01' }));
  const goc = { team_id: TEAM, slots: 2, deadline: ngay(30), status: 'Open', created_at: new Date().toISOString() };
  ok(await supabase.from('team_recruitment').insert([
    { ...goc, recruit_id: 9541, title: `${MARK} Cần bạn ${KEY} mảng AI` },
    { ...goc, recruit_id: 9542, title: `${MARK} ${KEY} đã đóng`, status: 'Closed' },
    { ...goc, recruit_id: 9543, title: `${MARK} ${KEY} quá hạn`, deadline: ngay(-1) },
    { ...goc, recruit_id: 9544, title: `${MARK} ${KEY} đủ chỉ tiêu`, slots: 1 },
    { ...goc, recruit_id: 9545, title: `${MARK} ${KEY} thứ hai` },
  ]));
  ok(await supabase.from('recruitment_application').insert({ recruit_id: 9544, student_id: 9606, status: 'Accepted', responded_at: new Date().toISOString() }));

  const sv = await dangNhap(9101); // trưởng nhóm 9540
  const sv2 = await dangNhap(9102); // người ngoài nhóm

  console.log('1. Phân quyền');
  let r = await goi(URL_);
  kiem('không phiên → 401 (chỉ khi AUTH_MODE=session)', config.authMode !== 'session' || la(r, 401));
  r = await goi(URL_, await dangNhap(9501, 'business'));
  kiem('tài khoản Doanh nghiệp → 403', la(r, 403));

  console.log('2. Danh sách');
  r = await tim(sv2);
  kiem('200, chỉ tin Open còn hạn và còn chỉ tiêu (9541, 9545)', r.status === 200 && ids(r).sort().join() === '9541,9545', r.data);
  kiem('có tên nhóm và số thành viên', r.data.items?.[0]?.team?.name?.includes('Nhóm tuyển quân') && r.data.items[0].team.memberCount === 1);
  kiem('người ngoài nhóm: isMyTeam=false, chưa nộp', r.data.items?.every((i) => i.isMyTeam === false && i.myApplication === null));
  r = await tim(sv);
  kiem('trưởng nhóm thấy isMyTeam=true', r.data.items?.every((i) => i.isMyTeam === true));
  r = await tim(sv2, { q: 'AI' });
  kiem('lọc từ khóa riêng không còn tin khác', (await tim(sv2, { q: `${KEY} mảng` })).data.items?.length === 1);
  r = await tim(sv2, { limit: '1' });
  kiem('limit=1 → 1 tin, total=2', r.data.items?.length === 1 && r.data.total === 2, r.data);
  kiem('limit=0 → 400', la(await tim(sv2, { limit: '0' }), 400, 'INVALID_INPUT'));
  kiem('limit=25 → 400', la(await tim(sv2, { limit: '25' }), 400, 'INVALID_INPUT'));
  kiem('q > 100 ký tự → 400', la(await tim(sv2, { q: 'a'.repeat(101) }), 400, 'INVALID_INPUT'));

  console.log('3. Nộp đơn');
  kiem('mã tin sai → 400', la(await nop(sv2, 'abc'), 400, 'INVALID_INPUT'));
  kiem('tin không tồn tại → 404', la(await nop(sv2, 9999999), 404, 'POST_NOT_FOUND'));
  kiem('thư ngỏ > 1000 ký tự → 400', la(await nop(sv2, 9541, { message: 'a'.repeat(1001) }), 400, 'INVALID_INPUT'));
  kiem('shareGpa không phải boolean → 400', la(await nop(sv2, 9541, { shareGpa: 'yes' }), 400, 'INVALID_INPUT'));
  kiem('tin đã đóng → 409 POST_CLOSED', la(await nop(sv2, 9542), 409, 'POST_CLOSED'));
  kiem('tin quá hạn → 409 POST_CLOSED', la(await nop(sv2, 9543), 409, 'POST_CLOSED'));
  kiem('tin đủ chỉ tiêu → 409 POST_CLOSED', la(await nop(sv2, 9544), 409, 'POST_CLOSED'));
  kiem('thành viên của nhóm → 409 ALREADY_MEMBER', la(await nop(sv, 9541), 409, 'ALREADY_MEMBER'));
  r = await nop(sv2, 9541, { message: ' Em muốn tham gia ', shareGpa: true });
  kiem('nộp hợp lệ → 201 Pending', la(r, 201) && r.data.status === 'Pending', r.data);
  const don = ok(await supabase.from('recruitment_application').select('message, share_gpa, student_id').eq('recruit_id', 9541));
  kiem('đơn ghi đúng người nộp, thư ngỏ đã cắt khoảng trắng, share_gpa', don.length === 1 && don[0].student_id === 9102 && don[0].message === 'Em muốn tham gia' && don[0].share_gpa === true, don);
  kiem('nộp lại → 409 ALREADY_APPLIED', la(await nop(sv2, 9541), 409, 'ALREADY_APPLIED'));
  ok(await supabase.from('recruitment_application').update({ status: 'Withdrawn' }).eq('recruit_id', 9541));
  kiem('đơn đã rút cũng không nộp lại được → 409', la(await nop(sv2, 9541), 409, 'ALREADY_APPLIED'));
  r = await tim(sv2);
  kiem('danh sách phản ánh myApplication', r.data.items?.find((i) => i.recruitId === 9541)?.myApplication === 'Withdrawn' && r.data.items.find((i) => i.recruitId === 9545)?.myApplication === null);
  console.log('4. Đơn của tôi, nộp song song, hai tin cùng nhóm');
  r = await goi(`${URL_}/mine`, sv2);
  const mine = r.data.items?.find((i) => i.post?.recruitId === 9541);
  kiem('/mine có đơn đã rút ở tin 9541, kèm tên nhóm và trạng thái tin', r.status === 200 && mine?.status === 'Withdrawn' && mine.post.state === 'Open' && mine.team.name.includes('Nhóm tuyển quân'), r.data);
  kiem('/mine của người chưa nộp → không có đơn nào ở tin thử', (await goi(`${URL_}/mine`, sv)).data.items?.every((i) => i.post?.recruitId < 9541 || i.post?.recruitId > 9545));
  const sv3 = await dangNhap(9607);
  const song = await Promise.all([nop(sv3, 9541), nop(sv3, 9541)]);
  kiem('hai lần nộp song song cùng tin → đúng một 201, một 409 ALREADY_APPLIED',
    song.filter((x) => x.status === 201).length === 1 && song.filter((x) => la(x, 409, 'ALREADY_APPLIED')).length === 1, song.map((x) => x.status));
  kiem('cùng SV nộp thêm tin thứ hai của nhóm → 201', la(await nop(sv3, 9545), 201));
  const don9541 = ok(await supabase.from('recruitment_application').select('apply_id').eq('recruit_id', 9541).eq('student_id', 9607)).at(0);
  r = await goi(`${BASE}/student-teams/${TEAM}/applications/${don9541.apply_id}/accept`, sv, {});
  kiem('Leader chấp nhận đơn tin 9541 → 200', r.status === 200, r.data);
  const don9545 = ok(await supabase.from('recruitment_application').select('status').eq('recruit_id', 9545).eq('student_id', 9607));
  kiem('đơn chờ còn lại của người đó ở tin 9545 tự Withdrawn (không treo Pending)', don9545[0]?.status === 'Withdrawn', don9545);
  kiem('đã là thành viên → nộp tiếp tin khác → 409 ALREADY_MEMBER', la(await nop(sv3, 9545), 409, 'ALREADY_MEMBER'));

  ok(await supabase.from('student_team').update({ status: 'Inactive' }).eq('team_id', TEAM));
  kiem('nhóm ngừng hoạt động: tin biến mất khỏi danh sách', (await tim(sv2)).data.total === 0);
  kiem('nhóm ngừng hoạt động: không nộp được → 409', la(await nop(sv2, 9545), 409, 'POST_CLOSED'));
}

async function donCuoi() {
  for (const cookie of phien) await fetch(`${BASE}/auth/logout`, { method: 'POST', headers: { Cookie: cookie } }).catch(() => {});
  await donDuLieu();
}

try {
  await chay();
} catch (err) {
  truot++;
  console.error('Lỗi khi chạy:', err.message ?? err);
} finally {
  await donCuoi();
  console.log(`\n${dat} đạt, ${truot} trượt. Đã dọn dữ liệu thử.`);
  process.exitCode = truot ? 1 : 0;
}
