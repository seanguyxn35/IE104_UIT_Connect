// Nhật ký duyệt của Admin (moderation_log): ai duyệt gì, lúc nào, lý do. Chỉ đọc.
import { supabase } from '../../db.js';

const GIOI_HAN = 100;

function check({ data, error }) {
  if (error) throw error;
  return data;
}

export async function listLog() {
  const log = check(await supabase.from('moderation_log').select('log_id, target_table, target_id, action_taken, reason, created_at, admin_profile(full_name)')
    .order('created_at', { ascending: false }).order('log_id', { ascending: false }).limit(GIOI_HAN));
  const ids = (bang) => [...new Set(log.filter((l) => l.target_table === bang).map((l) => l.target_id))];
  const [bai, dn, hb] = await Promise.all([
    ids('business_problem').length ? supabase.from('business_problem').select('problem_id, problem_code, title').in('problem_id', ids('business_problem')).then(check) : [],
    ids('business_profile').length ? supabase.from('business_profile').select('business_id, company_name').in('business_id', ids('business_profile')).then(check) : [],
    ids('scholarship_program').length ? supabase.from('scholarship_program').select('program_id, program_code, title').in('program_id', ids('scholarship_program')).then(check) : [],
  ]);
  const tenHb = new Map(hb.map((b) => [b.program_id, `${b.program_code ?? ''} ${b.title}`.trim()]));
  const tenBai = new Map(bai.map((b) => [b.problem_id, `${b.problem_code ?? ''} ${b.title}`.trim()]));
  const tenDn = new Map(dn.map((b) => [b.business_id, b.company_name]));
  return {
    entries: log.map((l) => ({
      id: l.log_id, target: l.target_table, targetId: l.target_id, action: l.action_taken, reason: l.reason, at: l.created_at,
      admin: l.admin_profile?.full_name ?? null,
      targetName: (l.target_table === 'business_problem' ? tenBai : l.target_table === 'business_profile' ? tenDn : l.target_table === 'scholarship_program' ? tenHb : new Map()).get(l.target_id) ?? null,
    })),
    limit: GIOI_HAN,
  };
}
