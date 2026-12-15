// Học bổng & tài trợ phía doanh nghiệp (DN-10): đăng chương trình kèm yêu cầu học vấn, sửa, đóng / mở lại, xóa nháp,
// xem hồ sơ (CV) ứng viên và xử lý đơn. Danh tính DN lấy từ phiên đăng nhập; chỉ thao tác trên chương trình của chính DN.
import { supabase } from '../../db.js';
import { AppError } from '../../shared/errors.js';
import { homNayVN, soNgayCon } from '../../sv/10-hoc-bong-tai-tro/hoc-bong.service.js';

const CHON = `program_id, program_code, program_type, title, description, field_id, amount, amount_unit, slots, benefits,
  min_gpa, min_training_score, min_study_year, max_study_year, language_requirement, other_requirement, deadline, status, created_at,
  field(name), scholarship_eligible_faculty(faculty_id, faculty(name))`;

// Trạng thái xử lý đơn: Submitted → Under_Review → Awarded | Rejected (Awarded / Rejected là cuối)
const CHUYEN_DON = { Submitted: ['Under_Review', 'Awarded', 'Rejected'], Under_Review: ['Awarded', 'Rejected'] };
export const TRANG_THAI_XU_LY = ['Under_Review', 'Awarded', 'Rejected'];

function check({ data, error }) {
  if (error) throw error;
  return data;
}

