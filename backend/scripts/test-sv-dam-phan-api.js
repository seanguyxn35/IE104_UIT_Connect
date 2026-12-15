// Kiểm thử phòng đàm phán phía Sinh viên / nhóm (SV-14): /api/student-negotiations/*, phối hợp với phía DN.
// Điều kiện: migration 004, 005, 006; seed_dn.sql, seed_auth.sql, seed_showcase / seed_team_applications (nhóm 9821, 9822);
// máy chủ chạy AUTH_MODE=session. Chạy: cd backend && npm run test:sv-dam-phan
// Tạo 3 proposal tạm (cùng một bài toán Open, khác bên đề xuất) (cá nhân SV 9101; nhóm 9821 SV 9101 là Leader; nhóm 9822 SV 9101 chỉ là thành viên) trên bài toán Open
// của DN 9501, dọn xong khôi phục trạng thái bài toán.
import { supabase } from '../src/db.js';
import { config } from '../src/config.js';

const BASE = (process.env.BASE_URL || `http://localhost:${config.port}`) + '/api';
const MK = 'MatKhau@123';
const TIEU_DE = '[TEST-AUTO] SV14';
let dat = 0;
let truot = 0;

function kiem(ten, dieuKien, chiTiet) {
  if (dieuKien) { dat++; console.log(`  ĐẠT   ${ten}`); }
  else { truot++; console.log(`  TRƯỢT ${ten}${chiTiet !== undefined ? ` → ${JSON.stringify(chiTiet).slice(0, 300)}` : ''}`); }
}
function ok({ data, error }) { if (error) throw error; return data; }
async function goi(duong, { cookie, method = 'GET', json } = {}) {
  const res = await fetch(BASE + duong, {
    method, headers: { ...(cookie ? { Cookie: cookie } : {}), ...(json ? { 'Content-Type': 'application/json' } : {}) },
    body: json ? JSON.stringify(json) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => ({})), res };
}
async function dangNhap(accountId, portal) {
  const { email } = ok(await supabase.from('account').select('email').eq('account_id', accountId).single());
  const r = await goi('/auth/login', { method: 'POST', json: { email, password: MK, portal } });
  if (r.status !== 200) throw new Error(`Không đăng nhập được ${accountId}: ${r.status} ${JSON.stringify(r.data)}`);
  return r.res.headers.get('set-cookie').split(';')[0];
}

