// Unit: đọc biểu mẫu Excel và chuẩn hóa (DN đăng hàng loạt). Dùng chính file biểu mẫu của giao diện, AI giả.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';
import { docExcel, docTien, docNgay, kiemTraTep } from '../../src/dn/05-dang-bai-toan/doc-excel.js';
import { giaiOMoHo, kiemTraCacBai } from '../../src/dn/05-dang-bai-toan/nhap-hang-loat.service.js';

const MAU = fileURLToPath(new URL('../../../frontend/assets/mau/mau-nhap-bai-toan.xlsx', import.meta.url));
const FIELDS = [{ field_id: 1, name: 'Trí tuệ nhân tạo & Học máy' }, { field_id: 2, name: 'Thị giác máy tính' }];
const BAI = [1, 'Phát hiện lỗi bề mặt bằng camera', 'thi giac may tinh', 'Đặt hàng mở',
  'Cần mô hình phát hiện vết xước trên bề mặt sản phẩm từ ảnh camera trên dây chuyền.\nXử lý <200 ms.', '', 'PyTorch; Kỹ năng lạ',
  '50 triệu', '1,5 tỷ', new Date(Date.UTC(2099, 0, 31)), 'Team, Lab', 2, 4, '', 'mã nguồn', '', 'Có', '15/02/2099', 12, 'Kết hợp', ''];

async function taoFile(cacBai, moc, sua) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(MAU);
  cacBai.forEach((b, i) => b.forEach((v, j) => { wb.getWorksheet('Bài toán').getCell(i + 2, j + 1).value = v; }));
  moc.forEach((m, i) => m.forEach((v, j) => { wb.getWorksheet('Mốc').getCell(i + 2, j + 1).value = v; }));
  sua?.(wb);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

test('DN-NH01 file biểu mẫu điền đúng: code chuẩn hóa hết, không cần AI, qua được kiểm tra đăng lẻ', async () => {
  const [b] = await docExcel(await taoFile([BAI], [[1, 'Khảo sát', 4, 30], [1, 'Bàn giao', 12, 70]]), FIELDS);
  assert.deepEqual(b.mo, []);
  assert.deepEqual([b.data.fieldId, b.data.problemType, b.data.workMode, b.data.budgetMin, b.data.budgetMax], [2, 'Open_Call', 'Hybrid', 50, 1500]);
  assert.deepEqual([b.data.deadline, b.data.startDate, b.data.ndaRequired], ['2099-01-31', '2099-02-15', true]);
  assert.deepEqual(b.data.acceptedPartners, ['Team', 'Lab']);
  assert.deepEqual(b.data.deliverables, ['Mã nguồn']);
  assert.equal(b.data.requirement.includes('&lt;200 ms'), true);
  const [r] = kiemTraCacBai([b], FIELDS, [{ name: 'PyTorch' }]);
  assert.deepEqual([r.valid, r.errors, r.milestones], [true, [], 2]);
  assert.ok(r.warnings.some((w) => w.includes('Kỹ năng lạ')));
});

test('DN-NH02 dòng sai được báo theo từng bài: thiếu mốc, STT trùng; dòng khác vẫn hợp lệ', async () => {
  const thieuMoc = [2, ...BAI.slice(1)];
  const trungStt = [...BAI];
  const ds = await docExcel(await taoFile([BAI, thieuMoc, trungStt], [[1, 'Bàn giao', 12, 100]]), FIELDS);
  const r = kiemTraCacBai(ds, FIELDS, []);
  assert.deepEqual(r.map((x) => x.valid), [true, false, false]);
  assert.match(r[1].errors[0], /mốc/);
  assert.match(r[2].errors[0], /trùng/);
});

test('DN-NH03 sai mẫu: đổi tên cột, quá 20 bài, không phải xlsx', async () => {
  await assert.rejects(docExcel(await taoFile([BAI], [], (wb) => { wb.getWorksheet('Bài toán').getCell('B1').value = 'Tên'; }), FIELDS), { code: 'INVALID_FILE' });
  const nhieu = Array.from({ length: 21 }, (_, i) => [i + 1, ...BAI.slice(1)]);
  await assert.rejects(docExcel(await taoFile(nhieu, []), FIELDS), { code: 'BATCH_SIZE' });
  assert.throws(() => kiemTraTep(Buffer.from('%PDF-1.4'.padEnd(200, 'x'))), { code: 'INVALID_FILE' });
});

test('DN-NH04 đổi tiền và ngày bằng code; dạng lạ trả null', () => {
  assert.deepEqual(['80', '80tr', '1,5 tỷ', '50.000.000', 60000000].map(docTien), [80, 80, 1500, 50, 60]);
  assert.equal(docTien('năm chục triệu'), null);
  assert.deepEqual(['5/3/2099', '2099-03-05'].map(docNgay), ['2099-03-05', '2099-03-05']);
  assert.equal(docNgay('cuối tháng sau'), null);
});

test('DN-NH06 ngày không phụ thuộc cài đặt vùng của máy: gõ chữ dd/mm/yyyy, hoặc dán ô ngày thật (số thứ tự ngày)', () => {
  assert.equal(docNgay('05/03/2099'), '2099-03-05'); // ngày trước, tháng sau, luôn như vậy
  assert.equal(docNgay(72716), '2099-01-31');
  assert.equal(docNgay(46433), '2027-02-15');
  assert.equal(docNgay(5), null); // số nhỏ không phải ngày
  assert.equal(docNgay(2027.5), null);
});

test('DN-NH05 ô mơ hồ: dùng kết quả AI hợp lệ, bỏ kết quả bịa; AI lỗi thì báo sửa tay', async () => {
  const la = [...BAI];
  la[2] = 'nhìn máy';
  la[7] = 'năm chục triệu';
  const buffer = await taoFile([la], [[1, 'Bàn giao', 12, 100]]);
  const [b] = await docExcel(buffer, FIELDS);
  await giaiOMoHo([b], FIELDS, { hoiAi: async () => ({ json: { ketQua: [{ id: 0, fieldId: 999 }, { id: 1, trieu: 50 }] } }) });
  assert.equal(b.data.budgetMin, 50);
  assert.equal(b.data.fieldId, undefined);
  assert.match(b.loi[0], /nhìn máy/);
  const [c] = await docExcel(buffer, FIELDS);
  const kq = await giaiOMoHo([c], FIELDS, { hoiAi: async () => { throw new Error('mạng'); } });
  assert.equal(kq.loiAi, 'mạng');
  assert.equal(c.loi.length, 2);
});
