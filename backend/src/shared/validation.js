// Kiểm tra dữ liệu đầu vào dùng chung cho các route. Sai thì ném AppError 400 INVALID_INPUT.
import { AppError } from './errors.js';

export function soNguyenDuong(giaTri, ten) {
  const n = Number(giaTri);
  if (!Number.isInteger(n) || n <= 0) throw new AppError(400, 'INVALID_INPUT', `${ten} không hợp lệ.`);
  return n;
}

// Chuỗi không bắt buộc: thiếu thì trả '', có thì cắt khoảng trắng và giới hạn độ dài
export function chuoiTuyChon(giaTri, ten, toiDa) {
  if (giaTri === undefined || giaTri === null || giaTri === '') return '';
  if (typeof giaTri !== 'string') throw new AppError(400, 'INVALID_INPUT', `${ten} phải là chuỗi.`);
  const s = giaTri.trim();
  if (s.length > toiDa) throw new AppError(400, 'INVALID_INPUT', `${ten} tối đa ${toiDa} ký tự.`);
  return s;
}

