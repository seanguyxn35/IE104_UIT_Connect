// Unit: tính điều kiện ứng tuyển học bổng (SV-10): năm học, GPA, ĐRL, khoa. Không cần CSDL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tinhNamHoc, danhGiaDieuKien, soNgayCon, tomTatChuongTrinh } from '../../src/sv/10-hoc-bong-tai-tro/hoc-bong.service.js';

const KHOA_KHMT = [{ faculty_id: 1, faculty: { name: 'Khoa Khoa học Máy tính' } }];
const sv = { gpa: 8.2, trainingScore: 85, enrollmentYear: 2023, facultyId: 1 };
const ct = (o = {}) => ({ min_gpa: null, min_training_score: null, min_study_year: null, max_study_year: null, scholarship_eligible_faculty: [], ...o });

test('năm học: năm học mới bắt đầu tháng 9', () => {
  assert.equal(tinhNamHoc(2023, '2026-12-15'), 4);
  assert.equal(tinhNamHoc(2023, '2026-08-31'), 3);
  assert.equal(tinhNamHoc(2023, '2026-09-01'), 4);
  assert.equal(tinhNamHoc(2030, '2026-12-15'), 1); // không âm
  assert.equal(tinhNamHoc(null), null);
});

test('đủ điều kiện khi chương trình không đặt yêu cầu', () => {
  assert.deepEqual(danhGiaDieuKien(ct(), sv, '2026-12-15'), { eligible: true, reasons: [] });
});

test('GPA: bằng ngưỡng thì đạt, thấp hơn thì lý do nêu ngưỡng (không nêu GPA của SV)', () => {
  assert.equal(danhGiaDieuKien(ct({ min_gpa: 8.2 }), sv).eligible, true);
  const r = danhGiaDieuKien(ct({ min_gpa: '8.50' }), sv);
  assert.equal(r.eligible, false);
  assert.deepEqual(r.reasons, ['GPA tối thiểu 8.5']);
  assert.ok(!JSON.stringify(r).includes('8.2'));
});

test('thiếu GPA / ĐRL / năm nhập học trong hồ sơ thì không đủ điều kiện', () => {
  assert.equal(danhGiaDieuKien(ct({ min_gpa: 7 }), { ...sv, gpa: null }).eligible, false);
  assert.equal(danhGiaDieuKien(ct({ min_training_score: 80 }), { ...sv, trainingScore: null }).eligible, false);
  assert.equal(danhGiaDieuKien(ct({ min_study_year: 3 }), { ...sv, enrollmentYear: null }).eligible, false);
});

test('điểm rèn luyện và năm học', () => {
  assert.equal(danhGiaDieuKien(ct({ min_training_score: 90 }), sv).eligible, false);
  assert.equal(danhGiaDieuKien(ct({ min_study_year: 3, max_study_year: 4 }), sv, '2026-12-15').eligible, true);
  const r = danhGiaDieuKien(ct({ min_study_year: 2, max_study_year: 3 }), sv, '2026-12-15');
  assert.deepEqual(r.reasons, ['Dành cho sinh viên năm 2–3']);
});

test('khoa: chỉ khoa trong danh sách; danh sách rỗng là mọi khoa', () => {
  assert.equal(danhGiaDieuKien(ct({ scholarship_eligible_faculty: KHOA_KHMT }), sv).eligible, true);
  assert.equal(danhGiaDieuKien(ct({ scholarship_eligible_faculty: KHOA_KHMT }), { ...sv, facultyId: 2 }).eligible, false);
});

test('nhiều lý do cùng lúc', () => {
  const r = danhGiaDieuKien(ct({ min_gpa: 9, min_training_score: 95 }), sv);
  assert.equal(r.reasons.length, 2);
});

test('soNgayCon và tóm tắt chương trình công khai (không có dữ liệu cá nhân)', () => {
  assert.equal(soNgayCon('2026-12-25', '2026-12-15'), 10);
  assert.equal(soNgayCon('2026-12-14', '2026-12-15'), -1);
  const t = tomTatChuongTrinh({
    program_code: 'X-1', program_type: 'Scholarship', provider_type: 'Business', provider_name: 'A',
    business_profile: { company_name: 'FPT Software AIC', industry: 'AI', logo_url: '/assets/img/img-08.jpg' },
    title: 'T', description: 'D', amount: '30000000', amount_unit: 'Per_Slot', slots: 3, benefits: '+ A; + B',
    min_gpa: '7.50', deadline: '2026-12-25', is_featured: false, field: { name: 'AI' }, scholarship_eligible_faculty: [],
  }, '2026-12-15');
  assert.equal(t.provider.name, 'FPT Software AIC');
  assert.deepEqual(t.benefits, ['A', 'B']);
  assert.equal(t.requirements.minGpa, 7.5);
  assert.equal(t.daysLeft, 10);
});