async function chay() {
  const cu = ok(await supabase.from('connection_request').select('request_id').like('title', `${TIEU_DE}%`));
  if (cu.length) ok(await supabase.from('connection_request').delete().in('request_id', cu.map((r) => r.request_id)));

  const baiToan = ok(await supabase.from('business_problem').select('problem_id, status').eq('business_id', 9501)
    .eq('status', 'Open').is('deleted_at', null).order('problem_id'));
  const daCo = ok(await supabase.from('connection_request').select('problem_id, student_id, team_id')
    .or('student_id.eq.9101,team_id.in.(9821,9822)'));
  const roi = baiToan.filter((b) => !daCo.some((r) => r.problem_id === b.problem_id));
  if (roi.length < 1) throw new Error(`Cần ≥ 1 bài Open của DN 9501 chưa có proposal của SV 9101 / nhóm 9821, 9822.`);

  const dongBo = [
    { problem_id: roi[0].problem_id, student_id: 9101, team_id: null, initiated_by: 'Student', ten: 'Cá nhân' },
    { problem_id: roi[0].problem_id, student_id: null, team_id: 9821, initiated_by: 'Team', ten: 'Nhóm Leader' },
    { problem_id: roi[0].problem_id, student_id: null, team_id: 9822, initiated_by: 'Team', ten: 'Nhóm Thành viên' },
  ];
  const ids = [];
  for (const d of dongBo) {
    const now = new Date().toISOString();
    const r = ok(await supabase.from('connection_request').insert({
      business_id: 9501, problem_id: d.problem_id, student_id: d.student_id, team_id: d.team_id, initiated_by: d.initiated_by,
      title: `${TIEU_DE} ${d.ten}`, proposal_content: 'x', status: 'In_Discussion', room_opened_at: now,
    }).select('request_id').single());
    ids.push(r.request_id);
    ok(await supabase.from('connection_step').insert(['Technical', 'NDA_IP', 'Contract'].map((s) => ({ request_id: r.request_id, step_code: s }))));
  }
  const [caNhan, leader, thanhVien] = ids;
  const bt0 = roi[0].problem_id;

  try {
    console.log('— Đăng nhập, danh sách');
    const sv = await dangNhap(9101, 'uit');
    const sv2 = await dangNhap(9102, 'uit');
    const dn = await dangNhap(9501, 'business');
    const dsKhongPhien = await goi('/student-negotiations');
    kiem('Không đăng nhập → 401', dsKhongPhien.status === 401, dsKhongPhien.status);
    const dsDn = await goi('/student-negotiations', { cookie: dn });
    kiem('DN gọi API của SV → 403', dsDn.status === 403, dsDn.status);
    const ds = await goi('/student-negotiations', { cookie: sv });
    kiem('SV 9101 thấy 3 phòng tạm', ds.status === 200 && ids.every((id) => ds.data.rooms.some((r) => r.id === id)), ds.data);
    const dsKhac = await goi('/student-negotiations', { cookie: sv2 });
    kiem('SV 9102 không thấy phòng cá nhân của 9101', dsKhac.status === 200 && !dsKhac.data.rooms.some((r) => r.id === caNhan), dsKhac.data);

    console.log('— Chi tiết');
    const ct = await goi(`/student-negotiations/${caNhan}`, { cookie: sv });
    kiem('Xem phòng cá nhân: 3 bước, bước đầu mở', ct.status === 200 && ct.data.steps.length === 3 && ct.data.steps[0].unlocked && !ct.data.steps[1].unlocked, ct.data);
    kiem('Phòng cá nhân: canConfirm = true', ct.data.canConfirm === true, ct.data.canConfirm);
    const ctKhac = await goi(`/student-negotiations/${caNhan}`, { cookie: sv2 });
    kiem('SV khác xem phòng của người khác → 404', ctKhac.status === 404 && ctKhac.data.code === 'ROOM_NOT_FOUND', ctKhac);
    const ctSai = await goi('/student-negotiations/abc', { cookie: sv });
    kiem('Mã phòng sai → 400', ctSai.status === 400, ctSai.status);
    const ctTv = await goi(`/student-negotiations/${thanhVien}`, { cookie: sv });
    kiem('Thành viên (không phải Leader): xem được, canConfirm = false', ctTv.status === 200 && ctTv.data.canConfirm === false, ctTv.data);

    console.log('— Trao đổi');
    const rong = await goi(`/student-negotiations/${caNhan}/messages`, { cookie: sv, method: 'POST', json: { content: '   ' } });
    kiem('Tin rỗng → 400', rong.status === 400, rong.status);
    const gui = await goi(`/student-negotiations/${caNhan}/messages`, { cookie: sv, method: 'POST', json: { content: 'Chào anh chị, nhóm xin hỏi thêm về dữ liệu.' } });
    kiem('Gửi tin → 201, sender Partner', gui.status === 201 && gui.data.sender === 'Partner', gui);
    const guiKhac = await goi(`/student-negotiations/${caNhan}/messages`, { cookie: sv2, method: 'POST', json: { content: 'xin chào' } });
    kiem('Người ngoài gửi tin → 404', guiKhac.status === 404, guiKhac.status);
    const guiTv = await goi(`/student-negotiations/${thanhVien}/messages`, { cookie: sv, method: 'POST', json: { content: 'Thành viên cũng nhắn được.' } });
    kiem('Thành viên nhóm nhắn tin được → 201', guiTv.status === 201, guiTv);
    const dnThay = await goi(`/business-negotiations/${caNhan}`, { cookie: dn });
    kiem('DN thấy tin của SV (sender Partner)', dnThay.status === 200 && dnThay.data.messages.some((m) => m.sender === 'Partner' && m.content.startsWith('Chào anh chị')), dnThay.data.messages);
    const ct2 = await goi(`/student-negotiations/${caNhan}`, { cookie: sv });
    kiem('Tin của mình có mine = true', ct2.data.messages.some((m) => m.mine && m.sender === 'Partner'), ct2.data.messages);

    console.log('— Xác nhận bước');
    const khoa = await goi(`/student-negotiations/${caNhan}/steps/NDA_IP/confirm`, { cookie: sv, method: 'POST' });
    kiem('Bước 2 khi bước 1 chưa xong → 409 STEP_LOCKED', khoa.status === 409 && khoa.data.code === 'STEP_LOCKED', khoa);
    const sai = await goi(`/student-negotiations/${caNhan}/steps/Khac/confirm`, { cookie: sv, method: 'POST' });
    kiem('Bước không tồn tại → 400', sai.status === 400, sai.status);
    const tv403 = await goi(`/student-negotiations/${thanhVien}/steps/Technical/confirm`, { cookie: sv, method: 'POST' });
    kiem('Thành viên không phải Leader xác nhận → 403 NOT_TEAM_LEADER', tv403.status === 403 && tv403.data.code === 'NOT_TEAM_LEADER', tv403);
    const ngoai = await goi(`/student-negotiations/${caNhan}/steps/Technical/confirm`, { cookie: sv2, method: 'POST' });
    kiem('Người ngoài xác nhận → 404', ngoai.status === 404, ngoai.status);
    const lead = await goi(`/student-negotiations/${leader}/steps/Technical/confirm`, { cookie: sv, method: 'POST' });
    kiem('Leader xác nhận bước 1 → 200', lead.status === 200 && lead.data.partnerConfirmed === true && lead.data.completed === false, lead);
    const lai = await goi(`/student-negotiations/${leader}/steps/Technical/confirm`, { cookie: sv, method: 'POST' });
    kiem('Xác nhận lại → 409 ALREADY_CONFIRMED', lai.status === 409 && lai.data.code === 'ALREADY_CONFIRMED', lai);
    const huy = await goi(`/student-negotiations/${leader}/steps/Technical/confirm`, { cookie: sv, method: 'DELETE' });
    kiem('Hủy xác nhận khi DN chưa xác nhận → 200', huy.status === 200 && huy.data.partnerConfirmed === false, huy);
    const huyLai = await goi(`/student-negotiations/${leader}/steps/Technical/confirm`, { cookie: sv, method: 'DELETE' });
    kiem('Hủy khi chưa xác nhận → 409 NOT_CONFIRMED', huyLai.status === 409 && huyLai.data.code === 'NOT_CONFIRMED', huyLai);

    console.log('— Phối hợp hai bên → ký hợp đồng (phòng cá nhân)');
    const buoc = ['Technical', 'NDA_IP', 'Contract'];
    for (const b of buoc) {
      const a = await goi(`/student-negotiations/${caNhan}/steps/${b}/confirm`, { cookie: sv, method: 'POST' });
      kiem(`SV xác nhận ${b} → 200, chưa hoàn tất`, a.status === 200 && a.data.completed === false, a);
      const huyDn = await goi(`/student-negotiations/${caNhan}`, { cookie: sv });
      kiem(`  ${b}: SV thấy "chờ DN"`, huyDn.data.roomStatus === 'Awaiting_Business', huyDn.data.roomStatus);
      const d = await goi(`/business-negotiations/${caNhan}/steps/${b}/confirm`, { cookie: dn, method: 'POST' });
      kiem(`DN xác nhận ${b} → 200, hoàn tất`, d.status === 200 && d.data.completed === true, d);
    }
    const cuoi = await goi(`/student-negotiations/${caNhan}`, { cookie: sv });
    kiem('Sau Contract: phòng Contracted', cuoi.data.roomStatus === 'Contracted' && cuoi.data.requestStatus === 'Contracted', cuoi.data);
    const bt = ok(await supabase.from('business_problem').select('status').eq('problem_id', bt0).single());
    kiem('Bài toán chuyển In_Progress', bt.status === 'In_Progress', bt);

    console.log('— DN xác nhận trước, SV xác nhận sau (phòng nhóm Leader)');
    const dnTruoc = await goi(`/business-negotiations/${leader}/steps/Technical/confirm`, { cookie: dn, method: 'POST' });
    kiem('DN xác nhận bước 1 trước → 200', dnTruoc.status === 200, dnTruoc);
    const thay = await goi(`/student-negotiations/${leader}`, { cookie: sv });
    kiem('SV thấy cảnh báo DN đã xác nhận, trạng thái Awaiting_Partner đảo thành chờ mình', Boolean(thay.data.warning) && thay.data.roomStatus === 'Awaiting_Partner', thay.data);
    const svSau = await goi(`/student-negotiations/${leader}/steps/Technical/confirm`, { cookie: sv, method: 'POST' });
    kiem('SV xác nhận sau → bước hoàn tất', svSau.status === 200 && svSau.data.completed === true, svSau);
    const huyHt = await goi(`/student-negotiations/${leader}/steps/Technical/confirm`, { cookie: sv, method: 'DELETE' });
    kiem('Hủy bước đã hoàn tất → 409 STEP_COMPLETED', huyHt.status === 409 && huyHt.data.code === 'STEP_COMPLETED', huyHt);

    console.log('— Phòng bị ẩn khi bài toán bị xóa');
    ok(await supabase.from('business_problem').update({ deleted_at: new Date().toISOString() }).eq('problem_id', roi[0].problem_id));
    const an = await goi(`/student-negotiations/${thanhVien}`, { cookie: sv });
    kiem('Bài toán đã xóa → phòng 404', an.status === 404, an.status);
  } finally {
    ok(await supabase.from('business_problem').update({ deleted_at: null }).eq('problem_id', roi[0].problem_id));
    ok(await supabase.from('connection_request').delete().in('request_id', ids));
    ok(await supabase.from('business_problem').update({ status: 'Open' }).eq('problem_id', bt0));
  }
  console.log(`\nKết quả: ${dat} đạt, ${truot} trượt.`);
  process.exit(truot ? 1 : 0);
}

chay().catch((e) => { console.error(e); process.exit(1); });
