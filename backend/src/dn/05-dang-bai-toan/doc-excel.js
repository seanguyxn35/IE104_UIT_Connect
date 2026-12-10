// Đọc file biểu mẫu Excel (frontend/assets/mau/mau-nhap-bai-toan.xlsx) và chuẩn hóa bằng code.
// Không đọc CSDL, không gọi AI. Ô code không hiểu được ghi vào `mo` (mơ hồ) để service hỏi AI.
// Chỉ đọc file trong bộ nhớ (xlsx.load dùng jszip), không giải nén ra đĩa.
import ExcelJS from 'exceljs';
import { AppError } from '../../shared/errors.js';
import { DELIVERABLES } from './kiem-tra.js';

export const TOI_DA_BAI = 20;
export const TOI_DA_BYTE = 5 * 1024 * 1024;
const TOI_DA_GIAI_NEN = 30 * 1024 * 1024;
const TOI_DA_DONG_MOC = 400;

// Thứ tự cột của sheet "Bài toán" và "Mốc"
export const COT = ['STT', 'Tiêu đề', 'Lĩnh vực', 'Loại hình hợp tác', 'Mô tả chi tiết', 'Tóm tắt', 'Kỹ năng',
  'Kinh phí từ (triệu VNĐ)', 'Kinh phí đến (triệu VNĐ)', 'Hạn nhận đề xuất', 'Đối tượng nhận', 'Quy mô nhóm tối thiểu',
  'Quy mô nhóm tối đa', 'TRL', 'Sản phẩm bàn giao', 'Tiêu chí chọn', 'NDA', 'Ngày bắt đầu', 'Số tuần', 'Hình thức làm việc', 'Địa điểm'];
export const COT_MOC = ['STT bài toán', 'Tên mốc', 'Tuần thứ', '% giải ngân'];

const saiFile = (message) => new AppError(400, 'INVALID_FILE', message);

export function boDau(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
}

// Kiểm tra đúng là tệp .xlsx (zip có xl/workbook.xml) và giải nén ra không quá lớn, không tin đuôi tên tệp
export function kiemTraTep(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 100 || buffer.readUInt32LE(0) !== 0x04034b50) throw saiFile('Tệp không phải Excel (.xlsx).');
  if (buffer.length > TOI_DA_BYTE) throw new AppError(413, 'FILE_TOO_LARGE', 'Tệp tối đa 5 MB.');
  // Đọc mục lục zip nằm cuối tệp
  let cuoi = buffer.length - 22;
  while (cuoi >= 0 && buffer.readUInt32LE(cuoi) !== 0x06054b50) cuoi--;
  if (cuoi < 0) throw saiFile('Tệp Excel bị hỏng.');
  const soMuc = buffer.readUInt16LE(cuoi + 10);
  let vt = buffer.readUInt32LE(cuoi + 16);
  let tong = 0;
  let coWorkbook = false;
  for (let i = 0; i < soMuc; i++) {
    if (vt + 46 > buffer.length || buffer.readUInt32LE(vt) !== 0x02014b50) throw saiFile('Tệp Excel bị hỏng.');
    tong += buffer.readUInt32LE(vt + 24);
    const dai = buffer.readUInt16LE(vt + 28);
    if (buffer.toString('utf8', vt + 46, vt + 46 + dai) === 'xl/workbook.xml') coWorkbook = true;
    vt += 46 + dai + buffer.readUInt16LE(vt + 30) + buffer.readUInt16LE(vt + 32);
  }
  if (!coWorkbook) throw saiFile('Tệp không phải Excel (.xlsx).');
  if (tong > TOI_DA_GIAI_NEN) throw new AppError(413, 'FILE_TOO_LARGE', 'Nội dung trong tệp quá lớn.');
}

// Giá trị một ô: Date giữ nguyên, còn lại thành số hoặc chuỗi
function giaTri(cell) {
  let v = cell.value;
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    if (v.richText) v = v.richText.map((t) => t.text).join('');
    else if ('result' in v) v = v.result;
    else if ('text' in v) v = v.text?.richText ? v.text.richText.map((t) => t.text).join('') : v.text;
    else v = '';
  }
  if (typeof v === 'string') return v.trim();
  return v ?? '';
}

