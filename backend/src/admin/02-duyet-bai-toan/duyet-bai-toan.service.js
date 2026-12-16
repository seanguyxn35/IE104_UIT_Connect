// Admin duyệt bài toán R&D do doanh nghiệp đăng (Pending_Approval → Open | Rejected).
// Quyết định đi qua hàm CSDL admin_duyet_bai_toan (migration 021): khóa dòng, đổi trạng thái, ghi moderation_log, báo cho DN.
import { supabase } from '../../db.js';
import { AppError } from '../../shared/errors.js';

export const TRANG_THAI_LOC = ['Pending_Approval', 'Open', 'Rejected', 'In_Progress', 'Closed'];
const GIOI_HAN = 200;

const COT_DS = `problem_id, problem_code, title, problem_type, funding, funding_min, deadline, status, created_at, reviewed_at, approved_at, business_id,
  business:business_profile!fk_business_problem_business(company_name, verified_status), field:field!fk_business_problem_field(name)`;

function check({ data, error }) {
  if (error) throw error;
  return data;
}

const dtoDs = (p) => ({
  id: p.problem_id, code: p.problem_code, title: p.title, type: p.problem_type, funding: p.funding == null ? null : Number(p.funding),
  deadline: p.deadline, status: p.status, createdAt: p.created_at, reviewedAt: p.reviewed_at, field: p.field?.name ?? null,
  business: { id: p.business_id, name: p.business?.company_name ?? null, verified: p.business?.verified_status === 'Verified' },
});

export async function listProblems({ status, q }) {
  let truyVan = supabase.from('business_problem').select(COT_DS, { count: 'exact' }).order('created_at', { ascending: false }).limit(GIOI_HAN);
  if (status) truyVan = truyVan.eq('status', status);
  if (q) truyVan = truyVan.ilike('title', `%${q.replace(/[%_,()]/g, ' ')}%`);
  const { data, error, count } = await truyVan;
  if (error) throw error;
  return { problems: data.map(dtoDs), total: count, truncated: count > data.length };
}

export async function getProblem(id) {
  const p = check(await supabase.from('business_problem').select(`${COT_DS.replace('company_name, verified_status', 'company_name, verified_status, industry, website, tax_code')}, summary, requirement, location, accepted_partners, team_size_min, team_size_max,
    trl_level, deliverables, selection_criteria, nda_required, start_date, duration_weeks, work_mode,
    skills:problem_skill(skill:skill!fk_problem_skill_skill(name)),
    milestones:problem_milestone(seq, name, due_week, budget_percent)`).eq('problem_id', id).maybeSingle());
  if (!p) throw new AppError(404, 'PROBLEM_NOT_FOUND', 'Không tìm thấy bài toán.');
  const lichSu = check(await supabase.from('moderation_log').select('action_taken, reason, created_at, admin_profile(full_name)')
    .eq('target_table', 'business_problem').eq('target_id', id).order('created_at', { ascending: false }));
  return {
    ...dtoDs(p),
    business: { ...dtoDs(p).business, industry: p.business?.industry ?? null, website: p.business?.website ?? null, taxCode: p.business?.tax_code ?? null },
    summary: p.summary, requirement: p.requirement, location: p.location, acceptedPartners: p.accepted_partners,
    teamSize: { min: p.team_size_min, max: p.team_size_max }, trlLevel: p.trl_level, deliverables: p.deliverables ?? [],
    selectionCriteria: p.selection_criteria, ndaRequired: p.nda_required, startDate: p.start_date, durationWeeks: p.duration_weeks, workMode: p.work_mode,
    fundingMin: p.funding_min == null ? null : Number(p.funding_min),
    skills: (p.skills ?? []).map((s) => s.skill.name),
    milestones: (p.milestones ?? []).sort((a, b) => a.seq - b.seq).map((m) => ({ seq: m.seq, name: m.name, week: m.due_week, percent: m.budget_percent })),
    history: lichSu.map((l) => ({ action: l.action_taken, reason: l.reason, at: l.created_at, admin: l.admin_profile?.full_name ?? null })),
  };
}

export async function decideProblem(adminId, id, decision, reason) {
  const kq = check(await supabase.rpc('admin_duyet_bai_toan', { p_admin_id: adminId, p_problem_id: id, p_decision: decision, p_reason: reason || null }));
  if (kq.error === 'NOT_FOUND') throw new AppError(404, 'PROBLEM_NOT_FOUND', 'Không tìm thấy bài toán.');
  if (kq.error === 'INVALID_STATE') throw new AppError(409, 'INVALID_STATE', 'Bài toán không còn ở trạng thái chờ duyệt (có thể Admin khác vừa xử lý), hãy tải lại.');
  if (kq.error) throw new AppError(500, 'SERVER_ERROR', 'Không ghi được quyết định, vui lòng thử lại.');
  return { id, status: kq.status };
}
