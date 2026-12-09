// Integration: POST /api/lab-applications (SV-07 ứng tuyển đề tài Lab) qua máy chủ thật + CSDL test.
// Mỗi test tự tạo đề tài riêng (ID 9041–9049) và dọn sau khi chạy, nên chạy riêng lẻ hay đổi thứ tự đều được.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { batMayChu, goi, dangNhap, supabase, ok, SV_A, SV_B } from '../helpers.js';

const IDS = [9041, 9042, 9043, 9044, 9045];
let may;
let sv;

async function don() {
  ok(await supabase.from('lab_application').delete().in('topic_id', IDS));
  ok(await supabase.from('lab_topic').delete().in('topic_id', IDS));
}
async function taoDeTai(topic_id, extra = {}) {
  ok(await supabase.from('lab_topic').insert({ topic_id, lecturer_id: 9201, topic_type: 'Student_Research', title: `[TEST] Đề tài ${topic_id}`, slots: 2, status: 'Open', ...extra }));
}
const soDon = async (topicId, studentId) =>
  ok(await supabase.from('lab_application').select('status').eq('topic_id', topicId).eq('student_id', studentId));
const ungTuyen = (topicId) => goi(may.base, 'POST', '/api/lab-applications', { body: { topicId }, cookie: sv });

before(async () => { may = await batMayChu(3902); sv = await dangNhap(may.base, SV_A.email); });
beforeEach(don);
after(async () => { await don(); may?.tat(); });

test('TC-16 R1 luồng đúng: còn chỗ, chưa ứng tuyển → 201 Pending, CSDL có đúng 1 đơn', async () => {
  await taoDeTai(9041);
  const r = await ungTuyen(9041);
  assert.equal(r.status, 201);
  assert.deepEqual([r.data.topicId, r.data.studentId, r.data.status], [9041, SV_A.id, 'Pending']);
  assert.deepEqual(await soDon(9041, SV_A.id), [{ status: 'Pending' }]);
});

test('TC-17 R2: ứng tuyển lần hai → 409 ALREADY_APPLIED, CSDL vẫn chỉ 1 đơn', async () => {
  await taoDeTai(9042);
  assert.equal((await ungTuyen(9042)).status, 201);
  const r = await ungTuyen(9042);
  assert.deepEqual([r.status, r.data.code], [409, 'ALREADY_APPLIED']);
  assert.equal((await soDon(9042, SV_A.id)).length, 1);
});

test('TC-18 R3 giá trị biên: Accepted = slots → 409 TOPIC_FULL, không ghi; Accepted = slots − 1 → 201', async () => {
  await taoDeTai(9043, { slots: 1 });
  await taoDeTai(9044, { slots: 2 });
  ok(await supabase.from('lab_application').insert([
    { topic_id: 9043, student_id: SV_B.id, status: 'Accepted' },
    { topic_id: 9044, student_id: SV_B.id, status: 'Accepted' },
  ]));
  const day = await ungTuyen(9043);
  assert.deepEqual([day.status, day.data.code], [409, 'TOPIC_FULL']);
  assert.equal((await soDon(9043, SV_A.id)).length, 0);
  assert.equal((await ungTuyen(9044)).status, 201);
});

test('TC-19 đoán lỗi: đề tài đã đóng (Closed) không được nhận đơn mới', async () => {
  await taoDeTai(9045, { status: 'Closed' });
  const r = await ungTuyen(9045);
  assert.deepEqual([r.status, r.data.code], [409, 'TOPIC_CLOSED'], `máy chủ trả ${r.status} ${JSON.stringify(r.data)}`);
  assert.equal((await soDon(9045, SV_A.id)).length, 0);
});

test('TC-20 đầu vào sai: topicId 0 / chữ / thiếu → 400; đề tài không tồn tại → 404', async () => {
  for (const topicId of [0, 'abc', undefined]) {
    const r = await ungTuyen(topicId);
    assert.deepEqual([r.status, r.data.code], [400, 'INVALID_INPUT'], `topicId=${topicId}`);
  }
  const r = await ungTuyen(9049);
  assert.deepEqual([r.status, r.data.code], [404, 'TOPIC_NOT_FOUND']);
});
