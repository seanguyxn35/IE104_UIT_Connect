// Nghiệp vụ "Phòng đàm phán" phía Sinh viên / nhóm (SV-14). Dùng chung bảng với phòng của DN (migration 004, 005):
// phòng = connection_request đã được DN chấp nhận (In_Discussion / Contracted / Completed), id phòng = id proposal.
//
// Ai được vào phòng:
//   - Proposal cá nhân (student_id): chính SV đó.
//   - Proposal nhóm (team_id): mọi thành viên của nhóm. Mọi thành viên xem và nhắn tin;
//     CHỈ Leader xác nhận / hủy xác nhận bước (giống quy tắc "chỉ Leader nộp proposal").
//   - Proposal của Lab (lecturer_id): thuộc phía Giảng viên, chưa có cổng GV nên không hiện ở đây.
// Quy tắc 3 bước giống phía DN: bước xong khi CẢ HAI bên xác nhận, bước sau chỉ mở khi bước trước đã xong,
// hủy xác nhận được khi DN chưa xác nhận. Bước Contract đủ hai bên → proposal 'Contracted', bài toán Open → In_Progress.
// Trao đổi là tin theo lượt, không phải chat realtime.
import { supabase } from '../../db.js';
import { AppError } from '../../shared/errors.js';
import { BUCKET, SIGNED_URL_SECONDS } from '../../shared/rdFiles.js';
import {
  BUOC, TEN_BUOC, xong, trangThaiPhong, dinhDangNgay, themTinHeThong, docBuoc,
} from '../../dn/09-16-dam-phan/dam-phan.service.js';

const TRANG_THAI_PHONG = ['In_Discussion', 'Contracted', 'Completed'];

const COT_PHONG = 'request_id, problem_id, business_id, team_id, student_id, lecturer_id, status, title, room_opened_at, ' +
  'updated_at, proposed_budget, contract_code, contracted_at, ' +
  'team:student_team!fk_connection_request_team(team_name), ' +
  'business:business_profile!fk_connection_request_business(company_name), ' +
  'problem:business_problem!fk_connection_request_problem(problem_id, problem_code, title, problem_type, funding, status, deleted_at), ' +
  'steps:connection_step(step_code, business_confirmed, partner_confirmed, business_confirmed_at, partner_confirmed_at, note)';

// Nhóm của SV (kèm vai trò) để biết phòng nào mình được vào và có phải Leader không
async function nhomCuaToi(studentId) {
  const { data, error } = await supabase
    .from('team_member')
    .select('team_id, role_in_team')
    .eq('student_id', studentId);
  if (error) throw error;
  return data;
}

async function tenNguoiGui(studentId, phong) {
  if (phong.team_id) return phong.team?.team_name ?? 'Nhóm';
  const { data, error } = await supabase.from('student_profile').select('full_name').eq('student_id', studentId).maybeSingle();
  if (error) throw error;
  return data?.full_name ?? 'Sinh viên';
}

function laLeader(phong, nhom) {
  if (phong.student_id) return true; // proposal cá nhân: chính SV có mọi quyền
  return nhom.some((m) => m.team_id === phong.team_id && m.role_in_team === 'Leader');
}

function chuyenPhongSv(r, nhom, soTinChoXem = 0) {
  const steps = Object.fromEntries((r.steps ?? []).map((s) => [s.step_code, s]));
  const choToi = BUOC.filter((b) => steps[b]?.business_confirmed && !steps[b]?.partner_confirmed);
  return {
    id: r.request_id,
    title: r.title,
    partnerType: r.student_id ? 'Student' : 'Team',
    teamName: r.team?.team_name ?? null,
    businessName: r.business?.company_name ?? null,
    problem: r.problem
      ? { code: r.problem.problem_code, title: r.problem.title, type: r.problem.problem_type, funding: r.problem.funding, status: r.problem.status }
      : null,
    roomOpenedAt: r.room_opened_at ?? r.updated_at,
    proposedBudget: r.proposed_budget,
    contractCode: r.contract_code,
    contractedAt: r.contracted_at,
    requestStatus: r.status,
    roomStatus: trangThaiPhong(steps),
    canConfirm: laLeader(r, nhom),
    steps: BUOC.map((b, i) => ({
      code: b,
      name: TEN_BUOC[b],
      businessConfirmed: Boolean(steps[b]?.business_confirmed),
      partnerConfirmed: Boolean(steps[b]?.partner_confirmed),
      businessConfirmedAt: steps[b]?.business_confirmed_at ?? null,
      partnerConfirmedAt: steps[b]?.partner_confirmed_at ?? null,
      note: steps[b]?.note ?? null,
      unlocked: BUOC.slice(0, i).every((truoc) => xong(steps[truoc])),
    })),
    warning: choToi.length
      ? `Doanh nghiệp đã xác nhận ${choToi.map((b) => `"${TEN_BUOC[b]}"`).join(', ')}` +
        ` (${dinhDangNgay(steps[choToi[0]].business_confirmed_at)}). Vui lòng rà soát và xác nhận.`
      : null,
    messageCount: soTinChoXem,
  };
}

