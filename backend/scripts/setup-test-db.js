// Dựng lại CSDL kiểm thử từ đầu: XÓA schema public rồi chạy lược đồ + migration + dữ liệu mẫu.
// Chỉ chạy trên project test (backend/.env.test), KHÔNG BAO GIỜ trên CSDL dùng chung của nhóm.
// Chạy: cd backend && npm run test:db-setup
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const PROD_REF = 'rhqoitsmiuijefglhdoy'; // project uit-connect dùng chung
const DB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../database');

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Thiếu DATABASE_URL trong backend/.env.test');
const ref = new URL(process.env.SUPABASE_URL).hostname.split('.')[0];
if (url.includes(PROD_REF) || process.env.SUPABASE_URL.includes(PROD_REF)) throw new Error('Đây là CSDL dùng chung, dừng lại.');
if (!ref || !url.includes(ref)) throw new Error('DATABASE_URL và SUPABASE_URL không cùng một project, dừng lại.');

const files = [
  'schema.postgres.sql',
  ...fs.readdirSync(path.join(DB, 'migrations')).sort().map((f) => `migrations/${f}`),
  // thứ tự nạp theo database/README.md
  'seed.sql', 'seed_dn.sql', 'seed_sv_rd.sql', 'seed_auth.sql', 'seed_advisors.sql', 'seed_lab_topics.sql', 'seed_scholarship.sql',
];

const RESET = `
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;`;

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query(RESET);
  console.log('Đã xóa schema public');
  for (const f of files) {
    try {
      await client.query(fs.readFileSync(path.join(DB, f), 'utf8'));
      console.log(`  OK  ${f}`);
    } catch (err) {
      throw new Error(`${f}: ${err.message}`);
    }
  }
  await client.query(`GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
    GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
    NOTIFY pgrst, 'reload schema';`);
  console.log('Xong: CSDL test đã sẵn sàng.');
} finally {
  await client.end();
}
