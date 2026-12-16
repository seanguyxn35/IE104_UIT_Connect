// Kiểm thử đăng ký tài khoản (/api/auth/register*): SV, GV, DN; xác thực email; đăng nhập sau khi kích hoạt.
// Điều kiện: máy chủ chạy AUTH_MODE=session; chạy lại nhiều lần vẫn được (tự dọn các email "testdk").
// Chạy: cd backend && npm run test:dang-ky        (BASE_URL mặc định http://localhost:3000)
// Mã xác thực chỉ in ra log máy chủ, nên test tự ghi một mã đã biết vào verification_code (chỉ lưu bản băm) để kiểm tra bước xác thực.
import crypto from 'node:crypto';
import { config } from '../src/config.js';
import { supabase } from '../src/db.js';

const BASE = process.env.BASE_URL || `http://localhost:${config.port}`;
const SV = '99990001@gm.uit.edu.vn', SV2 = '99990002@gm.uit.edu.vn', GV = 'testdk.gv@uit.edu.vn', DN = 'testdk.dn@rd-dk.example';
const MK = 'MatKhau@123';
const EMAILS = [SV, SV2, GV, DN, 'testdk.dn2@rd-dk.example'];
let dat = 0, truot = 0;
const kiem = (ten, dk, ct) => {
  if (dk) { dat++; console.log(`  ĐẠT   ${ten}`); } else { truot++; console.log(`  TRƯỢT ${ten}${ct !== undefined ? ` → ${JSON.stringify(ct).slice(0, 300)}` : ''}`); }
};
async function goi(method, duong, body) {
  const res = await fetch(BASE + duong, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
const ok = ({ data, error }) => { if (error) throw error; return data; };
async function don() {
  ok(await supabase.from('account').delete().in('email', EMAILS)); // xóa kèm profile và mã (ON DELETE CASCADE)
}
// Ghi đè mã xác thực chưa dùng bằng mã đã biết
async function datMa(email, ma) {
  const tk = ok(await supabase.from('account').select('account_id').eq('email', email).single());
  ok(await supabase.from('verification_code').update({ consumed_at: new Date().toISOString() }).eq('account_id', tk.account_id).eq('purpose', 'Email_Verify').is('consumed_at', null));
  ok(await supabase.from('verification_code').insert({ account_id: tk.account_id, purpose: 'Email_Verify', code_hash: crypto.createHash('sha256').update(`${tk.account_id}:${ma}`).digest('hex'), expires_at: new Date(Date.now() + 600000).toISOString() }));
  return tk.account_id;
}
const dangNhap = (email, portal) => goi('POST', '/api/auth/login', { email, password: MK, portal });

async function chay() {
  console.log(`Máy chủ: ${BASE}\n`);
  await don();
  const R = '/api/auth/register';
  try {
    console.log('1. Danh mục');
    let r = await goi('GET', R + '/options');
    kiem('options: có khoa và ngành thật', r.status === 200 && r.data.faculties.length >= 6 && r.data.majors.length > 0 && r.data.majors.every((m) => m.facultyId), r.status);
    const nganh = r.data.majors[0], khoa = r.data.faculties[0];

    console.log('\n2. Đăng ký sinh viên: kiểm tra đầu vào');
    const sv = (o = {}) => ({ role: 'student', email: SV, password: MK, termsAccepted: true, fullName: 'Nguyễn Thử Nghiệm', studentCode: '99990001', majorId: nganh.id, ...o });
    const loi = async (ten, o, ma = 400) => { const x = await goi('POST', R, sv(o)); kiem(ten, x.status === ma, { status: x.status, d: x.data }); };
    await loi('role sai', { role: 'admin' });
    await loi('Email không phải @gm.uit.edu.vn', { email: 'a@gmail.com' }, 403);
    await loi('Email sinh viên không phải MSSV 8 số', { email: 'nguyenvana@gm.uit.edu.vn' });
    await loi('Giảng viên (email @uit.edu.vn) đăng ký như sinh viên', { email: 'abc@uit.edu.vn' });
    await loi('MSSV không trùng email', { studentCode: '99990009' });
    await loi('Mật khẩu yếu', { password: 'abc12345' });
    await loi('Chưa đồng ý quy chế', { termsAccepted: false });
    await loi('Thiếu họ tên', { fullName: '' });
    await loi('Ngành không tồn tại', { majorId: 99999 });
    await loi('Thiếu ngành', { majorId: undefined });
    kiem('Chưa tạo tài khoản nào sau các lần lỗi', ok(await supabase.from('account').select('account_id').eq('email', SV)).length === 0);

    console.log('\n3. Đăng ký sinh viên → xác thực → đăng nhập');
    r = await goi('POST', R, sv());
    kiem('Đăng ký hợp lệ → 201', r.status === 201 && r.data.email === SV && r.data.resendAfter === 60 && !('password' in r.data), r.data);
    let tk = ok(await supabase.from('account').select('account_id,role,email_verified_at,terms_accepted_at,password_hash').eq('email', SV).single());
    kiem('CSDL: role Student, chưa xác thực email, có thời điểm đồng ý quy chế, mật khẩu đã băm', tk.role === 'Student' && !tk.email_verified_at && tk.terms_accepted_at && tk.password_hash.startsWith('scrypt$'), tk);
    const sp = ok(await supabase.from('student_profile').select('full_name,student_code,major_id').eq('student_id', tk.account_id).single());
    kiem('Có student_profile đúng dữ liệu', sp.student_code === '99990001' && sp.major_id === nganh.id && sp.full_name === 'Nguyễn Thử Nghiệm', sp);
    r = await dangNhap(SV, 'uit');
    kiem('Chưa xác thực email → đăng nhập 403 EMAIL_NOT_VERIFIED', r.status === 403 && r.data.code === 'EMAIL_NOT_VERIFIED', r.data);
    r = await goi('POST', R, sv({ email: SV2, studentCode: '99990002' }));
    await goi('POST', R, sv({ email: SV2, studentCode: '99990002' }));
    kiem('Đăng ký lại khi chưa xác thực (làm lại từ đầu) → vẫn 201', (await goi('POST', R, sv({ email: SV2, studentCode: '99990002' }))).status === 201);
    kiem('Chỉ còn một tài khoản cho email đó', ok(await supabase.from('account').select('account_id').eq('email', SV2)).length === 1);
    r = await goi('POST', R + '/verify', { email: SV, code: '12ab' });
    kiem('Mã sai định dạng → 400', r.status === 400);
    await datMa(SV, '123456');
    r = await goi('POST', R + '/verify', { email: SV, code: '654321' });
    kiem('Mã sai → 400 INVALID_CODE', r.status === 400 && r.data.code === 'INVALID_CODE', r.data);
    r = await goi('POST', R + '/verify', { email: SV, code: '123456' });
    kiem('Mã đúng → 200, kèm vai trò', r.status === 200 && r.data.role === 'Student', r.data);
    kiem('CSDL: đã có email_verified_at', !!ok(await supabase.from('account').select('email_verified_at').eq('email', SV).single()).email_verified_at);
    kiem('Dùng lại mã đã dùng → 410', (await goi('POST', R + '/verify', { email: SV, code: '123456' })).status === 410);
    r = await dangNhap(SV, 'uit');
    kiem('Đăng nhập được sau khi kích hoạt (cổng UIT SSO) và là Student', r.status === 200 && r.data.user?.role === 'Student', r.data);
    kiem('Đăng ký lại email đã xác thực → 409 EMAIL_TAKEN', (await goi('POST', R, sv())).data.code === 'EMAIL_TAKEN');
    r = await goi('POST', R, sv({ email: SV2, studentCode: '99990001' }));
    kiem('MSSV đã dùng cho tài khoản khác → 400 (khác email) hoặc 409', [400, 409].includes(r.status), r);
    kiem('Không để lại tài khoản thiếu hồ sơ khi lỗi trùng mã', ok(await supabase.from('student_profile').select('student_id').eq('student_code', '99990001')).length === 1);

    console.log('\n4. Quá nhiều lần nhập sai mã');
    await datMa(SV2, '111111');
    for (let i = 0; i < 5; i++) await goi('POST', R + '/verify', { email: SV2, code: '000000' });
    r = await goi('POST', R + '/verify', { email: SV2, code: '111111' });
    kiem('Sai 5 lần thì mã đúng cũng bị khóa → 429', r.status === 429, r);
    r = await goi('POST', R + '/resend', { email: SV2 });
    kiem('Gửi lại ngay sau khi đăng ký → 429 RESEND_TOO_SOON (chờ 60 giây)', r.status === 429 && r.data.code === 'RESEND_TOO_SOON', r);
    kiem('resend thiếu email → 400', (await goi('POST', R + '/resend', {})).status === 400);

    console.log('\n5. Giảng viên');
    const gv = (o = {}) => ({ role: 'lecturer', email: GV, password: MK, termsAccepted: true, fullName: 'Trần Thử Giảng', lecturerCode: 'TESTDK01', facultyId: khoa.id, ...o });
    kiem('Giảng viên dùng email sinh viên → 400', (await goi('POST', R, gv({ email: '99990003@gm.uit.edu.vn' }))).status === 400);
    kiem('Thiếu mã giảng viên → 400; khoa không tồn tại → 400', (await goi('POST', R, gv({ lecturerCode: '' }))).status === 400 && (await goi('POST', R, gv({ facultyId: 99999 }))).status === 400);
    r = await goi('POST', R, gv());
    kiem('Đăng ký giảng viên → 201 và có lecturer_profile', r.status === 201 && ok(await supabase.from('lecturer_profile').select('lecturer_id').eq('lecturer_code', 'TESTDK01')).length === 1, r.data);
    await datMa(GV, '222222');
    kiem('Xác thực → đăng nhập được với vai trò Lecturer', (await goi('POST', R + '/verify', { email: GV, code: '222222' })).status === 200 && (await dangNhap(GV, 'uit')).data.user?.role === 'Lecturer');

    console.log('\n6. Doanh nghiệp');
    const dn = (o = {}) => ({ role: 'business', email: DN, password: MK, termsAccepted: true, companyName: 'Công ty Thử Nghiệm Đăng Ký', taxCode: '0399990001', industry: 'Phần mềm', website: 'https://thu.example', address: 'TP. HCM', description: 'Mô tả thử', ...o });
    const lDn = async (ten, o, ma = 400) => { const x = await goi('POST', R, dn(o)); kiem(ten, x.status === ma, { s: x.status, d: x.data }); };
    await lDn('Email UIT không được đăng ký là doanh nghiệp', { email: 'a@uit.edu.vn' }, 403);
    await lDn('Mã số thuế sai định dạng', { taxCode: 'ABC123' });
    await lDn('Tên công ty quá ngắn', { companyName: 'ab' });
    await lDn('Website sai', { website: 'ftp://x' });
    r = await goi('POST', R, dn());
    kiem('Đăng ký doanh nghiệp → 201', r.status === 201, r.data);
    const bp = ok(await supabase.from('business_profile').select('verified_status,tax_code,company_name').eq('business_id', ok(await supabase.from('account').select('account_id').eq('email', DN).single()).account_id).single());
    kiem('Hồ sơ DN ở trạng thái Pending, đúng mã số thuế', bp.verified_status === 'Pending' && bp.tax_code === '0399990001', bp);
    r = await goi('POST', R, dn({ email: 'testdk.dn2@rd-dk.example' }));
    kiem('Mã số thuế đã dùng → 409 CODE_TAKEN, không để lại tài khoản', r.status === 409 && r.data.code === 'CODE_TAKEN' && ok(await supabase.from('account').select('account_id').eq('email', 'testdk.dn2@rd-dk.example')).length === 0, r);
    await datMa(DN, '333333');
    kiem('Xác thực → đăng nhập bằng cổng Email & mật khẩu, vai trò Business', (await goi('POST', R + '/verify', { email: DN, code: '333333' })).status === 200 && (await dangNhap(DN, 'business')).data.user?.role === 'Business');
    kiem('Doanh nghiệp mới đăng nhập vào được /api/business-profile, trạng thái Pending', await (async () => {
      const lg = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: DN, password: MK, portal: 'business' }) });
      const ck = (lg.headers.get('set-cookie') || '').split(';')[0];
      const p = await (await fetch(BASE + '/api/business-profile', { headers: { Cookie: ck } })).json();
      return p.verifiedStatus === 'Pending';
    })());
  } finally {
    await don();
  }
  console.log(`\nKết quả: ${dat} đạt, ${truot} trượt`);
  process.exit(truot ? 1 : 0);
}
chay().catch((e) => { console.error(e); process.exit(1); });
