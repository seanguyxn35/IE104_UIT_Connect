// Cài đặt tài khoản (SV-11, DN-12): xem thông tin, bật / tắt từng loại thông báo, đổi mật khẩu. Danh tính lấy từ phiên.
import { supabase } from '../db.js';
import { AppError } from '../shared/errors.js';
import { bamMatKhau, dungMatKhau, matKhauDuManh, giayConPhaiCho, ghiSai, sha256 } from './auth.service.js';

// Loại thông báo mỗi vai trò có (khớp notification.category): doanh nghiệp không có thông báo "Nhóm"
const LOAI_THEO_VAI_TRO = {
  Student: ['Connection', 'Review', 'Team', 'System'],
  Lecturer: ['Connection', 'Review', 'Team', 'System'],
  Business: ['Connection', 'Review', 'System'],
};
export const loaiCuaVaiTro = (role) => LOAI_THEO_VAI_TRO[role] ?? [];

function check({ data, error }) {
  if (error) throw error;
  return data;
}

// Số thông báo chưa đọc của tài khoản (chuông ở header)
export async function demChuaDoc(accountId) {
  const { count, error } = await supabase.from('notification').select('notification_id', { count: 'exact', head: true })
    .eq('account_id', accountId).eq('is_read', false);
  if (error) throw error;
  return { unread: count ?? 0 };
}

export async function layCaiDat(accountId, role) {
  const [tk, cai] = await Promise.all([
    supabase.from('account').select('email, role, created_at, last_login_at').eq('account_id', accountId).maybeSingle().then(check),
    supabase.from('notification_setting').select('category, is_enabled').eq('account_id', accountId).then(check),
  ]);
  if (!tk) throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Không tìm thấy tài khoản.');
  const daLuu = new Map(cai.map((c) => [c.category, c.is_enabled]));
  const notifications = {};
  for (const loai of loaiCuaVaiTro(role)) notifications[loai] = daLuu.get(loai) ?? true; // chưa có dòng = mặc định bật
  return { email: tk.email, role: tk.role, createdAt: tk.created_at, lastLoginAt: tk.last_login_at, notifications };
}

export async function datThongBao(accountId, role, category, enabled) {
  if (!loaiCuaVaiTro(role).includes(category)) throw new AppError(400, 'INVALID_INPUT', 'Loại thông báo không hợp lệ.');
  if (typeof enabled !== 'boolean') throw new AppError(400, 'INVALID_INPUT', 'enabled phải là true hoặc false.');
  check(await supabase.from('notification_setting').upsert({ account_id: accountId, category, is_enabled: enabled }, { onConflict: 'account_id,category' }));
  return { category, enabled };
}

// Đổi mật khẩu: phải nhập đúng mật khẩu hiện tại; xong thì đăng xuất mọi thiết bị khác (giữ phiên đang dùng).
export async function doiMatKhau(accountId, matKhauCu, matKhauMoi, tokenHienTai) {
  if (typeof matKhauCu !== 'string' || !matKhauCu || matKhauCu.length > 200) throw new AppError(400, 'INVALID_INPUT', 'Hãy nhập mật khẩu hiện tại.');
  if (!matKhauDuManh(matKhauMoi)) {
    throw new AppError(400, 'WEAK_PASSWORD', 'Mật khẩu mới cần ít nhất 8 ký tự, có chữ hoa, chữ thường, chữ số và ký tự đặc biệt.');
  }
  const khoa = `doi-mk:${accountId}`;
  const cho = giayConPhaiCho(khoa);
  if (cho) throw new AppError(429, 'TOO_MANY_ATTEMPTS', `Bạn vừa nhập sai mật khẩu hiện tại. Hãy chờ ${cho} giây rồi thử lại.`);
  const tk = check(await supabase.from('account').select('password_hash').eq('account_id', accountId).maybeSingle());
  if (!tk) throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Không tìm thấy tài khoản.');
  if (!(await dungMatKhau(matKhauCu, tk.password_hash))) {
    ghiSai(khoa);
    throw new AppError(400, 'WRONG_CURRENT_PASSWORD', 'Mật khẩu hiện tại không đúng.'); // 400, không phải 401: giao diện không được hiểu là hết phiên
  }
  if (matKhauMoi === matKhauCu) throw new AppError(400, 'SAME_PASSWORD', 'Mật khẩu mới phải khác mật khẩu hiện tại.');
  check(await supabase.from('account').update({ password_hash: await bamMatKhau(matKhauMoi) }).eq('account_id', accountId));
  let thuHoi = supabase.from('login_session').update({ revoked_at: new Date().toISOString() }).eq('account_id', accountId).is('revoked_at', null);
  if (tokenHienTai) thuHoi = thuHoi.neq('token_hash', sha256(tokenHienTai));
  check(await thuHoi);
  return { ok: true };
}
