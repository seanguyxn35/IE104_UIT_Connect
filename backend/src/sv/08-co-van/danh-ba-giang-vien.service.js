// SV-08 Danh bạ giảng viên cố vấn: danh sách có tìm kiếm / lọc / sắp xếp / phân trang và hồ sơ từng GV.
//   - Chỉ GV có tài khoản đang hoạt động.
//   - Suất đã dùng = nhóm Active có cố vấn là GV đó + yêu cầu cá nhân đã Accepted (cùng công thức với hàm
//     so_suat_co_van_da_dung của migration 014). Yêu cầu đang chờ không giữ suất.
//   - Trạng thái: Open (đang nhận và còn suất) | Full (hết suất) | Closed (GV tạm ngừng nhận).
//   - Tìm theo tên, học hàm, hướng nghiên cứu, chức danh, Lab, lĩnh vực, kỹ năng; không phân biệt dấu.
//   - Đánh dấu GV mà người xem (cá nhân hoặc nhóm mình) đang có yêu cầu chờ.
import { supabase } from '../../db.js';
import { AppError } from '../../shared/errors.js';
import { getTeams } from '../../shared/resourceOwnership.js';
import { normalize } from '../07-cho-ghep-nhom/de-tai-lab.service.js';
import { todayInVietnam } from '../06-quan-tri-nhom/don-gia-nhap.service.js';

const PENDING = ['Pending', 'Meeting_Scheduled'];
const TYPE_LABELS = { Thesis: 'Khóa luận tốt nghiệp', Student_Research: 'NCKH sinh viên', Major_Project: 'Đồ án chuyên ngành', Lab_RD: 'Hợp tác R&D Lab' };

const COLUMNS = `lecturer_id, full_name, academic_title, faculty_id, position_title, research_area, h_index, citation_count,
  is_accepting_advisees, max_advisees,
  account:account!fk_lecturer_profile_account!inner(email, avatar_url, is_active),
  lab:lab!fk_lecturer_profile_lab(name, room),
  lecturer_field(field(field_id, name)),
  lecturer_skill(skill(name))`;

function check({ data, error }) {
  if (error) throw error;
  return data;
}

const countBy = (rows, key) => rows.reduce((m, r) => m.set(r[key], (m.get(r[key]) ?? 0) + 1), new Map());
const byName = (a, b) => a.localeCompare(b, 'vi');

// Số liệu dùng chung cho danh sách và hồ sơ; lecturerIds = null nghĩa là mọi GV
async function loadLecturers(studentId, lecturerIds) {
  let query = supabase.from('lecturer_profile').select(COLUMNS).eq('account.is_active', true);
  if (lecturerIds) query = query.in('lecturer_id', lecturerIds);
  const today = todayInVietnam();
  const myTeams = await getTeams(studentId);
  const teamIds = myTeams.map((t) => t.teamId);
  const [rows, faculties, pubs, advised, individual, topics, mineIndividual, mineTeam] = await Promise.all([
    query.then(check),
    supabase.from('faculty').select('faculty_id, name').then(check),
    supabase.from('publication').select('lecturer_id').then(check),
    supabase.from('student_team').select('advisor_lecturer_id').eq('status', 'Active').not('advisor_lecturer_id', 'is', null).then(check),
    supabase.from('advisor_request').select('lecturer_id').eq('request_type', 'Individual').eq('status', 'Accepted').then(check),
    supabase.from('lab_topic').select('lecturer_id').eq('status', 'Open').or(`deadline.is.null,deadline.gte.${today}`).then(check),
    supabase.from('advisor_request').select('request_id, lecturer_id').eq('request_type', 'Individual')
      .eq('student_id', studentId).in('status', PENDING).then(check),
    teamIds.length
      ? supabase.from('advisor_request').select('request_id, lecturer_id, team_id').eq('request_type', 'Team')
        .in('team_id', teamIds).in('status', PENDING).then(check)
      : [],
  ]);
  const facultyNames = new Map(faculties.map((f) => [f.faculty_id, f.name]));
  const pubCount = countBy(pubs, 'lecturer_id');
  const used = countBy([...advised.map((t) => ({ id: t.advisor_lecturer_id })), ...individual.map((r) => ({ id: r.lecturer_id }))], 'id');
  const topicCount = countBy(topics, 'lecturer_id');
  const teamNames = new Map(myTeams.map((t) => [t.teamId, t.name]));
  const myPending = new Map();
  for (const r of mineIndividual) myPending.set(r.lecturer_id, [...(myPending.get(r.lecturer_id) ?? []), 'Cá nhân']);
  for (const r of mineTeam) myPending.set(r.lecturer_id, [...(myPending.get(r.lecturer_id) ?? []), teamNames.get(r.team_id) ?? 'Nhóm']);

  return rows.map((l) => {
    const usedSlots = used.get(l.lecturer_id) ?? 0;
    const remaining = Math.max(0, l.max_advisees - usedSlots);
    const status = !l.is_accepting_advisees ? 'Closed' : remaining > 0 ? 'Open' : 'Full';
    return {
      raw: l,
      item: {
        lecturerId: l.lecturer_id,
        fullName: l.full_name,
        academicTitle: l.academic_title,
        displayName: [l.academic_title, l.full_name].filter(Boolean).join('. '),
        avatarUrl: l.account?.avatar_url ?? null,
        faculty: { facultyId: l.faculty_id, name: facultyNames.get(l.faculty_id) ?? null },
        lab: l.lab ? { name: l.lab.name, room: l.lab.room } : null,
        positionTitle: l.position_title,
        fields: (l.lecturer_field ?? []).map((f) => ({ fieldId: f.field.field_id, name: f.field.name })).sort((a, b) => byName(a.name, b.name)),
        skills: (l.lecturer_skill ?? []).map((s) => s.skill?.name).filter(Boolean).sort(byName),
        hIndex: l.h_index,
        publicationCount: pubCount.get(l.lecturer_id) ?? 0,
        maxAdvisees: l.max_advisees,
        usedSlots,
        remaining,
        status,
        openTopics: topicCount.get(l.lecturer_id) ?? 0,
        myPendingRequests: myPending.get(l.lecturer_id) ?? [], // "Cá nhân" và / hoặc tên nhóm đang chờ GV này trả lời
      },
    };
  });
}

