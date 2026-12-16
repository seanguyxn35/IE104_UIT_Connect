// SV-08: sinh viên gửi / rút yêu cầu xin giảng viên hướng dẫn (advisor_request, chốt 28/11/2026).
//   - Cá nhân: chính SV gửi và rút. Theo nhóm: CHỈ Leader gửi / rút, mọi thành viên xem được. Nhóm phải Active,
//     chưa có cố vấn. Người ngoài nhóm không thấy yêu cầu của nhóm (404).
//   - GV phải đang nhận hướng dẫn và còn suất (yêu cầu chờ không giữ suất). Mỗi nhóm / SV một yêu cầu chờ cho mỗi GV,
//     tối đa MAX_PENDING yêu cầu chờ cùng lúc. Gửi / rút chạy bằng hàm CSDL (migration 014): một transaction có khóa.
//   - Tệp đính kèm: PDF ≤ 25 MB, tối đa 3 tệp, chỉ thêm / bỏ khi yêu cầu còn chờ; lưu riêng tư (bucket advisor-files),
//     đọc qua liên kết ký tạm 60 giây. Server kiểm tra nội dung tệp, không tin Content-Type.
//   - GV xử lý yêu cầu (GV-05) chưa có API: yêu cầu dừng ở "Chờ phản hồi".
import { randomUUID } from 'node:crypto';
import { supabase } from '../../db.js';
import { AppError } from '../../shared/errors.js';
import { getTeams } from '../../shared/resourceOwnership.js';

export const MAX_PENDING = 3; // khớp migration 014
export const MAX_FILES = 3;
export const MAX_FILE_BYTES = 25 * 1024 * 1024; // khớp CHECK advisor_request_file.file_size_kb <= 25600
const BUCKET = 'advisor-files';
const SIGNED_URL_SECONDS = 60;
const PENDING = ['Pending', 'Meeting_Scheduled'];

const ERRORS = {
  TEAM_NOT_FOUND: () => new AppError(404, 'TEAM_NOT_FOUND', 'Không tìm thấy nhóm này trong các nhóm của bạn.'),
  NOT_TEAM_LEADER: () => new AppError(403, 'NOT_TEAM_LEADER', 'Chỉ trưởng nhóm (Leader) được gửi hoặc rút yêu cầu cố vấn cho nhóm.'),
  TEAM_INACTIVE: () => new AppError(409, 'TEAM_INACTIVE', 'Nhóm không còn hoạt động.'),
  TEAM_HAS_ADVISOR: () => new AppError(409, 'TEAM_HAS_ADVISOR', 'Nhóm đã có giảng viên cố vấn.'),
  LECTURER_NOT_FOUND: () => new AppError(404, 'LECTURER_NOT_FOUND', 'Không tìm thấy giảng viên này.'),
  NOT_ACCEPTING: () => new AppError(409, 'NOT_ACCEPTING', 'Giảng viên đang tạm ngừng nhận hướng dẫn.'),
  LECTURER_FULL: () => new AppError(409, 'LECTURER_FULL', 'Giảng viên đã đủ suất hướng dẫn.'),
  ALREADY_REQUESTED: () => new AppError(409, 'ALREADY_REQUESTED', 'Bạn (hoặc nhóm) đang có yêu cầu chờ giảng viên này trả lời.'),
  REQUEST_LIMIT: () => new AppError(409, 'REQUEST_LIMIT', `Mỗi nhóm hoặc mỗi sinh viên chỉ có tối đa ${MAX_PENDING} yêu cầu đang chờ cùng lúc. Hãy rút bớt trước.`),
  FIELD_NOT_FOUND: () => new AppError(400, 'FIELD_NOT_FOUND', 'Lĩnh vực đã chọn không tồn tại.'),
  RESOURCE_NOT_FOUND: () => new AppError(400, 'RESOURCE_NOT_FOUND', 'Công trình đính kèm không thuộc nhóm (hoặc của bạn) hoặc không còn hiển thị.'),
  REQUEST_NOT_FOUND: () => new AppError(404, 'REQUEST_NOT_FOUND', 'Không tìm thấy yêu cầu này.'),
  REQUEST_NOT_PENDING: () => new AppError(409, 'REQUEST_NOT_PENDING', 'Yêu cầu đã được trả lời hoặc đã rút.'),
};