export const taoMaChuongTrinh = (nam = homNayVN().slice(0, 4)) =>
  `HB-${nam}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

const dto = (r, soDon = {}, lyDoTuChoi = null) => ({
  id: r.program_id,
  code: r.program_code,
  type: r.program_type,
  title: r.title,
  description: r.description,
  fieldId: r.field_id,
  field: r.field?.name ?? null,
  amount: Number(r.amount),
  amountUnit: r.amount_unit,
  slots: r.slots,
  benefits: r.benefits ? r.benefits.split(';').map((s) => s.replace(/^\s*\+\s*/, '').trim()).filter(Boolean) : [],
  requirements: {
    minGpa: r.min_gpa == null ? null : Number(r.min_gpa),
    minTrainingScore: r.min_training_score,
    minStudyYear: r.min_study_year,
    maxStudyYear: r.max_study_year,
    language: r.language_requirement,
    other: r.other_requirement,
    facultyIds: (r.scholarship_eligible_faculty ?? []).map((f) => f.faculty_id),
    faculties: (r.scholarship_eligible_faculty ?? []).map((f) => f.faculty.name),
  },
  deadline: r.deadline,
  daysLeft: soNgayCon(r.deadline),
  // Nháp / đã đóng / quá hạn: SV không còn thấy để nộp
  status: r.status,
  visible: r.status === 'Open' && soNgayCon(r.deadline) >= 0,
  createdAt: r.created_at,
  rejectReason: r.status === 'Rejected' ? lyDoTuChoi : null,
  applications: { total: soDon.total ?? 0, pending: soDon.pending ?? 0, awarded: soDon.awarded ?? 0 },
});

async function demDon(programIds) {
  const kq = {};
  if (!programIds.length) return kq;
  const rows = check(await supabase.from('scholarship_application').select('program_id, status')
    .in('program_id', programIds).neq('status', 'Withdrawn'));
  for (const d of rows) {
    const o = (kq[d.program_id] ??= { total: 0, pending: 0, awarded: 0 });
    o.total++;
    if (d.status === 'Submitted' || d.status === 'Under_Review') o.pending++;
    if (d.status === 'Awarded') o.awarded++;
  }
  return kq;
}

export async function getOptions() {
  const [fields, faculties] = await Promise.all([
    supabase.from('field').select('field_id, name').order('name').then(check),
    supabase.from('faculty').select('faculty_id, name').order('faculty_id').then(check),
  ]);
  return { fields: fields.map((f) => ({ id: f.field_id, name: f.name })), faculties: faculties.map((f) => ({ id: f.faculty_id, name: f.name })) };
}

export async function listPrograms(businessId) {
  const rows = check(await supabase.from('scholarship_program').select(CHON)
    .eq('provider_business_id', businessId).order('created_at', { ascending: false }));
  const dem = await demDon(rows.map((r) => r.program_id));
  const bi = rows.filter((r) => r.status === 'Rejected').map((r) => r.program_id);
  const lyDo = {};
  if (bi.length) {
    const log = check(await supabase.from('moderation_log').select('target_id, reason').eq('target_table', 'scholarship_program').eq('action_taken', 'Rejected').in('target_id', bi).order('log_id', { ascending: true }));
    for (const l of log) lyDo[l.target_id] = l.reason; // dòng sau ghi đè dòng trước: lấy lần từ chối gần nhất
  }
  return rows.map((r) => dto(r, dem[r.program_id], lyDo[r.program_id]));
}

async function layCuaDn(businessId, programId) {
  const r = check(await supabase.from('scholarship_program').select(CHON)
    .eq('program_id', programId).eq('provider_business_id', businessId).maybeSingle());
  if (!r) throw new AppError(404, 'PROGRAM_NOT_FOUND', 'Không tìm thấy chương trình của doanh nghiệp.');
  return r;
}

// Chỉ doanh nghiệp đã được Admin xác minh mới đăng (gửi duyệt) được chương trình; bản nháp thì ai cũng lưu được.
async function canXacMinh(businessId) {
  const dn = check(await supabase.from('business_profile').select('verified_status').eq('business_id', businessId).maybeSingle());
  if (!dn) throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Không tìm thấy hồ sơ doanh nghiệp.');
  if (dn.verified_status !== 'Verified') {
    throw new AppError(403, 'BUSINESS_NOT_VERIFIED', 'Chỉ doanh nghiệp đã được quản trị viên xác minh mới đăng được chương trình. Bạn vẫn lưu được bản nháp.');
  }
}

async function kiemTraDanhMuc({ fieldId, facultyIds }) {
  if (fieldId != null) {
    const f = check(await supabase.from('field').select('field_id').eq('field_id', fieldId).maybeSingle());
    if (!f) throw new AppError(400, 'INVALID_INPUT', 'Lĩnh vực không tồn tại.');
  }
  if (facultyIds?.length) {
    const k = check(await supabase.from('faculty').select('faculty_id').in('faculty_id', facultyIds));
    if (k.length !== facultyIds.length) throw new AppError(400, 'INVALID_INPUT', 'Có khoa không tồn tại.');
  }
}

const cot = (v) => ({
  program_type: v.type, title: v.title, description: v.description, field_id: v.fieldId ?? null, amount: v.amount,
  amount_unit: v.amountUnit, slots: v.slots ?? null, benefits: v.benefits.length ? v.benefits.map((b) => `+ ${b}`).join('; ') : null,
  min_gpa: v.minGpa ?? null, min_training_score: v.minTrainingScore ?? null, min_study_year: v.minStudyYear ?? null,
  max_study_year: v.maxStudyYear ?? null, language_requirement: v.language || null, other_requirement: v.other || null, deadline: v.deadline,
});

async function ghiKhoa(programId, facultyIds) {
  check(await supabase.from('scholarship_eligible_faculty').delete().eq('program_id', programId));
  if (facultyIds.length) {
    check(await supabase.from('scholarship_eligible_faculty').insert(facultyIds.map((f) => ({ program_id: programId, faculty_id: f }))));
  }
}

export async function createProgram(businessId, v) {
  if (v.status === 'Closed') throw new AppError(400, 'INVALID_INPUT', 'Chương trình mới chỉ là nháp hoặc đăng ngay.');
  if (v.status === 'Open' && v.deadline < homNayVN()) throw new AppError(400, 'INVALID_INPUT', 'Hạn nộp phải từ hôm nay trở đi.');
  if (v.status === 'Open') await canXacMinh(businessId);
  await kiemTraDanhMuc(v);
  const dn = check(await supabase.from('business_profile').select('company_name').eq('business_id', businessId).maybeSingle());
  if (!dn) throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Không tìm thấy hồ sơ doanh nghiệp.');
  let moi;
  for (let lan = 0; lan < 5 && !moi; lan++) { // mã ngẫu nhiên, trùng thì thử lại
    const { data, error } = await supabase.from('scholarship_program').insert({
      ...cot(v), program_code: taoMaChuongTrinh(), provider_type: 'Business', provider_business_id: businessId,
      provider_name: dn.company_name, status: v.status === 'Open' ? 'Pending_Approval' : v.status,
    }).select('program_id').single();
    if (error?.code === '23505') continue;
    if (error) throw error;
    moi = data;
  }
  if (!moi) throw new AppError(500, 'SERVER_ERROR', 'Không tạo được mã chương trình, vui lòng thử lại.');
  try { await ghiKhoa(moi.program_id, v.facultyIds); } catch (e) {
    await supabase.from('scholarship_program').delete().eq('program_id', moi.program_id); // hoàn tác để không còn chương trình thiếu khoa
    throw e;
  }
  return dto(await layCuaDn(businessId, moi.program_id));
}

export async function updateProgram(businessId, programId, v) {
  const cu = await layCuaDn(businessId, programId);
  const dem = (await demDon([programId]))[programId] ?? { total: 0, awarded: 0 };
  const dto0 = dto(cu, dem);
  if (v.status === 'Open' && v.deadline < homNayVN()) throw new AppError(400, 'INVALID_INPUT', 'Hạn nộp phải từ hôm nay trở đi.');
  if (v.status === 'Closed' && cu.status === 'Draft') throw new AppError(409, 'INVALID_STATE', 'Bản nháp chưa đăng nên không đóng được.');
  if (dem.total > 0) {
    // Đã có SV nộp đơn: không đổi loại, mức hỗ trợ, điều kiện xét (SV đã nộp theo điều kiện cũ)
    const r0 = dto0.requirements;
    const khoaCu = [...r0.facultyIds].sort((x, y) => x - y), khoaMoi = [...v.facultyIds].sort((x, y) => x - y);
    const dacTrung = (o) => JSON.stringify(o);
    const khac = dacTrung([v.type, v.amount, v.amountUnit, v.fieldId ?? null, v.minGpa ?? null, v.minTrainingScore ?? null, v.minStudyYear ?? null,
      v.maxStudyYear ?? null, v.language || null, v.other || null, khoaMoi]) !==
      dacTrung([dto0.type, dto0.amount, dto0.amountUnit, dto0.fieldId ?? null, r0.minGpa, r0.minTrainingScore, r0.minStudyYear,
      r0.maxStudyYear, r0.language, r0.other, khoaCu]);
    if (khac) throw new AppError(409, 'HAS_APPLICATIONS', 'Chương trình đã có sinh viên ứng tuyển, không đổi loại, mức hỗ trợ hay điều kiện xét được.');
    if (v.status === 'Draft') throw new AppError(409, 'HAS_APPLICATIONS', 'Chương trình đã có đơn ứng tuyển, không chuyển về nháp được.');
  }
  if (v.slots != null && v.slots < dem.awarded) throw new AppError(409, 'SLOTS_BELOW_AWARDED', `Đã trao ${dem.awarded} suất, số suất không thể thấp hơn.`);
  if (v.status === 'Open') await canXacMinh(businessId);
  await kiemTraDanhMuc(v);
  // Gửi / sửa chương trình đã đăng thì quay về chờ Admin duyệt (giống bài toán R&D); đã đóng thì giữ đóng
  const trangThaiMoi = v.status === 'Open' ? 'Pending_Approval' : v.status;
  check(await supabase.from('scholarship_program').update({ ...cot(v), status: trangThaiMoi, ...(trangThaiMoi === 'Pending_Approval' ? { reviewed_at: null } : {}) }).eq('program_id', programId));
  await ghiKhoa(programId, v.facultyIds);
  return dto(await layCuaDn(businessId, programId), (await demDon([programId]))[programId]);
}

export async function setStatus(businessId, programId, moi) { // Open | Closed
  const cu = await layCuaDn(businessId, programId);
  if (cu.status === moi) throw new AppError(409, 'INVALID_STATE', moi === 'Closed' ? 'Chương trình đã đóng.' : 'Chương trình đang mở.');
  if (cu.status === 'Draft') throw new AppError(409, 'INVALID_STATE', 'Chương trình nháp: hãy sửa rồi đăng, không đóng / mở lại.');
  if (cu.status === 'Pending_Approval' || cu.status === 'Rejected') throw new AppError(409, 'INVALID_STATE', cu.status === 'Rejected' ? 'Chương trình bị từ chối: hãy sửa rồi gửi duyệt lại.' : 'Chương trình đang chờ quản trị viên duyệt.');
  if (moi === 'Open' && cu.deadline < homNayVN()) throw new AppError(409, 'DEADLINE_PASSED', 'Hạn nộp đã qua, hãy sửa hạn nộp rồi mở lại.');
  check(await supabase.from('scholarship_program').update({ status: moi }).eq('program_id', programId));
  return dto(await layCuaDn(businessId, programId), (await demDon([programId]))[programId]);
}

export async function deleteProgram(businessId, programId) {
  const cu = await layCuaDn(businessId, programId);
  const co = check(await supabase.from('scholarship_application').select('application_id').eq('program_id', programId).limit(1));
  if (co.length) throw new AppError(409, 'HAS_APPLICATIONS', 'Chương trình đã có đơn ứng tuyển, chỉ đóng được, không xóa.');
  if (cu.status !== 'Draft' && cu.status !== 'Rejected') throw new AppError(409, 'INVALID_STATE', 'Chỉ xóa được chương trình nháp hoặc bị từ chối. Chương trình đã đăng thì đóng lại.');
  check(await supabase.from('scholarship_program').delete().eq('program_id', programId)); // khoa được nhận xóa theo (ON DELETE CASCADE)
}

export async function listApplications(businessId, programId) {
  const cu = await layCuaDn(businessId, programId);
  const rows = check(await supabase.from('scholarship_application')
    .select('application_id, status, applied_at, message, proposal_title, share_scores, cv_snapshot')
    .eq('program_id', programId).neq('status', 'Withdrawn').order('applied_at', { ascending: false }));
  return {
    program: { id: cu.program_id, code: cu.program_code, title: cu.title, slots: cu.slots },
    applications: rows.map((a) => ({
      id: a.application_id, status: a.status, appliedAt: a.applied_at, message: a.message, proposalTitle: a.proposal_title,
      shareScores: a.share_scores, cv: a.cv_snapshot, // bản CV SV đã chọn gửi; GPA / ĐRL chỉ có khi SV đồng ý
    })),
  };
}

export async function decideApplication(businessId, applicationId, moi) {
  const don = check(await supabase.from('scholarship_application')
    .select('application_id, status, program_id, scholarship_program!inner(provider_business_id, slots)')
    .eq('application_id', applicationId).maybeSingle());
  if (!don || don.scholarship_program.provider_business_id !== businessId) throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Không tìm thấy đơn ứng tuyển.');
  if (!CHUYEN_DON[don.status]?.includes(moi)) {
    throw new AppError(409, 'INVALID_STATE', don.status === 'Withdrawn' ? 'Sinh viên đã rút đơn.' : 'Đơn đã xử lý xong, không đổi được nữa.');
  }
  const slots = don.scholarship_program.slots;
  if (moi === 'Awarded' && slots != null) {
    const da = check(await supabase.from('scholarship_application').select('application_id').eq('program_id', don.program_id).eq('status', 'Awarded'));
    if (da.length >= slots) throw new AppError(409, 'SLOTS_FULL', `Đã trao đủ ${slots} suất.`);
  }
  // Chỉ cập nhật khi trạng thái chưa đổi (hai người xử lý cùng lúc / SV vừa rút đơn)
  const { data, error } = await supabase.from('scholarship_application').update({ status: moi })
    .eq('application_id', applicationId).eq('status', don.status).select('application_id');
  if (error) throw error;
  if (!data.length) throw new AppError(409, 'INVALID_STATE', 'Đơn vừa được cập nhật ở nơi khác, hãy tải lại.');
  if (moi === 'Awarded' && slots != null) { // hai yêu cầu cùng lúc có thể vượt số suất: kiểm tra lại sau khi ghi, vượt thì hoàn tác
    const sau = check(await supabase.from('scholarship_application').select('application_id').eq('program_id', don.program_id).eq('status', 'Awarded'));
    if (sau.length > slots) {
      await supabase.from('scholarship_application').update({ status: don.status }).eq('application_id', applicationId);
      throw new AppError(409, 'SLOTS_FULL', `Đã trao đủ ${slots} suất.`);
    }
  }
  return { id: applicationId, status: moi };
}
