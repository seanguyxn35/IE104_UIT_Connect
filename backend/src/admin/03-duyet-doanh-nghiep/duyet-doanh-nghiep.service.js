// Admin duyệt hồ sơ doanh nghiệp (Pending → Verified | Rejected). Xem giấy phép ĐKKD qua liên kết ký tạm.
// Quyết định đi qua hàm CSDL admin_duyet_doanh_nghiep (migration 021).
import { supabase } from '../../db.js';
import { AppError } from '../../shared/errors.js';
import { linkKy } from '../../dn/02-03-ho-so-doanh-nghiep/ho-so.service.js';

export const TRANG_THAI_LOC = ['Pending', 'Verified', 'Rejected'];
const GIOI_HAN = 200;
const COT = 'business_id, company_name, tax_code, website, industry, address, description, license_file_url, verified_status, verification_submitted_at, reviewed_at, account(email, created_at)';

function check({ data, error }) {
  if (error) throw error;
  return data;
}

const dto = (b) => ({
  id: b.business_id, companyName: b.company_name, taxCode: b.tax_code, website: b.website, industry: b.industry, address: b.address,
  description: b.description, status: b.verified_status, hasLicense: Boolean(b.license_file_url),
  submittedAt: b.verification_submitted_at, reviewedAt: b.reviewed_at, email: b.account?.email ?? null, registeredAt: b.account?.created_at ?? null,
});

export async function listBusinesses({ status, q }) {
  let tv = supabase.from('business_profile').select(COT, { count: 'exact' }).order('verification_submitted_at', { ascending: false, nullsFirst: false }).order('business_id').limit(GIOI_HAN);
  if (status) tv = tv.eq('verified_status', status);
  if (q) tv = tv.ilike('company_name', `%${q.replace(/[%_,()]/g, ' ')}%`);
  const { data, error, count } = await tv;
  if (error) throw error;
  return { businesses: data.map(dto), total: count, truncated: count > data.length };
}

export async function getBusiness(id) {
  const b = check(await supabase.from('business_profile').select(COT).eq('business_id', id).maybeSingle());
  if (!b) throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Không tìm thấy doanh nghiệp.');
  const lichSu = check(await supabase.from('moderation_log').select('action_taken, reason, created_at, admin_profile(full_name)')
    .eq('target_table', 'business_profile').eq('target_id', id).order('created_at', { ascending: false }));
  return { ...dto(b), history: lichSu.map((l) => ({ action: l.action_taken, reason: l.reason, at: l.created_at, admin: l.admin_profile?.full_name ?? null })) };
}

export async function getLicenseUrl(id) {
  const b = check(await supabase.from('business_profile').select('license_file_url').eq('business_id', id).maybeSingle());
  if (!b) throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Không tìm thấy doanh nghiệp.');
  if (!b.license_file_url) throw new AppError(404, 'LICENSE_NOT_FOUND', 'Doanh nghiệp chưa tải giấy phép.');
  return linkKy(b.license_file_url);
}

export async function decideBusiness(adminId, id, decision, reason) {
  const kq = check(await supabase.rpc('admin_duyet_doanh_nghiep', { p_admin_id: adminId, p_business_id: id, p_decision: decision, p_reason: reason || null }));
  if (kq.error === 'NOT_FOUND') throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Không tìm thấy doanh nghiệp.');
  if (kq.error === 'NO_LICENSE') throw new AppError(409, 'NO_LICENSE', 'Doanh nghiệp chưa nộp giấy phép ĐKKD nên chưa thể xác minh. Có thể từ chối kèm lý do.');
  if (kq.error === 'INVALID_STATE') throw new AppError(409, 'INVALID_STATE', 'Hồ sơ không còn ở trạng thái chờ duyệt (có thể Admin khác vừa xử lý), hãy tải lại.');
  if (kq.error) throw new AppError(500, 'SERVER_ERROR', 'Không ghi được quyết định, vui lòng thử lại.');
  return { id, status: kq.status };
}
