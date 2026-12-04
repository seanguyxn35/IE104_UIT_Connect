// Kiểm thử API "Đề tài của tôi" (SV-05): /api/student-projects.
// CHƯA CHẠY LẦN NÀO (bản nháp do subagent test-writer viết ngày 01/12/2026): chạy thử, sửa kỳ vọng sai rồi mới thêm vào package.json.
// Điều kiện: đã chạy seed.sql, seed_dn.sql, seed_auth.sql (SV 9101, 9102, 9608, DN 9501 đăng nhập được); máy chủ đang chạy.
// Chạy: cd backend && node --env-file=.env scripts/test-student-projects-api.js
//   (khởi động lại máy chủ trước mỗi lần). Ca 401 chỉ kiểm khi máy chủ và script cùng đặt AUTH_MODE=session.
// Dải ID riêng 9430–9439: nhóm 9430 (Active: 9101 Leader, 9102 Member), 9431 (Inactive: 9101 Leader),
// 9432 (Active: chỉ 9608); tài nguyên 9435 (Textbook của 9430), 9436 (Project của 9431), 9437 (Project của 9432).
// Đề tài tạo qua API nhận ID tự tăng: script ghi lại và xóa ở cuối (kể cả tệp trong bucket `papers`), mọi tiêu đề bắt đầu bằng [TEST-AUTO].
import { supabase } from '../src/db.js';
import { config } from '../src/config.js';

