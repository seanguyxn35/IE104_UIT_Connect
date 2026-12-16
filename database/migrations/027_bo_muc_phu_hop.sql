/* Bỏ "mức phù hợp" của proposal R&D (chốt 15/12/2026).
   Chạy SAU 004 trên Supabase → SQL Editor. Chạy lại nhiều lần vẫn an toàn.

   Con số này chỉ là ước tính theo số kỹ năng trùng, không có cơ sở xác thực, nên bỏ khỏi cả SV lẫn DN.
   Xóa cột connection_request.fit_score (004) và ràng buộc ck_connection_request_fit.
   Deploy code mới (backend không còn đọc / ghi fit_score) rồi hãy chạy migration này,
   hoặc chạy trước đều được vì code mới không nhắc tới cột.
*/

BEGIN;

ALTER TABLE connection_request DROP CONSTRAINT IF EXISTS ck_connection_request_fit;
ALTER TABLE connection_request DROP COLUMN IF EXISTS fit_score;

COMMIT;

-- Kiểm tra nhanh (kết quả mong đợi: không có dòng nào)
-- SELECT column_name FROM information_schema.columns WHERE table_name = 'connection_request' AND column_name = 'fit_score';