const STATUS_LABELS = {
  Pending: 'Chờ phản hồi', Meeting_Scheduled: 'Đã hẹn gặp', Accepted: 'Đã nhận hướng dẫn', Rejected: 'Bị từ chối', Cancelled: 'Đã hủy',
};

function check({ data, error }) {
  if (error) throw error;
  return data;
}

async function rpc(name, params) {
  const result = check(await supabase.rpc(name, params));
  if (result.error) throw ERRORS[result.error](result);
  return result;
}

const REQUEST_COLUMNS = `request_id, request_type, student_id, team_id, lecturer_id, proposed_title, proposed_description,
  cover_letter, status, meeting_at, response_note, created_at, responded_at,
  student_team(team_id, team_name),
  lecturer_profile(full_name, academic_title),
  field(field_id, name),
  academic_resource(resource_id, title),
  advisor_request_file(file_id, file_name, file_size_kb)`;

// Các yêu cầu người xem được thấy: cá nhân của mình + của các nhóm mình đang là thành viên
async function visibleRequests(studentId, { requestId } = {}) {
  const teams = await getTeams(studentId);
  const roles = new Map(teams.map((t) => [t.teamId, t.role]));
  const filters = [`and(request_type.eq.Individual,student_id.eq.${studentId})`];
  if (teams.length) filters.push(`and(request_type.eq.Team,team_id.in.(${teams.map((t) => t.teamId).join(',')}))`);
  let query = supabase.from('advisor_request').select(REQUEST_COLUMNS).or(filters.join(','));
  if (requestId) query = query.eq('request_id', requestId);
  const rows = check(await query.order('created_at', { ascending: false }).order('request_id', { ascending: false }));
  return rows.map((r) => {
    const pending = PENDING.includes(r.status);
    const canManage = r.request_type === 'Individual' ? r.student_id === studentId : roles.get(r.team_id) === 'Leader';
    const lecturer = r.lecturer_profile;
    return {
      requestId: r.request_id,
      type: r.request_type,
      team: r.student_team ? { teamId: r.student_team.team_id, name: r.student_team.team_name } : null,
      lecturer: { lecturerId: r.lecturer_id, name: lecturer ? [lecturer.academic_title, lecturer.full_name].filter(Boolean).join('. ') : null },
      title: r.proposed_title,
      description: r.proposed_description,
      coverLetter: r.cover_letter,
      field: r.field ? { fieldId: r.field.field_id, name: r.field.name } : null,
      resource: r.academic_resource ? { resourceId: r.academic_resource.resource_id, title: r.academic_resource.title } : null,
      files: (r.advisor_request_file ?? []).map((f) => ({ fileId: f.file_id, name: f.file_name, sizeKb: f.file_size_kb }))
        .sort((a, b) => a.fileId - b.fileId),
      status: r.status,
      statusLabel: STATUS_LABELS[r.status] ?? r.status,
      meetingAt: r.meeting_at,
      responseNote: r.response_note,
      createdAt: r.created_at,
      respondedAt: r.responded_at,
      canWithdraw: pending && canManage,
      canEditFiles: pending && canManage,
    };
  });
}

async function oneRequest(studentId, requestId) {
  const [found] = await visibleRequests(studentId, { requestId });
  if (!found) throw ERRORS.REQUEST_NOT_FOUND();
  return found;
}