function dieuKienToi(studentId, nhom) {
  const dk = [`student_id.eq.${studentId}`];
  if (nhom.length) dk.push(`team_id.in.(${nhom.map((m) => m.team_id).join(',')})`);
  return dk.join(',');
}

export async function listRooms(studentId) {
  const nhom = await nhomCuaToi(studentId);
  const { data: rows, error } = await supabase
    .from('connection_request')
    .select(COT_PHONG)
    .or(dieuKienToi(studentId, nhom))
    .is('lecturer_id', null)
    .in('status', TRANG_THAI_PHONG)
    .order('room_opened_at', { ascending: false });
  if (error) throw error;
  // Bài toán DN đã xóa thì ẩn phòng (giống phía DN)
  const hienThi = rows.filter((r) => !r.problem?.deleted_at);
  return { rooms: hienThi.map((r) => chuyenPhongSv(r, nhom)) };
}

async function timPhong(studentId, roomId) {
  const nhom = await nhomCuaToi(studentId);
  const { data, error } = await supabase
    .from('connection_request')
    .select(COT_PHONG)
    .eq('request_id', roomId)
    .or(dieuKienToi(studentId, nhom))
    .is('lecturer_id', null)
    .in('status', TRANG_THAI_PHONG)
    .maybeSingle();
  if (error) throw error;
  if (!data || data.problem?.deleted_at) throw new AppError(404, 'ROOM_NOT_FOUND', 'Không tìm thấy phòng đàm phán.');
  return { phong: data, nhom };
}

export async function getRoom(studentId, roomId) {
  const { phong, nhom } = await timPhong(studentId, roomId);
  const { data: tin, error: tError } = await supabase
    .from('connection_message')
    .select('message_id, sender_type, sender_account_id, content, created_at')
    .eq('request_id', roomId)
    .order('created_at')
    .order('message_id');
  if (tError) throw tError;
  const { data: tep, error: fError } = await supabase
    .from('rd_attachment')
    .select('attachment_id, owner_type, file_name, size_bytes, doc_type')
    .in('owner_type', ['Negotiation', 'Request'])
    .eq('owner_id', roomId)
    .order('owner_type')
    .order('attachment_id');
  if (fError) throw fError;
  const { data: lich, error: lError } = await supabase
    .from('connection_meeting')
    .select('meeting_id, start_at, mode, agenda, created_at')
    .eq('request_id', roomId)
    .order('start_at', { ascending: false });
  if (lError) throw lError;

  return {
    ...chuyenPhongSv(phong, nhom, tin.length),
    messages: tin.map((m) => ({
      id: m.message_id, sender: m.sender_type, content: m.content, createdAt: m.created_at,
      mine: m.sender_type === 'Partner' && m.sender_account_id === studentId,
    })),
    meetings: lich.map((m) => ({ id: m.meeting_id, startAt: m.start_at, mode: m.mode, agenda: m.agenda })),
    documents: tep.map((t) => ({
      id: t.attachment_id, fileName: t.file_name, sizeBytes: t.size_bytes, docType: t.doc_type,
      fromProposal: t.owner_type === 'Request',
    })),
  };
}

function canLeader(phong, nhom) {
  if (!laLeader(phong, nhom)) {
    throw new AppError(403, 'NOT_TEAM_LEADER', 'Chỉ trưởng nhóm được xác nhận bước đàm phán thay nhóm.');
  }
}

