// Học bổng & tài trợ phía SV (SV-10): xem chương trình thật của doanh nghiệp / trường, ứng tuyển kèm CV, rút đơn.
// Danh tính SV lấy ở máy chủ. Điều kiện (GPA, ĐRL, năm học, khoa) tính ở đây; KHÔNG trả GPA / ĐRL của SV về trình duyệt.
import { supabase } from '../../db.js';
import { AppError } from '../../shared/errors.js';
import { getCv } from '../04-ho-so-nang-luc-cv/cv.service.js';

const CHON_CHUONG_TRINH = `program_id, program_code, program_type, provider_type, provider_business_id, provider_name, title,
  description, amount, amount_unit, slots, benefits, min_gpa, min_training_score, min_study_year, max_study_year,
  language_requirement, other_requirement, deadline, is_featured, status,
  business_profile(company_name, industry, logo_url), field(name),
  scholarship_eligible_faculty(faculty_id, faculty(name))`;

export const TRANG_THAI_DON_DANG_GIU = ['Submitted', 'Under_Review', 'Awarded', 'Rejected']; // đã nộp, không nộp lại

function check({ data, error }) {
  if (error) throw error;
  return data;
}

export function homNayVN() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }); // YYYY-MM-DD
}

export function soNgayCon(han, homNay = homNayVN()) {
  return Math.round((Date.parse(`${han}T00:00:00Z`) - Date.parse(`${homNay}T00:00:00Z`)) / 86400000);
}

// Năm học của SV: năm học mới bắt đầu tháng 9. Nhập học 2023, tháng 12/2026 -> năm 4
export function tinhNamHoc(namNhapHoc, homNay = homNayVN()) {
  if (!namNhapHoc) return null;
  const [y, m] = homNay.split('-').map(Number);
  return Math.max(1, (m >= 9 ? y : y - 1) - namNhapHoc + 1);
}

// Đối chiếu hồ sơ SV với điều kiện chương trình. Trả { eligible, reasons } (reasons là câu tiếng Việt cho người dùng).
export function danhGiaDieuKien(ct, sv, homNay = homNayVN()) {
  const reasons = [];
  if (ct.min_gpa != null) {
    if (sv.gpa == null) reasons.push('Hồ sơ chưa có GPA');
    else if (Number(sv.gpa) < Number(ct.min_gpa)) reasons.push(`GPA tối thiểu ${Number(ct.min_gpa)}`);
  }
  if (ct.min_training_score != null) {
    if (sv.trainingScore == null) reasons.push('Hồ sơ chưa có điểm rèn luyện');
    else if (sv.trainingScore < ct.min_training_score) reasons.push(`Điểm rèn luyện tối thiểu ${ct.min_training_score}`);
  }
  const nam = tinhNamHoc(sv.enrollmentYear, homNay);
  if (ct.min_study_year != null || ct.max_study_year != null) {
    if (nam == null) reasons.push('Hồ sơ chưa có năm nhập học');
    else if ((ct.min_study_year != null && nam < ct.min_study_year) || (ct.max_study_year != null && nam > ct.max_study_year)) {
      reasons.push(`Dành cho sinh viên ${chuNam(ct.min_study_year, ct.max_study_year)}`);
    }
  }
  const khoa = (ct.scholarship_eligible_faculty ?? []).map((f) => f.faculty_id);
  if (khoa.length && !khoa.includes(sv.facultyId)) {
    reasons.push(`Chỉ nhận ${ct.scholarship_eligible_faculty.map((f) => f.faculty.name).join(', ')}`);
  }
  return { eligible: reasons.length === 0, reasons };
}

function chuNam(tu, den) {
  if (tu != null && den != null) return tu === den ? `năm ${tu}` : `năm ${tu}–${den}`;
  return tu != null ? `từ năm ${tu}` : `đến năm ${den}`;
}

