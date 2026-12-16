// Kiểm thử Admin duyệt bài toán R&D / hồ sơ DN (/api/admin/*) và DN tự quản hồ sơ (/api/business-profile).
// Điều kiện: đã chạy migrations/021 và seed_auth.sql; máy chủ chạy với AUTH_MODE=session.
// Chạy: cd backend && npm run test:admin        (BASE_URL mặc định http://localhost:3000)
// Dùng Admin 9001, DN 9501 (bài toán thử "[TEST ADM]"), DN 9511 (đổi trạng thái hồ sơ rồi KHÔI PHỤC), SV 9101.
import { config } from '../src/config.js';
import { supabase } from '../src/db.js';

const BASE = process.env.BASE_URL || `http://localhost:${config.port}`;
const TT = '[TEST ADM]';
let dat = 0, truot = 0;
const kiem = (ten, dk, ct) => {
  if (dk) { dat++; console.log(`  ĐẠT   ${ten}`); } else { truot++; console.log(`  TRƯỢT ${ten}${ct !== undefined ? ` → ${JSON.stringify(ct).slice(0, 300)}` : ''}`); }
};
async function goi(method, duong, { body, cookie, raw, type } = {}) {
  const headers = { ...(cookie ? { Cookie: cookie } : {}) };
  let b;
  if (raw) { headers['Content-Type'] = type; b = raw; } else if (body) { headers['Content-Type'] = 'application/json'; b = JSON.stringify(body); }
  const res = await fetch(BASE + duong, { method, headers, body: b, redirect: 'manual' });
  return { status: res.status, loc: res.headers.get('location'), data: await res.json().catch(() => ({})), cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}
const dangNhap = async (email, portal) => (await goi('POST', '/api/auth/login', { body: { email, password: 'MatKhau@123', portal } })).cookie;
const ok = ({ data, error }) => { if (error) throw error; return data; };
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);

async function donBaiToan() {
  const ids = ok(await supabase.from('business_problem').select('problem_id').like('title', `${TT}%`)).map((p) => p.problem_id);
  if (!ids.length) return;
  ok(await supabase.from('moderation_log').delete().eq('target_table', 'business_problem').in('target_id', ids));
  ok(await supabase.from('business_problem').delete().in('problem_id', ids));
}
async function donHocBong() {
  const ids = ok(await supabase.from('scholarship_program').select('program_id').like('title', `${TT}%`)).map((p) => p.program_id);
  if (!ids.length) return;
  ok(await supabase.from('moderation_log').delete().eq('target_table', 'scholarship_program').in('target_id', ids));
  ok(await supabase.from('scholarship_application').delete().in('program_id', ids));
  ok(await supabase.from('scholarship_program').delete().in('program_id', ids));
}
async function taoBai(ten, status = 'Pending_Approval') {
  return ok(await supabase.from('business_problem').insert({ business_id: 9501, title: `${TT} ${ten}`, requirement: '<p>Yêu cầu <b>thử</b></p>', problem_type: 'Open_Call', status }).select('problem_id').single()).problem_id;
}

