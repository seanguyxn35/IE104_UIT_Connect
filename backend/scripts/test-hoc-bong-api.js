// Kiểm thử API học bổng & tài trợ phía SV (SV-10) và API công khai /api/public/scholarships.
// Điều kiện: đã chạy migrations/020_sv_hoc_bong_ung_tuyen.sql và seed_scholarship.sql; máy chủ đang chạy với AUTH_MODE=session.
// Chạy: cd backend && npm run test:hoc-bong        (BASE_URL mặc định http://localhost:3000)
// Dùng SV 9101 (đủ điều kiện V-Tech), SV 9102, DN 9501. Dọn đơn thử của hai SV trên các chương trình 9051–9061 khi xong.
// Chương trình thử đóng hạn: tạm đổi hạn của 9058 về hôm qua rồi trả lại.
import { config } from '../src/config.js';
import { supabase } from '../src/db.js';

const BASE = process.env.BASE_URL || `http://localhost:${config.port}`;
let dat = 0, truot = 0;
const kiem = (ten, dk, ct) => {
  if (dk) { dat++; console.log(`  ĐẠT   ${ten}`); } else { truot++; console.log(`  TRƯỢT ${ten}${ct !== undefined ? ` → ${JSON.stringify(ct).slice(0, 300)}` : ''}`); }
};
async function goi(method, duong, { body, cookie } = {}) {
  const res = await fetch(BASE + duong, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json().catch(() => ({})), cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}
const dangNhap = async (email, portal) => (await goi('POST', '/api/auth/login', { body: { email, password: 'MatKhau@123', portal } })).cookie;
const ok = ({ data, error }) => { if (error) throw error; return data; };

const IDS = Array.from({ length: 11 }, (_, i) => 9051 + i);
async function don() {
  ok(await supabase.from('scholarship_application').delete().in('student_id', [9101, 9102]).in('program_id', IDS));
}

async function chay() {
  console.log(`Máy chủ: ${BASE}\n`);
  await don();
  const sv = await dangNhap('23529101@gm.uit.edu.vn', 'uit');
  const sv2 = await dangNhap('23529102@gm.uit.edu.vn', 'uit');
  const dn = await dangNhap('test.dn@vtech-global.example', 'business');
  const han58 = ok(await supabase.from('scholarship_program').select('deadline').eq('program_id', 9058).single()).deadline;
  try {
    console.log('1. Danh sách và chi tiết');
    let r = await goi('GET', '/api/student-scholarships', { cookie: sv });
    kiem('GET danh sách 200, có ≥ 9 chương trình', r.status === 200 && r.data.programs?.length >= 9, r.status);
    const vtech = r.data.programs?.find((p) => p.code === 'VTECH-AI-2026');
    kiem('V-Tech: nhà tài trợ là doanh nghiệp thật, đủ điều kiện cho SV 9101', vtech?.provider.name === 'V-Tech Global' && vtech.eligibility.eligible === true, vtech);
    const fpt = r.data.programs?.find((p) => p.code === 'FPT-AIC-2026');
    kiem('FPT: logo lấy từ hồ sơ doanh nghiệp', /^\/assets\/img\//.test(fpt?.provider.logoUrl ?? ''), fpt?.provider);
    kiem('FPT: chưa đủ điều kiện vì thiếu điểm rèn luyện, lý do không lộ điểm', fpt?.eligibility.eligible === false && fpt.eligibility.reasons.length > 0, fpt?.eligibility);
    kiem('Không lộ GPA / ĐRL của SV trong phản hồi', !/"gpa"|trainingScore|student_code|8\.2/.test(JSON.stringify(r.data.programs.map((p) => p.eligibility))), null);
    r = await goi('GET', '/api/student-scholarships/vtech-ai-2026', { cookie: sv });
    kiem('Chi tiết 200 (mã không phân biệt hoa thường), có quyền lợi và yêu cầu', r.status === 200 && r.data.benefits.length > 0 && r.data.requirements.minGpa === 8, r.data);
    kiem('Chi tiết mã không tồn tại → 404 PROGRAM_NOT_FOUND', (await goi('GET', '/api/student-scholarships/KHONG-CO-123', { cookie: sv })).data.code === 'PROGRAM_NOT_FOUND');
    kiem('Mã sai định dạng → 400', (await goi('GET', '/api/student-scholarships/a%20b', { cookie: sv })).status === 400);

    console.log('\n2. Phân quyền');
    kiem('Chưa đăng nhập → 401', (await goi('GET', '/api/student-scholarships')).status === 401);
    kiem('DN gọi API SV → 403', (await goi('GET', '/api/student-scholarships', { cookie: dn })).status === 403);

    console.log('\n3. Ứng tuyển');
    const nop = (ma, body, cookie = sv) => goi('POST', `/api/student-scholarships/${ma}/applications`, { body, cookie });
    kiem('Thiếu shareScores → 400 INVALID_INPUT', (await nop('VTECH-AI-2026', { message: 'x' })).data.code === 'INVALID_INPUT');
    kiem('Lời nhắn > 500 ký tự → 400', (await nop('VTECH-AI-2026', { shareScores: true, message: 'a'.repeat(501) })).status === 400);
    kiem('Chương trình xét GPA mà không đồng ý gửi điểm → 400 SHARE_SCORES_REQUIRED', (await nop('VTECH-AI-2026', { shareScores: false })).data.code === 'SHARE_SCORES_REQUIRED');
    kiem('Quỹ đề tài thiếu tên đề tài → 400', (await nop('VNPT-NLP-2026', { shareScores: false })).status === 400);
    kiem('Chưa đủ điều kiện (FPT cần ĐRL) → 409 NOT_ELIGIBLE', (await nop('FPT-AIC-2026', { shareScores: true })).data.code === 'NOT_ELIGIBLE');
    kiem('Sai khoa (Bosch chỉ KTMT/CNPM) → 409 NOT_ELIGIBLE', (await nop('BOSCH-IOT-2026', { shareScores: true })).data.code === 'NOT_ELIGIBLE');
    kiem('Chương trình không tồn tại → 404', (await nop('KHONG-CO-123', { shareScores: false })).status === 404);

    r = await nop('VTECH-AI-2026', { shareScores: true, message: 'Em quan tâm AI.' });
    kiem('Ứng tuyển hợp lệ → 201 Submitted', r.status === 201 && r.data.status === 'Submitted', r.data);
    const donId = r.data.id;
    const dong = ok(await supabase.from('scholarship_application').select('cv_snapshot, share_scores, student_id').eq('application_id', donId).single());
    kiem('Bản chụp CV lưu đúng SV, có GPA vì SV đồng ý', dong.student_id === 9101 && dong.share_scores && dong.cv_snapshot?.university?.gpa != null, dong.cv_snapshot?.university);
    kiem('Nộp lần hai → 409 ALREADY_APPLIED', (await nop('VTECH-AI-2026', { shareScores: true })).data.code === 'ALREADY_APPLIED');
    const dongSongSong = await Promise.all([nop('MOMO-FIN-2026', { shareScores: true }), nop('MOMO-FIN-2026', { shareScores: true })]);
    kiem('Hai yêu cầu cùng lúc: đúng một 201, một 409', dongSongSong.map((x) => x.status).sort().join() === '201,409', dongSongSong.map((x) => x.status));
    r = await nop('VNPT-NLP-2026', { shareScores: false, proposalTitle: 'Hỏi đáp tiếng Việt cho y tế' });
    kiem('Chương trình không xét điểm (quỹ VNPT): nộp không gửi GPA → 201, bản chụp không có GPA', r.status === 201 &&
      ok(await supabase.from('scholarship_application').select('cv_snapshot').eq('application_id', r.data.id).single()).cv_snapshot.university.gpa == null, r.data);

    console.log('\n4. Đã ứng tuyển và rút đơn');
    r = await goi('GET', '/api/student-scholarships/applications', { cookie: sv });
    kiem('Danh sách đơn của SV 9101 có V-Tech, kèm chương trình', r.status === 200 && r.data.applications.some((a) => a.id === donId && a.program.code === 'VTECH-AI-2026'), r.status);
    r = await goi('GET', '/api/student-scholarships', { cookie: sv });
    kiem('Danh sách chương trình đánh dấu đã ứng tuyển', r.data.programs.find((p) => p.code === 'VTECH-AI-2026').application?.status === 'Submitted');
    kiem('SV khác không thấy đơn của SV 9101', (await goi('GET', '/api/student-scholarships/applications', { cookie: sv2 })).data.applications.every((a) => a.id !== donId));
    kiem('SV khác rút đơn của người khác → 404', (await goi('POST', `/api/student-scholarships/applications/${donId}/withdraw`, { cookie: sv2 })).status === 404);
    kiem('Mã đơn sai → 400', (await goi('POST', '/api/student-scholarships/applications/abc/withdraw', { cookie: sv })).status === 400);
    kiem('Rút đơn → 200 Withdrawn', (await goi('POST', `/api/student-scholarships/applications/${donId}/withdraw`, { cookie: sv })).data.status === 'Withdrawn');
    kiem('Rút lần hai → 409 INVALID_STATE', (await goi('POST', `/api/student-scholarships/applications/${donId}/withdraw`, { cookie: sv })).data.code === 'INVALID_STATE');
    kiem('Sau khi rút, nộp lại → 201 (dùng lại dòng cũ)', (await nop('VTECH-AI-2026', { shareScores: true })).status === 201);
    kiem('Chỉ có một dòng đơn cho (V-Tech, SV 9101)', ok(await supabase.from('scholarship_application').select('application_id').eq('program_id', 9052).eq('student_id', 9101)).length === 1);

    console.log('\n5. Quá hạn');
    ok(await supabase.from('scholarship_program').update({ deadline: new Date(Date.now() - 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }) }).eq('program_id', 9058));
    kiem('Hết hạn → 409 PROGRAM_CLOSED', (await nop('KMS-QA-2026', { shareScores: false }, sv2)).data.code === 'PROGRAM_CLOSED');
    kiem('Chương trình quá hạn không còn trong danh sách', !(await goi('GET', '/api/student-scholarships', { cookie: sv2 })).data.programs.some((p) => p.code === 'KMS-QA-2026'));

    console.log('\n6. API công khai');
    r = await goi('GET', '/api/public/scholarships');
    kiem('Không cần đăng nhập → 200, có chương trình', r.status === 200 && r.data.programs.length >= 8, r.status);
    kiem('Không có dữ liệu cá nhân (đơn, email, MSSV, điểm)', !/application|email|student|gpa":|8\.2|@/i.test(JSON.stringify(r.data).replace(/"minGpa"/g, '')), null);
    kiem('Không có chương trình quá hạn', !r.data.programs.some((p) => p.code === 'KMS-QA-2026'));
  } finally {
    ok(await supabase.from('scholarship_program').update({ deadline: han58 }).eq('program_id', 9058));
    await don();
  }
  console.log(`\nKết quả: ${dat} đạt, ${truot} trượt`);
  process.exit(truot ? 1 : 0);
}
chay().catch((e) => { console.error(e); process.exit(1); });