// Dạng dùng chung cho trang công khai và SV (không có dữ liệu riêng của người xem)
export function tomTatChuongTrinh(r, homNay = homNayVN()) {
  const dn = r.business_profile;
  return {
    code: r.program_code,
    type: r.program_type, // Scholarship | Research_Fund
    providerType: r.provider_type, // Business | University | International
    provider: {
      name: dn?.company_name ?? r.provider_name,
      industry: dn?.industry ?? null,
      logoUrl: dn?.logo_url ?? null,
      isBusiness: r.provider_type === 'Business',
    },
    title: r.title,
    description: r.description,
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
      faculties: (r.scholarship_eligible_faculty ?? []).map((f) => f.faculty.name),
    },
    deadline: r.deadline,
    daysLeft: soNgayCon(r.deadline, homNay),
    featured: r.is_featured,
  };
}

// Chương trình đang nhận đơn: Open và chưa quá hạn
async function chuongTrinhDangMo() {
  const rows = check(await supabase
    .from('scholarship_program')
    .select(CHON_CHUONG_TRINH)
    .eq('status', 'Open')
    .gte('deadline', homNayVN())
    .order('is_featured', { ascending: false })
    .order('deadline'));
  return rows;
}

export async function listPublicPrograms() {
  return (await chuongTrinhDangMo()).map((r) => tomTatChuongTrinh(r));
}

async function hoSoSv(studentId) {
  const sv = check(await supabase
    .from('student_profile')
    .select('gpa, training_score, enrollment_year, major(faculty_id)')
    .eq('student_id', studentId)
    .maybeSingle());
  if (!sv) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Không tìm thấy hồ sơ sinh viên.');
  return { gpa: sv.gpa, trainingScore: sv.training_score, enrollmentYear: sv.enrollment_year, facultyId: sv.major?.faculty_id ?? null };
}

const dtoDon = (a) => ({ id: a.application_id, status: a.status, appliedAt: a.applied_at, proposalTitle: a.proposal_title });

async function donCuaSv(studentId) {
  return check(await supabase
    .from('scholarship_application')
    .select('application_id, program_id, status, applied_at, proposal_title')
    .eq('student_id', studentId));
}

export async function listPrograms(studentId) {
  const [rows, sv, don] = await Promise.all([chuongTrinhDangMo(), hoSoSv(studentId), donCuaSv(studentId)]);
  const donTheoCt = new Map(don.map((d) => [d.program_id, d]));
  return rows.map((r) => {
    const d = donTheoCt.get(r.program_id);
    return {
      ...tomTatChuongTrinh(r),
      eligibility: danhGiaDieuKien(r, sv),
      application: d && d.status !== 'Withdrawn' ? dtoDon(d) : null,
    };
  });
}

async function layTheoMa(code) {
  const r = check(await supabase.from('scholarship_program').select(CHON_CHUONG_TRINH).eq('program_code', code).maybeSingle());
  if (!r || ['Draft', 'Pending_Approval', 'Rejected'].includes(r.status)) throw new AppError(404, 'PROGRAM_NOT_FOUND', 'Không tìm thấy chương trình.');
  return r;
}

export async function getProgram(studentId, code) {
  const r = await layTheoMa(code);
  const [sv, don] = await Promise.all([hoSoSv(studentId), donCuaSv(studentId)]);
  const d = don.find((x) => x.program_id === r.program_id);
  return {
    ...tomTatChuongTrinh(r),
    open: r.status === 'Open' && soNgayCon(r.deadline) >= 0,
    eligibility: danhGiaDieuKien(r, sv),
    application: d && d.status !== 'Withdrawn' ? dtoDon(d) : null,
  };
}

// Bản chụp CV gửi nhà tài trợ: đúng phần SV đang công khai trên CV; GPA / ĐRL chỉ khi SV đồng ý trên đơn này
async function chupCv(studentId, shareScores) {
  const cv = await getCv(studentId);
  if (shareScores) {
    const sv = await hoSoSv(studentId);
    cv.university = { ...cv.university, gpa: sv.gpa, trainingScore: sv.trainingScore };
    cv.hiddenFields = cv.hiddenFields.filter((f) => f !== 'gpa' && f !== 'drl');
  }
  return cv;
}

