// Admin duyệt chương trình học bổng & tài trợ (ADM-05): Pending_Approval → Open | Rejected.
// Quyết định đi qua hàm CSDL admin_duyet_hoc_bong (migration 022): khóa dòng, đổi trạng thái, ghi moderation_log, báo cho DN.
import { supabase } from '../../db.js';
import { AppError } from '../../shared/errors.js';

export const TRANG_THAI_LOC = ['Pending_Approval', 'Open', 'Rejected', 'Closed'];
const GIOI_HAN = 200;

const COT_DS = `program_id, program_code, program_type, title, amount, amount_unit, slots, deadline, status, created_at, reviewed_at,
  provider_business_id, provider_name, business:business_profile!fk_scholarship_program_business(company_name, verified_status)`;

function check({ data, error }) {
  if (error) throw error;
  return data;
}

const dtoDs = (p) => ({
  id: p.program_id, code: p.program_code, type: p.program_type, title: p.title, amount: Number(p.amount), amountUnit: p.amount_unit, slots: p.slots,
  deadline: p.deadline, status: p.status, createdAt: p.created_at, reviewedAt: p.reviewed_at,
  business: { id: p.provider_business_id, name: p.business?.company_name ?? p.provider_name, verified: p.business?.verified_status === 'Verified' },
});

export async function listPrograms({ status, q }) {
  let truyVan = supabase.from('scholarship_program').select(COT_DS, { count: 'exact' }).eq('provider_type', 'Business')
    .neq('status', 'Draft').order('created_at', { ascending: false }).limit(GIOI_HAN); // nháp chưa gửi duyệt nên Admin không thấy
  if (status) truyVan = truyVan.eq('status', status);
  if (q) truyVan = truyVan.ilike('title', `%${q.replace(/[%_,()]/g, ' ')}%`);
  const { data, error, count } = await truyVan;
  if (error) throw error;
  return { programs: data.map(dtoDs), total: count, truncated: count > data.length };
}

export async function getProgram(id) {
  const p = check(await supabase.from('scholarship_program').select(`${COT_DS}, description, benefits, min_gpa, min_training_score, min_study_year, max_study_year,
    language_requirement, other_requirement, field(name), scholarship_eligible_faculty(faculty(name))`).eq('program_id', id).neq('status', 'Draft').maybeSingle());
  if (!p) throw new AppError(404, 'PROGRAM_NOT_FOUND', 'Không tìm thấy chương trình.');
  const lichSu = check(await supabase.from('moderation_log').select('action_taken, reason, created_at, admin_profile(full_name)')
    .eq('target_table', 'scholarship_program').eq('target_id', id).order('created_at', { ascending: false }));
  return {
    ...dtoDs(p), description: p.description, field: p.field?.name ?? null,
    benefits: p.benefits ? p.benefits.split(';').map((s) => s.replace(/^\s*\+\s*/, '').trim()).filter(Boolean) : [],
    requirements: {
      minGpa: p.min_gpa == null ? null : Number(p.min_gpa), minTrainingScore: p.min_training_score, minStudyYear: p.min_study_year, maxStudyYear: p.max_study_year,
      language: p.language_requirement, other: p.other_requirement, faculties: (p.scholarship_eligible_faculty ?? []).map((f) => f.faculty.name),
    },
    history: lichSu.map((l) => ({ action: l.action_taken, reason: l.reason, at: l.created_at, admin: l.admin_profile?.full_name ?? null })),
  };
}

export async function decideProgram(adminId, id, decision, reason) {
  const kq = check(await supabase.rpc('admin_duyet_hoc_bong', { p_admin_id: adminId, p_program_id: id, p_decision: decision, p_reason: reason || null }));
  if (kq.error === 'NOT_FOUND') throw new AppError(404, 'PROGRAM_NOT_FOUND', 'Không tìm thấy chương trình.');
  if (kq.error === 'INVALID_STATE') throw new AppError(409, 'INVALID_STATE', 'Chương trình không còn ở trạng thái chờ duyệt (có thể Admin khác vừa xử lý), hãy tải lại.');
  if (kq.error) throw new AppError(500, 'SERVER_ERROR', 'Không ghi được quyết định, vui lòng thử lại.');
  return { id, status: kq.status };
}
