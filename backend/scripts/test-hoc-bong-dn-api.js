// Kiểm thử API học bổng & tài trợ phía DN (DN-10, /api/business-scholarships) cùng luồng SV nhìn thấy / ứng tuyển.
// Điều kiện: đã chạy migrations/020 và seed_scholarship.sql; máy chủ đang chạy với AUTH_MODE=session.
// Chạy: cd backend && npm run test:hoc-bong-dn        (BASE_URL mặc định http://localhost:3000)
// Dùng DN 9501 (chủ chương trình), DN 9511 (người ngoài), SV 9101 / 9102. Chương trình thử có tiền tố "[TEST DN10]" và bị xóa khi xong.
import { config } from '../src/config.js';
import { supabase } from '../src/db.js';

const BASE = process.env.BASE_URL || `http://localhost:${config.port}`;
const TT = '[TEST DN10]';
let dat = 0, truot = 0;
const kiem = (ten, dk, ct) => {
  if (dk) { dat++; console.log(`  ĐẠT   ${ten}`); } else { truot++; console.log(`  TRƯỢT ${ten}${ct !== undefined ? ` → ${JSON.stringify(ct).slice(0, 300)}` : ''}`); }
};
async function goi(method, duong, { body, cookie } = {}) {
  const res = await fetch(BASE + duong, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json().catch(() => ({})), cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}
const dangNhap = async (email, portal) => (await goi('POST', '/api/auth/login', { body: { email, password: 'MatKhau@123', portal } })).cookie;
// Chương trình DN đăng phải qua Admin duyệt (migration 022): thử nghiệm gọi thẳng hàm duyệt của CSDL, như Admin 9001 bấm "Duyệt"
const duyet = async (id) => { const { data, error } = await supabase.rpc('admin_duyet_hoc_bong', { p_admin_id: 9001, p_program_id: id, p_decision: 'Approved', p_reason: null }); if (error) throw error; return data; };
const ok = ({ data, error }) => { if (error) throw error; return data; };
const ngay = (n) => new Date(Date.now() + n * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

async function don() {
  const ids = ok(await supabase.from('scholarship_program').select('program_id').eq('provider_business_id', 9501).like('title', `${TT}%`)).map((p) => p.program_id);
  if (!ids.length) return;
  ok(await supabase.from('scholarship_application').delete().in('program_id', ids));
  ok(await supabase.from('scholarship_program').delete().in('program_id', ids)); // khoa được nhận xóa theo
}
const mau = (o = {}) => ({
  type: 'Scholarship', title: `${TT} Học bổng thử nghiệm`, description: 'Học bổng dùng để kiểm thử, sẽ bị xóa sau khi chạy xong.',
  amount: 12000000, amountUnit: 'Per_Slot', slots: 1, deadline: ngay(20), status: 'Open', benefits: ['Thực tập'], facultyIds: [], ...o,
});

async function chay() {
  console.log(`Máy chủ: ${BASE}\n`);
  await don();
  const dn = await dangNhap('test.dn@vtech-global.example', 'business');
  const ngoai = await dangNhap('test.dn9511@rd-partner.example', 'business');
  const sv1 = await dangNhap('23529101@gm.uit.edu.vn', 'uit');
  const sv2 = await dangNhap('23529102@gm.uit.edu.vn', 'uit');
  const B = '/api/business-scholarships';
  const tao = (o, cookie = dn) => goi('POST', B, { body: mau(o), cookie });
  try {
    console.log('1. Phân quyền và danh mục');
    kiem('Chưa đăng nhập → 401', (await goi('GET', B)).status === 401);
    kiem('SV gọi API DN → 403', (await goi('GET', B, { cookie: sv1 })).status === 403);
    let r = await goi('GET', `${B}/options`, { cookie: dn });
    kiem('options: có lĩnh vực và khoa', r.status === 200 && r.data.fields.length > 5 && r.data.faculties.length >= 6, r.status);
    const khoa1 = r.data.faculties[0].id;
    r = await goi('GET', B, { cookie: dn });
    kiem('Danh sách: DN 9501 thấy chương trình V-Tech có sẵn, kèm số đơn', r.status === 200 && r.data.programs.some((p) => p.code === 'VTECH-AI-2026' && p.applications), r.data.programs?.length);
    kiem('Danh sách của DN khác không lẫn chương trình của V-Tech', !(await goi('GET', B, { cookie: ngoai })).data.programs.some((p) => p.code === 'VTECH-AI-2026'));

    console.log('\n2. Kiểm tra đầu vào (400)');
    const loi400 = async (ten, o) => kiem(ten, (await tao(o)).status === 400, o);
    await loi400('Thiếu tên', { title: '' });
    await loi400('Tạo mới với status Closed', { status: 'Closed' });
    await loi400('Loại sai', { type: 'X' });
    await loi400('Đơn vị sai', { amountUnit: 'X' });
    await loi400('Mức hỗ trợ = 0', { amount: 0 });
    await loi400('Hạn nộp không có thật (30/02)', { deadline: '2030-02-30' });
    await loi400('Đăng (Open) với hạn nộp đã qua', { deadline: ngay(-1) });
    await loi400('Năm học tối thiểu > tối đa', { minStudyYear: 4, maxStudyYear: 2 });
    await loi400('GPA 11', { minGpa: 11 });
    await loi400('Khoa không tồn tại', { facultyIds: [99999] });
    await loi400('Lĩnh vực không tồn tại', { fieldId: 99999 });
    kiem('Nháp với hạn nộp đã qua vẫn được lưu (chưa đăng)', (await tao({ deadline: ngay(-1), status: 'Draft', title: `${TT} Nháp hạn cũ` })).status === 201);

    console.log('\n3. Nháp → đăng → SV nhìn thấy');
    r = await tao({ status: 'Draft', title: `${TT} Nháp A`, minGpa: 5, minStudyYear: 1, maxStudyYear: 4, facultyIds: [khoa1], fieldId: 1 });
    kiem('Tạo nháp → 201, mã HB-..., status Draft', r.status === 201 && /^HB-\d{4}-/.test(r.data.code) && r.data.status === 'Draft' && r.data.visible === false, r.data);
    const A = r.data;
    kiem('Nháp: SV không thấy trong danh sách', !(await goi('GET', '/api/student-scholarships', { cookie: sv1 })).data.programs.some((p) => p.code === A.code));
    kiem('Nháp: SV mở bằng mã → 404', (await goi('GET', `/api/student-scholarships/${A.code}`, { cookie: sv1 })).status === 404);
    kiem('Nháp: SV nộp đơn → 404', (await goi('POST', `/api/student-scholarships/${A.code}/applications`, { cookie: sv1, body: { shareScores: true } })).status === 404);
    r = await goi('PUT', `${B}/${A.id}`, { cookie: dn, body: mau({ title: `${TT} Học bổng A`, minGpa: 5, minStudyYear: 1, maxStudyYear: 4, facultyIds: [khoa1], fieldId: 1 }) });
    kiem('Đăng (PUT status Open) → 200, chờ Admin duyệt nên SV chưa thấy', r.status === 200 && r.data.status === 'Pending_Approval' && !r.data.visible && r.data.requirements.facultyIds.length === 1, r.data);
    kiem('Chờ duyệt: SV chưa thấy trong danh sách và mở bằng mã → 404', !(await goi('GET', '/api/student-scholarships', { cookie: sv1 })).data.programs.some((p) => p.code === A.code) && (await goi('GET', `/api/student-scholarships/${A.code}`, { cookie: sv1 })).status === 404);
    kiem('Chờ duyệt: Đóng / Mở lại → 409 INVALID_STATE', (await goi('POST', `${B}/${A.id}/close`, { cookie: dn })).status === 409 && (await goi('POST', `${B}/${A.id}/reopen`, { cookie: dn })).status === 409);
    kiem('Admin duyệt → Open', (await duyet(A.id)).status === 'Open');
    r = await goi('GET', `/api/student-scholarships/${A.code}`, { cookie: sv1 });
    kiem('SV thấy đúng nhà tài trợ V-Tech và yêu cầu GPA ≥ 5', r.status === 200 && r.data.provider.name === 'V-Tech Global' && r.data.requirements.minGpa === 5, r.data.provider);
    kiem('Công khai /api/public/scholarships có chương trình mới', (await goi('GET', '/api/public/scholarships')).data.programs.some((p) => p.code === A.code));
    kiem('DN khác không sửa được (404)', (await goi('PUT', `${B}/${A.id}`, { cookie: ngoai, body: mau() })).status === 404);
    kiem('DN khác không đóng / xóa / xem đơn (404)', (await goi('POST', `${B}/${A.id}/close`, { cookie: ngoai })).status === 404
      && (await goi('DELETE', `${B}/${A.id}`, { cookie: ngoai })).status === 404 && (await goi('GET', `${B}/${A.id}/applications`, { cookie: ngoai })).status === 404);
    kiem('Mã không hợp lệ → 400', (await goi('PUT', `${B}/abc`, { cookie: dn, body: mau() })).status === 400);

    console.log('\n4. SV ứng tuyển, DN xem CV');
    const nop = (cookie, ma, body) => goi('POST', `/api/student-scholarships/${ma}/applications`, { cookie, body });
    kiem('SV 9101 ứng tuyển (đồng ý gửi điểm) → 201', (await nop(sv1, A.code, { shareScores: true, message: 'Em quan tâm chương trình.' })).status === 201);
    r = await goi('GET', `${B}/${A.id}/applications`, { cookie: dn });
    const d1 = r.data.applications?.[0];
    kiem('DN thấy 1 đơn kèm CV: tên, MSSV, GPA (SV đã đồng ý), lời nhắn', r.status === 200 && r.data.applications.length === 1 && d1.cv.fullName && d1.cv.studentCode && d1.cv.university.gpa != null && d1.message === 'Em quan tâm chương trình.', d1);
    kiem('Danh sách chương trình: đơn chờ = 1', (await goi('GET', B, { cookie: dn })).data.programs.find((p) => p.id === A.id).applications.pending === 1);

    console.log('\n5. Sửa khi đã có đơn');
    kiem('Đổi mức hỗ trợ → 409 HAS_APPLICATIONS', (await goi('PUT', `${B}/${A.id}`, { cookie: dn, body: mau({ title: `${TT} Học bổng A`, amount: 99000000, minGpa: 5, minStudyYear: 1, maxStudyYear: 4, facultyIds: [khoa1], fieldId: 1 }) })).data.code === 'HAS_APPLICATIONS');
    kiem('Đổi điều kiện GPA → 409', (await goi('PUT', `${B}/${A.id}`, { cookie: dn, body: mau({ title: `${TT} Học bổng A`, minGpa: 9, minStudyYear: 1, maxStudyYear: 4, facultyIds: [khoa1], fieldId: 1 }) })).status === 409);
    kiem('Chuyển về nháp → 409', (await goi('PUT', `${B}/${A.id}`, { cookie: dn, body: mau({ title: `${TT} Học bổng A`, status: 'Draft', minGpa: 5, minStudyYear: 1, maxStudyYear: 4, facultyIds: [khoa1], fieldId: 1 }) })).status === 409);
    kiem('Gia hạn hạn nộp và sửa mô tả vẫn được → 200', (await goi('PUT', `${B}/${A.id}`, { cookie: dn, body: mau({ title: `${TT} Học bổng A`, description: 'Mô tả đã cập nhật sau khi có đơn ứng tuyển.', deadline: ngay(40), minGpa: 5, minStudyYear: 1, maxStudyYear: 4, facultyIds: [khoa1], fieldId: 1 }) })).status === 200);
    kiem('Sửa chương trình đã đăng → quay về chờ duyệt (Pending_Approval)', ok(await supabase.from('scholarship_program').select('status').eq('program_id', A.id).single()).status === 'Pending_Approval');
    await duyet(A.id);
    kiem('Xóa chương trình đã có đơn → 409 HAS_APPLICATIONS', (await goi('DELETE', `${B}/${A.id}`, { cookie: dn })).data.code === 'HAS_APPLICATIONS');

    console.log('\n6. Xử lý đơn (slots = 1)');
    await nop(sv2, A.code, { shareScores: true }); // SV 9102 có thể chưa đủ điều kiện GPA → bỏ qua kết quả, kiểm tra ngay bên dưới
    let don2 = (await goi('GET', `${B}/${A.id}/applications`, { cookie: dn })).data.applications;
    if (don2.length < 2) { // SV 9102 không đủ điều kiện: tạo đơn trực tiếp để thử tranh suất
      ok(await supabase.from('scholarship_application').insert({ program_id: A.id, student_id: 9102, status: 'Submitted', share_scores: false, cv_snapshot: { fullName: 'SV 9102 (thử)' } }));
      don2 = (await goi('GET', `${B}/${A.id}/applications`, { cookie: dn })).data.applications;
    }
    const [id1, id2] = [d1.id, don2.find((x) => x.id !== d1.id).id];
    const qd = (id, status, cookie = dn) => goi('POST', `${B}/applications/${id}/decision`, { cookie, body: { status } });
    kiem('Trạng thái không hợp lệ → 400', (await qd(id1, 'Withdrawn')).status === 400 && (await qd(id1, 'Submitted')).status === 400);
    kiem('DN khác xử lý đơn → 404', (await qd(id1, 'Rejected', ngoai)).status === 404);
    kiem('Đơn không tồn tại → 404', (await qd(99999999, 'Rejected')).status === 404);
    kiem('Submitted → Under_Review → 200', (await qd(id1, 'Under_Review')).data.status === 'Under_Review');
    const song = await Promise.all([qd(id1, 'Awarded'), qd(id2, 'Awarded')]);
    kiem('Hai đơn cùng được trao khi chỉ còn 1 suất: đúng một 200, một 409 SLOTS_FULL', song.map((x) => x.status).sort().join() === '200,409' && song.some((x) => x.data.code === 'SLOTS_FULL'), song.map((x) => [x.status, x.data.code]));
    const trao = song[0].status === 200 ? id1 : id2, thua = trao === id1 ? id2 : id1;
    kiem('Đơn đã trao không đổi được nữa → 409 INVALID_STATE', (await qd(trao, 'Rejected')).data.code === 'INVALID_STATE');
    kiem('Đơn còn lại từ chối được → 200', (await qd(thua, 'Rejected')).data.status === 'Rejected');
    r = await goi('GET', '/api/student-scholarships/applications', { cookie: trao === id1 ? sv1 : sv2 });
    kiem('SV thấy đơn của mình ở trạng thái Awarded', r.data.applications.some((a) => a.status === 'Awarded' && a.program.code === A.code), r.data.applications?.map((a) => a.status));
    kiem('SV không rút được đơn đã được nhận → 409', (await goi('POST', `/api/student-scholarships/applications/${trao === id1 ? d1.id : id2}/withdraw`, { cookie: trao === id1 ? sv1 : sv2 })).status === 409);
    kiem('Danh sách chương trình: đã trao = 1', (await goi('GET', B, { cookie: dn })).data.programs.find((p) => p.id === A.id).applications.awarded === 1);

    console.log('\n7. Đóng, mở lại, xóa');
    kiem('Đóng → 200 Closed, SV không còn thấy', (await goi('POST', `${B}/${A.id}/close`, { cookie: dn })).data.status === 'Closed'
      && !(await goi('GET', '/api/student-scholarships', { cookie: sv1 })).data.programs.some((p) => p.code === A.code));
    kiem('Đóng lần hai → 409 INVALID_STATE', (await goi('POST', `${B}/${A.id}/close`, { cookie: dn })).data.code === 'INVALID_STATE');
    kiem('Chương trình đóng: SV nộp → 409 PROGRAM_CLOSED', (await nop(sv1, A.code, { shareScores: true })).status === 409);
    kiem('Sửa chương trình đã đóng (status Closed) không làm mở lại', (await goi('PUT', `${B}/${A.id}`, { cookie: dn, body: mau({ title: `${TT} Học bổng A`, description: 'Sửa khi đang đóng, vẫn phải giữ trạng thái đóng.', deadline: ngay(40), status: 'Closed', minGpa: 5, minStudyYear: 1, maxStudyYear: 4, facultyIds: [khoa1], fieldId: 1 }) })).data.status === 'Closed');
    kiem('Mở lại → 200 Open', (await goi('POST', `${B}/${A.id}/reopen`, { cookie: dn })).data.status === 'Open');
    kiem('Mở lại khi đang mở → 409', (await goi('POST', `${B}/${A.id}/reopen`, { cookie: dn })).status === 409);
    ok(await supabase.from('scholarship_program').update({ deadline: ngay(-1), status: 'Closed' }).eq('program_id', A.id));
    kiem('Mở lại khi hạn nộp đã qua → 409 DEADLINE_PASSED', (await goi('POST', `${B}/${A.id}/reopen`, { cookie: dn })).data.code === 'DEADLINE_PASSED');
    r = await tao({ status: 'Draft', title: `${TT} Nháp xóa` });
    kiem('Xóa nháp chưa có đơn → 204, sau đó không còn (404)', (await goi('DELETE', `${B}/${r.data.id}`, { cookie: dn })).status === 204 && (await goi('DELETE', `${B}/${r.data.id}`, { cookie: dn })).status === 404);
    r = await tao({ title: `${TT} Đã đăng chưa có đơn` });
    kiem('Chương trình đã đăng (không nháp) không xóa được → 409 INVALID_STATE', (await goi('DELETE', `${B}/${r.data.id}`, { cookie: dn })).data.code === 'INVALID_STATE');

    console.log('\n8. Quỹ đề tài');
    r = await tao({ type: 'Research_Fund', title: `${TT} Quỹ đề tài`, amountUnit: 'Max_Per_Project', amount: 80000000 });
    kiem('Tạo quỹ đề tài → 201', r.status === 201 && r.data.type === 'Research_Fund');
    await duyet(r.data.id);
    kiem('SV nộp quỹ thiếu tên đề tài → 400; có tên → 201', (await nop(sv1, r.data.code, { shareScores: false })).status === 400
      && (await nop(sv1, r.data.code, { shareScores: false, proposalTitle: 'Nhận dạng chữ viết tay tiếng Việt' })).status === 201);
    const xem = (await goi('GET', `${B}/${r.data.id}/applications`, { cookie: dn })).data.applications[0];
    kiem('DN thấy tên đề tài; SV không gửi điểm nên CV không có GPA', xem?.proposalTitle === 'Nhận dạng chữ viết tay tiếng Việt' && xem.cv.university.gpa == null, xem?.cv?.university);
  } finally {
    await don();
    ok(await supabase.from('scholarship_application').delete().in('student_id', [9101, 9102]).in('program_id', [9051, 9052, 9053, 9054, 9055, 9056, 9057, 9058, 9059, 9060, 9061]));
  }
  console.log(`\nKết quả: ${dat} đạt, ${truot} trượt`);
  process.exit(truot ? 1 : 0);
}
chay().catch(async (e) => { console.error(e); await don().catch(() => {}); process.exit(1); });
