// Unit: chuẩn hóa từ khóa tìm đề tài Lab (SV-07) và kiểm tra mã số dùng chung (shared/validation.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize } from '../../src/sv/07-cho-ghep-nhom/de-tai-lab.service.js';
import { soNguyenDuong, chuoiTuyChon } from '../../src/shared/validation.js';

test('TC-06 tìm đề tài không dấu: "Thị giác Máy tính" và "thi giac may tinh" cho cùng một chuỗi; "Đ" thành "d"', () => {
  assert.equal(normalize('Thị giác Máy tính'), 'thi giac may tinh');
  assert.equal(normalize('Điều khiển ĐỘNG CƠ'), 'dieu khien dong co');
  assert.equal(normalize(undefined), '');
});

test('TC-07 mã đề tài phải là số nguyên dương (biên 0 / 1, số thực, chuỗi chữ)', () => {
  assert.throws(() => soNguyenDuong(0, 'Mã đề tài'), { status: 400, code: 'INVALID_INPUT' });
  assert.equal(soNguyenDuong(1, 'Mã đề tài'), 1);
  assert.equal(soNguyenDuong('9001', 'Mã đề tài'), 9001);
  assert.throws(() => soNguyenDuong(1.5, 'Mã đề tài'), { code: 'INVALID_INPUT' });
  assert.throws(() => soNguyenDuong('abc', 'Mã đề tài'), { code: 'INVALID_INPUT' });
});

test('TC-08 chuỗi tùy chọn: rỗng thành "", cắt khoảng trắng, biên độ dài tối đa', () => {
  assert.equal(chuoiTuyChon(undefined, 'Ghi chú', 5), '');
  assert.equal(chuoiTuyChon('  abcde  ', 'Ghi chú', 5), 'abcde');
  assert.throws(() => chuoiTuyChon('abcdef', 'Ghi chú', 5), { status: 400 });
  assert.throws(() => chuoiTuyChon(123, 'Ghi chú', 5), { status: 400 });
});