const BASE = (process.env.BASE_URL || `http://localhost:${config.port}`) + '/api';
const P = `${BASE}/student-projects`;
const MARK = '[TEST-AUTO]';
const MK = 'MatKhau@123';
const TEAM = 9430;
const TEAM_INACTIVE = 9431;
const TEAM_KHAC = 9432;
const TEAMS = [TEAM, TEAM_INACTIVE, TEAM_KHAC];
const RES_TEXTBOOK = 9435;
const RES_INACTIVE = 9436;
const RES_KHAC = 9437;
const FIXED = [RES_TEXTBOOK, RES_INACTIVE, RES_KHAC];
const SV = [9101, 9102, 9608];
let dat = 0;
let truot = 0;
const phien = [];
const taoRa = new Set(); // resource_id do API tạo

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
  const r = await fetch(`${BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: MK, portal }) });
  if (r.status !== 200) throw new Error(`Không đăng nhập được tài khoản ${accountId} (đã chạy seed_auth.sql?)`);
  const cookie = r.headers.get('set-cookie').split(';')[0];
  phien.push(cookie);
  return cookie;
}

async function xoaTep(ids) {
  for (const id of ids) {
    const { data } = await supabase.storage.from('papers').list(String(id));
    if (data?.length) await supabase.storage.from('papers').remove(data.map((f) => `${id}/${f.name}`));
  }
}

async function donDuLieu() {
  const teams = ok(await supabase.from('student_team').select('team_name').in('team_id', TEAMS));
  if (teams.some((t) => !t.team_name.startsWith(MARK))) throw new Error('Nhóm 9430–9432 không phải dữ liệu của script này, dừng lại.');
  const fixed = ok(await supabase.from('academic_resource').select('title').in('resource_id', FIXED));
  if (fixed.some((x) => !x.title.startsWith(MARK))) throw new Error('Tài nguyên 9435–9437 không phải dữ liệu của script này, dừng lại.');
  // Chỉ xóa tài nguyên của nhóm thử, hoặc đề tài cá nhân mang dấu [TEST-AUTO] của SV thử, hoặc ID script vừa tạo
  const rows = [
    ...ok(await supabase.from('academic_resource').select('resource_id').in('owner_team_id', TEAMS)),
    ...ok(await supabase.from('academic_resource').select('resource_id').is('owner_team_id', null).in('created_by_account_id', SV).like('title', `${MARK}%`)),
    ...(taoRa.size ? ok(await supabase.from('academic_resource').select('resource_id').in('resource_id', [...taoRa]).in('created_by_account_id', SV)) : []),
  ];
  const ids = [...new Set(rows.map((x) => x.resource_id))];
  if (ids.length) {
    await xoaTep(ids);
    ok(await supabase.from('academic_resource').delete().in('resource_id', ids));
  }
  ok(await supabase.from('student_team').delete().in('team_id', TEAMS).like('team_name', `${MARK}%`)); // kéo theo thành viên
}

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
const tao = async (cookie, json) => {
  const r = await goi('POST', P, { cookie, json });
  if (r.data?.resourceId) taoRa.add(r.data.resourceId);
  return r;
};
const sua = (cookie, id, json) => goi('PATCH', `${P}/${id}`, { cookie, json });
const xoa = (cookie, id) => goi('DELETE', `${P}/${id}`, { cookie });
const guiTep = (cookie, id, buf = PDF, type = 'application/pdf') => goi('PUT', `${P}/${id}/file`, { cookie, body: buf, headers: { 'Content-Type': type } });
const layTep = (cookie, id) => goi('GET', `${P}/${id}/file`, { cookie });
const danhSach = async (cookie) => (await goi('GET', P, { cookie })).data.projects ?? [];
const trangThai = (id, status) => supabase.from('academic_resource').update({ status }).eq('resource_id', id).then(ok);
const tepTrongKho = async (id) => (await supabase.storage.from('papers').list(String(id))).data ?? [];

async function chay() {
  console.log(`Máy chủ: ${BASE}   AUTH_MODE (máy chạy test): ${config.authMode}\n`);
  await donDuLieu();
  ok(await supabase.from('student_team').insert([
    { team_id: TEAM, team_name: `${MARK} Nhóm đề tài`, max_members: 6, status: 'Active' },
    { team_id: TEAM_INACTIVE, team_name: `${MARK} Nhóm ngừng hoạt động`, max_members: 6, status: 'Inactive' },
    { team_id: TEAM_KHAC, team_name: `${MARK} Nhóm người khác`, max_members: 6, status: 'Active' },
  ]));
  ok(await supabase.from('team_member').insert([
    { team_id: TEAM, student_id: 9101, role_in_team: 'Leader' }, { team_id: TEAM, student_id: 9102, role_in_team: 'Member' },
    { team_id: TEAM_INACTIVE, student_id: 9101, role_in_team: 'Leader' }, { team_id: TEAM_KHAC, student_id: 9608, role_in_team: 'Leader' },
  ]));
  ok(await supabase.from('academic_resource').insert([
    { resource_id: RES_TEXTBOOK, owner_team_id: TEAM, created_by_account_id: 9101, type: 'Textbook', title: `${MARK} Giáo trình`, status: 'Draft' },
    { resource_id: RES_INACTIVE, owner_team_id: TEAM_INACTIVE, created_by_account_id: 9101, type: 'Project', title: `${MARK} Đề tài nhóm ngừng`, status: 'Draft' },
    { resource_id: RES_KHAC, owner_team_id: TEAM_KHAC, created_by_account_id: 9608, type: 'Project', title: `${MARK} Đề tài nhóm khác`, status: 'Draft' },
  ]));

  const leader = await dangNhap(9101);
  const member = await dangNhap(9102);
  const ngoai = await dangNhap(9608);
  const dn = await dangNhap(9501, 'business');

  console.log('1. Xác thực, phân quyền, mã đề tài');
  if (config.authMode === 'session') {
    kiem('chưa đăng nhập → 401', la(await goi('GET', P), 401, 'UNAUTHENTICATED'));
    kiem('chưa đăng nhập tạo đề tài → 401', la(await goi('POST', P, { json: { type: 'Project', title: `${MARK} Không phiên` } }), 401, 'UNAUTHENTICATED'));
  } else {
    console.log('  (bỏ qua ca 401: cần AUTH_MODE=session)');
  }
  kiem('tài khoản DN xem danh sách → 403', la(await goi('GET', P, { cookie: dn }), 403, 'FORBIDDEN_ROLE'));
  kiem('tài khoản DN tạo đề tài → 403', la(await goi('POST', P, { cookie: dn, json: { type: 'Project', title: `${MARK} DN tạo` } }), 403, 'FORBIDDEN_ROLE'));
  for (const sai of ['abc', '0', '-1', '1.5', '2147483648']) {
    kiem(`mã đề tài "${sai}" → 400`, la(await sua(leader, sai, { title: `${MARK} Tên hợp lệ` }), 400, 'INVALID_INPUT'));
  }
  kiem('mã đề tài sai khi xóa → 400', la(await xoa(leader, 'abc'), 400, 'INVALID_INPUT'));
  kiem('mã đề tài sai khi tải tệp → 400', la(await layTep(leader, 'abc'), 400, 'INVALID_INPUT'));

  console.log('2. Lựa chọn cho biểu mẫu');
  let r = await goi('GET', `${P}/options`, { cookie: leader });
  const fieldId = r.data.fields?.[0]?.fieldId;
  kiem('options → 200, có lĩnh vực', r.status === 200 && Number.isInteger(fieldId), r.data);
  kiem('chỉ có nhóm Active, kèm vai trò', r.data.teams?.some((t) => t.teamId === TEAM && t.role === 'Leader') && !r.data.teams.some((t) => t.teamId === TEAM_INACTIVE), r.data.teams);
  r = await goi('GET', `${P}/options`, { cookie: ngoai });
  kiem('người ngoài không thấy nhóm thử', r.status === 200 && !r.data.teams.some((t) => t.teamId === TEAM), r.data.teams);

  console.log('3. Tạo đề tài: thành công');
  r = await tao(leader, {
    type: 'Project', title: `  ${MARK} Đề tài cá nhân  `, abstract: 'Tóm tắt', fieldId,
    doi: 'https://doi.org/10.1109/ACCESS.2026.1234567', sourceCodeUrl: 'https://github.com/uit/de-tai',
    status: 'Published', studentId: 9102, createdByAccountId: 9102, resourceId: 1,
  });
  const caNhan = r.data;
  kiem('đề tài cá nhân → 201 Draft, bỏ qua status/studentId của client', r.status === 201 && caNhan.status === 'Draft' && caNhan.team === null && caNhan.role === 'Leader', r.data);
  kiem('cắt khoảng trắng tiêu đề, DOI chỉ lưu mã', caNhan.title === `${MARK} Đề tài cá nhân` && caNhan.doi === '10.1109/ACCESS.2026.1234567', caNhan);
  kiem('có lĩnh vực, liên kết mã nguồn, quyền sửa và xóa', caNhan.fieldId === fieldId && caNhan.field && caNhan.sourceCodeUrl === 'https://github.com/uit/de-tai' && caNhan.canEdit && caNhan.canDelete && caNhan.hasFile === false, caNhan);
  const goc = ok(await supabase.from('academic_resource').select('created_by_account_id, owner_team_id').eq('resource_id', caNhan.resourceId).single());
  kiem('người tạo lấy từ phiên (9101)', goc.created_by_account_id === 9101 && goc.owner_team_id === null, goc);
  kiem('không trả mã tài khoản', !/created_by|accountId|studentId/i.test(JSON.stringify(caNhan)));

  r = await tao(member, { type: 'Product', title: `${MARK} Sản phẩm của nhóm`, teamId: TEAM });
  const nhomSp = r.data;
  kiem('Member tạo đề tài cho nhóm → 201, vai trò Member, không có quyền xóa', r.status === 201 && nhomSp.team?.teamId === TEAM && nhomSp.role === 'Member' && nhomSp.canEdit && !nhomSp.canDelete, r.data);
  r = await tao(leader, { type: 'Paper', title: `${MARK} Bài báo của nhóm`, teamId: TEAM, venue: 'IEEE Access', doi: 'doi: 10.1109/X.1' });
  const baiBao = r.data;
  kiem('Leader tạo bài báo cho nhóm → 201', r.status === 201 && baiBao.type === 'Paper' && baiBao.doi === '10.1109/X.1' && baiBao.canDelete, r.data);
  r = await tao(leader, { type: 'Thesis', title: `${MARK} `.padEnd(255, 'x'), teamId: TEAM });
  const luanVan = r.data;
  kiem('tiêu đề đúng 255 ký tự → 201', r.status === 201 && luanVan.title.length === 255, r.data);
  r = await tao(member, { type: 'Project', title: `${MARK} Đề tài riêng 9102` });
  const caNhan9102 = r.data;
  kiem('9102 tạo đề tài cá nhân → 201', r.status === 201, r.data);
  r = await tao(leader, { type: 'Project', title: `${MARK} `.padEnd(5, 'y').slice(0, 5), teamId: null, fieldId: null, abstract: null });
  kiem('tiêu đề đúng 5 ký tự, trường null → 201', r.status === 201 && r.data.title.length === 5 && r.data.abstract === null, r.data);

  console.log('4. Tạo đề tài: đầu vào sai → 400');
  const hop = { type: 'Project', title: `${MARK} Đề tài hợp lệ` };
  for (const [ten, sai] of [
    ['thiếu type', { type: undefined }], ['type Textbook', { type: 'Textbook' }], ['type viết thường', { type: 'project' }],
    ['thiếu tiêu đề', { title: undefined }], ['tiêu đề toàn khoảng trắng', { title: '     ' }], ['tiêu đề 4 ký tự', { title: 'abcd' }],
    ['tiêu đề 256 ký tự', { title: 'a'.repeat(256) }], ['tiêu đề là số', { title: 12345 }],
    ['tóm tắt 5001 ký tự', { abstract: 'a'.repeat(5001) }], ['tác giả 501 ký tự', { authors: 'a'.repeat(501) }],
    ['từ khóa 501 ký tự', { keywords: 'a'.repeat(501) }], ['nơi công bố 256 ký tự', { venue: 'a'.repeat(256) }],
    ['tóm tắt là mảng', { abstract: ['x'] }],
    ['DOI sai', { doi: 'abc' }], ['DOI tiền tố 3 chữ số', { doi: '10.123/x' }], ['DOI 151 ký tự', { doi: '10.1109/'.padEnd(151, 'a') }],
    ['mã nguồn http', { sourceCodeUrl: 'http://github.com/x' }], ['mã nguồn javascript:', { sourceCodeUrl: 'javascript:alert(1)' }],
    ['demo không phải liên kết', { demoUrl: 'khong phai url' }], ['demo 256 ký tự', { demoUrl: 'https://a.vn/'.padEnd(256, 'a') }],
    ['lĩnh vực là chuỗi', { fieldId: '1' }], ['lĩnh vực 0', { fieldId: 0 }], ['lĩnh vực lẻ', { fieldId: 1.5 }],
    ['nhóm là chuỗi', { teamId: String(TEAM) }], ['nhóm âm', { teamId: -1 }], ['nhóm vượt INT', { teamId: 2147483648 }],
    ['bài báo không có nhóm', { type: 'Paper' }],
  ]) kiem(`${ten} → 400`, la(await tao(leader, { ...hop, ...sai }), 400, 'INVALID_INPUT'));
  kiem('lĩnh vực không tồn tại → 400', la(await tao(leader, { ...hop, fieldId: 2147483647 }), 400, 'INVALID_INPUT'));
  kiem('thân không phải JSON → 400', la(await goi('POST', P, { cookie: leader, body: 'type=Project', headers: { 'Content-Type': 'text/plain' } }), 400, 'INVALID_INPUT'));

  console.log('5. Tạo đề tài: nhóm → 403 / 409');
  kiem('nhóm mình không là thành viên → 403', la(await tao(leader, { ...hop, teamId: TEAM_KHAC }), 403, 'NOT_TEAM_MEMBER'));
  kiem('bài báo cho nhóm không là thành viên → 403', la(await tao(leader, { ...hop, type: 'Paper', teamId: TEAM_KHAC }), 403, 'NOT_TEAM_MEMBER'));
  kiem('nhóm không tồn tại → 403', la(await tao(leader, { ...hop, teamId: 2147483646 }), 403, 'NOT_TEAM_MEMBER'));
  kiem('nhóm ngừng hoạt động → 409', la(await tao(leader, { ...hop, teamId: TEAM_INACTIVE }), 409, 'TEAM_INACTIVE'));

  console.log('6. Danh sách');
  let ds = await danhSach(leader);
  const co = (list, id) => list.some((x) => x.resourceId === id);
  kiem('Leader thấy đề tài cá nhân + mọi đề tài nhóm (kể cả do Member tạo)', [caNhan, nhomSp, baiBao, luanVan].every((x) => co(ds, x.resourceId)), ds.map((x) => x.resourceId));
  kiem('Leader không thấy đề tài cá nhân của 9102, nhóm khác, tài nguyên Textbook', !co(ds, caNhan9102.resourceId) && !co(ds, RES_KHAC) && !co(ds, RES_TEXTBOOK));
  kiem('đề tài nhóm ngừng hoạt động vẫn xem được nhưng không sửa / xóa', ds.some((x) => x.resourceId === RES_INACTIVE && !x.canEdit && !x.canDelete));
  kiem('xếp mới cập nhật trước', ds.every((x, i) => i === 0 || ds[i - 1].updatedAt >= x.updatedAt), ds.map((x) => x.updatedAt));
  ds = await danhSach(member);
  kiem('Member thấy đề tài nhóm, không thấy đề tài cá nhân của Leader', co(ds, baiBao.resourceId) && co(ds, caNhan9102.resourceId) && !co(ds, caNhan.resourceId));
  kiem('Member không có quyền xóa đề tài nhóm', ds.filter((x) => x.team?.teamId === TEAM).every((x) => x.role === 'Member' && !x.canDelete));
  ds = await danhSach(ngoai);
  kiem('người ngoài không thấy đề tài của nhóm thử', !co(ds, baiBao.resourceId) && !co(ds, caNhan.resourceId) && co(ds, RES_KHAC));

  console.log('7. Sửa đề tài');
  r = await sua(member, baiBao.resourceId, { title: `  ${MARK} Bài báo đã sửa  `, abstract: 'Tóm tắt mới', authors: 'A, B' });
  kiem('Member sửa đề tài nhóm → 200', r.status === 200 && r.data.title === `${MARK} Bài báo đã sửa` && r.data.authors === 'A, B', r.data);
  r = await sua(leader, baiBao.resourceId, { abstract: null, doi: '', demoUrl: 'https://demo.uit.edu.vn' });
  kiem('null / chuỗi rỗng xóa trường', r.status === 200 && r.data.abstract === null && r.data.doi === null && r.data.demoUrl === 'https://demo.uit.edu.vn/', r.data);
  r = await sua(leader, baiBao.resourceId, { title: `${MARK} Đổi tên lần 2`, status: 'Published', type: 'Project', teamId: TEAM_KHAC, ownerTeamId: null });
  const sauSua = ok(await supabase.from('academic_resource').select('status, type, owner_team_id').eq('resource_id', baiBao.resourceId).single());
  kiem('bỏ qua status / type / teamId trong thân', r.status === 200 && sauSua.status === 'Draft' && sauSua.type === 'Paper' && sauSua.owner_team_id === TEAM, sauSua);
  kiem('thân rỗng → 400', la(await sua(leader, baiBao.resourceId, {}), 400, 'INVALID_INPUT'));
  kiem('chỉ gửi trường không được sửa → 400', la(await sua(leader, baiBao.resourceId, { status: 'Published' }), 400, 'INVALID_INPUT'));
  for (const [ten, sai] of [
    ['tiêu đề 4 ký tự', { title: 'abcd' }], ['tiêu đề null', { title: null }], ['tóm tắt là số', { abstract: 1 }],
    ['DOI sai', { doi: '11.1109/x' }], ['demo http', { demoUrl: 'http://x.vn' }], ['lĩnh vực là chuỗi', { fieldId: 'a' }],
  ]) kiem(`${ten} → 400`, la(await sua(leader, baiBao.resourceId, sai), 400, 'INVALID_INPUT'));
  kiem('lĩnh vực không tồn tại → 400', la(await sua(leader, baiBao.resourceId, { fieldId: 2147483647 }), 400, 'INVALID_INPUT'));
  kiem('đề tài không tồn tại → 404', la(await sua(leader, 2147483647, { title: `${MARK} Không có` }), 404, 'PROJECT_NOT_FOUND'));
  kiem('sửa đề tài cá nhân của người khác → 404', la(await sua(member, caNhan.resourceId, { title: `${MARK} Sửa trộm` }), 404, 'PROJECT_NOT_FOUND'));
  kiem('người ngoài sửa đề tài nhóm → 404', la(await sua(ngoai, baiBao.resourceId, { title: `${MARK} Sửa trộm` }), 404, 'PROJECT_NOT_FOUND'));
  kiem('sửa đề tài nhóm khác → 404', la(await sua(leader, RES_KHAC, { title: `${MARK} Sửa trộm` }), 404, 'PROJECT_NOT_FOUND'));
  kiem('sửa tài nguyên Textbook → 404', la(await sua(leader, RES_TEXTBOOK, { title: `${MARK} Sửa trộm` }), 404, 'PROJECT_NOT_FOUND'));
  kiem('nhóm ngừng hoạt động → 409', la(await sua(leader, RES_INACTIVE, { title: `${MARK} Sửa khi ngừng` }), 409, 'TEAM_INACTIVE'));
  for (const st of ['Pending_Review', 'Approved', 'Published', 'Rejected']) {
    await trangThai(luanVan.resourceId, st);
    kiem(`sửa khi ${st} → 409`, la(await sua(leader, luanVan.resourceId, { abstract: 'x' }), 409, 'PROJECT_LOCKED'));
  }
  await trangThai(luanVan.resourceId, 'Revision_Needed');
  r = await sua(member, luanVan.resourceId, { abstract: 'Bổ sung theo góp ý' });
  kiem('sửa khi Revision_Needed → 200, giữ trạng thái', r.status === 200 && r.data.status === 'Revision_Needed' && r.data.canEdit, r.data);

  console.log('8. Tệp PDF');
  kiem('chưa có tệp → 404', la(await layTep(leader, baiBao.resourceId), 404, 'FILE_NOT_FOUND'));
  r = await guiTep(member, baiBao.resourceId);
  kiem('Member tải PDF lên đề tài nhóm → 200', r.status === 200 && r.data.hasFile === true && r.data.fileSizeKb === 1, r.data);
  r = await layTep(leader, baiBao.resourceId);
  kiem('lấy tệp → 302 liên kết ký tạm', r.status === 302 && /\/storage\/v1\/object\/sign\/papers\//.test(r.location ?? ''), r);
  r = await guiTep(leader, baiBao.resourceId, Buffer.concat([PDF, Buffer.from('ban 2')]));
  const conLai = await tepTrongKho(baiBao.resourceId);
  kiem('thay tệp → 200, tệp cũ bị dọn khỏi kho', r.status === 200 && conLai.length === 1, conLai.map((f) => f.name));
  kiem('nội dung không phải PDF → 415', la(await guiTep(leader, baiBao.resourceId, Buffer.from('hello world')), 415, 'UNSUPPORTED_TYPE'));
  kiem('ảnh PNG khai là PDF → 415', la(await guiTep(leader, baiBao.resourceId, Buffer.from('\x89PNG\r\n\x1a\n', 'binary')), 415, 'UNSUPPORTED_TYPE'));
  kiem('Content-Type khác PDF → 415', la(await guiTep(leader, baiBao.resourceId, PDF, 'image/png'), 415, 'UNSUPPORTED_TYPE'));
  kiem('gửi JSON thay tệp → 415', la(await goi('PUT', `${P}/${baiBao.resourceId}/file`, { cookie: leader, json: { file: 'x' } }), 415, 'UNSUPPORTED_TYPE'));
  kiem('tệp rỗng → 400', la(await guiTep(leader, baiBao.resourceId, Buffer.alloc(0)), 400, 'INVALID_INPUT'));
  kiem('tệp trên 10 MB → 413', la(await guiTep(leader, baiBao.resourceId, Buffer.concat([PDF, Buffer.alloc(10 * 1024 * 1024)])), 413, 'FILE_TOO_LARGE'));
  kiem('người ngoài tải tệp lên → 404', la(await guiTep(ngoai, baiBao.resourceId), 404, 'PROJECT_NOT_FOUND'));
  kiem('người ngoài lấy tệp → 404', la(await layTep(ngoai, baiBao.resourceId), 404, 'PROJECT_NOT_FOUND'));
  kiem('đề tài không tồn tại → 404', la(await guiTep(leader, 2147483647), 404, 'PROJECT_NOT_FOUND'));
  kiem('tải lên đề tài nhóm ngừng hoạt động → 409', la(await guiTep(leader, RES_INACTIVE), 409, 'TEAM_INACTIVE'));
  await trangThai(luanVan.resourceId, 'Pending_Review');
  kiem('tải lên khi Pending_Review → 409', la(await guiTep(leader, luanVan.resourceId), 409, 'PROJECT_LOCKED'));
  kiem('khóa thì không để lại tệp trong kho', (await tepTrongKho(luanVan.resourceId)).length === 0);
  kiem('9102 tải tệp lên đề tài cá nhân của mình → 200', (await guiTep(member, caNhan9102.resourceId)).status === 200);

  console.log('9. Xóa đề tài');
  kiem('Member xóa bản nháp của nhóm → 403', la(await xoa(member, nhomSp.resourceId), 403, 'NOT_TEAM_LEADER'));
  kiem('xóa đề tài cá nhân của người khác → 404', la(await xoa(leader, caNhan9102.resourceId), 404, 'PROJECT_NOT_FOUND'));
  kiem('xóa đề tài nhóm khác → 404', la(await xoa(leader, RES_KHAC), 404, 'PROJECT_NOT_FOUND'));
  kiem('Leader nhóm ngừng hoạt động xóa → 409', la(await xoa(leader, RES_INACTIVE), 409, 'TEAM_INACTIVE'));
  await trangThai(luanVan.resourceId, 'Revision_Needed');
  kiem('xóa khi Revision_Needed → 409', la(await xoa(leader, luanVan.resourceId), 409, 'NOT_DRAFT'));
  r = await xoa(leader, nhomSp.resourceId);
  kiem('Leader xóa bản nháp do Member tạo → 204', r.status === 204);
  kiem('xóa lần hai → 404', la(await xoa(leader, nhomSp.resourceId), 404, 'PROJECT_NOT_FOUND'));
  r = await xoa(member, caNhan9102.resourceId);
  kiem('chủ đề tài cá nhân xóa (quyền như Leader) → 204, tệp bị dọn', r.status === 204 && (await tepTrongKho(caNhan9102.resourceId)).length === 0);
  const songSong = await Promise.all([xoa(leader, caNhan.resourceId), xoa(leader, caNhan.resourceId)]);
  const maTra = songSong.map((x) => x.status).sort();
  kiem('hai lệnh xóa đồng thời: đúng một 204, lệnh kia 404 / 409', maTra[0] === 204 && [404, 409].includes(maTra[1]), maTra);

  console.log('10. Rời nhóm thì mất quyền');
  r = await tao(member, { type: 'Project', title: `${MARK} Do 9102 tạo trước khi rời`, teamId: TEAM });
  const truocRoi = r.data;
  ok(await supabase.from('team_member').delete().eq('team_id', TEAM).eq('student_id', 9102));
  kiem('người tạo đã rời nhóm: không còn trong danh sách', !co(await danhSach(member), truocRoi.resourceId));
  kiem('người tạo đã rời nhóm sửa → 404', la(await sua(member, truocRoi.resourceId, { title: `${MARK} Sửa sau khi rời` }), 404, 'PROJECT_NOT_FOUND'));
  kiem('người tạo đã rời nhóm lấy tệp → 404', la(await layTep(member, baiBao.resourceId), 404, 'PROJECT_NOT_FOUND'));
  kiem('Leader vẫn sửa được → 200', (await sua(leader, truocRoi.resourceId, { abstract: 'Leader tiếp quản' })).status === 200);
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