function docSheet(wb, ten, cot, toiDaDong) {
  const ws = wb.getWorksheet(ten);
  if (!ws) throw saiFile(`Thiếu sheet "${ten}". Hãy dùng file biểu mẫu tải từ trang này.`);
  cot.forEach((t, i) => {
    if (boDau(giaTri(ws.getCell(1, i + 1))) !== boDau(t)) throw saiFile(`Sheet "${ten}" cột ${i + 1} phải là "${t}". Không đổi, thêm hay xóa cột.`);
  });
  const dong = [];
  ws.eachRow((row, so) => {
    if (so === 1) return;
    const o = cot.map((_, i) => giaTri(row.getCell(i + 1)));
    // Dòng chỉ có số thứ tự coi như trống
    if (o.slice(1).every((v) => v === '')) return;
    dong.push({ soDong: so, o });
    if (dong.length > toiDaDong) throw new AppError(400, 'BATCH_SIZE', `Sheet "${ten}" tối đa ${toiDaDong} dòng dữ liệu.`);
  });
  return dong;
}

const LOAI = { 'dat hang mo': 'Open_Call', 'mo ung tuyen': 'Open_Call', 'hop tac lab': 'Lab_Collaboration', 'tai tro': 'Sponsored' };
const DOI_TUONG = { student: 'Student', 'sinh vien': 'Student', 'ca nhan': 'Student', team: 'Team', nhom: 'Team', 'nhom sinh vien': 'Team', lab: 'Lab' };
const HINH_THUC = { onsite: 'Onsite', 'tai doanh nghiep': 'Onsite', at_uit: 'At_UIT', 'tai uit': 'At_UIT', remote: 'Remote', 'tu xa': 'Remote', hybrid: 'Hybrid', 'ket hop': 'Hybrid' };

const tach = (v) => String(v).split(/[,;\n]/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);

// Số tiền theo TRIỆU đồng; null = code không hiểu
export function docTien(v) {
  if (typeof v === 'number') return v >= 1_000_000 ? v / 1_000_000 : v;
  const m = /^([\d.,]+)\s*(triệu|tr|trieu|tỷ|tỉ|ty|đ|đồng|vnđ|vnd)?$/i.exec(String(v).trim());
  if (!m) return null;
  const coNhomNghin = /^\d{1,3}([.,]\d{3})+$/.test(m[1]);
  const so = Number(coNhomNghin ? m[1].replace(/[.,]/g, '') : m[1].replace(',', '.'));
  if (!Number.isFinite(so)) return null;
  const donVi = boDau(m[2]);
  if (donVi === 'ty' || donVi === 'ti') return so * 1000;
  if (donVi === 'trieu' || donVi === 'tr') return so;
  return so >= 1_000_000 ? so / 1_000_000 : so;
}

