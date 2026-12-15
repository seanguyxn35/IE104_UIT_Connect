// DN-04 / DN-15: danh sách và chi tiết bài toán R&D CỦA CHÍNH doanh nghiệp đang đăng nhập (mọi trạng thái).
// business_id lấy từ phiên; bài của doanh nghiệp khác trả 404 như không tồn tại.
// Số proposal tính từ connection_request, bỏ proposal đã rút (Cancelled) cho khớp Hộp thư DN-08.
import { supabase } from '../../db.js';
import { AppError } from '../../shared/errors.js';

const COT = 'problem_id, problem_code, title, summary, requirement, problem_type, funding, funding_min, location, deadline, status, ' +
  'accepted_partners, team_size_min, team_size_max, trl_level, deliverables, selection_criteria, nda_required, start_date, ' +
  'duration_weeks, work_mode, approved_at, created_at, ' +
  'field:field!fk_business_problem_field(name), ' +
  'skills:problem_skill(skill:skill!fk_problem_skill_skill(name))';

const MA_BAI = /^RD-\d{4}-\d{1,9}$/;

function dinhDang(p, phuTro) {
  const dem = phuTro.proposal.get(p.problem_id) ?? { total: 0, fresh: 0, invited: 0, partners: [] };
  return {
    id: p.problem_id,
    code: p.problem_code ?? `RD-${p.problem_id}`,
    title: p.title,
    summary: p.summary,
    requirement: p.requirement,
    type: p.problem_type,
    fieldName: p.field?.name ?? null,
    status: p.status,
    funding: p.funding === null ? null : Number(p.funding),
    fundingMin: p.funding_min === null ? null : Number(p.funding_min),
    location: p.location,
    deadline: p.deadline,
    acceptedPartners: p.accepted_partners ?? [],
    teamSizeMin: p.team_size_min,
    teamSizeMax: p.team_size_max,
    trlLevel: p.trl_level,
    deliverables: p.deliverables ?? [],
    selectionCriteria: p.selection_criteria,
    ndaRequired: p.nda_required,
    startDate: p.start_date,
    durationWeeks: p.duration_weeks,
    workMode: p.work_mode,
    createdAt: p.created_at,
    approvedAt: p.approved_at,
    skills: (p.skills ?? []).map((s) => s.skill?.name).filter(Boolean),
    proposalCount: dem.total,
    newProposalCount: dem.fresh,
    invitationCount: dem.invited,
    recentPartners: dem.partners,
    rejectReason: phuTro.lyDoTuChoi.get(p.problem_id) ?? null,
  };
}

async function phuTroCua(problemIds) {
  const phuTro = { proposal: new Map(), lyDoTuChoi: new Map() };
  if (!problemIds.length) return phuTro;

  const { data: dsYeuCau, error } = await supabase
    .from('connection_request')
    .select('problem_id, status, initiated_by, created_at, ' +
      'team:student_team!fk_connection_request_team(team_name), ' +
      'lecturer:lecturer_profile!fk_connection_request_lecturer(full_name)')
    .in('problem_id', problemIds)
    .neq('status', 'Cancelled')
    .order('created_at', { ascending: false });
  if (error) throw error;
  for (const r of dsYeuCau) {
    const dem = phuTro.proposal.get(r.problem_id) ?? { total: 0, fresh: 0, invited: 0, partners: [] };
    if (r.initiated_by === 'Business') dem.invited += 1;
    else {
      dem.total += 1;
      if (r.status === 'Submitted') dem.fresh += 1;
      if (dem.partners.length < 3) dem.partners.push(r.team?.team_name ?? r.lecturer?.full_name ?? 'Cá nhân');
    }
    phuTro.proposal.set(r.problem_id, dem);
  }

  const { data: nhatKy, error: loiNk } = await supabase
    .from('moderation_log')
    .select('target_id, reason, created_at')
    .eq('target_table', 'business_problem')
    .eq('action_taken', 'Rejected')
    .in('target_id', problemIds)
    .order('created_at', { ascending: false });
  if (loiNk) throw loiNk;
  for (const n of nhatKy) if (!phuTro.lyDoTuChoi.has(n.target_id)) phuTro.lyDoTuChoi.set(n.target_id, n.reason);
  return phuTro;
}

async function mocCua(problemIds) {
  if (!problemIds.length) return new Map();
  const { data, error } = await supabase.from('problem_milestone')
    .select('problem_id, seq, name, due_week, budget_percent').in('problem_id', problemIds).order('seq');
  if (error) throw error;
  const theo = new Map();
  for (const m of data) {
    const ds = theo.get(m.problem_id) ?? [];
    ds.push({ seq: m.seq, name: m.name, dueWeek: m.due_week, budgetPercent: m.budget_percent });
    theo.set(m.problem_id, ds);
  }
  return theo;
}

async function tepCua(problemIds) {
  if (!problemIds.length) return new Map();
  const { data, error } = await supabase.from('rd_attachment')
    .select('attachment_id, owner_id, file_name, size_bytes, doc_type').eq('owner_type', 'Problem').in('owner_id', problemIds);
  if (error) throw error;
  const theo = new Map();
  for (const t of data) {
    const ds = theo.get(t.owner_id) ?? [];
    ds.push({ id: t.attachment_id, fileName: t.file_name, sizeBytes: t.size_bytes, docType: t.doc_type });
    theo.set(t.owner_id, ds);
  }
  return theo;
}

export async function listOwnProblems(businessId) {
  const { data, error } = await supabase.from('business_problem').select(COT)
    .eq('business_id', businessId).is('deleted_at', null).order('created_at', { ascending: false }).limit(500);
  if (error) throw error;
  const ids = data.map((p) => p.problem_id);
  const [phuTro, moc, tep] = await Promise.all([phuTroCua(ids), mocCua(ids), tepCua(ids)]);
  return {
    problems: data.map((p) => ({ ...dinhDang(p, phuTro), milestones: moc.get(p.problem_id) ?? [], attachments: tep.get(p.problem_id) ?? [] })),
  };
}

export async function getOwnProblem(businessId, code) {
  if (!MA_BAI.test(code)) throw new AppError(404, 'PROBLEM_NOT_FOUND', 'Không tìm thấy bài toán.');
  const { data, error } = await supabase.from('business_problem').select(COT)
    .eq('business_id', businessId).eq('problem_code', code).is('deleted_at', null).maybeSingle();
  if (error) throw error;
  if (!data) throw new AppError(404, 'PROBLEM_NOT_FOUND', 'Không tìm thấy bài toán.');
  const ids = [data.problem_id];
  const [phuTro, moc, tep] = await Promise.all([phuTroCua(ids), mocCua(ids), tepCua(ids)]);
  return { ...dinhDang(data, phuTro), milestones: moc.get(data.problem_id) ?? [], attachments: tep.get(data.problem_id) ?? [] };
}
