// Unit: hàm thuần của đăng nhập (auth/auth.service.js). Không gọi CSDL, không cần mạng.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chuanHoaEmail, kiemTraEmailCong, matKhauDuManh, bamMatKhau } from '../../src/auth/auth.service.js';

const maLoi = (fn) => { try { fn(); return null; } catch (e) { return `${e.status} ${e.code}`; } };

test('TC-01 chuẩn hóa email: cắt khoảng trắng, về chữ thường, null thành chuỗi rỗng', () => {
  assert.equal(chuanHoaEmail('  23529101@GM.UIT.EDU.VN '), '23529101@gm.uit.edu.vn');
  assert.equal(chuanHoaEmail(null), '');
});

test('TC-02 email SV cổng UIT: MSSV đúng 8 chữ số (biên 7 / 8 / 9)', () => {
  assert.equal(maLoi(() => kiemTraEmailCong('2352910@gm.uit.edu.vn', 'uit')), '400 INVALID_EMAIL');
  assert.equal(maLoi(() => kiemTraEmailCong('23529101@gm.uit.edu.vn', 'uit')), null);
  assert.equal(maLoi(() => kiemTraEmailCong('235291011@gm.uit.edu.vn', 'uit')), '400 INVALID_EMAIL');
});

test('TC-03 email sai cổng (phân vùng tương đương): UIT ở cổng DN, DN ở cổng UIT → 403 WRONG_PORTAL', () => {
  assert.equal(maLoi(() => kiemTraEmailCong('23529101@gm.uit.edu.vn', 'business')), '403 WRONG_PORTAL');
  assert.equal(maLoi(() => kiemTraEmailCong('test.gv@uit.edu.vn', 'business')), '403 WRONG_PORTAL');
  assert.equal(maLoi(() => kiemTraEmailCong('hr@vtech.example', 'uit')), '403 WRONG_PORTAL');
  assert.equal(maLoi(() => kiemTraEmailCong('hr@vtech.example', 'business')), null);
  assert.equal(maLoi(() => kiemTraEmailCong('khong-phai-email', 'business')), '400 INVALID_INPUT');
});

test('TC-04 mật khẩu mạnh: biên độ dài 7 / 8 và thiếu từng loại ký tự', () => {
  assert.equal(matKhauDuManh('Mk@1234'), false); // 7 ký tự
  assert.equal(matKhauDuManh('Mk@12345'), true); // 8 ký tự
  assert.equal(matKhauDuManh('mk@12345'), false); // thiếu chữ hoa
  assert.equal(matKhauDuManh('MK@12345'), false); // thiếu chữ thường
  assert.equal(matKhauDuManh('Mk@abcde'), false); // thiếu chữ số
  assert.equal(matKhauDuManh('Mk123456'), false); // thiếu ký tự đặc biệt
  assert.equal(matKhauDuManh(12345678), false); // không phải chuỗi
});

test('TC-05 băm mật khẩu: không lưu bản gốc, cùng mật khẩu cho hai bản băm khác nhau (muối ngẫu nhiên)', async () => {
  const a = await bamMatKhau('MatKhau@123');
  const b = await bamMatKhau('MatKhau@123');
  assert.match(a, /^scrypt\$16384\$8\$1\$/);
  assert.ok(!a.includes('MatKhau@123'));
  assert.notEqual(a, b);
});
