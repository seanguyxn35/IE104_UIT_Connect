// SV-02 Kho tài nguyên học thuật: tìm kiếm, lọc, sắp xếp, phân trang tài nguyên đã công khai.
//   - Chỉ `Published` (lọc ngay trong truy vấn). Không trả đường dẫn tệp, chỉ metadata.
//   - Tìm theo tên, tóm tắt, tác giả, từ khóa, nơi công bố, mã, lĩnh vực, nhóm, GVHD; không phân biệt hoa thường và dấu;
//     mọi từ phải xuất hiện. Lọc loại, khoa, lĩnh vực (chọn nhiều = HOẶC), từ khóa công nghệ (chọn nhiều = VÀ), khoảng TRL.
//   - Số đếm cạnh mỗi nút lọc tính sau khi áp mọi bộ lọc KHÁC (không áp chính nó), để hiện đúng số sẽ ra khi bấm.
//   - Từ khóa công nghệ lấy từ cột `keywords` (tách theo , ; xuống dòng), chưa có bảng kỹ năng riêng cho tài nguyên.
//   - shortcut: lọc trong bộ nhớ trên tối đa 1000 dòng Published mới nhất (giới hạn của Supabase), đủ cho phạm vi một Khoa;
//     vượt thì chuyển sang hàm CSDL như v_giang_vien_so_lieu (migration 015).
import { supabase } from '../../db.js';
import { AppError } from '../../shared/errors.js';
import { normalize } from '../07-cho-ghep-nhom/de-tai-lab.service.js';

export const RESOURCE_TYPES = ['Paper', 'Project', 'Product', 'Thesis', 'Textbook', 'Slide'];
export const SORT_KEYS = ['newest', 'trl', 'score', 'interest'];
const TYPE_LABELS = {
  Paper: 'Bài báo', Project: 'Dự án', Product: 'Sản phẩm', Thesis: 'Luận văn', Textbook: 'Giáo trình', Slide: 'Bài giảng',
};
const MAX_SUGGESTED_KEYWORDS = 8;

export const COLUMNS = `resource_id, resource_code, type, title, abstract, authors, keywords, venue, trl_level, review_score,
  interest_count, published_at, field_id, faculty_id,
  field:field!fk_academic_resource_field(name),
  team:student_team!fk_academic_resource_team(team_name),
  lecturer:lecturer_profile!fk_academic_resource_lecturer(full_name, academic_title)`;

function check({ data, error }) {
  if (error) throw error;
  return data;
}

export function splitKeywords(text) {
  const seen = new Set();
  return String(text ?? '').split(/[,;\n]/).map((k) => k.trim()).filter((k) => {
    const key = normalize(k);
    if (!key || k.length > 50 || seen.has(key)) return false; // > 50 ký tự: route không cho lọc, nên không gợi ý
    seen.add(key);
    return true;
  });
}

export function toItem(r, facultyNames) {
  return {
    resourceId: r.resource_id,
    code: r.resource_code,
    type: r.type,
    typeLabel: TYPE_LABELS[r.type] ?? r.type,
    title: r.title,
    abstract: r.abstract,
    authors: r.authors,
    keywords: splitKeywords(r.keywords),
    venue: r.venue,
    trlLevel: r.trl_level,
    reviewScore: r.review_score === null ? null : Number(r.review_score),
    interestCount: r.interest_count,
    publishedAt: r.published_at,
    field: r.field_id ? { fieldId: r.field_id, name: r.field?.name ?? null } : null,
    faculty: r.faculty_id ? { facultyId: r.faculty_id, name: facultyNames.get(r.faculty_id) ?? null } : null,
    teamName: r.team?.team_name ?? null,
    lecturer: r.lecturer ? [r.lecturer.academic_title, r.lecturer.full_name].filter(Boolean).join('. ') : null,
  };
}

export const haystack = (i) => normalize([i.title, i.abstract, i.authors, i.keywords.join(' '), i.venue, i.code, i.field?.name,
  i.teamName, i.lecturer].filter(Boolean).join(' '));

// `skip`: bộ lọc bỏ qua khi đếm số cho chính nút đó ('type' | 'faculty' | 'field' | 'keywords')
function passes(entry, f, words, keys, skip) {
  const { item, text } = entry;
  if (!words.every((w) => text.includes(w))) return false;
  if (skip !== 'type' && f.types.length && !f.types.includes(item.type)) return false;
  if (skip !== 'faculty' && f.facultyIds.length && !f.facultyIds.includes(item.faculty?.facultyId)) return false;
  if (skip !== 'field' && f.fieldIds.length && !f.fieldIds.includes(item.field?.fieldId)) return false;
  if (skip !== 'keywords' && keys.length && !keys.every((k) => item.keywords.some((x) => normalize(x) === k))) return false;
  if (f.trlMin !== null || f.trlMax !== null) {
    if (item.trlLevel === null) return false; // chưa có TRL thì không nằm trong khoảng nào
    if (f.trlMin !== null && item.trlLevel < f.trlMin) return false;
    if (f.trlMax !== null && item.trlLevel > f.trlMax) return false;
  }
  return true;
}

const byNewest = (a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '') || b.resourceId - a.resourceId;
const nullLast = (key) => (a, b) => (b[key] ?? -1) - (a[key] ?? -1) || byNewest(a, b);
const SORTERS = { newest: byNewest, trl: nullLast('trlLevel'), score: nullLast('reviewScore'), interest: nullLast('interestCount') };

function countBy(entries, pick) {
  const m = new Map();
  for (const { item } of entries) for (const k of pick(item)) m.set(k, (m.get(k) ?? 0) + 1);
  return m;
}

