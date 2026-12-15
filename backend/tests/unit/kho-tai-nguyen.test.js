// Unit: kiểm tra tham số và lọc / sắp xếp / đếm của kho tài nguyên (SV-02), không cần mạng.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { docBoLoc } from '../../src/sv/02-kho-tai-nguyen/kho-tai-nguyen.routes.js';
import { filterResources, splitKeywords } from '../../src/sv/02-kho-tai-nguyen/kho-tai-nguyen.service.js';
import { normalize } from '../../src/sv/07-cho-ghep-nhom/de-tai-lab.service.js';

const mk = (id, over) => {
  const item = { resourceId: id, code: `X-${id}`, type: 'Paper', title: `Công trình ${id}`, abstract: null, authors: null, keywords: [],
    venue: null, trlLevel: null, reviewScore: null, interestCount: 0, publishedAt: `2026-01-0${id}T00:00:00Z`,
    field: null, faculty: null, teamName: null, lecturer: null, ...over };
  return { item, text: normalize([item.title, item.keywords.join(' ')].join(' ')) };
};
const base = { q: '', types: [], facultyIds: [], fieldIds: [], keywords: [], trlMin: null, trlMax: null, sort: 'newest', page: 1, pageSize: 2 };
const data = [
  mk(1, { type: 'Product', trlLevel: 6, keywords: splitKeywords('PyTorch, YOLOv8'), field: { fieldId: 1, name: 'AI' }, faculty: { facultyId: 1 }, interestCount: 5 }),
  mk(2, { type: 'Project', trlLevel: 9, keywords: splitKeywords('pytorch; Docker'), field: { fieldId: 2, name: 'IoT' }, faculty: { facultyId: 1 } }),
  mk(3, { type: 'Paper', title: 'Thị giác máy tính', faculty: { facultyId: 2 }, reviewScore: 8.5 }),
  mk(4, { type: 'Thesis', trlLevel: 3, keywords: splitKeywords('RISC-V') }),
];
const ids = (r) => r.items.map((i) => i.resourceId);

test('SV-02 route: tham số hợp lệ được đọc, tham số sai trả 400', () => {
  const f = docBoLoc({ q: '  edge   ai ', type: 'Paper,Thesis', faculty: '1,2', keywords: 'PyTorch,Docker', trlMin: '4', trlMax: '8', sort: 'trl', page: '2' });
  assert.deepEqual([f.q, f.types, f.facultyIds, f.keywords, f.trlMin, f.trlMax, f.sort, f.page, f.pageSize],
    ['edge ai', ['Paper', 'Thesis'], [1, 2], ['PyTorch', 'Docker'], 4, 8, 'trl', 2, 9]);
  const bad = (query) => assert.throws(() => docBoLoc(query), { status: 400, code: 'INVALID_INPUT' });
  bad({ type: 'Video' });
  bad({ faculty: '0' });
  bad({ field: 'abc' });
  bad({ trlMin: '0' });
  bad({ trlMax: '10' });
  bad({ trlMin: '8', trlMax: '4' });
  bad({ sort: 'random' });
  bad({ page: '0' });
  bad({ pageSize: '25' });
  bad({ q: 'a'.repeat(101) });
  bad({ q: ['a', 'b'] });
  bad({ keywords: 'x'.repeat(51) });
  bad({ faculty: Array.from({ length: 21 }, (_, i) => i + 1).join(',') });
  assert.deepEqual(splitKeywords(`ok, ${'x'.repeat(51)}, OK`), ['ok']); // quá dài thì bỏ, trùng (không phân biệt hoa thường) thì gộp
});

test('SV-02 tìm: không phân biệt dấu, mọi từ phải khớp', () => {
  assert.deepEqual(ids(filterResources(data, { ...base, q: 'thi giac' })), [3]);
  assert.deepEqual(ids(filterResources(data, { ...base, q: 'thi giac pytorch' })), []);
});

test('SV-02 lọc loại / khoa (chọn nhiều = HOẶC) và đếm bỏ qua chính bộ lọc đó', () => {
  const r = filterResources(data, { ...base, types: ['Paper', 'Thesis'], pageSize: 9 });
  assert.deepEqual(ids(r), [4, 3]);
  assert.equal(r.typeCounts.get('Product'), 1); // số của loại khác vẫn hiện dù đang chọn loại
  const k = filterResources(data, { ...base, facultyIds: [1], pageSize: 9 });
  assert.deepEqual(ids(k), [2, 1]);
  assert.equal(k.facultyCounts.get(2), 1);
});

test('SV-02 lọc công nghệ bằng từ khóa: không phân biệt hoa thường, chọn nhiều = VÀ', () => {
  assert.deepEqual(ids(filterResources(data, { ...base, keywords: ['PYTORCH'], pageSize: 9 })), [2, 1]);
  assert.deepEqual(ids(filterResources(data, { ...base, keywords: ['pytorch', 'docker'], pageSize: 9 })), [2]);
  assert.deepEqual(ids(filterResources(data, { ...base, keywords: ['Rust'] })), []);
  const r = filterResources(data, { ...base, keywords: ['pytorch'], pageSize: 9 });
  assert.ok(!r.keywords.suggested.some((k) => normalize(k.name) === 'pytorch')); // đã chọn thì không gợi ý lại
  assert.ok(r.keywords.suggested.some((k) => k.name === 'Docker'));
});

test('SV-02 lọc TRL: biên gồm cả hai đầu, công trình chưa có TRL bị loại', () => {
  assert.deepEqual(ids(filterResources(data, { ...base, trlMin: 6, trlMax: 9, pageSize: 9 })), [2, 1]);
  assert.deepEqual(ids(filterResources(data, { ...base, trlMin: 9, trlMax: 9 })), [2]);
  assert.deepEqual(ids(filterResources(data, { ...base, trlMin: 1, pageSize: 9 })), [4, 2, 1]);
});

test('SV-02 sắp xếp: mục thiếu giá trị xuống cuối, hòa thì mới nhất trước', () => {
  assert.deepEqual(ids(filterResources(data, { ...base, sort: 'trl', pageSize: 9 })), [2, 1, 4, 3]);
  assert.deepEqual(ids(filterResources(data, { ...base, sort: 'score', pageSize: 9 })), [3, 4, 2, 1]);
  assert.deepEqual(ids(filterResources(data, { ...base, sort: 'interest', pageSize: 9 })), [1, 4, 3, 2]);
});

test('SV-02 phân trang: trang vượt quá thì trả trang cuối, không có kết quả vẫn là 1 trang', () => {
  const r = filterResources(data, { ...base, page: 99 });
  assert.deepEqual([r.page, r.totalPages, r.total, ids(r)], [2, 2, 4, [2, 1]]);
  const none = filterResources(data, { ...base, q: 'khongco' });
  assert.deepEqual([none.page, none.totalPages, none.total], [1, 1, 0]);
});
