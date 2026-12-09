/* Bỏ SSO (ngoài phạm vi môn học): xóa bảng external_login, mọi tài khoản bắt buộc có password_hash.
   '!' = chưa đặt mật khẩu: không khớp định dạng scrypt nên không đăng nhập được (auth.service.js dungMatKhau trả false);
   người dùng đặt mật khẩu bằng "Quên mật khẩu". Seed tạo tài khoản chưa có mật khẩu cũng ghi '!'.
   Chạy sau migration 007. Chạy lại nhiều lần vẫn an toàn. */

BEGIN;

DROP TABLE IF EXISTS external_login;

UPDATE account SET password_hash = '!' WHERE password_hash IS NULL;
ALTER TABLE account DROP CONSTRAINT IF EXISTS ck_account_password;
ALTER TABLE account ALTER COLUMN password_hash SET NOT NULL;

COMMIT;
