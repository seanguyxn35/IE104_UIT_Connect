// Đăng ký tài khoản (auth 03–06 SV / GV, auth 09–13 doanh nghiệp): tạo account + profile, xác thực email bằng mã 6 chữ số.
// Tài khoản chưa xác thực email thì chưa đăng nhập được (dangNhap kiểm tra email_verified_at). Danh tính không bao giờ lấy từ client.
// Chưa có dịch vụ email: mã in ra log máy chủ (trừ NODE_ENV=production), giống quên mật khẩu.
import crypto from 'node:crypto';
import { supabase } from '../db.js';
import { AppError } from '../shared/errors.js';
import { bamMatKhau, matKhauDuManh, chuanHoaEmail, kiemTraEmailCong, sha256 } from './auth.service.js';

const GUI_LAI_SAU_S = 60;
const MA_HET_HAN_MS = 10 * 60 * 1000;
const MA_SAI_TOI_DA = 5;
const RE_MST = /^\d{10}(-\d{3})?$|^\d{13}$/;      // mã số thuế 10 số, có thể kèm chi nhánh -001 (hoặc 13 số liền)
const RE_MA_GV = /^[A-Za-z0-9_-]{3,20}$/;
const guiGanNhat = new Map();                      // email → lúc gửi mã gần nhất (bộ nhớ máy chủ)

function check({ data, error }) {
  if (error) throw error;
  return data;
}
const chuoi = (v, ten, toiThieu, toiDa, batBuoc = true) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (!s && !batBuoc) return '';
  if (s.length < toiThieu || s.length > toiDa) throw new AppError(400, 'INVALID_INPUT', `${ten} cần từ ${toiThieu} đến ${toiDa} ký tự.`);
  return s;
};
const laHttp = (s) => { try { return ['http:', 'https:'].includes(new URL(s).protocol); } catch { return false; } };

export async function layTuyChonDangKy() {
  const [khoa, nganh] = await Promise.all([
    supabase.from('faculty').select('faculty_id, name').order('faculty_id').then(check),
    supabase.from('major').select('major_id, faculty_id, name').order('major_id').then(check),
  ]);
  return {
    faculties: khoa.map((k) => ({ id: k.faculty_id, name: k.name })),
    majors: nganh.map((m) => ({ id: m.major_id, facultyId: m.faculty_id, name: m.name })),
  };
}

function guiEmailMa(email, ma) {
  if (process.env.NODE_ENV === 'production') {
    console.warn('[Đăng ký] Chưa có dịch vụ email: không gửi được mã xác thực (production không in mã ra log).');
    return;
  }
  console.log(`[Đăng ký] Mã xác thực email cho ${email}: ${ma} (hiệu lực 10 phút; chưa có dịch vụ email nên in ra log)`);
}

async function taoMaXacThuc(accountId, email) {
  const now = new Date().toISOString();
  check(await supabase.from('verification_code').update({ consumed_at: now }).eq('account_id', accountId).eq('purpose', 'Email_Verify').is('consumed_at', null));
  const ma = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  check(await supabase.from('verification_code').insert({
    account_id: accountId, purpose: 'Email_Verify', code_hash: sha256(`${accountId}:${ma}`), expires_at: new Date(Date.now() + MA_HET_HAN_MS).toISOString(),
  }));
  guiEmailMa(email, ma);
  guiGanNhat.set(email, Date.now());
}

