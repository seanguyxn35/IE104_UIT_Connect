// Kiểm thử API danh bạ GV cố vấn và yêu cầu cố vấn (SV-08): /api/advisors, /api/advisor-requests.
// Điều kiện: migration 014, seed.sql, seed_dn.sql, seed_auth.sql; máy chủ đang chạy. Chạy: cd backend && npm run test:advisors
// Ca 401 chỉ kiểm khi máy chủ và script cùng đặt AUTH_MODE=session.
// Script tạo GV tạm 9441–9446 (tài khoản + hồ sơ), nhóm tạm 9450–9452, tài nguyên 9450, rồi tự xóa cùng yêu cầu,
// tệp đính kèm và thông báo đã tạo.
import { supabase } from '../src/db.js';
import { config } from '../src/config.js';

const BASE = (process.env.BASE_URL || `http://localhost:${config.port}`) + '/api';
const ADV = `${BASE}/advisors`;
const REQ = `${BASE}/advisor-requests`;
const MARK = '[TEST-AUTO]';
const KEY = 'Zqcovan';
const MK = 'MatKhau@123';
const GV = [9441, 9442, 9443, 9444, 9445, 9446]; // 41 mở (max 2) | 42 tạm ngừng | 43 đủ suất | 44–46 mở
const TEAMS = [9450, 9451, 9452]; // 50: 9101 Leader + 9102 | 51: 9101 Leader, đã có cố vấn 9441 | 52: cố vấn 9443 (làm 9443 đủ suất)
const SV = [9101, 9102, 9606, 9607];
let dat = 0;
let truot = 0;
const phien = [];

function kiem(ten, dieuKien, chiTiet) {
  if (dieuKien) { dat++; console.log(`  ĐẠT   ${ten}`); }
  else { truot++; console.log(`  TRƯỢT ${ten}${chiTiet !== undefined ? ` → ${JSON.stringify(chiTiet).slice(0, 300)}` : ''}`); }
}
const la = (r, status, code) => r.status === status && (!code || r.data?.code === code);

function ok({ data, error }) {
  if (error) throw error;
  return data;
}

