// Unit: kiểm tra tham số và lọc / sắp xếp / đếm của kho tài nguyên đã lưu (SV-12), không cần mạng.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { docBoLoc } from '../../src/sv/12-kho-da-luu/kho-da-luu.routes.js';
import { filterSaved } from '../../src/sv/12-kho-da-luu/kho-da-luu.service.js';
import { normalize } from '../../src/sv/07-cho-ghep-nhom/de-tai-lab.service.js';

const mk = (id, over) => {
  const item = { resourceId: id, type: 'Paper', title: `Tài liệu ${id}`, keywords: [], trlLevel: null, field: null, faculty: null,
    pageCount: null, isReadLater: false, savedAt: `2026-12-0${id}T00:00:00+00:00`, ...over };
  return { item, text: normalize(item.title) };
};
const AI = { fieldId: 1, name: 'AI' };
const IOT = { fieldId: 2, name: 'IoT' };
const data = [
  mk(1, { title: 'Zeta mạng nơ-ron', field: AI, pageCount: 5, isReadLater: true }),
  mk(2, { title: 'Đồ án thị giác', type: 'Thesis', field: AI, pageCount: 40 }),
  mk(3, { title: 'An toàn IoT', type: 'Product', field: IOT, isReadLater: true }),
];
const loc = (query) => filterSaved(data, docBoLoc(query));
const ids = (r) => r.items.map((i) => i.resourceId);

test('SV-12 lọc: loại, nhiều lĩnh vực (HOẶC), Đọc sau, tìm không dấu', () => {
  assert.deepEqual(ids(loc({})), [3, 2, 1]);
  assert.deepEqual(ids(loc({ type: 'Paper,Thesis' })), [2, 1]);
  assert.deepEqual(ids(loc({ field: '1' })), [2, 1]);
  assert.deepEqual(ids(loc({ field: '1,2' })), [3, 2, 1]);
  assert.deepEqual(ids(loc({ readLater: '1' })), [3, 1]);
  assert.deepEqual(ids(loc({ q: 'do an' })), [2]);
  assert.deepEqual(ids(loc({ readLater: '1', field: '1', type: 'Product' })), []);
});

test('SV-12 sắp xếp và phân trang (trang vượt quá → trang cuối)', () => {
  assert.deepEqual(ids(loc({ sort: 'oldest' })), [1, 2, 3]);
  assert.deepEqual(ids(loc({ sort: 'title' })), [3, 2, 1]);
  assert.deepEqual(ids(loc({ sort: 'pages' })), [2, 1, 3]);
  const r = loc({ pageSize: '2', page: '9' });
  assert.deepEqual([r.page, r.totalPages, r.total, ids(r)], [2, 2, 3, [1]]);
});

test('SV-12 số đếm: tổng không phụ thuộc bộ lọc, lĩnh vực đang chọn vẫn hiện dù đếm bằng 0', () => {
  const r = loc({ type: 'Thesis', field: '2' });
  assert.deepEqual([r.total, r.totalAll, r.readLaterCount], [0, 3, 2]);
  assert.deepEqual(r.fields.map((f) => [f.fieldId, f.count]), [[1, 1], [2, 0]]);
  assert.deepEqual(r.types, [{ type: 'Product', count: 1 }]);
});

test('SV-12 route: tham số sai → 400', () => {
  for (const q of [{ q: 'a'.repeat(101) }, { q: ['a', 'b'] }, { type: 'Video' }, { field: '0' }, { field: 'abc' }, { sort: 'trl' },
    { readLater: 'true' }, { page: '0' }, { page: '-1' }, { pageSize: '25' }, { sort: 'constructor' }]) {
    assert.throws(() => docBoLoc(q), (e) => e.status === 400 && e.code === 'INVALID_INPUT', JSON.stringify(q));
  }
});
