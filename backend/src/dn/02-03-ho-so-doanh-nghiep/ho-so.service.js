// Hồ sơ doanh nghiệp (DN-02) và giấy phép ĐKKD (DN-03). Danh tính lấy từ phiên đăng nhập.
// Doanh nghiệp tự sửa thông tin giới thiệu; KHÔNG tự đổi trạng thái xác minh (do Admin quyết định ở màn Admin).
//   - Mã số thuế: không sửa qua API (đổi phải qua Ban Quản trị).
//   - Đã Verified: khóa luôn tên pháp lý và giấy phép (muốn đổi phải liên hệ Ban Quản trị).
//   - Nộp giấy phép: hồ sơ vào hàng chờ Admin (Pending); bị Rejected thì nộp lại sẽ về Pending.
import { supabase } from '../../db.js';
import { AppError } from '../../shared/errors.js';
import { BUCKET, SIGNED_URL_SECONDS, EVIDENCE_TYPES_MAP, ensureBucket } from '../../sv/04-ho-so-nang-luc-cv/thanh-tich.service.js';

export const MAX_LICENSE_BYTES = 5 * 1024 * 1024;
const COT = 'business_id, company_name, tax_code, website, industry, address, logo_url, description, license_file_url, verified_status, verification_submitted_at, reviewed_at, account(email)';

function check({ data, error }) {
  if (error) throw error;
  return data;
}

async function layHoSo(businessId) {
  const r = check(await supabase.from('business_profile').select(COT).eq('business_id', businessId).maybeSingle());
  if (!r) throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Không tìm thấy hồ sơ doanh nghiệp.');
  return r;
}

// Quyết định gần nhất của Admin về hồ sơ (lý do từ chối hiện cho DN)
async function quyetDinhGanNhat(businessId) {
  const r = check(await supabase.from('moderation_log').select('action_taken, reason, created_at')
    .eq('target_table', 'business_profile').eq('target_id', businessId).order('created_at', { ascending: false }).order('log_id', { ascending: false }).limit(1));
  return r[0] ? { action: r[0].action_taken, reason: r[0].reason, at: r[0].created_at } : null;
}

async function dto(r) {
  const status = r.verified_status;
  return {
    id: r.business_id, companyName: r.company_name, taxCode: r.tax_code, website: r.website, industry: r.industry,
    address: r.address, description: r.description, logoUrl: r.logo_url, email: r.account?.email ?? null,
    verifiedStatus: status,
    hasLicense: Boolean(r.license_file_url),
    submittedAt: r.verification_submitted_at, reviewedAt: r.reviewed_at,
    // Chỉ hồ sơ đang bị từ chối mới kèm lý do; sau khi nộp lại (Pending) thì không còn hiện lý do cũ
    lastReview: status === 'Rejected' ? await quyetDinhGanNhat(r.business_id) : null,
    locked: { companyName: status === 'Verified', license: status === 'Verified' },
    // Hồ sơ đã gửi: có giấy phép và đang chờ
    awaitingReview: status === 'Pending' && Boolean(r.license_file_url),
  };
}

export async function getProfile(businessId) {
  return dto(await layHoSo(businessId));
}

export async function updateProfile(businessId, v) {
  const cu = await layHoSo(businessId);
  if (cu.verified_status === 'Verified' && v.companyName !== cu.company_name) {
    throw new AppError(409, 'FIELD_LOCKED', 'Tên pháp lý đã được xác minh, muốn đổi hãy liên hệ Ban Quản trị UIT.');
  }
  check(await supabase.from('business_profile').update({
    company_name: v.companyName, website: v.website || null, industry: v.industry || null, address: v.address || null, description: v.description || null,
  }).eq('business_id', businessId));
  return getProfile(businessId);
}

export async function saveLicense(businessId, buffer, contentType) {
  const loai = EVIDENCE_TYPES_MAP[contentType];
  if (!loai) throw new AppError(415, 'UNSUPPORTED_TYPE', 'Giấy phép chỉ nhận tệp PDF, JPG hoặc PNG.');
  if (buffer.length === 0) throw new AppError(400, 'INVALID_INPUT', 'Tệp rỗng.');
  if (!loai.magic(buffer)) throw new AppError(415, 'UNSUPPORTED_TYPE', 'Nội dung tệp không đúng định dạng PDF, JPG hoặc PNG.');
  const cu = await layHoSo(businessId);
  if (cu.verified_status === 'Verified') throw new AppError(409, 'ALREADY_VERIFIED', 'Hồ sơ đã được xác minh, muốn đổi giấy phép hãy liên hệ Ban Quản trị UIT.');

  await ensureBucket();
  const path = `business-${businessId}/license-${Date.now()}.${loai.ext}`;
  const up = await supabase.storage.from(BUCKET).upload(path, buffer, { contentType, upsert: false });
  if (up.error) throw up.error;
  // Chỉ ghi khi chưa Verified (Admin có thể vừa duyệt trong lúc tải tệp); nộp lại thì về Pending và vào hàng chờ
  const { data, error } = await supabase.from('business_profile')
    .update({ license_file_url: path, verified_status: 'Pending', verification_submitted_at: new Date().toISOString() })
    .eq('business_id', businessId).neq('verified_status', 'Verified').select('business_id');
  if (error || !data.length) {
    await supabase.storage.from(BUCKET).remove([path]).catch(() => {}); // không để lại tệp mồ côi
    if (error) throw error;
    throw new AppError(409, 'ALREADY_VERIFIED', 'Hồ sơ vừa được xác minh, không đổi giấy phép được nữa.');
  }
  if (cu.license_file_url) await supabase.storage.from(BUCKET).remove([cu.license_file_url]).catch(() => {});
  return getProfile(businessId);
}

export async function getLicenseUrl(businessId) {
  const r = await layHoSo(businessId);
  if (!r.license_file_url) throw new AppError(404, 'LICENSE_NOT_FOUND', 'Chưa có giấy phép được tải lên.');
  return linkKy(r.license_file_url);
}

export async function linkKy(path) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error) throw error;
  return data.signedUrl;
}