async function goi(method, url, { cookie, json, body, headers } = {}) {
  const res = await fetch(url, {
    method,
    redirect: 'manual',
    headers: { ...(json ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(headers ?? {}) },
    body: json ? JSON.stringify(json) : body,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, location: res.headers.get('location') };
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
  const gv = ok(await supabase.from('lecturer_profile').select('full_name').in('lecturer_id', GV));
  if (gv.some((g) => !g.full_name.startsWith(KEY))) throw new Error('GV 9441–9446 không phải dữ liệu của script này, dừng lại.');
  const teams = ok(await supabase.from('student_team').select('team_name').in('team_id', TEAMS));
  if (teams.some((t) => !t.team_name.startsWith(MARK))) throw new Error('Nhóm 9450–9452 không phải dữ liệu của script này, dừng lại.');
  const reqs = ok(await supabase.from('advisor_request').select('request_id').in('lecturer_id', GV));
  if (reqs.length) {
    const files = ok(await supabase.from('advisor_request_file').select('file_url').in('request_id', reqs.map((r) => r.request_id)));
    if (files.length) await supabase.storage.from('advisor-files').remove(files.map((f) => f.file_url));
    ok(await supabase.from('advisor_request').delete().in('request_id', reqs.map((r) => r.request_id)));
  }
  ok(await supabase.from('notification').delete().in('account_id', GV));
  ok(await supabase.from('academic_resource').delete().eq('resource_id', 9450).like('title', `${MARK}%`));
  ok(await supabase.from('student_team').delete().in('team_id', TEAMS).like('team_name', `${MARK}%`));
  ok(await supabase.from('lecturer_profile').delete().in('lecturer_id', GV).like('full_name', `${KEY}%`));
  ok(await supabase.from('account').delete().in('account_id', GV).eq('role', 'Lecturer').like('email', 'zqcovan%'));
}

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
const guiTep = (cookie, id, buf = PDF, name = 'de-cuong.pdf') => goi('PUT', `${REQ}/${id}/files`, {
  cookie, body: buf, headers: { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent(name) },
});
const gui = (cookie, them) => goi('POST', REQ, { cookie, json: { title: 'Hệ thống AI biên giám sát giao thông', coverLetter: 'Nhóm em mong được Thầy Cô hướng dẫn đề tài NCKH này.', ...them } });
const tim = (cookie, query) => goi('GET', `${ADV}?${new URLSearchParams({ q: KEY, pageSize: '24', ...query })}`, { cookie });

async function chay() {
  console.log(`Máy chủ: ${BASE}   AUTH_MODE (máy chạy test): ${config.authMode}\n`);
  await donDuLieu();
  ok(await supabase.from('account').insert(GV.map((id) => ({ account_id: id, email: `zqcovan.${id}@uit.edu.vn`, password_hash: '!', role: 'Lecturer', is_active: true, email_verified_at: new Date().toISOString() }))));
  ok(await supabase.from('lecturer_profile').insert([
    { lecturer_id: 9441, full_name: `${KEY} Thị Giác`, lecturer_code: 'ZQ9441', academic_title: 'PGS.TS', faculty_id: 1, lab_id: 1, research_area: 'Thị giác máy tính trên thiết bị biên', h_index: 20, is_accepting_advisees: true, max_advisees: 2 },
    { lecturer_id: 9442, full_name: `${KEY} Tạm Ngừng`, lecturer_code: 'ZQ9442', academic_title: 'TS', faculty_id: 2, lab_id: null, research_area: 'Vi mạch', h_index: 5, is_accepting_advisees: false, max_advisees: 5 },
    { lecturer_id: 9443, full_name: `${KEY} Đủ Suất`, lecturer_code: 'ZQ9443', academic_title: 'TS', faculty_id: 2, lab_id: null, research_area: 'Robot', h_index: 9, is_accepting_advisees: true, max_advisees: 1 },
    { lecturer_id: 9444, full_name: `${KEY} Bốn`, lecturer_code: 'ZQ9444', academic_title: 'TS', faculty_id: 1, lab_id: null, research_area: 'Mạng', h_index: 1, is_accepting_advisees: true, max_advisees: 5 },
    { lecturer_id: 9445, full_name: `${KEY} Năm`, lecturer_code: 'ZQ9445', academic_title: 'TS', faculty_id: 1, lab_id: null, research_area: 'Mạng', h_index: 2, is_accepting_advisees: true, max_advisees: 5 },
    { lecturer_id: 9446, full_name: `${KEY} Sáu`, lecturer_code: 'ZQ9446', academic_title: 'TS', faculty_id: 1, lab_id: null, research_area: 'Mạng', h_index: 3, is_accepting_advisees: true, max_advisees: 5 },
  ]));
  ok(await supabase.from('lecturer_field').insert([{ lecturer_id: 9441, field_id: 2 }, { lecturer_id: 9442, field_id: 4 }, { lecturer_id: 9443, field_id: 8 }]));
  ok(await supabase.from('publication').insert([{ lecturer_id: 9441, title: `${MARK} Bài báo`, publish_year: 2024 }]));
  ok(await supabase.from('student_team').insert([
    { team_id: 9450, team_name: `${MARK} Nhóm xin cố vấn`, max_members: 6, status: 'Active' },
    { team_id: 9451, team_name: `${MARK} Nhóm đã có cố vấn`, max_members: 6, status: 'Active', advisor_lecturer_id: 9441 },
    { team_id: 9452, team_name: `${MARK} Nhóm làm GV đủ suất`, max_members: 6, status: 'Active', advisor_lecturer_id: 9443 },
  ]));
  ok(await supabase.from('team_member').insert([
    { team_id: 9450, student_id: 9101, role_in_team: 'Leader' }, { team_id: 9450, student_id: 9102, role_in_team: 'Member' },
    { team_id: 9451, student_id: 9101, role_in_team: 'Leader' }, { team_id: 9452, student_id: 9607, role_in_team: 'Leader' },
  ]));
  ok(await supabase.from('academic_resource').insert({ resource_id: 9450, owner_team_id: 9450, created_by_account_id: 9101, type: 'Project', title: `${MARK} Công trình nhóm`, status: 'Draft' }));

  const leader = await dangNhap(9101);
  const member = await dangNhap(9102);
  const caNhan = await dangNhap(9606);
  const ngoai = await dangNhap(9607);
  const dn = await dangNhap(9501, 'business');

  console.log('1. Xác thực và đầu vào');
  if (config.authMode === 'session') {
    kiem('chưa đăng nhập: danh bạ → 401', la(await goi('GET', ADV), 401, 'UNAUTHENTICATED'));
    kiem('chưa đăng nhập: gửi yêu cầu → 401', la(await goi('POST', REQ, { json: {} }), 401, 'UNAUTHENTICATED'));
  } else console.log('  (bỏ qua ca 401: cần AUTH_MODE=session)');
  kiem('tài khoản DN → 403', la(await goi('GET', ADV, { cookie: dn }), 403, 'FORBIDDEN_ROLE') && la(await goi('GET', REQ, { cookie: dn }), 403, 'FORBIDDEN_ROLE'));
  for (const [ten, q] of [['sort lạ', 'sort=abc'], ['accepting=2', 'accepting=2'], ['khoa không phải số', 'faculty=abc'], ['pageSize 25', 'pageSize=25']]) {
    kiem(`danh bạ ${ten} → 400`, la(await goi('GET', `${ADV}?${q}`, { cookie: leader }), 400, 'INVALID_INPUT'));
  }
  kiem('hồ sơ GV không có → 404', la(await goi('GET', `${ADV}/999999`, { cookie: leader }), 404, 'LECTURER_NOT_FOUND'));

  console.log('2. Danh bạ: trạng thái, tìm kiếm, lọc, sắp xếp');
  let r = await tim(leader, {});
  const theo = new Map((r.data.items ?? []).map((i) => [i.lecturerId, i]));
  kiem('6 GV tạm, đủ trạng thái', r.status === 200 && r.data.total === 6 && theo.get(9441)?.status === 'Open' && theo.get(9442)?.status === 'Closed' && theo.get(9443)?.status === 'Full', r.data.items?.map((i) => [i.lecturerId, i.status]));
  kiem('suất đã dùng tính từ nhóm có cố vấn', theo.get(9441).usedSlots === 1 && theo.get(9441).remaining === 1 && theo.get(9443).remaining === 0, theo.get(9441));
  kiem('thẻ có học hàm, khoa, lĩnh vực, công bố', theo.get(9441).displayName === `PGS.TS. ${KEY} Thị Giác` && theo.get(9441).faculty.facultyId === 1 && theo.get(9441).fields[0]?.fieldId === 2 && theo.get(9441).publicationCount === 1);
  kiem('xếp "phù hợp": đang nhận đứng trước', ['Closed', 'Full'].includes(r.data.items.at(-1).status) && r.data.items[0].status === 'Open', r.data.items.map((i) => i.status));
  r = await tim(leader, { q: `${KEY.toLowerCase()} thi giac thiet bi bien` });
  kiem('tìm không dấu theo hướng nghiên cứu', r.data.items?.map((i) => i.lecturerId).join() === '9441', r.data.items?.map((i) => i.lecturerId));
  r = await tim(leader, { accepting: '1' });
  kiem('chỉ GV đang nhận: bỏ tạm ngừng và đủ suất', r.data.total === 4 && r.data.items.every((i) => i.status === 'Open'));
  r = await tim(leader, { faculty: '2' });
  kiem('lọc khoa', r.data.total === 2, r.data.items?.map((i) => i.lecturerId));
  r = await tim(leader, { field: '8' });
  kiem('lọc lĩnh vực + số đếm trước khi áp lĩnh vực', r.data.total === 1 && r.data.fields.find((f) => f.fieldId === 2)?.count === 1 && r.data.summary.matchedBeforeField === 6, r.data.fields);
  r = await tim(leader, { sort: 'hindex', pageSize: '2', page: '2' });
  kiem('sắp xếp H-index + phân trang', r.data.page === 2 && r.data.totalPages === 3 && r.data.items.map((i) => i.lecturerId).join() === '9442,9446', r.data.items?.map((i) => i.lecturerId));
  r = await goi('GET', `${ADV}/9441`, { cookie: leader });
  kiem('hồ sơ GV: hướng nghiên cứu, công bố, email', r.status === 200 && r.data.researchArea.includes('Thị giác') && r.data.publications.length === 1 && r.data.email === 'zqcovan.9441@uit.edu.vn', r.data);

  console.log('3. Gửi yêu cầu: kiểm tra đầu vào');
  kiem('thiếu GV → 400', la(await gui(leader, { type: 'Team', teamId: 9450 }), 400, 'INVALID_INPUT'));
  kiem('hình thức lạ → 400', la(await gui(leader, { lecturerId: 9441, type: 'Group' }), 400, 'INVALID_INPUT'));
  kiem('theo nhóm mà thiếu nhóm → 400', la(await gui(leader, { lecturerId: 9441, type: 'Team' }), 400, 'INVALID_INPUT'));
  kiem('tên đề tài dưới 5 ký tự → 400', la(await gui(leader, { lecturerId: 9441, type: 'Team', teamId: 9450, title: 'AI' }), 400, 'INVALID_INPUT'));
  kiem('thư ngỏ dưới 20 ký tự → 400', la(await gui(leader, { lecturerId: 9441, type: 'Team', teamId: 9450, coverLetter: 'Ngắn quá' }), 400, 'INVALID_INPUT'));
  kiem('thư ngỏ 501 ký tự → 400', la(await gui(leader, { lecturerId: 9441, type: 'Team', teamId: 9450, coverLetter: 'a'.repeat(501) }), 400, 'INVALID_INPUT'));
  kiem('lĩnh vực không có → 400', la(await gui(leader, { lecturerId: 9441, type: 'Team', teamId: 9450, fieldId: 999999 }), 400, 'FIELD_NOT_FOUND'));
  kiem('công trình không thuộc nhóm → 400', la(await gui(leader, { lecturerId: 9441, type: 'Team', teamId: 9450, resourceId: 1 }), 400, 'RESOURCE_NOT_FOUND'));

  console.log('4. Gửi yêu cầu: quy tắc');
  kiem('Member gửi cho nhóm → 403', la(await gui(member, { lecturerId: 9441, type: 'Team', teamId: 9450 }), 403, 'NOT_TEAM_LEADER'));
  kiem('người ngoài nhóm → 404', la(await gui(ngoai, { lecturerId: 9441, type: 'Team', teamId: 9450 }), 404, 'TEAM_NOT_FOUND'));
  kiem('nhóm đã có cố vấn → 409', la(await gui(leader, { lecturerId: 9444, type: 'Team', teamId: 9451 }), 409, 'TEAM_HAS_ADVISOR'));
  kiem('GV tạm ngừng → 409', la(await gui(leader, { lecturerId: 9442, type: 'Team', teamId: 9450 }), 409, 'NOT_ACCEPTING'));
  kiem('GV đủ suất → 409', la(await gui(leader, { lecturerId: 9443, type: 'Team', teamId: 9450 }), 409, 'LECTURER_FULL'));
  kiem('GV không có → 404', la(await gui(leader, { lecturerId: 999999, type: 'Team', teamId: 9450 }), 404, 'LECTURER_NOT_FOUND'));
  const hai = await Promise.all([1, 2].map(() => gui(leader, { lecturerId: 9441, type: 'Team', teamId: 9450, resourceId: 9450, fieldId: 2, studentId: 9999 })));
  kiem('gửi trùng cùng lúc → một 201, một 409', hai.map((x) => x.status).sort().join() === '201,409' && hai.some((x) => x.data.code === 'ALREADY_REQUESTED'), hai.map((x) => x.data));
  const yc = hai.find((x) => x.status === 201).data;
  const goc = ok(await supabase.from('advisor_request').select('student_id, team_id, status, attached_resource_id').eq('request_id', yc.requestId).single());
  kiem('lưu Pending, người gửi lấy từ phiên (bỏ studentId)', goc.status === 'Pending' && goc.student_id === 9101 && goc.team_id === 9450 && goc.attached_resource_id === 9450, goc);
  kiem('GV nhận thông báo', ok(await supabase.from('notification').select('title').eq('account_id', 9441)).length === 1);
  r = await tim(member, {});
  const l41 = r.data.items.find((i) => i.lecturerId === 9441);
  kiem('yêu cầu chờ không giữ suất; thành viên thấy nhóm đang chờ GV', l41.remaining === 1 && l41.myPendingRequests.includes(`${MARK} Nhóm xin cố vấn`), l41);
  r = await gui(caNhan, { lecturerId: 9441, type: 'Individual', teamId: 9450 });
  kiem('SV khác gửi cá nhân cùng GV → 201, không gắn nhóm', r.status === 201 && r.data.type === 'Individual' && r.data.team === null, r.data);
  for (const gv of [9444, 9445]) await gui(leader, { lecturerId: gv, type: 'Team', teamId: 9450 });
  kiem('yêu cầu chờ thứ 4 của nhóm → 409 REQUEST_LIMIT', la(await gui(leader, { lecturerId: 9446, type: 'Team', teamId: 9450 }), 409, 'REQUEST_LIMIT'));

  console.log('5. Xem yêu cầu');
  r = await goi('GET', REQ, { cookie: member });
  const cuaMember = r.data.requests?.find((x) => x.requestId === yc.requestId);
  kiem('Member thấy yêu cầu của nhóm, không rút được', cuaMember && cuaMember.canWithdraw === false && r.data.maxPending === 3, cuaMember);
  kiem('Member: nhóm báo "chỉ Leader"', r.data.options.teams.find((t) => t.teamId === 9450)?.blockedReason === 'NOT_TEAM_LEADER');
  r = await goi('GET', REQ, { cookie: leader });
  const opt = r.data.options.teams;
  kiem('Leader: nhóm đủ 3 yêu cầu chờ và nhóm đã có cố vấn bị chặn', opt.find((t) => t.teamId === 9450)?.blockedReason === 'REQUEST_LIMIT' && opt.find((t) => t.teamId === 9451)?.blockedReason === 'TEAM_HAS_ADVISOR', opt);
  kiem('Leader thấy công trình nhóm để đính kèm', opt.find((t) => t.teamId === 9450)?.resources.some((x) => x.resourceId === 9450));
  r = await goi('GET', REQ, { cookie: ngoai });
  kiem('người ngoài không thấy yêu cầu của nhóm', !r.data.requests.some((x) => x.requestId === yc.requestId));

  console.log('6. Tệp đính kèm');
  kiem('không phải PDF → 415', la(await guiTep(leader, yc.requestId, Buffer.from('hello')), 415, 'UNSUPPORTED_TYPE'));
  kiem('Member thêm tệp → 403', la(await guiTep(member, yc.requestId), 403, 'NOT_TEAM_LEADER'));
  kiem('người ngoài thêm tệp → 404', la(await guiTep(ngoai, yc.requestId), 404, 'REQUEST_NOT_FOUND'));
  kiem('tệp quá 25 MB → 413', la(await guiTep(leader, yc.requestId, Buffer.concat([PDF, Buffer.alloc(25 * 1024 * 1024)])), 413, 'FILE_TOO_LARGE'));
  const tep = [];
  for (let i = 1; i <= 3; i++) tep.push(await guiTep(leader, yc.requestId, PDF, `Đề cương ${i}.pdf`));
  kiem('thêm 3 tệp → 201, giữ tên tiếng Việt', tep.every((t) => t.status === 201) && tep[0].data.name === 'Đề cương 1.pdf', tep.map((t) => t.data));
  kiem('tệp thứ 4 → 409 FILE_LIMIT', la(await guiTep(leader, yc.requestId), 409, 'FILE_LIMIT'));
  r = await goi('GET', `${REQ}/${yc.requestId}/files/${tep[0].data.fileId}`, { cookie: member });
  kiem('thành viên tải tệp → 302 liên kết ký tạm', r.status === 302 && /token=/.test(r.location ?? ''), r.status);
  kiem('người ngoài tải tệp → 404', la(await goi('GET', `${REQ}/${yc.requestId}/files/${tep[0].data.fileId}`, { cookie: ngoai }), 404));
  kiem('Member bỏ tệp → 403', la(await goi('DELETE', `${REQ}/${yc.requestId}/files/${tep[0].data.fileId}`, { cookie: member }), 403));
  kiem('Leader bỏ tệp → 204', (await goi('DELETE', `${REQ}/${yc.requestId}/files/${tep[0].data.fileId}`, { cookie: leader })).status === 204);
  // Còn 2 tệp, 1 chỗ: gửi 2 tệp cùng lúc không được vượt 3 tệp
  const songSong = await Promise.all([1, 2].map((i) => guiTep(leader, yc.requestId, PDF, `Song song ${i}.pdf`)));
  r = await goi('GET', REQ, { cookie: leader });
  const soTep = r.data.requests.find((x) => x.requestId === yc.requestId).files.length;
  kiem('gửi 2 tệp cùng lúc khi còn 1 chỗ → không vượt 3 tệp',
    soTep <= 3 && songSong.filter((t) => t.status === 201).length <= 1 && songSong.every((t) => t.status === 201 || t.data.code === 'FILE_LIMIT'),
    { soTep, status: songSong.map((t) => t.status) });

  console.log('7. Rút yêu cầu');
  kiem('Member rút → 403', la(await goi('POST', `${REQ}/${yc.requestId}/withdraw`, { cookie: member }), 403, 'NOT_TEAM_LEADER'));
  kiem('người ngoài rút → 404', la(await goi('POST', `${REQ}/${yc.requestId}/withdraw`, { cookie: ngoai }), 404, 'REQUEST_NOT_FOUND'));
  r = await goi('POST', `${REQ}/${yc.requestId}/withdraw`, { cookie: leader });
  kiem('Leader rút → 200 Cancelled', r.status === 200 && r.data.status === 'Cancelled' && r.data.canWithdraw === false, r.data);
  kiem('rút lần hai → 409', la(await goi('POST', `${REQ}/${yc.requestId}/withdraw`, { cookie: leader }), 409, 'REQUEST_NOT_PENDING'));
  kiem('đã rút thì không thêm tệp được → 409', la(await guiTep(leader, yc.requestId), 409, 'REQUEST_NOT_PENDING'));
  kiem('rút xong gửi lại cùng GV được', (await gui(leader, { lecturerId: 9441, type: 'Team', teamId: 9450 })).status === 201);

  console.log('8. Nhóm ngừng hoạt động');
  ok(await supabase.from('student_team').update({ status: 'Inactive' }).eq('team_id', 9450));
  kiem('gửi cho nhóm ngừng hoạt động → 409', la(await gui(leader, { lecturerId: 9446, type: 'Team', teamId: 9450 }), 409, 'TEAM_INACTIVE'));
}

async function donCuoi() {
  for (const cookie of phien) await goi('POST', `${BASE}/auth/logout`, { cookie }).catch(() => {});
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
