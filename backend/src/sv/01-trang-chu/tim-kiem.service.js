// SV-01 Trang chủ: tìm gộp tài nguyên học thuật, đề tài Lab, giảng viên, bài toán R&D của doanh nghiệp.
//   - Mỗi nhóm trả tối đa `limit` kết quả kèm tổng số khớp; tái dùng bộ lọc của SV-07 (đề tài Lab) và SV-08 (giảng viên).
//   - Tài nguyên: chỉ `Published`. Bài toán R&D: chỉ bài công khai (Open / In_Progress), cùng dữ liệu công khai với /api/public.
//   - Lọc khoa chỉ áp cho tài nguyên, đề tài, giảng viên (bài toán R&D của DN không thuộc khoa nào); tài nguyên không có
//     khoa (cá nhân, nhóm) biến mất khi lọc khoa.
//   - shortcut: tài nguyên và bài toán (listPublicProblemRows, không có limit) lọc trong bộ nhớ trên tối đa 1000 dòng
//     mới nhất (giới hạn của Supabase),
//     đủ cho phạm vi một Khoa; vượt thì chuyển sang hàm CSDL như v_giang_vien_so_lieu (migration 015).
import { supabase } from '../../db.js';
import { listLabTopics, normalize } from '../07-cho-ghep-nhom/de-tai-lab.service.js';
import { listAdvisors } from '../08-co-van/danh-ba-giang-vien.service.js';
import { listPublicProblemRows } from '../09-13-bai-toan-rd/bai-toan-rd.service.js';
import { tomTatCongKhai } from '../09-13-bai-toan-rd/bai-toan-rd.service.js';

const RESOURCE_TYPE_LABELS = {
  Paper: 'Bài báo', Project: 'Dự án', Product: 'Sản phẩm', Thesis: 'Luận văn', Textbook: 'Giáo trình', Slide: 'Bài giảng',
};

function check({ data, error }) {
  if (error) throw error;
  return data;
}

const matches = (words, text) => words.every((w) => text.includes(w));

async function searchResources(words, { facultyId, fieldId }, limit) {
  let query = supabase.from('academic_resource')
    .select('resource_id, resource_code, type, title, abstract, authors, keywords, venue, published_at, field_id, faculty_id, field(name)')
    .eq('status', 'Published').order('published_at', { ascending: false, nullsFirst: false }).limit(1000);
  if (facultyId) query = query.eq('faculty_id', facultyId);
  if (fieldId) query = query.eq('field_id', fieldId);
  const rows = check(await query).filter((r) =>
    matches(words, normalize([r.title, r.abstract, r.authors, r.keywords, r.venue, r.resource_code, r.field?.name].filter(Boolean).join(' '))));
  return {
    total: rows.length,
    items: rows.slice(0, limit).map((r) => ({
      resourceId: r.resource_id,
      code: r.resource_code,
      title: r.title,
      type: r.type,
      typeLabel: RESOURCE_TYPE_LABELS[r.type] ?? r.type,
      authors: r.authors,
      fieldName: r.field?.name ?? null,
      publishedAt: r.published_at,
    })),
  };
}

async function searchBusinesses(words, { fieldName }, limit) {
  const rows = (await listPublicProblemRows())
    .filter((p) => !fieldName || p.field?.name === fieldName)
    .map((p) => tomTatCongKhai(p))
    .filter((p) => matches(words, normalize([p.title, p.summary, p.business?.name, p.business?.industry, p.fieldName, ...p.skills]
      .filter(Boolean).join(' '))));
  return {
    total: rows.length,
    items: rows.slice(0, limit).map((p) => ({
      code: p.code,
      title: p.title,
      companyName: p.business?.name ?? null,
      fieldName: p.fieldName,
      deadline: p.deadline,
      isOpen: p.isOpen,
    })),
  };
}

// params: { q, facultyId, fieldId, limit } (q đã chuẩn hóa khoảng trắng, route đã kiểm tra)
export async function searchAll(studentId, { q, facultyId, fieldId, limit }) {
  const words = normalize(q).split(/\s+/).filter(Boolean);
  const fields = check(await supabase.from('field').select('field_id, name'));
  const fieldName = fieldId ? fields.find((f) => f.field_id === fieldId)?.name ?? '' : null;
  const paging = { page: 1, pageSize: limit };
  const [resources, topics, lecturers, businesses] = await Promise.all([
    searchResources(words, { facultyId, fieldId }, limit),
    listLabTopics(studentId, { q, facultyId, fieldId, ...paging }),
    listAdvisors(studentId, { q, facultyId, fieldId, acceptingOnly: false, sort: 'relevance', ...paging }),
    searchBusinesses(words, { fieldName }, limit),
  ]);
  const groups = {
    resources,
    topics: {
      total: topics.total,
      items: topics.items.map((t) => ({
        topicId: t.topicId, title: t.title, typeLabel: t.typeLabel, lecturer: t.lecturer, labName: t.lab?.name ?? null,
        fieldName: t.field?.name ?? null, isFull: t.isFull,
      })),
    },
    lecturers: {
      total: lecturers.total,
      items: lecturers.items.map((l) => ({
        lecturerId: l.lecturerId, displayName: l.displayName, facultyName: l.faculty.name, labName: l.lab?.name ?? null,
        fieldNames: l.fields.map((f) => f.name), status: l.status,
      })),
    },
    businesses,
  };
  return { q, total: Object.values(groups).reduce((s, g) => s + g.total, 0), groups };
}

// Danh sách khoa, lĩnh vực cho hai ô lọc trên thanh tìm kiếm
export async function searchOptions() {
  const [faculties, fields] = await Promise.all([
    supabase.from('faculty').select('faculty_id, name').order('faculty_id').then(check),
    supabase.from('field').select('field_id, name').order('name').then(check),
  ]);
  return {
    faculties: faculties.map((f) => ({ facultyId: f.faculty_id, name: f.name })),
    fields: fields.map((f) => ({ fieldId: f.field_id, name: f.name })),
  };
}