// Đọc và kiểm tra dữ liệu đăng ký theo vai trò (không chạm CSDL)
export function docDangKy(body) {
  const b = body ?? {};
  const role = { student: 'Student', lecturer: 'Lecturer', business: 'Business' }[b.role];
  if (!role) throw new AppError(400, 'INVALID_INPUT', 'role phải là student, lecturer hoặc business.');
  const email = chuanHoaEmail(b.email);
  if (role === 'Business') {
    kiemTraEmailCong(email, 'business');
  } else {
    kiemTraEmailCong(email, 'uit');
    const laSv = email.endsWith('@gm.uit.edu.vn');
    if (role === 'Student' && !laSv) throw new AppError(400, 'INVALID_EMAIL', 'Sinh viên bắt buộc dùng email @gm.uit.edu.vn.');
    if (role === 'Lecturer' && laSv) throw new AppError(400, 'INVALID_EMAIL', 'Giảng viên dùng email @uit.edu.vn, không phải email sinh viên.');
  }
  if (!matKhauDuManh(b.password)) {
    throw new AppError(400, 'WEAK_PASSWORD', 'Mật khẩu cần ít nhất 8 ký tự, có chữ hoa, chữ thường, chữ số và ký tự đặc biệt.');
  }
  if (b.termsAccepted !== true) throw new AppError(400, 'TERMS_REQUIRED', 'Bạn cần đồng ý với quy chế để tạo tài khoản.');
  const chung = { role, email, password: b.password };
  if (role === 'Student') {
    const studentCode = chuoi(b.studentCode, 'MSSV', 8, 8);
    if (!/^\d{8}$/.test(studentCode) || studentCode !== email.split('@')[0]) throw new AppError(400, 'INVALID_INPUT', 'MSSV phải gồm 8 chữ số và trùng với phần trước @ của email.');
    if (!Number.isInteger(b.majorId) || b.majorId <= 0) throw new AppError(400, 'INVALID_INPUT', 'Hãy chọn ngành học.');
    return { ...chung, fullName: chuoi(b.fullName, 'Họ và tên', 2, 150), studentCode, majorId: b.majorId };
  }
  if (role === 'Lecturer') {
    const lecturerCode = chuoi(b.lecturerCode, 'Mã giảng viên', 3, 20);
    if (!RE_MA_GV.test(lecturerCode)) throw new AppError(400, 'INVALID_INPUT', 'Mã giảng viên chỉ gồm chữ, số, gạch nối hoặc gạch dưới.');
    if (!Number.isInteger(b.facultyId) || b.facultyId <= 0) throw new AppError(400, 'INVALID_INPUT', 'Hãy chọn khoa.');
    return { ...chung, fullName: chuoi(b.fullName, 'Họ và tên', 2, 150), lecturerCode, facultyId: b.facultyId };
  }
  const taxCode = chuoi(b.taxCode, 'Mã số thuế', 10, 14);
  if (!RE_MST.test(taxCode)) throw new AppError(400, 'INVALID_INPUT', 'Mã số thuế gồm 10 chữ số (có thể kèm -XXX của chi nhánh) hoặc 13 chữ số.');
  const website = chuoi(b.website, 'Website', 0, 255, false);
  if (website && !laHttp(website)) throw new AppError(400, 'INVALID_INPUT', 'Website phải bắt đầu bằng http:// hoặc https://.');
  return {
    ...chung, companyName: chuoi(b.companyName, 'Tên doanh nghiệp', 3, 255), taxCode, website,
    industry: chuoi(b.industry, 'Lĩnh vực', 0, 150, false), address: chuoi(b.address, 'Địa chỉ', 0, 255, false), description: chuoi(b.description, 'Giới thiệu', 0, 2000, false),
  };
}