const SORTS = {
  relevance: (a, b) => (a.status !== 'Open') - (b.status !== 'Open') || b.remaining - a.remaining || (b.hIndex ?? -1) - (a.hIndex ?? -1),
  hindex: (a, b) => (b.hIndex ?? -1) - (a.hIndex ?? -1),
  slots: (a, b) => (a.status !== 'Open') - (b.status !== 'Open') || b.remaining - a.remaining,
  topics: (a, b) => b.openTopics - a.openTopics,
};
export const SORT_KEYS = Object.keys(SORTS);

// filters: { q, facultyId, fieldId, acceptingOnly, sort, page, pageSize }
export async function listAdvisors(studentId, { q, facultyId, fieldId, acceptingOnly, sort, page, pageSize }) {
  const [all, faculties, fields] = await Promise.all([
    loadLecturers(studentId, null),
    supabase.from('faculty').select('faculty_id, name').order('faculty_id').then(check),
    supabase.from('field').select('field_id, name').order('field_id').then(check),
  ]);
  const words = normalize(q).split(/\s+/).filter(Boolean);
  const withText = all.map(({ raw, item }) => ({
    item,
    text: normalize([item.displayName, raw.research_area, item.positionTitle, item.lab?.name, item.faculty.name,
      ...item.fields.map((f) => f.name), ...item.skills].filter(Boolean).join(' ')),
  }));
  // Áp tìm kiếm + khoa + công tắc "đang nhận" trước; số theo lĩnh vực tính ở bước này
  const base = withText.filter(({ item, text }) => words.every((w) => text.includes(w))
    && (!facultyId || item.faculty.facultyId === facultyId)
    && (!acceptingOnly || item.status === 'Open')).map((x) => x.item);
  const fieldCounts = new Map();
  for (const item of base) for (const f of item.fields) fieldCounts.set(f.fieldId, (fieldCounts.get(f.fieldId) ?? 0) + 1);
  const matched = base.filter((item) => !fieldId || item.fields.some((f) => f.fieldId === fieldId))
    .sort((a, b) => SORTS[sort](a, b) || byName(a.fullName, b.fullName));

  const totalPages = Math.max(1, Math.ceil(matched.length / pageSize));
  const current = Math.min(page, totalPages);
  return {
    total: matched.length,
    page: current,
    pageSize,
    totalPages,
    items: matched.slice((current - 1) * pageSize, current * pageSize),
    filters: { q: q || '', facultyId: facultyId || null, fieldId: fieldId || null, acceptingOnly, sort },
    summary: {
      lecturers: all.length,
      accepting: all.filter((x) => x.item.status === 'Open').length,
      openTopics: all.reduce((s, x) => s + x.item.openTopics, 0),
      labs: new Set(all.map((x) => x.item.lab?.name).filter(Boolean)).size,
      matchedBeforeField: base.length,
    },
    faculties: faculties.map((f) => ({ facultyId: f.faculty_id, name: f.name })),
    fields: fields.filter((f) => fieldCounts.has(f.field_id) || f.field_id === fieldId)
      .map((f) => ({ fieldId: f.field_id, name: f.name, count: fieldCounts.get(f.field_id) ?? 0 })),
  };
}

export async function getAdvisor(studentId, lecturerId) {
  const [found] = await loadLecturers(studentId, [lecturerId]);
  if (!found) throw new AppError(404, 'LECTURER_NOT_FOUND', 'Không tìm thấy giảng viên này.');
  const today = todayInVietnam();
  const [pubs, hours, topics] = await Promise.all([
    supabase.from('publication').select('title, venue, publish_year, doi, indexed_in, quartile')
      .eq('lecturer_id', lecturerId).order('publish_year', { ascending: false, nullsFirst: false }).limit(5).then(check),
    supabase.from('office_hour').select('day_of_week, start_time, end_time, location')
      .eq('lecturer_id', lecturerId).order('day_of_week').order('start_time').then(check),
    supabase.from('lab_topic').select('topic_id, title, topic_type, slots, deadline')
      .eq('lecturer_id', lecturerId).eq('status', 'Open').or(`deadline.is.null,deadline.gte.${today}`)
      .order('created_at', { ascending: false }).limit(5).then(check),
  ]);
  return {
    ...found.item,
    email: found.raw.account?.email ?? null, // email trường của GV, dùng để liên hệ
    researchArea: found.raw.research_area,
    citationCount: found.raw.citation_count,
    publications: pubs.map((p) => ({ title: p.title, venue: p.venue, year: p.publish_year, doi: p.doi, indexedIn: p.indexed_in, quartile: p.quartile })),
    officeHours: hours.map((o) => ({ dayOfWeek: o.day_of_week, start: o.start_time.slice(0, 5), end: o.end_time.slice(0, 5), location: o.location })),
    topics: topics.map((t) => ({ topicId: t.topic_id, title: t.title, typeLabel: TYPE_LABELS[t.topic_type] ?? t.topic_type, slots: t.slots, deadline: t.deadline })),
  };
}