export async function confirmStep(studentId, roomId, step) {
  const { phong, nhom } = await timPhong(studentId, roomId);
  canLeader(phong, nhom);
  const steps = await docBuoc(roomId);
  if (!steps[step]) throw new AppError(404, 'STEP_NOT_FOUND', 'Phòng chưa có bước này.');
  const truoc = BUOC.slice(0, BUOC.indexOf(step));
  if (!truoc.every((b) => xong(steps[b]))) {
    throw new AppError(409, 'STEP_LOCKED', `Bước "${TEN_BUOC[step]}" chỉ mở khi các bước trước đã được cả hai bên xác nhận.`);
  }
  if (steps[step].partner_confirmed) throw new AppError(409, 'ALREADY_CONFIRMED', 'Bên bạn đã xác nhận bước này.');

  const now = new Date().toISOString();
  const { data: capNhat, error } = await supabase
    .from('connection_step')
    .update({ partner_confirmed: true, partner_confirmed_at: now })
    .eq('request_id', roomId)
    .eq('step_code', step)
    .eq('partner_confirmed', false)
    .select('business_confirmed')
    .maybeSingle();
  if (error) throw error;
  if (!capNhat) throw new AppError(409, 'ALREADY_CONFIRMED', 'Bên bạn đã xác nhận bước này.');
  await themTinHeThong(roomId, `${await tenNguoiGui(studentId, phong)} đã xác nhận bước "${TEN_BUOC[step]}".`);

  const hoanTat = capNhat.business_confirmed;
  if (hoanTat && step === 'Contract') {
    const { error: ycError } = await supabase
      .from('connection_request')
      .update({ status: 'Contracted', student_confirmed: true, business_confirmed: true, contracted_at: now, updated_at: now })
      .eq('request_id', roomId)
      .eq('status', 'In_Discussion');
    if (ycError) throw ycError;
    const { error: btError } = await supabase
      .from('business_problem')
      .update({ status: 'In_Progress' })
      .eq('problem_id', phong.problem_id)
      .eq('status', 'Open');
    if (btError) throw btError;
    await themTinHeThong(roomId, 'Hai bên đã xác nhận ký hợp đồng. Bài toán chuyển sang Đang thực hiện.');
  }
  return { step, partnerConfirmed: true, completed: hoanTat, contracted: hoanTat && step === 'Contract' };
}

export async function unconfirmStep(studentId, roomId, step) {
  const { phong, nhom } = await timPhong(studentId, roomId);
  canLeader(phong, nhom);
  const steps = await docBuoc(roomId);
  if (!steps[step]) throw new AppError(404, 'STEP_NOT_FOUND', 'Phòng chưa có bước này.');
  if (!steps[step].partner_confirmed) throw new AppError(409, 'NOT_CONFIRMED', 'Bên bạn chưa xác nhận bước này.');
  if (steps[step].business_confirmed) {
    throw new AppError(409, 'STEP_COMPLETED', 'Doanh nghiệp cũng đã xác nhận nên bước đã hoàn tất, không hủy được.');
  }
  const { data, error } = await supabase
    .from('connection_step')
    .update({ partner_confirmed: false, partner_confirmed_at: null })
    .eq('request_id', roomId)
    .eq('step_code', step)
    .eq('partner_confirmed', true)
    .eq('business_confirmed', false)
    .select('step_code')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new AppError(409, 'STEP_COMPLETED', 'Trạng thái bước vừa thay đổi, vui lòng tải lại.');
  await themTinHeThong(roomId, `${await tenNguoiGui(studentId, phong)} đã hủy xác nhận bước "${TEN_BUOC[step]}".`);
  return { step, partnerConfirmed: false };
}

export async function postMessage(studentId, roomId, content) {
  await timPhong(studentId, roomId);
  const { data, error } = await supabase
    .from('connection_message')
    .insert({ request_id: roomId, sender_type: 'Partner', sender_account_id: studentId, content })
    .select('message_id, sender_type, content, created_at')
    .single();
  if (error) throw error;
  return { id: data.message_id, sender: data.sender_type, content: data.content, createdAt: data.created_at, mine: true };
}

export async function getRoomDocumentUrl(studentId, roomId, attachmentId, download) {
  await timPhong(studentId, roomId);
  const { data: tep, error } = await supabase
    .from('rd_attachment')
    .select('file_name, storage_path')
    .eq('attachment_id', attachmentId)
    .in('owner_type', ['Negotiation', 'Request'])
    .eq('owner_id', roomId)
    .maybeSingle();
  if (error) throw error;
  if (!tep) throw new AppError(404, 'ATTACHMENT_NOT_FOUND', 'Không tìm thấy văn bản.');
  const { data, error: urlError } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(tep.storage_path, SIGNED_URL_SECONDS, download ? { download: tep.file_name } : undefined);
  if (urlError || !data?.signedUrl) throw new AppError(404, 'FILE_NOT_FOUND', 'Tệp chưa có trên máy chủ.');
  return { url: data.signedUrl, fileName: tep.file_name, expiresIn: SIGNED_URL_SECONDS };
}
