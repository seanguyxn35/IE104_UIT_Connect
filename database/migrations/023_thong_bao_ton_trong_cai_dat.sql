/* Migration 023: Thông báo của Admin tôn trọng công tắc "Cài đặt tài khoản → Thông báo" (notification_setting).
   Chạy MỘT lần trong Supabase → SQL Editor (sau 021 và 022). Chạy lại nhiều lần vẫn an toàn.

   - gui_thong_bao: chỉ tạo thông báo khi người nhận không tắt loại đó (chưa có dòng cài đặt = bật).
   - Ba hàm duyệt của Admin (bài toán, doanh nghiệp, học bổng) gọi gui_thong_bao thay vì ghi thẳng bảng notification. */

BEGIN;

CREATE OR REPLACE FUNCTION gui_thong_bao(p_account_id INT, p_category TEXT, p_title TEXT, p_content TEXT, p_link TEXT)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM notification_setting WHERE account_id = p_account_id AND category = p_category AND NOT is_enabled) THEN RETURN; END IF;
    INSERT INTO notification (account_id, category, title, content, link_url) VALUES (p_account_id, p_category, p_title, p_content, p_link);
END;
$$;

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
    PERFORM gui_thong_bao(v_row.business_id, 'Review',
            CASE p_decision WHEN 'Approved' THEN 'Bài toán đã được duyệt' ELSE 'Bài toán bị từ chối' END,
            left(v_row.title, 150) || CASE WHEN p_decision = 'Rejected' THEN ' — Lý do: ' || left(coalesce(p_reason, ''), 700)
                                           ELSE ' đã được đăng công khai cho sinh viên.' END,
            '../dn/04_bai-toan-rd.html');
    RETURN jsonb_build_object('status', v_new);
END;
$$;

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
    PERFORM gui_thong_bao(p_business_id, 'Review',
            CASE p_decision WHEN 'Approved' THEN 'Hồ sơ doanh nghiệp đã được xác minh' ELSE 'Hồ sơ doanh nghiệp bị từ chối' END,
            CASE p_decision WHEN 'Approved' THEN 'Doanh nghiệp của bạn đã được cấp dấu xác minh; có thể dùng Trợ lý AI và nhập hàng loạt.'
                            ELSE 'Lý do: ' || left(coalesce(p_reason, ''), 700) || ' Bạn có thể bổ sung giấy phép và gửi lại.' END,
            '../dn/03_ho-so-giay-to-xac-minh.html');
    RETURN jsonb_build_object('status', v_new);
END;
$$;

CREATE OR REPLACE FUNCTION admin_duyet_hoc_bong(p_admin_id INT, p_program_id INT, p_decision TEXT, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_row scholarship_program%ROWTYPE;
    v_new TEXT;
BEGIN
    IF p_decision NOT IN ('Approved', 'Rejected') THEN RETURN jsonb_build_object('error', 'INVALID_DECISION'); END IF;
    IF NOT EXISTS (SELECT 1 FROM admin_profile WHERE admin_id = p_admin_id) THEN RETURN jsonb_build_object('error', 'ADMIN_NOT_FOUND'); END IF;
    SELECT * INTO v_row FROM scholarship_program WHERE program_id = p_program_id FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('error', 'NOT_FOUND'); END IF;
    IF v_row.status <> 'Pending_Approval' THEN RETURN jsonb_build_object('error', 'INVALID_STATE', 'status', v_row.status); END IF;

    v_new := CASE p_decision WHEN 'Approved' THEN 'Open' ELSE 'Rejected' END;
    UPDATE scholarship_program SET status = v_new, reviewed_at = now() WHERE program_id = p_program_id;
    INSERT INTO moderation_log (admin_id, target_table, target_id, action_taken, reason)
    VALUES (p_admin_id, 'scholarship_program', p_program_id, p_decision, p_reason);
    IF v_row.provider_business_id IS NOT NULL THEN
        PERFORM gui_thong_bao(v_row.provider_business_id, 'Review',
                CASE p_decision WHEN 'Approved' THEN 'Chương trình học bổng đã được duyệt' ELSE 'Chương trình học bổng bị từ chối' END,
                left(v_row.title, 150) || CASE WHEN p_decision = 'Rejected' THEN ' — Lý do: ' || left(coalesce(p_reason, ''), 700)
                                               ELSE ' đã được đăng công khai cho sinh viên.' END,
                '../dn/10_hoc-bong-tai-tro.html');
    END IF;
    RETURN jsonb_build_object('status', v_new);
END;
$$;

REVOKE ALL ON FUNCTION gui_thong_bao(INT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION gui_thong_bao(INT, TEXT, TEXT, TEXT, TEXT) TO service_role;

COMMIT;