export async function apply(studentId, code, { message, shareScores, proposalTitle }) {
  const r = await layTheoMa(code);
  if (r.status !== 'Open' || soNgayCon(r.deadline) < 0) {
    throw new AppError(409, 'PROGRAM_CLOSED', 'Chương trình đã đóng hoặc quá hạn nộp.');
  }
  if (r.program_type === 'Research_Fund' && !proposalTitle) {
    throw new AppError(400, 'INVALID_INPUT', 'Quỹ tài trợ đề tài cần tên đề tài đề xuất.');
  }
  const canDiem = r.min_gpa != null || r.min_training_score != null;
  if (canDiem && !shareScores) {
    throw new AppError(400, 'SHARE_SCORES_REQUIRED', 'Chương trình xét GPA / điểm rèn luyện, bạn cần đồng ý gửi hai chỉ số này kèm CV.');
  }
  const dk = danhGiaDieuKien(r, await hoSoSv(studentId));
  if (!dk.eligible) throw new AppError(409, 'NOT_ELIGIBLE', `Bạn chưa đủ điều kiện: ${dk.reasons.join('; ')}.`);

  const cu = check(await supabase
    .from('scholarship_application')
    .select('application_id, status')
    .eq('program_id', r.program_id)
    .eq('student_id', studentId)
    .maybeSingle());
  if (cu && cu.status !== 'Withdrawn') throw new AppError(409, 'ALREADY_APPLIED', 'Bạn đã ứng tuyển chương trình này.');

  const noiDung = {
    cv_snapshot: await chupCv(studentId, !!shareScores),
    share_scores: !!shareScores,
    message: message || null,
    proposal_title: proposalTitle || null,
    status: 'Submitted',
    applied_at: new Date().toISOString(),
  };
  let don;
  if (cu) { // đã rút trước đó: dùng lại dòng cũ (chỉ mục duy nhất theo SV + chương trình)
    const { data, error } = await supabase.from('scholarship_application').update(noiDung)
      .eq('application_id', cu.application_id).eq('status', 'Withdrawn').select('application_id, status, applied_at, proposal_title');
    if (error) throw error;
    if (!data.length) throw new AppError(409, 'ALREADY_APPLIED', 'Bạn đã ứng tuyển chương trình này.');
    don = data[0];
  } else {
    const { data, error } = await supabase.from('scholarship_application')
      .insert({ program_id: r.program_id, student_id: studentId, ...noiDung })
      .select('application_id, status, applied_at, proposal_title').single();
    if (error?.code === '23505') throw new AppError(409, 'ALREADY_APPLIED', 'Bạn đã ứng tuyển chương trình này.');
    if (error) throw error;
    don = data;
  }
  return dtoDon(don);
}

export async function listMyApplications(studentId) {
  const rows = check(await supabase
    .from('scholarship_application')
    .select(`application_id, status, applied_at, proposal_title, share_scores,
             scholarship_program(${CHON_CHUONG_TRINH})`)
    .eq('student_id', studentId)
    .order('applied_at', { ascending: false }));
  return rows.map((a) => ({ ...dtoDon(a), shareScores: a.share_scores, program: tomTatChuongTrinh(a.scholarship_program) }));
}

export async function withdraw(studentId, applicationId) {
  const { data, error } = await supabase.from('scholarship_application')
    .update({ status: 'Withdrawn' })
    .eq('application_id', applicationId).eq('student_id', studentId).in('status', ['Submitted', 'Under_Review'])
    .select('application_id');
  if (error) throw error;
  if (data.length) return { status: 'Withdrawn' };
  const ton = check(await supabase.from('scholarship_application').select('status')
    .eq('application_id', applicationId).eq('student_id', studentId).maybeSingle());
  if (!ton) throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Không tìm thấy đơn ứng tuyển.');
  throw new AppError(409, 'INVALID_STATE', 'Đơn đã được xử lý hoặc đã rút, không rút được nữa.');
}