// Danh sách yêu cầu + lựa chọn cho biểu mẫu (nhóm của tôi, công trình đính kèm được, lĩnh vực)
export async function listMyRequests(studentId) {
  const teams = await getTeams(studentId);
  const teamIds = teams.map((t) => t.teamId);
  const [requests, teamRows, members, resources, fields] = await Promise.all([
    visibleRequests(studentId),
    teamIds.length
      ? supabase.from('student_team').select('team_id, team_name, status, advisor_lecturer_id, lecturer_profile(full_name, academic_title)')
        .in('team_id', teamIds).then(check)
      : [],
    teamIds.length ? supabase.from('team_member').select('team_id, student_profile(student_code)').in('team_id', teamIds).then(check) : [],
    supabase.from('academic_resource').select('resource_id, title, owner_team_id, created_by_account_id')
      .or([`and(owner_team_id.is.null,created_by_account_id.eq.${studentId})`, ...(teamIds.length ? [`owner_team_id.in.(${teamIds.join(',')})`] : [])].join(','))
      .not('status', 'in', '(Rejected,Hidden)').order('title').then(check),
    supabase.from('field').select('field_id, name').order('name').then(check),
  ]);
  const roles = new Map(teams.map((t) => [t.teamId, t.role]));
  const pendingByTeam = new Map();
  let pendingIndividual = 0;
  for (const r of requests) {
    if (!PENDING.includes(r.status)) continue;
    if (r.type === 'Team') pendingByTeam.set(r.team.teamId, (pendingByTeam.get(r.team.teamId) ?? 0) + 1);
    else if (r.canWithdraw) pendingIndividual++;
  }
  return {
    maxPending: MAX_PENDING,
    maxFiles: MAX_FILES,
    maxFileBytes: MAX_FILE_BYTES,
    requests,
    options: {
      individual: { pending: pendingIndividual, resources: resources.filter((r) => r.owner_team_id === null).map((r) => ({ resourceId: r.resource_id, title: r.title })) },
      teams: teamRows.map((t) => {
        const role = roles.get(t.team_id);
        const advisor = t.lecturer_profile ? [t.lecturer_profile.academic_title, t.lecturer_profile.full_name].filter(Boolean).join('. ') : null;
        const blocked = role !== 'Leader' ? 'NOT_TEAM_LEADER' : t.status !== 'Active' ? 'TEAM_INACTIVE'
          : t.advisor_lecturer_id ? 'TEAM_HAS_ADVISOR' : (pendingByTeam.get(t.team_id) ?? 0) >= MAX_PENDING ? 'REQUEST_LIMIT' : null;
        return {
          teamId: t.team_id,
          name: t.team_name,
          role,
          advisor,
          memberCodes: members.filter((m) => m.team_id === t.team_id).map((m) => m.student_profile?.student_code).filter(Boolean).sort(),
          pending: pendingByTeam.get(t.team_id) ?? 0,
          canRequest: blocked === null,
          blockedReason: blocked,
          resources: resources.filter((r) => r.owner_team_id === t.team_id).map((r) => ({ resourceId: r.resource_id, title: r.title })),
        };
      }).sort((a, b) => a.name.localeCompare(b.name, 'vi')),
      fields: fields.map((f) => ({ fieldId: f.field_id, name: f.name })),
    },
  };
}

// data đã được route kiểm tra: lecturerId, type, teamId, title, description, coverLetter, fieldId, resourceId
export async function createRequest(studentId, data) {
  const result = await rpc('gui_yeu_cau_co_van', {
    p_actor_id: studentId,
    p_lecturer_id: data.lecturerId,
    p_type: data.type,
    p_team_id: data.type === 'Team' ? data.teamId : null,
    p_title: data.title,
    p_description: data.description,
    p_letter: data.coverLetter,
    p_field_id: data.fieldId,
    p_resource_id: data.resourceId,
  });
  return oneRequest(studentId, result.requestId);
}

export async function withdrawRequest(studentId, requestId) {
  await rpc('rut_yeu_cau_co_van', { p_request_id: requestId, p_actor_id: studentId });
  return oneRequest(studentId, requestId);
}

// ---------- Tệp đính kèm ----------
let bucketReady;
function ensureBucket() {
  bucketReady ??= (async () => {
    const options = { public: false, fileSizeLimit: MAX_FILE_BYTES, allowedMimeTypes: ['application/pdf'] };
    const { data } = await supabase.storage.getBucket(BUCKET);
    // Bucket tạo trước đây có giới hạn 5 MB: nâng lên cho khớp MAX_FILE_BYTES
    if (data) {
      if (data.file_size_limit !== MAX_FILE_BYTES) {
        const { error } = await supabase.storage.updateBucket(BUCKET, options);
        if (error) throw error;
      }
      return;
    }
    const { error } = await supabase.storage.createBucket(BUCKET, options);
    if (error && !/already exists/i.test(error.message)) throw error;
  })().catch((err) => { bucketReady = undefined; throw err; });
  return bucketReady;
}

