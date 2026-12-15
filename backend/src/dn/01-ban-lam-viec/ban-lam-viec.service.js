// Nghiệp vụ "Bàn làm việc" của Doanh nghiệp (DN-01): tổng hợp số liệu từ bài toán và hộp thư.
// Dùng lại getInbox để số liệu luôn khớp với DN-08.
import { supabase } from '../../db.js';
import { getInbox } from '../08-hop-thu-ket-noi/hop-thu.service.js';

export async function getDashboard(businessId) {
  const inbox = await getInbox(businessId);

  const { data: problems, error } = await supabase
    .from('business_problem')
    .select('problem_id, problem_code, title, status, deadline, created_at')
    .eq('business_id', businessId)
    .is('deleted_at', null);
  if (error) throw error;

  const requests = inbox.requests;
  const moiNhat = requests
    .filter((r) => r.status === 'Submitted')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const phanHoiLoiMoi = requests.filter((r) => r.initiatedBy === 'Business' && !['Declined', 'Cancelled'].includes(r.status));

  return {
    business: inbox.business,
    counts: {
      newProposals: moiNhat.length,
      newUnread: moiNhat.filter((r) => r.isNew).length,
      invitationReplies: phanHoiLoiMoi.length,
      pendingProblems: problems.filter((p) => p.status === 'Pending_Approval').length,
    },
    invitationReplyIds: phanHoiLoiMoi.map((r) => r.id),
    problems: problems.map((p) => {
      const cuaBaiToan = requests.filter((r) => r.problemId === p.problem_id);
      const daChon = cuaBaiToan.find((r) => ['In_Discussion', 'Contracted', 'Completed'].includes(r.status));
      return {
        code: p.problem_code ?? `RD-${p.problem_id}`,
        title: p.title,
        status: p.status,
        deadline: p.deadline,
        createdAt: p.created_at,
        proposalCount: cuaBaiToan.length,
        partnerName: daChon ? daChon.partner.name : null,
      };
    }),
    latestProposals: moiNhat.slice(0, 3),
  };
}
