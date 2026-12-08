// Integration: yêu cầu cố vấn SV-08 (/api/advisor-requests) qua máy chủ thật + CSDL test + Storage.
// Mỗi test bắt đầu từ trạng thái sạch: xóa mọi yêu cầu cố vấn (và tệp) của SV A.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { batMayChu, goi, dangNhap, supabase, ok, SV_A } from '../helpers.js';

const GV_NHAN = [9704, 9705, 9707, 9708]; // seed_advisors.sql: đang nhận hướng dẫn, còn suất
const PDF = Buffer.from('%PDF-1.4\n% tệp thử\n%%EOF\n');
let may;
let sv;

async function don() {
  const yc = ok(await supabase.from('advisor_request').select('request_id').eq('student_id', SV_A.id));
  if (!yc.length) return;
  const tep = ok(await supabase.from('advisor_request_file').select('file_url').in('request_id', yc.map((y) => y.request_id)));
  if (tep.length) await supabase.storage.from('advisor-files').remove(tep.map((t) => t.file_url));
  ok(await supabase.from('advisor_request').delete().eq('student_id', SV_A.id));
}
const gui = (lecturerId) => goi(may.base, 'POST', '/api/advisor-requests', {
  cookie: sv,
  body: { lecturerId, type: 'Individual', title: 'Phát hiện khuyết tật bề mặt', coverLetter: 'Em xin thầy/cô hướng dẫn đề tài nghiên cứu này.' },
});
async function taiTep(requestId, body, type = 'application/pdf') {
  const res = await fetch(`${may.base}/api/advisor-requests/${requestId}/files`, {
    method: 'PUT', headers: { Cookie: sv, 'Content-Type': type, 'X-File-Name': 'de-cuong.pdf' }, body,
  });
  return { status: res.status, data: await res.json().catch(() => null) };
}

before(async () => { may = await batMayChu(3903); sv = await dangNhap(may.base, SV_A.email); });
beforeEach(don);
after(async () => { await don(); may?.tat(); });

test('TC-21 luồng đúng: gửi yêu cầu cá nhân → 201, CSDL Pending; rút → Cancelled', async () => {
  const r = await gui(GV_NHAN[0]);
  assert.equal(r.status, 201);
  const [row] = ok(await supabase.from('advisor_request').select('request_id, status, lecturer_id').eq('student_id', SV_A.id));
  assert.deepEqual([row.status, row.lecturer_id], ['Pending', GV_NHAN[0]]);

  const rut = await goi(may.base, 'POST', `/api/advisor-requests/${row.request_id}/withdraw`, { cookie: sv });
  assert.equal(rut.status, 200);
  const [sau] = ok(await supabase.from('advisor_request').select('status').eq('request_id', row.request_id));
  assert.equal(sau.status, 'Cancelled');
});

test('TC-22 gửi trùng cùng GV khi yêu cầu trước còn chờ → 409 ALREADY_REQUESTED, không tạo thêm', async () => {
  assert.equal((await gui(GV_NHAN[0])).status, 201);
  const r = await gui(GV_NHAN[0]);
  assert.deepEqual([r.status, r.data.code], [409, 'ALREADY_REQUESTED']);
  assert.equal(ok(await supabase.from('advisor_request').select('request_id').eq('student_id', SV_A.id)).length, 1);
});

test('TC-23 giá trị biên: yêu cầu chờ thứ 3 được nhận, thứ 4 → 409 REQUEST_LIMIT', async () => {
  for (const gv of GV_NHAN.slice(0, 3)) assert.equal((await gui(gv)).status, 201, `GV ${gv}`);
  const r = await gui(GV_NHAN[3]);
  assert.deepEqual([r.status, r.data.code], [409, 'REQUEST_LIMIT']);
});

test('TC-24 tệp đính kèm: tệp thứ 3 nhận, thứ 4 → 409 FILE_LIMIT; không phải PDF → 415; quá 25 MB → 413', async () => {
  assert.equal((await gui(GV_NHAN[0])).status, 201);
  const [{ request_id: id }] = ok(await supabase.from('advisor_request').select('request_id').eq('student_id', SV_A.id));
  for (let i = 1; i <= 3; i++) assert.equal((await taiTep(id, PDF)).status, 201, `tệp ${i}`);
  const thu4 = await taiTep(id, PDF);
  assert.deepEqual([thu4.status, thu4.data.code], [409, 'FILE_LIMIT']);
  assert.equal(ok(await supabase.from('advisor_request_file').select('file_id').eq('request_id', id)).length, 3);

  assert.equal((await taiTep(id, Buffer.from('MZ không phải pdf'))).status, 415);
  assert.equal((await taiTep(id, Buffer.alloc(25 * 1024 * 1024 + 1, 0x25))).status, 413);
});
