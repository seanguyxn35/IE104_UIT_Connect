// Kiểm thử API đăng bài toán R&D (DN-05): POST /api/business-problems, chạy trên CSDL dùng chung.
// Điều kiện: migration 016, seed_dn.sql, seed_auth.sql; máy chủ đang chạy. Chạy: cd backend && npm run test:dn-bai-toan
// Ca 401 chỉ kiểm khi máy chủ và script cùng đặt AUTH_MODE=session.
// Bài toán tạm của DN 9501 có tiêu đề bắt đầu bằng "[TEST-AUTO] DN05" (problem_id tự tăng) và được xóa ở cuối.
// Bài ở trạng thái Chờ duyệt nên sinh viên và khách không thấy. Kỹ năng tạm cũng được xóa.
import { supabase } from '../src/db.js';
import { config } from '../src/config.js';

const BASE = (process.env.BASE_URL || `http://localhost:${config.port}`) + '/api';
const MARK = '[TEST-AUTO] DN05';
const KY_NANG_MOI = `${MARK} Kỹ năng mới`;
const KY_NANG_HOAN_TAC = `${MARK} Kỹ năng bị hoàn tác`;
const DN = 9501;
const SV = 9101;
const MK = 'MatKhau@123';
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

async function dangNhap(accountId, portal) {
  const { email } = ok(await supabase.from('account').select('email').eq('account_id', accountId).single());
  const res = await fetch(`${BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: MK, portal }) });
  if (res.status !== 200) throw new Error(`Không đăng nhập được tài khoản ${accountId} (đã chạy seed_auth.sql?)`);
  const cookie = res.headers.get('set-cookie').split(';')[0];
  phien.push(cookie);
  return cookie;
}

const baiCuaTest = async () =>
  ok(await supabase.from('business_problem').select('*').eq('business_id', DN).like('title', `${MARK}%`).order('problem_id'));

async function donDuLieu() {
  // problem_skill, problem_milestone xóa theo (ON DELETE CASCADE)
  ok(await supabase.from('business_problem').delete().eq('business_id', DN).like('title', `${MARK}%`));
  ok(await supabase.from('skill').delete().in('name', [KY_NANG_MOI, KY_NANG_HOAN_TAC]));
}

const ngaySau = (n) => new Date(Date.now() + n * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

async function chay() {
  await donDuLieu();
  const { field_id: fieldId } = ok(await supabase.from('field').select('field_id').order('field_id').limit(1).single());
  const { name: kyNangCu } = ok(await supabase.from('skill').select('name').order('skill_id').limit(1).single());
  const duLieu = (extra = {}) => ({
    title: `${MARK} Phát hiện lỗi trên dây chuyền`, problemType: 'Lab_Collaboration', fieldId,
    requirement: '<p>Cần hệ thống phát hiện lỗi sản phẩm trên dây chuyền bằng camera, chạy thời gian thực.</p>',
    skills: [kyNangCu.toUpperCase(), KY_NANG_MOI], acceptedPartners: ['Team', 'Lab'], teamSizeMin: 2, teamSizeMax: 4,
    deliverables: ['Mã nguồn'], ndaRequired: true, budgetMin: 50, budgetMax: 80, deadline: ngaySau(30),
    durationWeeks: 12, workMode: 'At_UIT',
    milestones: [{ name: 'Khảo sát', week: 4, percent: 30 }, { name: 'Bàn giao', week: 12, percent: 70 }],
    confirmed: true, ...extra,
  });
  const dn = await dangNhap(DN, 'business');
  const gui = async (extra, cookie = dn) => {
    const res = await fetch(`${BASE}/business-problems`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: JSON.stringify(duLieu(extra)),
    });
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };

  console.log('Luồng đúng');
  const r = await gui({ businessId: 9511, status: 'Open' });
  kiem('201, trạng thái Chờ duyệt, mã RD-<năm>-<số>', la(r, 201) && r.data.status === 'Pending_Approval' && /^RD-\d{4}-\d{3,}$/.test(r.data.code), r);
  const [bai] = await baiCuaTest();
  kiem('business_id lấy từ phiên, bỏ qua businessId / status client gửi', bai?.business_id === DN && bai?.status === 'Pending_Approval', bai);
  kiem('tiền lưu bằng VNĐ', Number(bai?.funding_min) === 50_000_000 && Number(bai?.funding) === 80_000_000, [bai?.funding_min, bai?.funding]);
  const moc = ok(await supabase.from('problem_milestone').select('seq, due_week, budget_percent').eq('problem_id', r.data.problemId ?? 0).order('seq'));
  kiem('ghi đủ 2 mốc theo thứ tự', moc.length === 2 && moc[0].seq === 1 && moc[1].budget_percent === 70, moc);
  const kyNang = ok(await supabase.from('problem_skill').select('skill(name)').eq('problem_id', r.data.problemId ?? 0)).map((k) => k.skill.name);
  kiem('kỹ năng cũ được dùng lại, kỹ năng mới được thêm', kyNang.length === 2 && kyNang.includes(kyNangCu) && kyNang.includes(KY_NANG_MOI), kyNang);

  const tt = await gui({ budgetNegotiable: true });
  const baiTt = (await baiCuaTest()).find((b) => b.problem_id === tt.data.problemId);
  kiem('"Thỏa thuận sau" → funding, funding_min NULL', la(tt, 201) && baiTt?.funding === null && baiTt?.funding_min === null, tt);

  const haiLan = await Promise.all([gui(), gui()]);
  kiem('hai bài gửi cùng lúc nhận hai mã khác nhau', haiLan.every((x) => la(x, 201)) && haiLan[0].data.code !== haiLan[1].data.code, haiLan);

  console.log('Đầu vào sai, phân quyền');
  const truoc = (await baiCuaTest()).length;
  kiem('thiếu xác nhận → 400', la(await gui({ confirmed: false }), 400, 'INVALID_INPUT'));
  kiem('tổng % khác 100 → 400', la(await gui({ milestones: [{ name: 'M', week: 1, percent: 90 }] }), 400, 'INVALID_INPUT'));
  kiem('lĩnh vực không tồn tại → 400', la(await gui({ fieldId: 999999 }), 400, 'FIELD_NOT_FOUND'));
  const sv = await dangNhap(SV, 'uit');
  kiem('sinh viên → 403', la(await gui({}, sv), 403, 'FORBIDDEN_ROLE'));
  if (config.authMode === 'session') kiem('chưa đăng nhập → 401', la(await gui({}, null), 401, 'UNAUTHENTICATED'));
  else console.log('  BỎ QUA ca 401 (cần AUTH_MODE=session)');

  const { confirmed, budgetMin, budgetMax, ...loi } = duLieu({ skills: [KY_NANG_HOAN_TAC], milestones: [{ name: 'M', week: 200, percent: 100 }] });
  const { error } = await supabase.rpc('tao_bai_toan_rd', { p_business_id: DN, p_data: loi });
  const conKyNang = ok(await supabase.from('skill').select('skill_id').eq('name', KY_NANG_HOAN_TAC));
  kiem('hàm CSDL lỗi giữa chừng → không còn bài hay kỹ năng dở dang', error?.code === '23514' && conKyNang.length === 0, error);
  kiem('các ca sai không ghi thêm bài nào', (await baiCuaTest()).length === truoc);
}

// Chưa chạy migration 016 thì dừng ngay, không tạo dữ liệu
const { error: thieuHam } = await supabase.rpc('tao_bai_toan_rd', { p_business_id: 0, p_data: {} });
if (thieuHam) {
  console.error('Không gọi được hàm tao_bai_toan_rd. Chạy database/migrations/016_dn_dang_bai_toan.sql trước.', thieuHam.message);
  process.exit(1);
}

try {
  await chay();
} catch (err) {
  truot++;
  console.error('Lỗi khi chạy:', err.message ?? err);
} finally {
  for (const cookie of phien) await fetch(`${BASE}/auth/logout`, { method: 'POST', headers: { Cookie: cookie } }).catch(() => {});
  await donDuLieu();
  console.log(`\n${dat} đạt, ${truot} trượt. Đã dọn dữ liệu thử.`);
  process.exitCode = truot ? 1 : 0;
}
