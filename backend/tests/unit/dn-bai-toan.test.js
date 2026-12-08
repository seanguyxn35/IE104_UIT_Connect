// Unit: kiểm tra dữ liệu đăng bài toán R&D (DN-05, src/dn/05-dang-bai-toan/kiem-tra.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { docBaiToan, chuThuan, homNayVN } from '../../src/dn/05-dang-bai-toan/kiem-tra.js';

const today = '2026-12-08';
const hopLe = (extra = {}) => ({
  title: 'Phát hiện lỗi trên dây chuyền', problemType: 'Open_Call', fieldId: 1,
  requirement: `<p>${'a'.repeat(60)}</p>`, skills: ['PyTorch'], acceptedPartners: ['Team'],
  teamSizeMin: 2, teamSizeMax: 5, deliverables: ['Mã nguồn'], budgetMin: 50, budgetMax: 80,
  deadline: '2026-12-31', durationWeeks: 12, workMode: 'Hybrid',
  milestones: [{ name: 'Khảo sát', week: 4, percent: 40 }, { name: 'Bàn giao', week: 12, percent: 60 }],
  ...extra,
});
const doc = (extra) => docBaiToan(hopLe(extra), { today });
const biTuChoi = (extra, mau) => assert.throws(() => doc(extra), { status: 400, code: 'INVALID_INPUT', message: mau });

test('DN05-U01 dữ liệu hợp lệ: đổi triệu sang VNĐ, bỏ trường lạ, giá trị mặc định', () => {
  const r = doc({ businessId: 9511, status: 'Open' });
  assert.deepEqual([r.fundingMin, r.funding], [50_000_000, 80_000_000]);
  assert.deepEqual([r.trlLevel, r.startDate, r.location, r.selectionCriteria, r.ndaRequired], [null, null, null, null, false]);
  assert.equal('businessId' in r, false);
  assert.equal('status' in r, false);
});

test('DN05-U02 "Thỏa thuận sau": hai cột tiền để null; không chọn thì phải có đủ hai mức', () => {
  const r = doc({ budgetNegotiable: true });
  assert.deepEqual([r.fundingMin, r.funding], [null, null]);
  biTuChoi({ budgetMin: undefined }, /Từ/);
  biTuChoi({ budgetMin: 90 }, /lớn hơn/);
  biTuChoi({ budgetMax: 100001 }, /Đến/);
});

test('DN05-U03 biên tiêu đề 10–150 và mô tả 50–3000 (đếm chữ đã bỏ thẻ)', () => {
  biTuChoi({ title: 'a'.repeat(9) }, /Tiêu đề/);
  biTuChoi({ title: 'a'.repeat(151) }, /Tiêu đề/);
  assert.equal(doc({ title: '😀'.repeat(150) }).title.length, 300); // đếm theo ký tự, không theo UTF-16
  biTuChoi({ requirement: `<p><b>${'a'.repeat(49)}</b></p>` }, /ít nhất 50/);
  assert.ok(doc({ requirement: `<p>${'a'.repeat(3000)}</p>` }));
  biTuChoi({ requirement: `<p>${'a'.repeat(3001)}</p>` }, /vượt quá 3000/);
  assert.equal(chuThuan('<p>A&nbsp;&amp; B</p><ul><li>C</li></ul>'), 'A & B\nC');
});

test('DN05-U04 hạn nhận phải sau hôm nay; ngày bắt đầu không trước hạn; ngày phải có thật', () => {
  biTuChoi({ deadline: today }, /sau hôm nay/);
  biTuChoi({ deadline: '2027-02-30' }, /YYYY-MM-DD/);
  biTuChoi({ startDate: '2026-12-30' }, /không được trước/);
  assert.equal(doc({ startDate: '2026-12-31' }).startDate, '2026-12-31');
  assert.equal(homNayVN(new Date('2026-12-07T18:00:00Z')), '2026-12-08');
});

test('DN05-U05 mốc nghiệm thu: bắt buộc, tối đa 8, tuần trong thời gian thực hiện, tổng % = 100', () => {
  biTuChoi({ milestones: [] }, /ít nhất một mốc/);
  biTuChoi({ milestones: Array.from({ length: 9 }, () => ({ name: 'M', week: 1, percent: 0 })) }, /Tối đa 8/);
  biTuChoi({ milestones: [{ name: 'M', week: 13, percent: 100 }] }, /tuần/);
  biTuChoi({ milestones: [{ name: ' ', week: 1, percent: 100 }] }, /mốc 1/);
  biTuChoi({ milestones: [{ name: 'M', week: 1, percent: 99 }] }, /hiện là 99%/);
});

test('DN05-U06 kỹ năng, đối tượng, sản phẩm, quy mô nhóm, các danh sách cố định', () => {
  biTuChoi({ skills: [] }, /ít nhất một kỹ năng/);
  biTuChoi({ skills: ['PyTorch', ' pytorch '] }, /trùng/);
  biTuChoi({ skills: Array.from({ length: 11 }, (_, i) => `k${i}`) }, /Tối đa 10/);
  biTuChoi({ acceptedPartners: ['Business'] }, /đối tượng/);
  biTuChoi({ deliverables: ['Phần cứng'] }, /sản phẩm/);
  biTuChoi({ teamSizeMin: 6 }, /không được lớn hơn/);
  biTuChoi({ problemType: 'ung-tuyen' }, /Loại hình/);
  biTuChoi({ workMode: 'ket-hop' }, /Hình thức/);
  biTuChoi({ fieldId: '1' }, /lĩnh vực/);
  biTuChoi({ trlLevel: 10 }, /TRL/);
});

test('DN05-U07 còn [CẦN ĐIỀN] ở mô tả hoặc tên mốc thì không gửi duyệt được', () => {
  biTuChoi({ requirement: `<p>${'a'.repeat(60)} [cần điền]</p>` }, /CẦN ĐIỀN/);
  biTuChoi({ milestones: [{ name: 'Bàn giao [CẦN ĐIỀN]', week: 1, percent: 100 }] }, /CẦN ĐIỀN/);
});
