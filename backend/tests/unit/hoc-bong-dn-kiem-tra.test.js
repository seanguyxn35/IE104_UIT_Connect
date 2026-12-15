// Unit: kiểm tra thân yêu cầu đăng chương trình học bổng của DN (DN-10). Không cần CSDL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { docChuongTrinh } from '../../src/dn/10-hoc-bong-tai-tro/hoc-bong.routes.js';
import { taoMaChuongTrinh } from '../../src/dn/10-hoc-bong-tai-tro/hoc-bong.service.js';

const hop = (o = {}) => ({
  type: 'Scholarship', title: 'Học bổng thử nghiệm DN', description: 'Mô tả đủ dài để qua kiểm tra độ dài tối thiểu.',
  amount: 20000000, amountUnit: 'Per_Slot', deadline: '2030-01-31', ...o,
});
const sai = (o, khop = /./) => assert.throws(() => docChuongTrinh(hop(o)), (e) => e.status === 400 && e.code === 'INVALID_INPUT' && khop.test(e.message));

test('thân hợp lệ: mặc định Open, mảng rỗng, số được chuẩn hóa', () => {
  const v = docChuongTrinh(hop({ minGpa: '7.5', minStudyYear: 3, maxStudyYear: 4, facultyIds: [1, 1, 3], benefits: [' Thực tập; có lương ', ''] }));
  assert.equal(v.status, 'Open');
  assert.equal(v.minGpa, 7.5);
  assert.deepEqual(v.facultyIds, [1, 3]);
  assert.deepEqual(v.benefits, ['Thực tập, có lương']); // dấu ; bị đổi vì dùng làm dấu ngăn khi lưu
  assert.equal(v.slots, undefined);
});

test('loại, đơn vị, trạng thái sai', () => {
  sai({ type: 'Khac' });
  sai({ amountUnit: 'Per_Month' });
  sai({ status: 'Xyz' });
});

test('tên và mô tả quá ngắn / quá dài', () => {
  sai({ title: 'ngắn' });
  sai({ description: 'ngắn' });
  sai({ title: 'a'.repeat(201) });
  sai({ description: 'a'.repeat(3001) });
});

test('mức hỗ trợ, GPA, ĐRL, năm học, số suất', () => {
  sai({ amount: 0 }); sai({ amount: -1 }); sai({ amount: 'abc' }); sai({ amount: undefined });
  sai({ minGpa: 11 }); sai({ minTrainingScore: 101 }); sai({ minTrainingScore: 80.5 });
  sai({ minStudyYear: 0 }); sai({ minStudyYear: 4, maxStudyYear: 3 }, /lớn hơn/);
  sai({ slots: 0 }); sai({ slots: 1.5 }); sai({ slots: true });
});

test('hạn nộp phải là ngày có thật', () => {
  sai({ deadline: '2030-02-30' }); sai({ deadline: '31/01/2030' }); sai({ deadline: undefined }); sai({ deadline: '2200-01-01' });
});

test('quyền lợi và danh sách khoa', () => {
  sai({ benefits: Array(7).fill('x') }); sai({ benefits: ['a'.repeat(61)] }); sai({ benefits: [1] });
  sai({ facultyIds: [0] }); sai({ facultyIds: 'abc' }); sai({ facultyIds: Array.from({ length: 21 }, (_, i) => i + 1) });
});

test('mã chương trình đúng định dạng và khớp quy tắc của SV', () => {
  for (let i = 0; i < 50; i++) assert.match(taoMaChuongTrinh('2026'), /^HB-2026-[A-Z0-9]{1,5}$/);
});