async function editableRequest(studentId, requestId) {
  const request = await oneRequest(studentId, requestId);
  if (!request.canEditFiles) {
    if (!PENDING.includes(request.status)) throw ERRORS.REQUEST_NOT_PENDING();
    throw ERRORS.NOT_TEAM_LEADER();
  }
  return request;
}

export async function addFile(studentId, requestId, buffer, fileName) {
  if (buffer.length === 0) throw new AppError(400, 'INVALID_INPUT', 'Tệp PDF rỗng.');
  if (buffer.toString('ascii', 0, 5) !== '%PDF-') throw new AppError(415, 'UNSUPPORTED_TYPE', 'Nội dung tệp không phải PDF.');
  const request = await editableRequest(studentId, requestId);
  if (request.files.length >= MAX_FILES) throw new AppError(409, 'FILE_LIMIT', `Mỗi yêu cầu đính kèm tối đa ${MAX_FILES} tệp.`);

  await ensureBucket();
  const path = `${requestId}/${randomUUID()}.pdf`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, buffer, { contentType: 'application/pdf', upsert: false });
  if (error) {
    if (error.originalError?.name === 'TimeoutError') throw new AppError(504, 'UPLOAD_TIMEOUT', 'Đẩy tệp lên kho quá lâu do mạng chậm. Hãy thử lại.');
    throw error;
  }
  const { data, error: insertError } = await supabase.from('advisor_request_file')
    .insert({ request_id: requestId, file_name: fileName, file_url: path, file_size_kb: Math.ceil(buffer.length / 1024) })
    .select('file_id, file_name, file_size_kb').single();
  if (insertError) {
    await supabase.storage.from(BUCKET).remove([path]).catch(() => {});
    throw insertError;
  }
  // Kiểm tra lại sau khi ghi: hai lần tải cùng lúc có thể cùng qua bước đếm ở trên, hoặc yêu cầu vừa bị rút.
  // Vượt giới hạn thì gỡ tệp vừa thêm (hai lần cùng lúc có thể cùng bị gỡ: an toàn hơn để vượt 3 tệp).
  const [{ count, error: countError }, status] = await Promise.all([
    supabase.from('advisor_request_file').select('file_id', { count: 'exact', head: true }).eq('request_id', requestId),
    supabase.from('advisor_request').select('status').eq('request_id', requestId).single().then(check),
  ]);
  if (countError) throw countError;
  const problem = !PENDING.includes(status.status) ? ERRORS.REQUEST_NOT_PENDING()
    : count > MAX_FILES ? new AppError(409, 'FILE_LIMIT', `Mỗi yêu cầu đính kèm tối đa ${MAX_FILES} tệp.`) : null;
  if (problem) {
    await supabase.from('advisor_request_file').delete().eq('file_id', data.file_id);
    await supabase.storage.from(BUCKET).remove([path]).catch(() => {});
    throw problem;
  }
  return { fileId: data.file_id, name: data.file_name, sizeKb: data.file_size_kb };
}

export async function removeFile(studentId, requestId, fileId) {
  await editableRequest(studentId, requestId);
  const rows = check(await supabase.from('advisor_request_file').delete()
    .eq('request_id', requestId).eq('file_id', fileId).select('file_url'));
  if (!rows.length) throw new AppError(404, 'FILE_NOT_FOUND', 'Yêu cầu không có tệp này.');
  await supabase.storage.from(BUCKET).remove([rows[0].file_url]).catch((err) => console.error('Không dọn được tệp', err.message));
}

export async function getFileUrl(studentId, requestId, fileId) {
  await oneRequest(studentId, requestId); // phải thấy được yêu cầu
  const row = check(await supabase.from('advisor_request_file').select('file_url, file_name')
    .eq('request_id', requestId).eq('file_id', fileId).maybeSingle());
  if (!row) throw new AppError(404, 'FILE_NOT_FOUND', 'Yêu cầu không có tệp này.');
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(row.file_url, SIGNED_URL_SECONDS, { download: row.file_name });
  if (error) throw error;
  return data.signedUrl;
}