// Hàm thuần (dễ test): entries = [{ item, text }], f = bộ lọc đã kiểm tra ở route
// sorters: SV-12 truyền cách sắp xếp riêng của kho đã lưu
export function filterResources(entries, f, sorters = SORTERS) {
  const words = normalize(f.q).split(/\s+/).filter(Boolean);
  const keys = f.keywords.map(normalize);
  const pass = (skip) => entries.filter((e) => passes(e, f, words, keys, skip));
  const matched = pass(null).map((e) => e.item).sort(sorters[f.sort]);

  const totalPages = Math.max(1, Math.ceil(matched.length / f.pageSize));
  const current = Math.min(f.page, totalPages);

  const kwCounts = countBy(pass('keywords'), (i) => i.keywords.map(normalize));
  const kwNames = new Map();
  for (const { item } of entries) for (const k of item.keywords) kwNames.set(normalize(k), kwNames.get(normalize(k)) ?? k);
  const suggested = [...kwCounts].filter(([k]) => !keys.includes(k))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, MAX_SUGGESTED_KEYWORDS)
    .map(([k, count]) => ({ name: kwNames.get(k), count }));

  return {
    total: matched.length,
    page: current,
    pageSize: f.pageSize,
    totalPages,
    items: matched.slice((current - 1) * f.pageSize, current * f.pageSize),
    typeCounts: countBy(pass('type'), (i) => [i.type]),
    facultyCounts: countBy(pass('faculty'), (i) => (i.faculty ? [i.faculty.facultyId] : [])),
    fieldCounts: countBy(pass('field'), (i) => (i.field ? [i.field.fieldId] : [])),
    keywords: { selected: f.keywords, suggested },
  };
}

// f: { q, types, facultyIds, fieldIds, keywords, trlMin, trlMax, sort, page, pageSize }
export async function listResources(f) {
  const [rows, faculties, fields] = await Promise.all([
    supabase.from('academic_resource').select(COLUMNS).eq('status', 'Published')
      .order('published_at', { ascending: false, nullsFirst: false }).limit(1000).then(check),
    supabase.from('faculty').select('faculty_id, name').order('faculty_id').then(check),
    supabase.from('field').select('field_id, name').order('field_id').then(check),
  ]);
  const facultyNames = new Map(faculties.map((x) => [x.faculty_id, x.name]));
  const entries = rows.map((r) => {
    const item = toItem(r, facultyNames);
    return { item, text: haystack(item) };
  });
  const out = filterResources(entries, f);
  const { typeCounts, facultyCounts, fieldCounts, ...rest } = out;
  const keep = (id, selected, counts) => counts.has(id) || selected.includes(id);
  return {
    ...rest,
    totalAll: entries.length, // mọi tài nguyên đã công khai, chưa lọc
    filters: { q: f.q, types: f.types, facultyIds: f.facultyIds, fieldIds: f.fieldIds, keywords: f.keywords,
      trlMin: f.trlMin, trlMax: f.trlMax, sort: f.sort },
    types: RESOURCE_TYPES.map((t) => ({ type: t, label: TYPE_LABELS[t], count: typeCounts.get(t) ?? 0 })),
    faculties: faculties.filter((x) => keep(x.faculty_id, f.facultyIds, facultyCounts))
      .map((x) => ({ facultyId: x.faculty_id, name: x.name, count: facultyCounts.get(x.faculty_id) ?? 0 })),
    fields: fields.filter((x) => keep(x.field_id, f.fieldIds, fieldCounts))
      .map((x) => ({ fieldId: x.field_id, name: x.name, count: fieldCounts.get(x.field_id) ?? 0 })),
  };
}

// SV-03: chi tiết một tài nguyên Published, kèm việc SV đang xem đã lưu chưa (SV-12). Không trả đường dẫn tệp.
export async function getResource(studentId, resourceId) {
  const [rows, saved] = await Promise.all([
    supabase.from('academic_resource')
      .select(`${COLUMNS}, doi, page_count, file_url, faculty:faculty!fk_academic_resource_faculty(name)`)
      .eq('resource_id', resourceId).eq('status', 'Published').limit(1).then(check),
    supabase.from('saved_resource').select('resource_id')
      .eq('account_id', studentId).eq('resource_id', resourceId).limit(1).then(check),
  ]);
  if (!rows.length) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Không tìm thấy tài nguyên.');
  const r = rows[0];
  return {
    ...toItem(r, new Map([[r.faculty_id, r.faculty?.name]])),
    doi: r.doi,
    pageCount: r.page_count,
    hasFile: FILE_PATH.test(r.file_url ?? ''),
    saved: saved.length > 0,
  };
}

// SV-03: đường dẫn ký 60 giây tới PDF gốc (bucket riêng tư `papers`). Chỉ tài nguyên Published; thiếu thì 404.
export const FILE_PATH = /^\d+\/[0-9a-f-]{36}\.pdf$/;
export async function getResourceFileUrl(resourceId) {
  const rows = check(await supabase.from('academic_resource').select('file_url')
    .eq('resource_id', resourceId).eq('status', 'Published').limit(1));
  if (!rows.length) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Không tìm thấy tài nguyên.');
  if (!FILE_PATH.test(rows[0].file_url ?? '')) throw new AppError(404, 'FILE_NOT_FOUND', 'Tài nguyên này chưa có tệp PDF.');
  const { data, error } = await supabase.storage.from('papers').createSignedUrl(rows[0].file_url, 60);
  if (error) throw error;
  return data.signedUrl;
}
