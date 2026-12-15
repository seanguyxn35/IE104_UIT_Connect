// Kiểm thử API danh sách / chi tiết bài toán R&D của doanh nghiệp (DN-04, DN-15): GET /api/business-problems[/:code].
// Điều kiện: seed_dn.sql, seed_auth.sql, migration 016 và 021; máy chủ chạy AUTH_MODE=session (ca 401 cần đúng chế độ này).
// Chạy: cd backend && npm run test:dn-ds-bai-toan
// Tạo một DN mới (email testls.dn@rd-ls.example) và một bài "[TEST-AUTO] DN04" của DN 9511; dọn ở cuối.
import { supabase } from '../src/db.js';
import { config } from '../src/config.js';

const BASE = (process.env.BASE_URL || `http://localhost:${config.port}`) + '/api';
const MARK = '[TEST-AUTO] DN04';
const MK = 'MatKhau@123';
const EMAIL_MOI = 'testls.dn@rd-ls.example';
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
async function dangNhap(email) {
  const r = await goi('/auth/login', { method: 'POST', json: { email, password: MK, portal: 'business' } });
  if (r.status !== 200) throw new Error(`Không đăng nhập được ${email}: ${r.status}`);
  return r.res.headers.get('set-cookie').split(';')[0];
}
async function don() {
  ok(await supabase.from('business_problem').delete().like('title', `${MARK}%`));
  ok(await supabase.from('account').delete().eq('email', EMAIL_MOI));
}

