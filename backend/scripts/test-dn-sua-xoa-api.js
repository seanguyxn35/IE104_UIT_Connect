// Kiểm thử sửa / xóa bài toán R&D của doanh nghiệp (DN-04, DN-05, DN-15): PUT, DELETE /api/business-problems/:code.
// Điều kiện: migration 016, 021 và 024 đã chạy; seed_dn.sql, seed_auth.sql; máy chủ chạy AUTH_MODE=session.
// Chạy: cd backend && npm run test:dn-sua-xoa
// Dùng DN 9511 (chủ) và 9501 (người ngoài); bài tạm có tiêu đề bắt đầu "[TEST-AUTO] DN24" và được xóa hẳn ở cuối.
import { supabase } from '../src/db.js';
import { config } from '../src/config.js';

const BASE = (process.env.BASE_URL || `http://localhost:${config.port}`) + '/api';
const MARK = '[TEST-AUTO] DN24';
const MK = 'MatKhau@123';
const ADMIN_ID = 9001;
let dat = 0;
let truot = 0;

function kiem(ten, dieuKien, chiTiet) {
  if (dieuKien) { dat++; console.log(`  ĐẠT   ${ten}`); }
  else { truot++; console.log(`  TRƯỢT ${ten}${chiTiet !== undefined ? ` → ${JSON.stringify(chiTiet).slice(0, 300)}` : ''}`); }
}
function ok({ data, error }) {
  if (error) throw error;
  return data;
}
async function goi(duong, { cookie, method = 'GET', json } = {}) {
  const res = await fetch(BASE + duong, {
    method, headers: { ...(cookie ? { Cookie: cookie } : {}), ...(json ? { 'Content-Type': 'application/json' } : {}) },
    body: json ? JSON.stringify(json) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => ({})), res };
}
async function dangNhap(accountId) {
  const { email } = ok(await supabase.from('account').select('email').eq('account_id', accountId).single());
  const r = await goi('/auth/login', { method: 'POST', json: { email, password: MK, portal: 'business' } });
  if (r.status !== 200) throw new Error(`Không đăng nhập được ${accountId}: ${r.status}`);
  return r.res.headers.get('set-cookie').split(';')[0];
}
const ngaySau = (n) => new Date(Date.now() + n * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
async function don() { ok(await supabase.from('business_problem').delete().like('title', `${MARK}%`)); }

async function chay() {
  await don();
  const { field_id: fieldId } = ok(await supabase.from('field').select('field_id').order('field_id').limit(1).single());
  const cChu = await dangNhap(9511);
  const cLa = await dangNhap(9501);
  const duLieu = (tieuDe, extra = {}) => ({
    title: `${MARK} ${tieuDe}`, problemType: 'Open_Call', fieldId,
    requirement: '<p>Cần mô hình phát hiện vết xước bề mặt từ ảnh camera trên dây chuyền sản xuất, chạy thời gian thực.</p>',
    skills: ['PyTorch', `${MARK} Kỹ năng`], acceptedPartners: ['Team'], teamSizeMin: 2, teamSizeMax: 4, deliverables: ['Mã nguồn'],
    budgetMin: 50, budgetMax: 80, deadline: ngaySau(30), durationWeeks: 8, workMode: 'At_UIT',
    milestones: [{ name: 'Mốc 1', week: 4, percent: 40 }, { name: 'Mốc 2', week: 8, percent: 60 }], confirmed: true, ...extra,
  });
  const tao = async (tieuDe) => (await goi('/business-problems', { cookie: cChu, method: 'POST', json: duLieu(tieuDe) })).data.code;
  const trangThai = async (code) => ok(await supabase.from('business_problem').select('*').eq('problem_code', code).single());
  const duyet = async (code, quyet) => {
    const { problem_id: id } = await trangThai(code);
    return ok(await supabase.rpc('admin_duyet_bai_toan', { p_admin_id: ADMIN_ID, p_problem_id: id, p_decision: quyet, p_reason: quyet === 'Rejected' ? 'Thiếu thông tin kỹ thuật cần bổ sung' : null }));
  };

  console.log('— Sửa');
  const ma1 = await tao('Bài sửa');
  const choDuyet = await goi(`/business-problems/${ma1}`, { cookie: cChu, method: 'PUT', json: duLieu('Bài sửa (đã sửa)') });
  kiem('Bài đang chờ duyệt → 409 INVALID_STATE', choDuyet.status === 409 && choDuyet.data.code === 'INVALID_STATE', choDuyet.data);
  await duyet(ma1, 'Approved');
  const sua = await goi(`/business-problems/${ma1}`, { cookie: cChu, method: 'PUT', json: duLieu('Bài sửa (đã sửa)', { budgetMin: 60, budgetMax: 90 }) });
  kiem('Bài đang mở → sửa 200, về Pending_Approval', sua.status === 200 && sua.data.status === 'Pending_Approval', sua.data);
  const h1 = await trangThai(ma1);
  kiem('CSDL: tiêu đề, ngân sách mới, về chờ duyệt, vẫn giữ approved_at (nhãn "Đã sửa")',
    h1.title.endsWith('(đã sửa)') && Number(h1.funding) === 90000000 && h1.status === 'Pending_Approval' && h1.approved_at !== null, h1);
  const dsSauSua = await goi('/business-problems', { cookie: cChu });
  const b1 = dsSauSua.data.problems.find((p) => p.code === ma1);
  kiem('Danh sách: 2 mốc, kỹ năng mới', b1?.milestones.length === 2 && b1.skills.includes(`${MARK} Kỹ năng`), b1);
  const sai = await goi(`/business-problems/${ma1}`, { cookie: cChu, method: 'PUT', json: { ...duLieu('x'), title: 'ngắn' } });
  kiem('Dữ liệu sai → 400 INVALID_INPUT', sai.status === 400 && sai.data.code === 'INVALID_INPUT', sai.data);
  const khongXacNhan = await goi(`/business-problems/${ma1}`, { cookie: cChu, method: 'PUT', json: { ...duLieu('Bài sửa'), confirmed: false } });
  kiem('Thiếu xác nhận → 400', khongXacNhan.status === 400, khongXacNhan.data);
  const nguoiLa = await goi(`/business-problems/${ma1}`, { cookie: cLa, method: 'PUT', json: duLieu('Bài sửa') });
  kiem('DN khác sửa → 404', nguoiLa.status === 404 && nguoiLa.data.code === 'PROBLEM_NOT_FOUND', nguoiLa.data);
  const maSai = await goi('/business-problems/khong-phai-ma', { cookie: cChu, method: 'PUT', json: duLieu('x') });
  kiem('Mã sai định dạng → 404', maSai.status === 404, maSai.data);

  console.log('— Bị từ chối → sửa & gửi lại');
  await duyet(ma1, 'Rejected');
  const suaLai = await goi(`/business-problems/${ma1}`, { cookie: cChu, method: 'PUT', json: duLieu('Bài sửa (gửi lại)') });
  kiem('Bài bị từ chối → sửa 200, về chờ duyệt', suaLai.status === 200 && (await trangThai(ma1)).status === 'Pending_Approval', suaLai.data);

  console.log('— Xóa');
  await duyet(ma1, 'Approved');
  const thieuLyDo = await goi(`/business-problems/${ma1}`, { cookie: cChu, method: 'DELETE', json: {} });
  kiem('Bài đã duyệt, không lý do → 400 REASON_REQUIRED', thieuLyDo.status === 400 && thieuLyDo.data.code === 'REASON_REQUIRED', thieuLyDo.data);
  const lyDoNgan = await goi(`/business-problems/${ma1}`, { cookie: cChu, method: 'DELETE', json: { reason: 'ngắn' } });
  kiem('Lý do < 10 ký tự → 400 REASON_REQUIRED', lyDoNgan.status === 400 && lyDoNgan.data.code === 'REASON_REQUIRED', lyDoNgan.data);
  const xoaLa = await goi(`/business-problems/${ma1}`, { cookie: cLa, method: 'DELETE', json: { reason: 'Không phải của tôi nhưng thử xóa' } });
  kiem('DN khác xóa → 404', xoaLa.status === 404, xoaLa.data);
  const xoa = await goi(`/business-problems/${ma1}`, { cookie: cChu, method: 'DELETE', json: { reason: 'Doanh nghiệp đổi kế hoạch nghiên cứu' } });
  kiem('Có lý do → xóa 200', xoa.status === 200 && xoa.data.code === ma1, xoa.data);
  const hx = await trangThai(ma1);
  kiem('CSDL: xóa mềm (Closed, deleted_at, lý do)', hx.status === 'Closed' && hx.deleted_at !== null && hx.delete_reason.includes('đổi kế hoạch'), hx);
  const dsSauXoa = await goi('/business-problems', { cookie: cChu });
  kiem('Danh sách không còn bài đã xóa', !dsSauXoa.data.problems.some((p) => p.code === ma1));
  const ctSauXoa = await goi(`/business-problems/${ma1}`, { cookie: cChu });
  kiem('Chi tiết bài đã xóa → 404', ctSauXoa.status === 404, ctSauXoa.data);
  const xoaLan2 = await goi(`/business-problems/${ma1}`, { cookie: cChu, method: 'DELETE', json: { reason: 'Xóa lần hai không còn gì' } });
  kiem('Xóa lần hai → 404', xoaLan2.status === 404, xoaLan2.data);
  const sauXoaSua = await goi(`/business-problems/${ma1}`, { cookie: cChu, method: 'PUT', json: duLieu('Sửa bài đã xóa') });
  kiem('Sửa bài đã xóa → 404', sauXoaSua.status === 404, sauXoaSua.data);

  console.log('— Xóa bài chưa từng được duyệt: chỉ cần xác nhận');
  const ma2 = await tao('Bài chưa duyệt');
  const xoa2 = await goi(`/business-problems/${ma2}`, { cookie: cChu, method: 'DELETE' });
  kiem('Chưa từng duyệt, không lý do → 200', xoa2.status === 200, xoa2.data);

  console.log('— Bài đang thực hiện không xóa được');
  const ma3 = await tao('Bài đang thực hiện');
  await duyet(ma3, 'Approved');
  ok(await supabase.from('business_problem').update({ status: 'In_Progress' }).eq('problem_code', ma3));
  const xoa3 = await goi(`/business-problems/${ma3}`, { cookie: cChu, method: 'DELETE', json: { reason: 'Thử xóa bài đang thực hiện' } });
  kiem('In_Progress → 409 IN_PROGRESS', xoa3.status === 409 && xoa3.data.code === 'IN_PROGRESS', xoa3.data);
  const sua3 = await goi(`/business-problems/${ma3}`, { cookie: cChu, method: 'PUT', json: duLieu('Sửa bài đang thực hiện') });
  kiem('In_Progress → sửa 409 INVALID_STATE', sua3.status === 409 && sua3.data.code === 'INVALID_STATE', sua3.data);

  console.log('— SV không dùng được');
  const emailSv = ok(await supabase.from('account').select('email').eq('account_id', 9101).single()).email;
  const rSv = await goi('/auth/login', { method: 'POST', json: { email: emailSv, password: MK, portal: 'uit' } });
  const cSv = rSv.res.headers.get('set-cookie')?.split(';')[0];
  const sv = await goi(`/business-problems/${ma3}`, { cookie: cSv, method: 'DELETE', json: { reason: 'Sinh viên thử xóa bài' } });
  kiem('SV xóa → 403', sv.status === 403, sv.status);
  const khongPhien = await goi(`/business-problems/${ma3}`, { method: 'DELETE', json: { reason: 'Không đăng nhập mà xóa' } });
  kiem('Không đăng nhập → 401', khongPhien.status === 401, khongPhien.status);
}

try { await chay(); } catch (e) { truot++; console.log('LỖI', e); }
await don();
ok(await supabase.from('skill').delete().like('name', `${MARK}%`));
console.log(`\nKết quả: ${dat} đạt, ${truot} trượt`);
process.exit(truot ? 1 : 0);
