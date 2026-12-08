// Integration: POST /api/business-problems (DN-05 đăng bài toán R&D) qua máy chủ thật + CSDL test. Cần migration 016.
// Bài toán nhận problem_id tự tăng nên không đặt được dải 9xxx: dọn theo tiền tố "[TEST DN05]" của DN 9501.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { batMayChu, goi, dangNhap, supabase, ok, SV_A, MK } from '../helpers.js';

const DN = { id: 9501, email: 'test.dn@vtech-global.example' };
const TIEN_TO = '[TEST DN05]';
const KY_NANG_MOI = '[TEST DN05] Kỹ năng mới';
let may;
let dn;
let fieldId;

async function don() {
  // problem_skill, problem_milestone xóa theo (ON DELETE CASCADE)
  ok(await supabase.from('business_problem').delete().eq('business_id', DN.id).like('title', `${TIEN_TO}%`));
  ok(await supabase.from('skill').delete().eq('name', KY_NANG_MOI));
}
const baiCuaTest = async () =>
  ok(await supabase.from('business_problem').select('*').eq('business_id', DN.id).like('title', `${TIEN_TO}%`).order('problem_id'));

const ngaySau = (n) => new Date(Date.now() + n * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
const duLieu = (extra = {}) => ({
  title: `${TIEN_TO} Phát hiện lỗi trên dây chuyền`, problemType: 'Lab_Collaboration', fieldId,
  requirement: '<p>Cần hệ thống phát hiện lỗi sản phẩm trên dây chuyền bằng camera, chạy thời gian thực.</p>',
  skills: ['PyTorch', KY_NANG_MOI], acceptedPartners: ['Team', 'Lab'], teamSizeMin: 2, teamSizeMax: 4, trlLevel: 4,
  deliverables: ['Mã nguồn', 'Báo cáo kỹ thuật'], selectionCriteria: 'Đã làm thị giác máy tính.', ndaRequired: true,
  budgetMin: 50, budgetMax: 80, deadline: ngaySau(30), startDate: ngaySau(40), durationWeeks: 12, workMode: 'At_UIT',
  location: 'UIT', milestones: [{ name: 'Khảo sát', week: 4, percent: 30 }, { name: 'Bàn giao', week: 12, percent: 70 }],
  confirmed: true, ...extra,
});
const dang = (extra, cookie = dn) => goi(may.base, 'POST', '/api/business-problems', { body: duLieu(extra), cookie });

before(async () => {
  may = await batMayChu(3905);
  dn = await dangNhap(may.base, DN.email, MK, 'business');
  fieldId = ok(await supabase.from('field').select('field_id').eq('name', 'Trí tuệ nhân tạo & Học máy').single()).field_id;
});
beforeEach(don);
after(async () => { if (may) { await don(); may.tat(); } });

test('DN05-I01 luồng đúng: 201, ghi đủ ba bảng, tiền VNĐ, kỹ năng cũ dùng lại, kỹ năng mới được thêm', async () => {
  const r = await dang({ businessId: 9511, status: 'Open', skills: ['pytorch', KY_NANG_MOI] });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal(r.data.status, 'Pending_Approval');
  assert.match(r.data.code, /^RD-\d{4}-\d{3,}$/);

  const [bai] = await baiCuaTest();
  assert.deepEqual([bai.problem_id, bai.business_id, bai.status, bai.problem_code], [r.data.problemId, DN.id, 'Pending_Approval', r.data.code]);
  assert.deepEqual([Number(bai.funding_min), Number(bai.funding), bai.nda_required], [50_000_000, 80_000_000, true]);
  assert.deepEqual([bai.accepted_partners, bai.deliverables], [['Team', 'Lab'], ['Mã nguồn', 'Báo cáo kỹ thuật']]);

  const moc = ok(await supabase.from('problem_milestone').select('seq, name, due_week, budget_percent').eq('problem_id', bai.problem_id).order('seq'));
  assert.deepEqual(moc, [
    { seq: 1, name: 'Khảo sát', due_week: 4, budget_percent: 30 },
    { seq: 2, name: 'Bàn giao', due_week: 12, budget_percent: 70 },
  ]);
  const kyNang = ok(await supabase.from('problem_skill').select('skill(name)').eq('problem_id', bai.problem_id));
  assert.deepEqual(kyNang.map((k) => k.skill.name).sort(), ['PyTorch', KY_NANG_MOI].sort());
});

test('DN05-I02 "Thỏa thuận sau": funding và funding_min để NULL', async () => {
  const r = await dang({ budgetNegotiable: true, budgetMin: undefined, budgetMax: undefined });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const [bai] = await baiCuaTest();
  assert.deepEqual([bai.funding_min, bai.funding], [null, null]);
});

test('DN05-I03 hai bài gửi cùng lúc nhận hai mã khác nhau', async () => {
  const ds = await Promise.all([dang(), dang()]);
  assert.deepEqual(ds.map((r) => r.status), [201, 201]);
  assert.notEqual(ds[0].data.code, ds[1].data.code);
});

test('DN05-I04 đầu vào sai → 400, không ghi gì', async () => {
  for (const [extra, code] of [
    [{ confirmed: false }, 'INVALID_INPUT'],
    [{ milestones: [{ name: 'M', week: 1, percent: 90 }] }, 'INVALID_INPUT'],
    [{ fieldId: 999999 }, 'FIELD_NOT_FOUND'],
  ]) {
    const r = await dang(extra);
    assert.deepEqual([r.status, r.data.code], [400, code], JSON.stringify(extra));
  }
  assert.equal((await baiCuaTest()).length, 0);
});

test('DN05-I05 phân quyền: chưa đăng nhập → 401; sinh viên → 403; không ghi gì', async () => {
  assert.equal((await dang({}, null)).status, 401);
  const sv = await dangNhap(may.base, SV_A.email);
  const r = await dang({}, sv);
  assert.deepEqual([r.status, r.data.code], [403, 'FORBIDDEN_ROLE']);
  assert.equal((await baiCuaTest()).length, 0);
});

test('DN05-I06 hàm CSDL lỗi giữa chừng (mốc vi phạm CHECK) thì không còn bài dở dang', async () => {
  const { confirmed, budgetMin, budgetMax, ...data } = duLieu({ milestones: [{ name: 'M', week: 200, percent: 100 }] });
  const { error } = await supabase.rpc('tao_bai_toan_rd', { p_business_id: DN.id, p_data: data });
  assert.equal(error?.code, '23514');
  assert.equal((await baiCuaTest()).length, 0);
});
