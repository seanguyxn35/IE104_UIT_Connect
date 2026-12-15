// SV-12 Kho tài nguyên đã lưu. Bảng: saved_resource (+ academic_resource).
//   - Chỉ hiện và chỉ lưu tài nguyên `Published`. Tài nguyên bị ẩn sau khi lưu thì tạm biến mất khỏi kho, công khai lại thì hiện lại.
//   - Tìm, lọc, đếm, phân trang dùng chung filterResources của SV-02.
//   - shortcut: lọc trong bộ nhớ trên tối đa 1000 mục lưu gần nhất (giới hạn của Supabase); vượt thì chuyển sang hàm CSDL.
import { supabase } from '../../db.js';
import { AppError } from '../../shared/errors.js';
import { COLUMNS, FILE_PATH, filterResources, haystack, toItem } from '../02-kho-tai-nguyen/kho-tai-nguyen.service.js';

const bySaved = (a, b) => b.savedAt.localeCompare(a.savedAt) || b.resourceId - a.resourceId;
const SORTERS = {
  newest: bySaved,
  oldest: (a, b) => bySaved(b, a),
  title: (a, b) => a.title.localeCompare(b.title, 'vi') || bySaved(a, b),
  pages: (a, b) => (b.pageCount ?? -1) - (a.pageCount ?? -1) || bySaved(a, b),
};
export const SORT_KEYS = Object.keys(SORTERS);

function check({ data, error }) {
  if (error) throw error;
  return data;
}

// Hàm thuần (dễ test): entries = [{ item, text }] của mọi mục đã lưu, f = bộ lọc đã kiểm tra ở route
export function filterSaved(entries, f) {
  const inFolder = f.readLater ? entries.filter((e) => e.item.isReadLater) : entries;
  const { typeCounts, fieldCounts, total, page, pageSize, totalPages, items } = filterResources(
    inFolder, { ...f, facultyIds: [], keywords: [], trlMin: null, trlMax: null }, SORTERS,
  );
  const names = new Map(entries.filter((e) => e.item.field).map((e) => [e.item.field.fieldId, e.item.field.name]));
  return {
    total, page, pageSize, totalPages, items,
    totalAll: entries.length,
    readLaterCount: entries.filter((e) => e.item.isReadLater).length,
    types: [...typeCounts].map(([type, count]) => ({ type, count })),
    fields: [...names].map(([fieldId, name]) => ({ fieldId, name, count: fieldCounts.get(fieldId) ?? 0 }))
      .filter((x) => x.count || f.fieldIds.includes(x.fieldId))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi')),
  };
}

// f: { q, types, fieldIds, readLater, sort, page, pageSize }
export async function listSaved(studentId, f) {
  const rows = check(await supabase.from('saved_resource')
    .select(`saved_at, is_read_later, resource:academic_resource!fk_saved_resource_resource!inner(${COLUMNS}, page_count, file_url)`)
    .eq('account_id', studentId).eq('resource.status', 'Published')
    .order('saved_at', { ascending: false }).limit(1000));
  return filterSaved(rows.map((s) => {
    const item = {
      ...toItem(s.resource, new Map()),
      pageCount: s.resource.page_count,
      hasFile: FILE_PATH.test(s.resource.file_url ?? ''),
      savedAt: s.saved_at,
      isReadLater: s.is_read_later,
    };
    return { item, text: haystack(item) };
  }), f);
}

export async function saveResource(studentId, resourceId) {
  const rows = check(await supabase.from('academic_resource').select('resource_id')
    .eq('resource_id', resourceId).eq('status', 'Published').limit(1));
  if (!rows.length) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Không tìm thấy tài nguyên.');
  const { error } = await supabase.from('saved_resource').insert({ account_id: studentId, resource_id: resourceId });
  // Đã lưu từ trước (pk_saved_resource): coi như thành công, giữ nguyên ngày lưu và "Đọc sau"
  if (error && error.code !== '23505') throw error;
}

export async function setReadLater(studentId, resourceId, isReadLater) {
  const rows = check(await supabase.from('saved_resource').update({ is_read_later: isReadLater })
    .eq('account_id', studentId).eq('resource_id', resourceId).select('resource_id'));
  if (!rows.length) throw new AppError(404, 'NOT_SAVED', 'Tài liệu này không còn trong kho đã lưu.');
}

export async function unsaveResources(studentId, resourceIds) {
  const rows = check(await supabase.from('saved_resource').delete()
    .eq('account_id', studentId).in('resource_id', resourceIds).select('resource_id'));
  return rows.length;
}
