/* Migration 022: Admin duyệt chương trình học bổng & tài trợ (giống duyệt bài toán R&D). Chạy MỘT lần trong Supabase → SQL Editor (sau 020, 021).
   Chạy lại nhiều lần vẫn an toàn.

   - scholarship_program.status thêm 'Pending_Approval' (chờ Admin duyệt) và 'Rejected' (bị từ chối).
   - scholarship_program.reviewed_at: lúc Admin quyết định gần nhất.
   - admin_duyet_hoc_bong: khóa dòng (FOR UPDATE) → Pending_Approval → Open | Rejected → ghi moderation_log (target_table = 'scholarship_program')
     → báo cho DN, trong MỘT giao dịch. Hai Admin bấm cùng lúc chỉ một người thành công. */

BEGIN;

ALTER TABLE scholarship_program DROP CONSTRAINT IF EXISTS ck_scholarship_program_status;
ALTER TABLE scholarship_program ADD CONSTRAINT ck_scholarship_program_status
    CHECK (status IN ('Draft','Pending_Approval','Open','Rejected','Closed'));
ALTER TABLE scholarship_program ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ NULL;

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
        INSERT INTO notification (account_id, category, title, content, link_url)
        VALUES (v_row.provider_business_id, 'Review',
                CASE p_decision WHEN 'Approved' THEN 'Chương trình học bổng đã được duyệt' ELSE 'Chương trình học bổng bị từ chối' END,
                left(v_row.title, 150) || CASE WHEN p_decision = 'Rejected' THEN ' — Lý do: ' || left(coalesce(p_reason, ''), 700)
                                               ELSE ' đã được đăng công khai cho sinh viên.' END,
                '../dn/10_hoc-bong-tai-tro.html');
    END IF;
    RETURN jsonb_build_object('status', v_new);
END;
$$;

REVOKE ALL ON FUNCTION admin_duyet_hoc_bong(INT, INT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_duyet_hoc_bong(INT, INT, TEXT, TEXT) TO service_role;

COMMIT;
