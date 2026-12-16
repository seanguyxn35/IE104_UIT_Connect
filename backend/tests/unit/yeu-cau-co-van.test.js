// Unit: kiểm tra độ dài nội dung yêu cầu cố vấn (SV-08, hàm text trong yeu-cau-co-van.routes.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { text } from '../../src/sv/08-co-van/yeu-cau-co-van.routes.js';

const THU_NGO = { min: 20, max: 500, multiline: true, required: true };

test('TC-09 thư ngỏ 20–500 ký tự: biên 19 / 20 / 500 / 501', () => {
  assert.throws(() => text('a'.repeat(19), 'Thư ngỏ', THU_NGO), { status: 400, code: 'INVALID_INPUT' });
  assert.equal(text('a'.repeat(20), 'Thư ngỏ', THU_NGO).length, 20);
  assert.equal(text('a'.repeat(500), 'Thư ngỏ', THU_NGO).length, 500);
  assert.throws(() => text('a'.repeat(501), 'Thư ngỏ', THU_NGO), { status: 400 });
});

test('TC-10 tiêu đề bắt buộc: thiếu / chỉ khoảng trắng bị từ chối; khoảng trắng thừa được gộp trước khi đếm', () => {
  const TIEU_DE = { min: 5, max: 255, required: true };
  assert.throws(() => text(undefined, 'Tiêu đề', TIEU_DE), { status: 400 });
  assert.throws(() => text('     ', 'Tiêu đề', TIEU_DE), { status: 400 });
  assert.throws(() => text('a   b', 'Tiêu đề', TIEU_DE), { status: 400 }); // gộp còn "a b" = 3 ký tự
  assert.equal(text('  Thị   giác  máy  ', 'Tiêu đề', TIEU_DE), 'Thị giác máy');
  assert.throws(() => text(12345, 'Tiêu đề', TIEU_DE), { status: 400 });
});
