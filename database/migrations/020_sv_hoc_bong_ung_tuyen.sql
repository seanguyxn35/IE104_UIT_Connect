-- Migration 020: SV ứng tuyển học bổng & tài trợ (SV-10) kèm CV.
-- Chạy MỘT lần trong Supabase → SQL Editor (sau 001). Chạy lại được (IF NOT EXISTS / DROP IF EXISTS).
--
-- cv_snapshot: bản chụp CV tại thời điểm nộp. DN xem đúng bản đã nộp, SV sửa hồ sơ về sau không làm đổi đơn.
--              Chỉ gồm phần SV đang công khai trên CV; GPA / ĐRL chỉ có khi SV tích đồng ý (share_scores).
-- share_scores: SV đồng ý gửi GPA và điểm rèn luyện cho nhà tài trợ trên đúng đơn này.

ALTER TABLE scholarship_application ADD COLUMN IF NOT EXISTS cv_snapshot JSONB NULL;
ALTER TABLE scholarship_application ADD COLUMN IF NOT EXISTS share_scores BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE scholarship_application DROP CONSTRAINT IF EXISTS ck_scholarship_application_message;
ALTER TABLE scholarship_application ADD CONSTRAINT ck_scholarship_application_message
    CHECK (message IS NULL OR char_length(message) <= 500);

-- Tra "đơn của tôi" và "đơn của chương trình"
CREATE INDEX IF NOT EXISTS ix_scholarship_application_student ON scholarship_application (student_id);
CREATE INDEX IF NOT EXISTS ix_scholarship_program_status ON scholarship_program (status, deadline);