// Ngày dạng YYYY-MM-DD; null = code không hiểu
export function docNgay(v) {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString().slice(0, 10);
  // Dán ô ngày thật vào ô văn bản thì Excel lưu số thứ tự ngày (ví dụ 72716 = 31/01/2099); chỉ nhận từ năm 2000 đến 2100
  if (typeof v === 'number') {
    if (!Number.isInteger(v) || v < 36526 || v > 73415) return null;
    return new Date(Date.UTC(1899, 11, 30) + v * 86_400_000).toISOString().slice(0, 10);
  }
  const s = String(v).trim();
  const vn = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(s);
  if (vn) return `${vn[3]}-${vn[2].padStart(2, '0')}-${vn[1].padStart(2, '0')}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

const soHoacNguyen = (v) => (v === '' ? undefined : (Number.isFinite(Number(v)) ? Number(v) : v));

// Chữ nhiều dòng -> đoạn HTML an toàn, giữ nguyên lời của doanh nghiệp
function thanhHtml(chu) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return String(chu).split(/\r?\n/).map((d) => d.trim()).filter(Boolean).map((d) => `<p>${esc(d)}</p>`).join('');
}

// fields: [{ field_id, name }]. Trả [{ stt, soDong, data, loi: [], canhBao: [], mo: [{ truong, loai, chu }] }]
export async function docExcel(buffer, fields) {
  kiemTraTep(buffer);
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buffer); } catch { throw saiFile('Không đọc được tệp Excel.'); }
  const bai = docSheet(wb, 'Bài toán', COT, TOI_DA_BAI);
  const moc = docSheet(wb, 'Mốc', COT_MOC, TOI_DA_DONG_MOC);
  if (!bai.length) throw saiFile('Sheet "Bài toán" chưa có dòng nào.');

  const theoTen = new Map(fields.map((f) => [boDau(f.name), f.field_id]));
  const daCoStt = new Set();

  return bai.map(({ soDong, o }) => {
    const c = Object.fromEntries(COT.map((ten, i) => [ten, o[i]]));
    const loi = [];
    const canhBao = [];
    const mo = [];
    const stt = Number(c.STT);
    if (!Number.isInteger(stt) || stt <= 0) loi.push('Thiếu số thứ tự (cột STT).');
    else if (daCoStt.has(stt)) loi.push(`STT ${stt} bị trùng.`);
    daCoStt.add(stt);

    const data = {
      title: String(c['Tiêu đề']),
      requirement: thanhHtml(c['Mô tả chi tiết']),
      summary: String(c['Tóm tắt']),
      skills: tach(c['Kỹ năng']),
      teamSizeMin: soHoacNguyen(c['Quy mô nhóm tối thiểu']),
      teamSizeMax: soHoacNguyen(c['Quy mô nhóm tối đa']),
      trlLevel: c.TRL === '' ? null : soHoacNguyen(c.TRL),
      selectionCriteria: String(c['Tiêu chí chọn']),
      ndaRequired: ['co', 'yes', 'x'].includes(boDau(c.NDA)),
      durationWeeks: soHoacNguyen(c['Số tuần']),
      location: String(c['Địa điểm']),
    };

    data.problemType = LOAI[boDau(c['Loại hình hợp tác'])] ?? String(c['Loại hình hợp tác']);
    data.workMode = HINH_THUC[boDau(c['Hình thức làm việc'])] ?? String(c['Hình thức làm việc']);
    data.acceptedPartners = tach(c['Đối tượng nhận']).map((v) => DOI_TUONG[boDau(v)] ?? v);
    data.deliverables = tach(c['Sản phẩm bàn giao']).map((v) => DELIVERABLES.find((d) => boDau(d) === boDau(v)) ?? v);

    const linhVuc = String(c['Lĩnh vực']);
    data.fieldId = theoTen.get(boDau(linhVuc));
    if (!data.fieldId && linhVuc) mo.push({ truong: 'fieldId', loai: 'linh_vuc', chu: linhVuc });

    // Hai ô tiền cùng trống = thỏa thuận sau
    const [tu, den] = [c['Kinh phí từ (triệu VNĐ)'], c['Kinh phí đến (triệu VNĐ)']];
    data.budgetNegotiable = tu === '' && den === '';
    if (!data.budgetNegotiable) {
      for (const [truong, v] of [['budgetMin', tu], ['budgetMax', den]]) {
        if (v === '') continue;
        const so = docTien(v);
        if (so === null) mo.push({ truong, loai: 'tien', chu: String(v) });
        else {
          data[truong] = Math.round(so);
          if (Math.round(so) !== so || (typeof v === 'number' ? v !== so : String(so) !== String(v).trim())) {
            canhBao.push(`Kinh phí "${v}" hiểu là ${Math.round(so)} triệu.`);
          }
        }
      }
    }

    for (const [truong, ten] of [['deadline', 'Hạn nhận đề xuất'], ['startDate', 'Ngày bắt đầu']]) {
      const v = c[ten];
      if (v === '') continue;
      const ngay = docNgay(v);
      if (ngay) data[truong] = ngay;
      else mo.push({ truong, loai: 'ngay', chu: String(v) });
    }

    data.milestones = moc.filter((m) => Number(m.o[0]) === stt)
      .map((m) => ({ name: String(m.o[1]), week: soHoacNguyen(m.o[2]), percent: soHoacNguyen(m.o[3]) }));

    return { stt: Number.isInteger(stt) ? stt : null, soDong, data, loi, canhBao, mo };
  });
}