async function chay() {
  await don();
  const dn9501 = ok(await supabase.from('account').select('email').eq('account_id', 9501).single()).email;
  const dn9511 = ok(await supabase.from('account').select('email').eq('account_id', 9511).single()).email;
  const c9501 = await dangNhap(dn9501);
  const c9511 = await dangNhap(dn9511);

  console.log('— Không đăng nhập / sai vai trò');
  const sai = await goi('/business-problems');
  kiem('GET danh sách không phiên → 401', sai.status === 401, sai.status);

  console.log('— DN có dữ liệu mẫu (9501)');
  const ds = await goi('/business-problems', { cookie: c9501 });
  kiem('GET danh sách → 200 có problems[]', ds.status === 200 && Array.isArray(ds.data.problems), ds.data);
  const bai = ds.data.problems?.[0];
  kiem('Mỗi bài có mã, tiêu đề, trạng thái, số proposal', !!bai && !!bai.code && !!bai.title && !!bai.status && typeof bai.proposalCount === 'number', bai);
  const idsCua = ok(await supabase.from('business_problem').select('problem_code').eq('business_id', 9501)).map((r) => r.problem_code);
  kiem('Chỉ gồm bài của DN này', ds.data.problems.every((p) => idsCua.includes(p.code)));
  kiem('Số bài khớp CSDL', ds.data.problems.length === idsCua.length, [ds.data.problems.length, idsCua.length]);
  if (bai) {
    const ct = await goi(`/business-problems/${encodeURIComponent(bai.code)}`, { cookie: c9501 });
    kiem('GET chi tiết bài của mình → 200', ct.status === 200 && ct.data.code === bai.code, ct.data);
    kiem('Chi tiết có milestones[], attachments[], skills[]',
      Array.isArray(ct.data.milestones) && Array.isArray(ct.data.attachments) && Array.isArray(ct.data.skills));
    const cheo = await goi(`/business-problems/${encodeURIComponent(bai.code)}`, { cookie: c9511 });
    kiem('DN khác xem bài này → 404 PROBLEM_NOT_FOUND', cheo.status === 404 && cheo.data.code === 'PROBLEM_NOT_FOUND', cheo.data);
  }
  const lung = await goi('/business-problems/khong-phai-ma', { cookie: c9501 });
  kiem('Mã sai định dạng → 404', lung.status === 404, lung.data);
  const khong = await goi('/business-problems/RD-1999-999', { cookie: c9501 });
  kiem('Mã không tồn tại → 404', khong.status === 404, khong.data);
  const route = await goi('/business-problems/options', { cookie: c9501 });
  kiem('/options vẫn là danh mục lĩnh vực (không bị :code nuốt)', route.status === 200 && Array.isArray(route.data.fields), route.data);

  console.log('— Bài mới đăng hiện đúng chủ');
  const { field_id: fieldId } = ok(await supabase.from('field').select('field_id').order('field_id').limit(1).single());
  const han = new Date(Date.now() + 30 * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  const tao = await goi('/business-problems', {
    cookie: c9511, method: 'POST',
    json: {
      title: `${MARK} Phát hiện lỗi bề mặt`, problemType: 'Open_Call', fieldId,
      requirement: '<p>Cần mô hình phát hiện vết xước bề mặt từ ảnh camera trên dây chuyền sản xuất.</p>',
      skills: ['PyTorch'], acceptedPartners: ['Team'], teamSizeMin: 2, teamSizeMax: 4, deliverables: ['Mã nguồn'],
      budgetMin: 50, budgetMax: 80, deadline: han, durationWeeks: 8, workMode: 'At_UIT',
      milestones: [{ name: 'Bàn giao', week: 8, percent: 100 }], confirmed: true,
    },
  });
  kiem('Đăng bài (DN 9511) → 201', tao.status === 201, tao.data);
  const sau = await goi('/business-problems', { cookie: c9511 });
  const moi = sau.data.problems?.find((p) => p.title.startsWith(MARK));
  kiem('Bài mới hiện ở danh sách của 9511, trạng thái Chờ duyệt', !!moi && moi.status === 'Pending_Approval', moi);
  kiem('Bài mới có 1 mốc, kỹ năng PyTorch', moi?.milestones?.length === 1 && moi.skills.some((k) => k.toLowerCase() === 'pytorch'), moi);
  const thay9501 = await goi('/business-problems', { cookie: c9501 });
  kiem('DN 9501 không thấy bài mới của 9511', !thay9501.data.problems.some((p) => p.title.startsWith(MARK)));

  console.log('— Tài khoản DN mới tinh');
  const dk = await goi('/auth/register', {
    method: 'POST',
    json: { role: 'business', email: EMAIL_MOI, password: MK, termsAccepted: true, companyName: 'Công ty Test List', taxCode: '9999000222', industry: 'Test', address: 'TP.HCM' },
  });
  kiem('Đăng ký DN mới → 201', dk.status === 201, dk.data);
  ok(await supabase.from('account').update({ email_verified_at: new Date().toISOString() }).eq('email', EMAIL_MOI));
  const cMoi = await dangNhap(EMAIL_MOI);
  const rong = await goi('/business-problems', { cookie: cMoi });
  kiem('DN mới: danh sách rỗng', rong.status === 200 && rong.data.problems.length === 0, rong.data);
  const codeCua9501 = ds.data.problems?.[0]?.code;
  if (codeCua9501) {
    const x = await goi(`/business-problems/${encodeURIComponent(codeCua9501)}`, { cookie: cMoi });
    kiem('DN mới xem bài của 9501 → 404', x.status === 404, x.data);
  }

  console.log('— SV không dùng được API của DN');
  const emailSv = ok(await supabase.from('account').select('email').eq('account_id', 9101).single()).email;
  const rSv = await goi('/auth/login', { method: 'POST', json: { email: emailSv, password: MK, portal: 'uit' } });
  const cSv = rSv.res.headers.get('set-cookie')?.split(';')[0];
  const sv = await goi('/business-problems', { cookie: cSv });
  kiem('SV gọi danh sách bài toán DN → 403', sv.status === 403, sv.status);
}

try { await chay(); } catch (e) { truot++; console.log('LỖI', e); }
await don();
console.log(`\nKết quả: ${dat} đạt, ${truot} trượt`);
process.exit(truot ? 1 : 0);
