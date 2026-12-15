/* Migration 021: Admin duyệt bài toán R&D và hồ sơ doanh nghiệp; DN tự quản hồ sơ + giấy phép ĐKKD.
   Chạy MỘT lần trong Supabase → SQL Editor (sau 016 và seed_auth.sql). Chạy lại nhiều lần vẫn an toàn.

   - business_profile.verification_submitted_at: lúc DN nộp giấy phép (đưa hồ sơ vào hàng chờ Admin).
   - business_profile.reviewed_at: lúc Admin quyết định gần nhất. business_problem.reviewed_at: tương tự cho bài toán.
   - Hai hàm admin_duyet_*: khóa dòng (FOR UPDATE) → đổi trạng thái → ghi moderation_log → báo cho DN, trong MỘT giao dịch,
     nên hai Admin bấm cùng lúc chỉ có một người thành công, và không có quyết định nào thiếu nhật ký.
   - Giấy phép nằm ở bucket riêng tư "evidence", thư mục business-<id>/ (cột license_file_url giữ đường dẫn trong bucket). */

BEGIN;

ALTER TABLE business_profile ADD COLUMN IF NOT EXISTS verification_submitted_at TIMESTAMPTZ NULL;
ALTER TABLE business_profile ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ NULL;
ALTER TABLE business_problem ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS ix_business_profile_status ON business_profile (verified_status);
CREATE INDEX IF NOT EXISTS ix_business_problem_status_created ON business_problem (status, created_at);

-- Duyệt bài toán R&D. p_decision: 'Approved' | 'Rejected'. Trả { "error": mã } hoặc { "status" }.
CREATE OR REPLACE FUNCTION admin_duyet_bai_toan(p_admin_id INT, p_problem_id INT, p_decision TEXT, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_row business_problem%ROWTYPE;
    v_new TEXT;
BEGIN
    IF p_decision NOT IN ('Approved', 'Rejected') THEN RETURN jsonb_build_object('error', 'INVALID_DECISION'); END IF;
    IF NOT EXISTS (SELECT 1 FROM admin_profile WHERE admin_id = p_admin_id) THEN RETURN jsonb_build_object('error', 'ADMIN_NOT_FOUND'); END IF;
    SELECT * INTO v_row FROM business_problem WHERE problem_id = p_problem_id FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('error', 'NOT_FOUND'); END IF;
    IF v_row.status <> 'Pending_Approval' THEN RETURN jsonb_build_object('error', 'INVALID_STATE', 'status', v_row.status); END IF;

    v_new := CASE p_decision WHEN 'Approved' THEN 'Open' ELSE 'Rejected' END;
    UPDATE business_problem SET status = v_new, reviewed_at = now(),
           approved_at = CASE WHEN p_decision = 'Approved' THEN now() ELSE approved_at END
     WHERE problem_id = p_problem_id;
    INSERT INTO moderation_log (admin_id, target_table, target_id, action_taken, reason)
    VALUES (p_admin_id, 'business_problem', p_problem_id, p_decision, p_reason);
    INSERT INTO notification (account_id, category, title, content, link_url)
    VALUES (v_row.business_id, 'Review',
            CASE p_decision WHEN 'Approved' THEN 'Bài toán đã được duyệt' ELSE 'Bài toán bị từ chối' END,
            left(v_row.title, 150) || CASE WHEN p_decision = 'Rejected' THEN ' — Lý do: ' || left(coalesce(p_reason, ''), 700)
                                           ELSE ' đã được đăng công khai cho sinh viên.' END,
            '../dn/04_bai-toan-rd.html');
    RETURN jsonb_build_object('status', v_new);
END;
$$;

-- Duyệt hồ sơ doanh nghiệp (chỉ hồ sơ đang Pending). Duyệt (Approved → Verified) cần đã có giấy phép ĐKKD.
CREATE OR REPLACE FUNCTION admin_duyet_doanh_nghiep(p_admin_id INT, p_business_id INT, p_decision TEXT, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_row business_profile%ROWTYPE;
    v_new TEXT;
BEGIN
    IF p_decision NOT IN ('Approved', 'Rejected') THEN RETURN jsonb_build_object('error', 'INVALID_DECISION'); END IF;
    IF NOT EXISTS (SELECT 1 FROM admin_profile WHERE admin_id = p_admin_id) THEN RETURN jsonb_build_object('error', 'ADMIN_NOT_FOUND'); END IF;
    SELECT * INTO v_row FROM business_profile WHERE business_id = p_business_id FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('error', 'NOT_FOUND'); END IF;
    IF v_row.verified_status <> 'Pending' THEN RETURN jsonb_build_object('error', 'INVALID_STATE', 'status', v_row.verified_status); END IF;
    IF p_decision = 'Approved' AND v_row.license_file_url IS NULL THEN RETURN jsonb_build_object('error', 'NO_LICENSE'); END IF;

    v_new := CASE p_decision WHEN 'Approved' THEN 'Verified' ELSE 'Rejected' END;
    UPDATE business_profile SET verified_status = v_new, reviewed_at = now() WHERE business_id = p_business_id;
    INSERT INTO moderation_log (admin_id, target_table, target_id, action_taken, reason)
    VALUES (p_admin_id, 'business_profile', p_business_id, p_decision, p_reason);
    INSERT INTO notification (account_id, category, title, content, link_url)
    VALUES (p_business_id, 'Review',
            CASE p_decision WHEN 'Approved' THEN 'Hồ sơ doanh nghiệp đã được xác minh' ELSE 'Hồ sơ doanh nghiệp bị từ chối' END,
            CASE p_decision WHEN 'Approved' THEN 'Doanh nghiệp của bạn đã được cấp dấu xác minh; có thể dùng Trợ lý AI và nhập hàng loạt.'
                            ELSE 'Lý do: ' || left(coalesce(p_reason, ''), 700) || ' Bạn có thể bổ sung giấy phép và gửi lại.' END,
            '../dn/03_ho-so-giay-to-xac-minh.html');
    RETURN jsonb_build_object('status', v_new);
END;
$$;

REVOKE ALL ON FUNCTION admin_duyet_bai_toan(INT, INT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION admin_duyet_doanh_nghiep(INT, INT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_duyet_bai_toan(INT, INT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION admin_duyet_doanh_nghiep(INT, INT, TEXT, TEXT) TO service_role;

COMMIT;