async function chay() {
  console.log(`Máy chủ: ${BASE}\n`);
  await donBaiToan();
  await donHocBong();
  const goc = ok(await supabase.from('business_profile').select('company_name,license_file_url,verified_status,verification_submitted_at,reviewed_at,website,industry,address,description').eq('business_id', 9511).single());
  const ad = await dangNhap('admin.uitconnect@uit.edu.vn', 'uit');
  const dn = await dangNhap('test.dn@vtech-global.example', 'business');
  const dn2 = await dangNhap('test.dn9511@rd-partner.example', 'business');
  const sv = await dangNhap('23529101@gm.uit.edu.vn', 'uit');
  try {
    console.log('1. Phân quyền');
    kiem('Admin đăng nhập được', !!ad);
    for (const u of ['/api/admin/overview', '/api/admin/problems', '/api/admin/businesses', '/api/admin/moderation-log']) {
      kiem(`${u}: chưa đăng nhập → 401`, (await goi('GET', u)).status === 401);
      kiem(`${u}: DN → 403`, (await goi('GET', u, { cookie: dn })).status === 403);
      kiem(`${u}: SV → 403`, (await goi('GET', u, { cookie: sv })).status === 403);
    }
    kiem('POST decision: DN → 403', (await goi('POST', '/api/admin/problems/1/decision', { cookie: dn, body: { decision: 'Approved' } })).status === 403);
    kiem('/api/business-profile: SV → 403, chưa đăng nhập → 401', (await goi('GET', '/api/business-profile', { cookie: sv })).status === 403 && (await goi('GET', '/api/business-profile')).status === 401);
    kiem('/api/business-profile: Admin → 403', (await goi('GET', '/api/business-profile', { cookie: ad })).status === 403);

    console.log('\n2. Tổng quan');
    let r = await goi('GET', '/api/admin/overview', { cookie: ad });
    kiem('overview có số liệu bài toán và doanh nghiệp', r.status === 200 && typeof r.data.problems?.pending === 'number' && typeof r.data.businesses?.verified === 'number', r.data);

    console.log('\n3. Duyệt bài toán R&D');
    const a = await taoBai('Bài duyệt'), b = await taoBai('Bài từ chối'), c = await taoBai('Bài chạy đua'), d = await taoBai('Bài đã mở', 'Open');
    r = await goi('GET', `/api/admin/problems?status=Pending_Approval&q=${encodeURIComponent(TT)}`, { cookie: ad });
    kiem('Danh sách lọc chờ duyệt + từ khóa thấy 3 bài thử', r.status === 200 && r.data.problems.length === 3, r.data.problems?.length);
    kiem('Lọc trạng thái sai → 400', (await goi('GET', '/api/admin/problems?status=X', { cookie: ad })).status === 400);
    r = await goi('GET', `/api/admin/problems/${a}`, { cookie: ad });
    kiem('Chi tiết trả đủ, doanh nghiệp V-Tech', r.status === 200 && r.data.business?.name, r.data);
    kiem('Chi tiết không tồn tại → 404', (await goi('GET', '/api/admin/problems/99999999', { cookie: ad })).status === 404);
    kiem('Mã không hợp lệ → 400', (await goi('GET', '/api/admin/problems/abc', { cookie: ad })).status === 400);
    const qd = (id, body) => goi('POST', `/api/admin/problems/${id}/decision`, { cookie: ad, body });
    kiem('Quyết định sai → 400', (await qd(a, { decision: 'X' })).status === 400);
    kiem('Từ chối thiếu lý do → 400', (await qd(b, { decision: 'Rejected' })).status === 400);
    kiem('Từ chối lý do ngắn (<10) → 400', (await qd(b, { decision: 'Rejected', reason: 'ngắn' })).status === 400);
    kiem('Từ chối lý do > 500 → 400', (await qd(b, { decision: 'Rejected', reason: 'a'.repeat(501) })).status === 400);
    kiem('Bài không tồn tại → 404', (await qd(99999999, { decision: 'Approved' })).status === 404);
    kiem('Bài đã Open → 409', (await qd(d, { decision: 'Approved' })).status === 409);
    r = await qd(a, { decision: 'Approved' });
    kiem('Duyệt → 200 status Open', r.status === 200 && r.data.status === 'Open', r.data);
    let h = ok(await supabase.from('business_problem').select('status,approved_at,reviewed_at').eq('problem_id', a).single());
    kiem('CSDL: Open, có approved_at và reviewed_at', h.status === 'Open' && h.approved_at && h.reviewed_at, h);
    kiem('Duyệt lần hai → 409', (await qd(a, { decision: 'Approved' })).status === 409);
    r = await qd(b, { decision: 'Rejected', reason: 'Thiếu mô tả phạm vi và tiêu chí nghiệm thu.' });
    kiem('Từ chối → 200 status Rejected', r.status === 200 && r.data.status === 'Rejected', r.data);
    kiem('Từ chối xong rồi duyệt → 409', (await qd(b, { decision: 'Approved' })).status === 409);
    const song = await Promise.all([qd(c, { decision: 'Approved' }), qd(c, { decision: 'Rejected', reason: 'Từ chối đồng thời để thử.' })]);
    kiem('Hai quyết định đồng thời: đúng một cái thành công', song.filter((x) => x.status === 200).length === 1 && song.filter((x) => x.status === 409).length === 1, song.map((x) => x.status));
    const log = ok(await supabase.from('moderation_log').select('admin_id,action_taken,reason,target_id').eq('target_table', 'business_problem').in('target_id', [a, b, c]));
    kiem('moderation_log ghi đúng 3 quyết định, admin 9001', log.length === 3 && log.every((x) => x.admin_id === 9001), log);
    kiem('Lý do từ chối được lưu', log.find((x) => x.target_id === b)?.reason?.startsWith('Thiếu mô tả'), log);
    const tb = ok(await supabase.from('notification').select('title,content').eq('account_id', 9501).like('content', `${TT}%`));
    kiem('DN nhận thông báo cho 3 bài thử', tb.length === 3, tb.length);
    ok(await supabase.from('notification').delete().eq('account_id', 9501).like('content', `${TT}%`));
    r = await goi('GET', '/api/admin/moderation-log', { cookie: ad });
    kiem('Nhật ký liệt kê, có tên đối tượng', r.status === 200 && r.data.entries?.length > 0 && r.data.entries.some((x) => String(x.targetName ?? '').startsWith(TT)), Object.keys(r.data));

    console.log('\n4. DN tự quản hồ sơ');
    const BP = '/api/business-profile';
    r = await goi('GET', BP, { cookie: dn2 });
    kiem('GET hồ sơ → 200, có trạng thái, không lộ đường dẫn tệp', r.status === 200 && r.data.verifiedStatus && !('licenseFileUrl' in r.data) && r.data.locked, r.data);
    const taxCode = r.data.taxCode;
    // đưa 9511 về Pending không giấy phép để thử vòng đời
    ok(await supabase.from('business_profile').update({ verified_status: 'Pending', license_file_url: null, verification_submitted_at: null, reviewed_at: null }).eq('business_id', 9511));
    const pt = (body, cookie = dn2) => goi('PATCH', BP, { cookie, body });
    kiem('PATCH tên ngắn → 400', (await pt({ companyName: 'ab' })).status === 400);
    kiem('PATCH website sai → 400', (await pt({ website: 'ftp://x' })).status === 400);
    kiem('PATCH mô tả > 2000 → 400', (await pt({ description: 'a'.repeat(2001) })).status === 400);
    kiem('PATCH không có trường nào → 400', (await pt({})).status === 400);
    r = await pt({ companyName: goc.company_name, industry: 'Lĩnh vực thử', address: 'Địa chỉ thử', website: 'https://thu.example', description: 'Mô tả thử', taxCode: 'HACK-1' });
    h = ok(await supabase.from('business_profile').select('industry,tax_code').eq('business_id', 9511).single());
    kiem('PATCH hợp lệ → 200, sửa được; mã số thuế không đổi dù gửi lên', r.status === 200 && h.industry === 'Lĩnh vực thử' && h.tax_code === taxCode, { r: r.status, h });
    kiem('Đổi tên khi chưa Verified → 200', (await pt({ companyName: 'Tên thử nghiệm ADM' })).status === 200);

    console.log('\n5. Giấy phép và duyệt doanh nghiệp');
    const up = (raw, type, cookie = dn2) => goi('PUT', `${BP}/license`, { cookie, raw, type });
    kiem('Không có tệp → 400', (await up(Buffer.alloc(0), 'application/pdf')).status === 400);
    kiem('Sai kiểu (text) → 400/415', [400, 415].includes((await up(Buffer.from('hello'), 'text/plain')).status));
    kiem('Khai PDF nhưng nội dung không phải PDF → 415', (await up(Buffer.from('khong phai pdf'), 'application/pdf')).status === 415);
    kiem('Tệp > 5 MB → 413/400', [400, 413].includes((await up(Buffer.concat([PDF, Buffer.alloc(5 * 1024 * 1024)]), 'application/pdf')).status));
    const qdDn = (id, body) => goi('POST', `/api/admin/businesses/${id}/decision`, { cookie: ad, body });
    r = await qdDn(9511, { decision: 'Approved' });
    kiem('Duyệt khi chưa có giấy phép → 409 NO_LICENSE', r.status === 409 && r.data.code === 'NO_LICENSE', r.data);
    r = await up(PDF, 'application/pdf');
    kiem('Tải PDF hợp lệ → 200', r.status === 200, r.data);
    h = ok(await supabase.from('business_profile').select('verified_status,license_file_url,verification_submitted_at').eq('business_id', 9511).single());
    kiem('CSDL: Pending, có đường dẫn tệp và thời điểm nộp', h.verified_status === 'Pending' && h.license_file_url?.startsWith('business-9511/') && h.verification_submitted_at, h);
    r = await goi('GET', `${BP}/license`, { cookie: dn2 });
    kiem('DN xem giấy phép của mình → 302 liên kết ký', r.status === 302 && /token=|sign/.test(r.loc || ''), r.status);
    kiem('DN khác không xem được giấy phép này qua API của họ (302 về tệp của chính họ hoặc 404)', (await goi('GET', `${BP}/license`, { cookie: dn })).loc !== r.loc);
    r = await goi('GET', '/api/admin/businesses?status=Pending&q=Tên thử', { cookie: ad });
    kiem('Admin thấy hồ sơ 9511 trong hàng chờ', r.status === 200 && r.data.businesses.some((x) => x.id === 9511), r.data.businesses?.map((x) => x.id));
    r = await goi('GET', '/api/admin/businesses/9511', { cookie: ad });
    kiem('Chi tiết hồ sơ trả đủ, có giấy phép', r.status === 200 && r.data.hasLicense === true, r.data);
    r = await goi('GET', '/api/admin/businesses/9511/license', { cookie: ad });
    kiem('Admin xem giấy phép → 302', r.status === 302, r.status);
    kiem('Hồ sơ không tồn tại → 404', (await goi('GET', '/api/admin/businesses/99999999', { cookie: ad })).status === 404);
    kiem('Từ chối thiếu lý do → 400', (await qdDn(9511, { decision: 'Rejected' })).status === 400);
    r = await qdDn(9511, { decision: 'Rejected', reason: 'Giấy phép mờ, không đọc được mã số thuế.' });
    kiem('Từ chối → 200 Rejected', r.status === 200 && r.data.status === 'Rejected', r.data);
    r = await goi('GET', BP, { cookie: dn2 });
    kiem('DN thấy Rejected kèm lý do', r.data.verifiedStatus === 'Rejected' && /mờ/.test(r.data.lastReview?.reason || ''), r.data);
    kiem('Từ chối rồi duyệt tiếp → 409 INVALID_STATE', (await qdDn(9511, { decision: 'Approved' })).status === 409);
    r = await up(PNG, 'image/png');
    kiem('Nộp lại ảnh PNG sau khi bị từ chối → 200, về Pending', r.status === 200 && ok(await supabase.from('business_profile').select('verified_status').eq('business_id', 9511).single()).verified_status === 'Pending', r.data);
    const tepMoi = ok(await supabase.from('business_profile').select('license_file_url').eq('business_id', 9511).single()).license_file_url;
    const dsTep = await supabase.storage.from('evidence').list('business-9511');
    kiem('Tệp cũ đã bị xóa, chỉ còn tệp mới', dsTep.data?.length === 1 && tepMoi.endsWith(dsTep.data[0].name), dsTep.data?.map((x) => x.name));
    r = await qdDn(9511, { decision: 'Approved' });
    kiem('Duyệt → 200 Verified', r.status === 200 && r.data.status === 'Verified', r.data);
    kiem('Verified: đổi tên → 409 FIELD_LOCKED', (await pt({ companyName: 'Tên khác hoàn toàn' })).status === 409);
    kiem('Verified: gửi lại cùng tên + sửa ngành vẫn được', (await pt({ companyName: 'Tên thử nghiệm ADM', industry: 'Ngành mới' })).status === 200);
    kiem('Verified: tải giấy phép → 409 ALREADY_VERIFIED', (await up(PDF, 'application/pdf')).status === 409);
    kiem('Duyệt hồ sơ đã Verified → 409', (await qdDn(9511, { decision: 'Approved' })).status === 409);
    const nk = ok(await supabase.from('moderation_log').select('action_taken').eq('target_table', 'business_profile').eq('target_id', 9511));
    kiem('Nhật ký có Rejected rồi Approved cho 9511', nk.some((x) => x.action_taken === 'Rejected') && nk.some((x) => x.action_taken === 'Approved'), nk);
    r = await goi('GET', BP, { cookie: dn2 });
    kiem('DN thấy Verified và bị khóa tên', r.data.verifiedStatus === 'Verified' && r.data.locked.companyName === true, r.data);

    console.log('\n6. Học bổng & tài trợ: chỉ DN đã xác minh đăng, Admin duyệt');
    const HB = '/api/business-scholarships', AH = '/api/admin/scholarships';
    const han = new Date(Date.now() + 20 * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
    const mau = (o = {}) => ({ type: 'Scholarship', title: `${TT} Học bổng`, description: 'Học bổng dùng để kiểm thử luồng Admin duyệt, sẽ bị xóa sau khi chạy xong.', amount: 5000000, amountUnit: 'Per_Slot', slots: 1, deadline: han, status: 'Open', benefits: [], facultyIds: [], ...o });
    for (const u of [AH, AH + '/1']) {
      kiem(`${u}: chưa đăng nhập → 401, DN → 403, SV → 403`, (await goi('GET', u)).status === 401 && (await goi('GET', u, { cookie: dn })).status === 403 && (await goi('GET', u, { cookie: sv })).status === 403);
    }
    kiem('POST decision: DN → 403', (await goi('POST', AH + '/1/decision', { cookie: dn, body: { decision: 'Approved' } })).status === 403);
    // DN chưa xác minh (9511 tạm đặt Pending): đăng → 403, nháp vẫn được
    ok(await supabase.from('business_profile').update({ verified_status: 'Pending' }).eq('business_id', 9511));
    r = await goi('POST', HB, { cookie: dn2, body: mau() });
    kiem('DN chưa xác minh đăng chương trình → 403 BUSINESS_NOT_VERIFIED', r.status === 403 && r.data.code === 'BUSINESS_NOT_VERIFIED', r.data);
    r = await goi('POST', HB, { cookie: dn2, body: mau({ status: 'Draft', title: `${TT} Nháp chưa xác minh` }) });
    kiem('DN chưa xác minh vẫn lưu được bản nháp → 201 Draft', r.status === 201 && r.data.status === 'Draft', r.data);
    const nhapId = r.data.id;
    kiem('DN chưa xác minh gửi nháp đi (PUT Open) → 403', (await goi('PUT', `${HB}/${nhapId}`, { cookie: dn2, body: mau({ title: `${TT} Nháp chưa xác minh` }) })).status === 403);
    kiem('Bản nháp không hiện ở hàng chờ của Admin', !(await goi('GET', AH + '?q=' + encodeURIComponent(TT), { cookie: ad })).data.programs.some((p) => p.id === nhapId));
    kiem('Admin mở bản nháp → 404', (await goi('GET', AH + '/' + nhapId, { cookie: ad })).status === 404);
    ok(await supabase.from('business_profile').update({ verified_status: 'Verified' }).eq('business_id', 9511));
    // DN đã xác minh đăng → chờ duyệt
    r = await goi('POST', HB, { cookie: dn, body: mau({ title: `${TT} Học bổng chờ duyệt` }) });
    kiem('DN đã xác minh đăng → 201, status Pending_Approval, SV chưa thấy', r.status === 201 && r.data.status === 'Pending_Approval' && r.data.visible === false, r.data);
    const hb = r.data;
    kiem('SV chưa thấy trong danh sách, mở bằng mã → 404', !(await goi('GET', '/api/student-scholarships', { cookie: sv })).data.programs.some((p) => p.code === hb.code) && (await goi('GET', '/api/student-scholarships/' + hb.code, { cookie: sv })).status === 404);
    kiem('Công khai /api/public/scholarships chưa có', !(await goi('GET', '/api/public/scholarships')).data.programs.some((p) => p.code === hb.code));
    r = await goi('GET', AH + '?status=Pending_Approval&q=' + encodeURIComponent(TT), { cookie: ad });
    kiem('Admin thấy trong hàng chờ', r.status === 200 && r.data.programs.some((p) => p.id === hb.id), r.data.programs?.length);
    kiem('Lọc trạng thái sai → 400', (await goi('GET', AH + '?status=Draft', { cookie: ad })).status === 400);
    r = await goi('GET', AH + '/' + hb.id, { cookie: ad });
    kiem('Chi tiết trả đủ nội dung và nhà tài trợ', r.status === 200 && r.data.description && r.data.business?.name, r.data);
    kiem('Chi tiết không tồn tại → 404, mã sai → 400', (await goi('GET', AH + '/99999999', { cookie: ad })).status === 404 && (await goi('GET', AH + '/abc', { cookie: ad })).status === 400);
    const qh = (id, body) => goi('POST', `${AH}/${id}/decision`, { cookie: ad, body });
    kiem('Từ chối thiếu lý do / lý do ngắn → 400', (await qh(hb.id, { decision: 'Rejected' })).status === 400 && (await qh(hb.id, { decision: 'Rejected', reason: 'ngắn' })).status === 400);
    kiem('Quyết định sai → 400; không tồn tại → 404', (await qh(hb.id, { decision: 'X' })).status === 400 && (await qh(99999999, { decision: 'Approved' })).status === 404);
    r = await qh(hb.id, { decision: 'Rejected', reason: 'Mức hỗ trợ và điều kiện xét chưa rõ ràng.' });
    kiem('Từ chối → 200 Rejected', r.status === 200 && r.data.status === 'Rejected', r.data);
    kiem('Từ chối rồi duyệt tiếp → 409', (await qh(hb.id, { decision: 'Approved' })).status === 409);
    r = await goi('GET', HB, { cookie: dn });
    kiem('DN thấy Rejected kèm lý do', r.data.programs.find((p) => p.id === hb.id)?.status === 'Rejected' && /chưa rõ ràng/.test(r.data.programs.find((p) => p.id === hb.id)?.rejectReason || ''), r.data.programs?.find((p) => p.id === hb.id));
    kiem('Bị từ chối: Đóng / Mở lại → 409', (await goi('POST', `${HB}/${hb.id}/close`, { cookie: dn })).status === 409 && (await goi('POST', `${HB}/${hb.id}/reopen`, { cookie: dn })).status === 409);
    r = await goi('PUT', `${HB}/${hb.id}`, { cookie: dn, body: mau({ title: `${TT} Học bổng chờ duyệt`, description: 'Đã sửa theo góp ý: mô tả rõ hơn mức hỗ trợ và điều kiện xét.' }) });
    kiem('DN sửa rồi gửi lại → 200, về Pending_Approval', r.status === 200 && r.data.status === 'Pending_Approval', r.data);
    const song2 = await Promise.all([qh(hb.id, { decision: 'Approved' }), qh(hb.id, { decision: 'Rejected', reason: 'Từ chối đồng thời để thử.' })]);
    kiem('Hai quyết định đồng thời: đúng một cái thành công', song2.filter((x) => x.status === 200).length === 1 && song2.filter((x) => x.status === 409).length === 1, song2.map((x) => x.status));
    const cuoi = ok(await supabase.from('scholarship_program').select('status,reviewed_at').eq('program_id', hb.id).single());
    kiem('CSDL: đã có reviewed_at', !!cuoi.reviewed_at && ['Open', 'Rejected'].includes(cuoi.status), cuoi);
    if (cuoi.status === 'Rejected') { await goi('PUT', `${HB}/${hb.id}`, { cookie: dn, body: mau({ title: `${TT} Học bổng chờ duyệt` }) }); await qh(hb.id, { decision: 'Approved' }); }
    kiem('Sau duyệt: SV thấy trong danh sách; công khai có', (await goi('GET', '/api/student-scholarships', { cookie: sv })).data.programs.some((p) => p.code === hb.code) && (await goi('GET', '/api/public/scholarships')).data.programs.some((p) => p.code === hb.code));
    r = await goi('GET', '/api/admin/overview', { cookie: ad });
    kiem('overview có số liệu học bổng', typeof r.data.scholarships?.pending === 'number', r.data);
    r = await goi('GET', '/api/admin/moderation-log', { cookie: ad });
    kiem('Nhật ký có quyết định về học bổng, kèm tên', r.data.entries.some((x) => x.target === 'scholarship_program' && String(x.targetName ?? '').includes(TT)), r.data.entries.slice(0, 3));
    kiem('DN nhận thông báo duyệt học bổng', ok(await supabase.from('notification').select('notification_id').eq('account_id', 9501).like('content', `${TT}%`)).length >= 2);
    ok(await supabase.from('notification').delete().eq('account_id', 9501).like('content', `${TT}%`));
    // xóa chương trình bị từ chối
    r = await goi('POST', HB, { cookie: dn, body: mau({ title: `${TT} Sẽ bị từ chối rồi xóa` }) });
    await qh(r.data.id, { decision: 'Rejected', reason: 'Không phù hợp để thử xóa chương trình.' });
    kiem('Xóa chương trình bị từ chối → 204', (await goi('DELETE', `${HB}/${r.data.id}`, { cookie: dn })).status === 204);
  } finally {
    await donHocBong();
    await donBaiToan();
    ok(await supabase.from('moderation_log').delete().eq('target_table', 'business_profile').eq('target_id', 9511));
    ok(await supabase.from('notification').delete().eq('account_id', 9511).in('title', ['Hồ sơ doanh nghiệp đã được xác minh', 'Hồ sơ doanh nghiệp bị từ chối']));
    const ds = await supabase.storage.from('evidence').list('business-9511');
    if (ds.data?.length) await supabase.storage.from('evidence').remove(ds.data.map((x) => `business-9511/${x.name}`));
    ok(await supabase.from('business_profile').update(goc).eq('business_id', 9511));
  }
  console.log(`\nKết quả: ${dat} đạt, ${truot} trượt`);
  process.exit(truot ? 1 : 0);
}
chay().catch((e) => { console.error(e); process.exit(1); });