export async function dangKy(v) {
  // Email đã dùng: tài khoản đã xác thực thì báo trùng; tài khoản chưa xác thực (đăng ký dở) thì làm lại từ đầu
  const cu = check(await supabase.from('account').select('account_id, email_verified_at').eq('email', v.email).maybeSingle());
  if (cu?.email_verified_at) throw new AppError(409, 'EMAIL_TAKEN', 'Email này đã có tài khoản. Hãy đăng nhập hoặc dùng "Quên mật khẩu".');
  if (cu) check(await supabase.from('account').delete().eq('account_id', cu.account_id)); // xóa kèm profile và mã cũ

  if (v.role === 'Student') {
    if (!check(await supabase.from('major').select('major_id').eq('major_id', v.majorId).maybeSingle())) throw new AppError(400, 'INVALID_INPUT', 'Ngành học không tồn tại.');
  }
  if (v.role === 'Lecturer') {
    if (!check(await supabase.from('faculty').select('faculty_id').eq('faculty_id', v.facultyId).maybeSingle())) throw new AppError(400, 'INVALID_INPUT', 'Khoa không tồn tại.');
  }

  const { data: tk, error } = await supabase.from('account').insert({
    email: v.email, password_hash: await bamMatKhau(v.password), role: v.role, is_active: true, terms_accepted_at: new Date().toISOString(),
  }).select('account_id').single();
  if (error?.code === '23505') throw new AppError(409, 'EMAIL_TAKEN', 'Email này đã có tài khoản. Hãy đăng nhập hoặc dùng "Quên mật khẩu".');
  if (error) throw error;

  const hoSo = v.role === 'Student'
    ? supabase.from('student_profile').insert({ student_id: tk.account_id, full_name: v.fullName, student_code: v.studentCode, major_id: v.majorId })
    : v.role === 'Lecturer'
      ? supabase.from('lecturer_profile').insert({ lecturer_id: tk.account_id, full_name: v.fullName, lecturer_code: v.lecturerCode, faculty_id: v.facultyId })
      : supabase.from('business_profile').insert({
        business_id: tk.account_id, company_name: v.companyName, tax_code: v.taxCode, website: v.website || null, industry: v.industry || null,
        address: v.address || null, description: v.description || null, verified_status: 'Pending',
      });
  const { error: loiHoSo } = await hoSo;
  if (loiHoSo) {
    await supabase.from('account').delete().eq('account_id', tk.account_id); // hoàn tác để không còn tài khoản thiếu hồ sơ
    if (loiHoSo.code === '23505') {
      const ten = v.role === 'Student' ? 'MSSV' : v.role === 'Lecturer' ? 'Mã giảng viên' : 'Mã số thuế';
      throw new AppError(409, 'CODE_TAKEN', `${ten} này đã được dùng cho một tài khoản khác.`);
    }
    throw loiHoSo;
  }
  await taoMaXacThuc(tk.account_id, v.email);
  return { email: v.email, role: v.role, resendAfter: GUI_LAI_SAU_S };
}

async function timChuaXacThuc(email) {
  const tk = check(await supabase.from('account').select('account_id, role, email_verified_at, is_active').eq('email', email).maybeSingle());
  return tk && !tk.email_verified_at && tk.is_active ? tk : null;
}

export async function guiLaiMa(email) {
  const truoc = guiGanNhat.get(email);
  if (truoc && Date.now() - truoc < GUI_LAI_SAU_S * 1000) {
    const con = Math.ceil((truoc + GUI_LAI_SAU_S * 1000 - Date.now()) / 1000);
    const e = new AppError(429, 'RESEND_TOO_SOON', `Hãy chờ ${con} giây rồi gửi lại.`);
    e.retryAfter = con;
    throw e;
  }
  guiGanNhat.set(email, Date.now());
  const tk = await timChuaXacThuc(email);
  if (tk) await taoMaXacThuc(tk.account_id, email); // không có tài khoản / đã xác thực: vẫn trả như bình thường
  return { resendAfter: GUI_LAI_SAU_S };
}

export async function xacThucEmail(email, ma) {
  const hetHan = new AppError(410, 'CODE_EXPIRED', 'Mã xác thực đã hết hạn. Hãy gửi lại email để nhận mã mới.');
  const tk = await timChuaXacThuc(email);
  if (!tk) throw hetHan;
  const dong = check(await supabase.from('verification_code').select('code_id, code_hash, expires_at, attempt_count')
    .eq('account_id', tk.account_id).eq('purpose', 'Email_Verify').is('consumed_at', null).order('created_at', { ascending: false }).limit(1).maybeSingle());
  if (!dong || new Date(dong.expires_at) <= new Date()) throw hetHan;
  if (dong.attempt_count >= MA_SAI_TOI_DA) throw new AppError(429, 'TOO_MANY_ATTEMPTS', 'Nhập sai mã quá nhiều lần. Hãy gửi lại email để nhận mã mới.');
  if (sha256(`${tk.account_id}:${ma}`) !== dong.code_hash) {
    check(await supabase.from('verification_code').update({ attempt_count: dong.attempt_count + 1 }).eq('code_id', dong.code_id));
    throw new AppError(400, 'INVALID_CODE', 'Mã xác thực không đúng.');
  }
  const now = new Date().toISOString();
  const daDung = check(await supabase.from('verification_code').update({ consumed_at: now }).eq('code_id', dong.code_id).is('consumed_at', null).select('code_id'));
  if (!daDung.length) throw hetHan; // hai yêu cầu cùng lúc: chỉ một cái được dùng mã
  check(await supabase.from('account').update({ email_verified_at: now }).eq('account_id', tk.account_id));
  return { role: tk.role };
}
