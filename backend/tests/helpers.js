// Dùng chung cho test integration / E2E: bật máy chủ thật (CSDL test, AUTH_MODE=session), đăng nhập, gọi API.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { supabase } from '../src/db.js';

export { supabase };
export const MK = 'MatKhau@123'; // mật khẩu chung của tài khoản thử (seed_auth.sql)
export const SV_A = { id: 9101, email: '23529101@gm.uit.edu.vn' };
export const SV_B = { id: 9102, email: '23529102@gm.uit.edu.vn' };

const BACKEND = fileURLToPath(new URL('..', import.meta.url));

// Mỗi file test bật máy chủ riêng ở cổng riêng, nên chạy riêng lẻ từng file vẫn được.
export async function batMayChu(port) {
  if (process.env.SUPABASE_URL?.includes('rhqoitsmiuijefglhdoy')) throw new Error('Không chạy test trên CSDL dùng chung.');
  const proc = spawn(process.execPath, ['src/server.js'], {
    cwd: BACKEND,
    env: { ...process.env, PORT: String(port), AUTH_MODE: 'session', DANG_NHAP_CHO_MS: '1500' }, // chờ 1,5 s thay vì 30 s sau khi nhập sai
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((resolve, reject) => {
    proc.stdout.on('data', (d) => { if (String(d).includes('UIT Connect:')) resolve(); });
    proc.on('exit', (code) => reject(new Error(`Máy chủ thoát sớm (mã ${code})`)));
  });
  const base = `http://localhost:${port}`;
  return { base, tat: () => proc.kill() };
}

export async function goi(base, method, url, { body, cookie } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, headers: res.headers, data: await res.json().catch(() => null) };
}

export async function dangNhap(base, email, password = MK, portal = 'uit') {
  const r = await goi(base, 'POST', '/api/auth/login', { body: { email, password, portal } });
  if (r.status !== 200) throw new Error(`Đăng nhập ${email} thất bại: ${r.status} ${JSON.stringify(r.data)}`);
  return r.headers.get('set-cookie').split(';')[0];
}

export function ok({ data, error }) {
  if (error) throw error;
  return data;
}
