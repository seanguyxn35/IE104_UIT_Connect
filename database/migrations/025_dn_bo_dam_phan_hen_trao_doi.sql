/* Bỏ "phòng đàm phán" và "hẹn trao đổi" (chốt 15/12/2026).
   Chạy SAU 004, 005, 006 trên Supabase → SQL Editor. Chạy lại nhiều lần vẫn an toàn.

   Luồng mới: DN chấp nhận proposal → connection_request.status = 'In_Discussion' (nhãn "Đã chấp nhận");
   hai bên liên hệ, thỏa thuận NDA / IP và ký hợp đồng NGOÀI hệ thống. Hệ thống không lưu lịch hẹn,
   bước xác nhận, tin nhắn hay văn bản đàm phán.

   1. Chuyển proposal 'Scheduled' (đã hẹn) về 'Submitted' (chờ phản hồi) vì không còn trạng thái "đã hẹn".
   2. Xóa tệp đính kèm owner_type = 'Negotiation' (chỉ xóa dòng CSDL; tệp nằm ở thư mục "negotiations/"
      của bucket "rd-files": xóa tay trong Supabase → Storage nếu muốn dọn).
   3. Xóa bảng connection_step, connection_message (005) và connection_meeting (004).
   4. Xóa cột của 005 trên connection_request: room_opened_at, business_last_read_at, proposed_budget,
      contract_code, contracted_at (kèm chỉ mục ux_connection_request_contract_code, ràng buộc ngân sách).
   5. Thu hẹp CHECK: connection_request.status bỏ 'Scheduled'; rd_attachment.owner_type bỏ 'Negotiation'.
      Giữ 'Contracted' / 'Completed' (CHECK vẫn đòi cả hai bên đã chốt), hiện chưa có đường chuyển nào.
   Cột connection_request.student_id, title, cover_letter, tags, trl_label, fit_score, decline_reason, read_at
   (004) vẫn dùng. schema.postgres.sql chưa gộp 004–006 nên không cần sửa.
*/

BEGIN;

-- 1. Proposal đã hẹn → chờ phản hồi
UPDATE connection_request SET status = 'Submitted' WHERE status = 'Scheduled';

-- 2. Tệp của phòng đàm phán
DELETE FROM rd_attachment WHERE owner_type = 'Negotiation';

-- 3. Bảng không còn dùng (xóa bảng con trước; IF EXISTS để chạy lại được)
DROP TABLE IF EXISTS connection_step;
DROP TABLE IF EXISTS connection_message;
DROP TABLE IF EXISTS connection_meeting;

-- 4. Cột của phòng đàm phán
DROP INDEX IF EXISTS ux_connection_request_contract_code;
ALTER TABLE connection_request DROP CONSTRAINT IF EXISTS ck_connection_request_budget;
ALTER TABLE connection_request
    DROP COLUMN IF EXISTS room_opened_at,
    DROP COLUMN IF EXISTS business_last_read_at,
    DROP COLUMN IF EXISTS proposed_budget,
    DROP COLUMN IF EXISTS contract_code,
    DROP COLUMN IF EXISTS contracted_at;

-- 5. CHECK
ALTER TABLE connection_request DROP CONSTRAINT IF EXISTS ck_connection_request_status;
ALTER TABLE connection_request ADD CONSTRAINT ck_connection_request_status
    CHECK (status IN ('Submitted','In_Discussion','Contracted','Completed','Declined','Cancelled'));

ALTER TABLE rd_attachment DROP CONSTRAINT IF EXISTS ck_rd_attachment_owner;
ALTER TABLE rd_attachment ADD CONSTRAINT ck_rd_attachment_owner
    CHECK (owner_type IN ('Problem','Request'));

COMMIT;

-- Kiểm tra nhanh (kết quả mong đợi: không còn dòng nào)
-- SELECT table_name FROM information_schema.tables
--  WHERE table_name IN ('connection_step','connection_message','connection_meeting');
-- SELECT column_name FROM information_schema.columns WHERE table_name = 'connection_request'
--  AND column_name IN ('room_opened_at','business_last_read_at','proposed_budget','contract_code','contracted_at');
