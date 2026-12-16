// Tệp lớn đi thẳng từ trình duyệt lên Supabase Storage, vì Vercel chặn thân yêu cầu trên ~4,5 MB (413 FUNCTION_PAYLOAD_TOO_LARGE).
//   1. POST /api/uploads { size } -> 201 { key, url }   (url: liên kết ký sẵn, chỉ ghi được đúng một tệp vào bucket riêng tư "uploads")
//   2. Trình duyệt PUT tệp lên url                        (frontend/assets/js/tai-tep-lon.js)
//   3. Trình duyệt gọi API tải tệp cũ, không kèm thân, chỉ kèm header X-Upload-Key: <key>
//      -> tepDaTai() lấy tệp từ kho về req.body (Buffer), route và service kiểm tra nội dung như khi gửi thẳng.
// Tệp tạm bị xóa ngay khi được lấy ra, mỗi key dùng một lần; key gắn với tài khoản tạo ra nó.
import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { supabase } from '../db.js';
import { AppError } from './errors.js';

const BUCKET = 'uploads';
const TOI_DA = 25 * 1024 * 1024; // tệp lớn nhất mà các API nhận (yêu cầu cố vấn SV-08)
let coBucket = false;

async function damBaoBucket() {
  if (coBucket) return;
  const { error } = await supabase.storage.createBucket(BUCKET, { public: false, fileSizeLimit: TOI_DA });
  if (error && !/already exists/i.test(error.message)) throw error;
  coBucket = true;
}

export const uploadsRouter = Router();

// shortcut: tệp tạm đã tải lên nhưng không được API nào lấy ra sẽ nằm lại trong bucket "uploads"; khi nhiều thì thêm việc dọn định kỳ.
uploadsRouter.post('/', async (req, res) => {
  const size = req.body?.size;
  if (!Number.isInteger(size) || size <= 0) throw new AppError(400, 'INVALID_INPUT', 'Kích thước tệp không hợp lệ.');
  if (size > TOI_DA) throw new AppError(413, 'FILE_TOO_LARGE', 'Tệp tối đa 25 MB.');
  await damBaoBucket();
  const key = `${req.user.accountId}/${randomUUID()}`;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(key);
  if (error) throw error;
  res.status(201).json({ key, url: data.signedUrl });
});

// Đặt ngay sau express.raw của route nhận tệp; toiDa là giới hạn riêng của route đó
export function tepDaTai(toiDa) {
  return async (req, res, next) => {
    const key = req.get('x-upload-key');
    if (!key) return next();
    if (!new RegExp(`^${req.user.accountId}/[0-9a-f-]{36}$`).test(key)) {
      throw new AppError(400, 'UPLOAD_NOT_FOUND', 'Mã tệp tải lên không hợp lệ.');
    }
    const kho = supabase.storage.from(BUCKET);
    const { data, error } = await kho.download(key);
    if (error || !data) throw new AppError(400, 'UPLOAD_NOT_FOUND', 'Không tìm thấy tệp vừa tải lên, hãy chọn lại tệp.');
    const { error: loiXoa } = await kho.remove([key]);
    if (loiXoa) console.error('Không xóa được tệp tạm:', loiXoa.message);
    if (data.size > toiDa) {
      throw new AppError(413, 'FILE_TOO_LARGE', `Tệp tối đa ${Math.round(toiDa / 1024 / 1024)} MB.`);
    }
    req.body = Buffer.from(await data.arrayBuffer());
    next();
  };
}
