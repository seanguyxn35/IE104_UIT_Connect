// SV-07: tin tuyển quân của các nhóm (đăng ở SV-06) hiện ở Chợ ghép nhóm, và SV nộp đơn vào tin.
//   - Chỉ tin thật sự đang nhận đơn (postState = Open) của nhóm Active.
//   - Nộp đơn: kiểm tra theo thứ tự tồn tại -> còn nhận đơn -> chưa là thành viên -> chưa nộp -> mới ghi (cả bốn bước trong hàm CSDL).
//     Mỗi SV một đơn cho mỗi tin (uq_recruitment_application): đơn đã rút cũng không nộp lại được (409 ALREADY_APPLIED).
//   - Đơn ghi vào recruitment_application bằng hàm CSDL nop_don_tin_tuyen (migration 025, khóa dòng), Leader duyệt ở SV-06.
//   - Chấp nhận một đơn thì các đơn chờ khác của người đó ở cùng nhóm tự Withdrawn (chap_nhan_don_gia_nhap, migration 025).
import { supabase } from '../../db.js';
import { AppError } from '../../shared/errors.js';
import { postState } from '../06-quan-tri-nhom/don-gia-nhap.service.js';
import { normalize } from './de-tai-lab.service.js';

const check = ({ data, error }) => { if (error) throw error; return data; };

export async function listTeamRecruitments(studentId, { q, limit }) {
  const posts = check(await supabase.from('team_recruitment')
    .select(`recruit_id, title, requirement, slots, deadline, status, created_at, is_interdisciplinary,
             field(name), recruitment_skill(skill(name)),
             student_team!inner(team_id, team_name, status, max_members, avatar_url)`)
    .eq('status', 'Open').eq('student_team.status', 'Active'));
  const ids = posts.map((p) => p.recruit_id);
  const teamIds = [...new Set(posts.map((p) => p.student_team.team_id))];
  const [apps, mine, members] = await Promise.all([
    ids.length ? supabase.from('recruitment_application').select('recruit_id, student_id, status').in('recruit_id', ids).then(check) : [],
    teamIds.length ? supabase.from('team_member').select('team_id').eq('student_id', studentId).in('team_id', teamIds).then(check) : [],
    teamIds.length ? supabase.from('team_member').select('team_id').in('team_id', teamIds).then(check) : [],
  ]);
  const accepted = new Map();
  const myApp = new Map();
  for (const a of apps) {
    if (a.status === 'Accepted') accepted.set(a.recruit_id, (accepted.get(a.recruit_id) ?? 0) + 1);
    if (a.student_id === studentId) myApp.set(a.recruit_id, a.status);
  }
  const myTeams = new Set(mine.map((m) => m.team_id));
  const memberCount = new Map();
  for (const m of members) memberCount.set(m.team_id, (memberCount.get(m.team_id) ?? 0) + 1);

  const words = normalize(q).split(/\s+/).filter(Boolean);
  const items = posts
    .filter((p) => postState(p, accepted.get(p.recruit_id) ?? 0) === 'Open')
    .map((p) => ({
      recruitId: p.recruit_id,
      title: p.title,
      requirement: p.requirement,
      slots: p.slots,
      accepted: accepted.get(p.recruit_id) ?? 0,
      deadline: p.deadline,
      createdAt: p.created_at,
      isInterdisciplinary: p.is_interdisciplinary,
      field: p.field?.name ?? null,
      skills: (p.recruitment_skill ?? []).map((s) => s.skill.name).sort((a, b) => a.localeCompare(b, 'vi')),
      team: { teamId: p.student_team.team_id, name: p.student_team.team_name, avatarUrl: p.student_team.avatar_url,
        memberCount: memberCount.get(p.student_team.team_id) ?? 0, maxMembers: p.student_team.max_members },
      isMyTeam: myTeams.has(p.student_team.team_id),
      myApplication: myApp.get(p.recruit_id) ?? null,
    }))
    .filter((i) => {
      const text = normalize([i.title, i.requirement, i.field, i.team.name, ...i.skills].filter(Boolean).join(' '));
      return words.every((w) => text.includes(w));
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.recruitId - a.recruitId);
  return { total: items.length, items: items.slice(0, limit) };
}

const ERRORS = {
  POST_NOT_FOUND: () => new AppError(404, 'POST_NOT_FOUND', 'Không tìm thấy tin tuyển này.'),
  POST_CLOSED: () => new AppError(409, 'POST_CLOSED', 'Tin tuyển đã đóng, hết hạn hoặc đủ chỉ tiêu.'),
  ALREADY_MEMBER: () => new AppError(409, 'ALREADY_MEMBER', 'Bạn đã là thành viên của nhóm này.'),
  ALREADY_APPLIED: () => new AppError(409, 'ALREADY_APPLIED', 'Bạn đã nộp đơn vào tin tuyển này.'),
};

// Ghi bằng hàm CSDL nop_don_tin_tuyen (migration 025): khóa nhóm + tin nên không đua với Leader chấp nhận / đóng / xóa tin.
export async function applyToRecruitment(studentId, recruitId, { message, shareGpa }) {
  const result = check(await supabase.rpc('nop_don_tin_tuyen', {
    p_student_id: studentId, p_recruit_id: recruitId, p_message: message || null, p_share_gpa: shareGpa,
  }));
  if (result.error) throw ERRORS[result.error]();
  return { applyId: result.applyId, recruitId, status: result.status, appliedAt: result.appliedAt };
}

// Đơn của chính SV ở mọi tin (kể cả tin đã đủ / đóng / hết hạn, không còn trong danh sách chợ)
export async function listMyApplications(studentId) {
  const rows = check(await supabase.from('recruitment_application')
    .select(`apply_id, status, applied_at, responded_at, response_note,
             team_recruitment(recruit_id, title, slots, deadline, status, student_team(team_id, team_name))`)
    .eq('student_id', studentId).order('applied_at', { ascending: false }).limit(50));
  const recruitIds = rows.map((r) => r.team_recruitment.recruit_id);
  const accepted = recruitIds.length
    ? check(await supabase.from('recruitment_application').select('recruit_id').eq('status', 'Accepted').in('recruit_id', recruitIds))
    : [];
  const acceptedBy = new Map();
  for (const a of accepted) acceptedBy.set(a.recruit_id, (acceptedBy.get(a.recruit_id) ?? 0) + 1);
  return {
    items: rows.map((r) => {
      const post = r.team_recruitment;
      return {
        applyId: r.apply_id,
        status: r.status, // Pending | Accepted | Rejected | Withdrawn
        appliedAt: r.applied_at,
        respondedAt: r.responded_at,
        responseNote: r.status === 'Rejected' ? r.response_note : null,
        post: { recruitId: post.recruit_id, title: post.title, state: postState(post, acceptedBy.get(post.recruit_id) ?? 0) },
        team: { teamId: post.student_team.team_id, name: post.student_team.team_name },
      };
    }),
  };
}
