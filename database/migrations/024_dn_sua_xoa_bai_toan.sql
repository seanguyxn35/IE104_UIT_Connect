/* 024 – DN-04 / DN-15: sửa và xóa bài toán R&D của chính doanh nghiệp (quy tắc chốt 26/11/2026).

   - Sửa: chỉ bài đang mở (Open) hoặc bị từ chối (Rejected). Sau khi lưu bài về Pending_Approval để Admin duyệt lại.
     Bài đã từng được duyệt (approved_at có giá trị) mà đang chờ duyệt = bài "Đã sửa" (không cần cột riêng).
   - Xóa: xóa mềm (deleted_at, delete_reason) vì proposal, phòng đàm phán còn tham chiếu bài toán.
     Bài đã từng được duyệt phải có lý do ≥ 10 ký tự. Bài đang thực hiện (In_Progress) hoặc đã ký thỏa thuận
     (có proposal Contracted / Completed) không xóa được. Xóa thì bài chuyển Closed (sinh viên không còn thấy)
     và các proposal đang xử lý chuyển Declined kèm lý do.
   - Cả hai hàm khóa dòng bài toán (FOR UPDATE) nên hai yêu cầu cùng lúc không ghi chồng nhau.
   Cần migration 016 (hàm tạo bài) trước. Chỉ thêm cột / hàm, chạy lại nhiều lần vẫn an toàn.
   Chỉ backend (service_role) được gọi các hàm. */

BEGIN;

ALTER TABLE business_problem
    ADD COLUMN IF NOT EXISTS deleted_at    TIMESTAMPTZ(0) NULL,
    ADD COLUMN IF NOT EXISTS delete_reason TEXT NULL;

-- p_data: dữ liệu đã chuẩn hóa từ máy chủ (cùng dạng với tao_bai_toan_rd), tiền tính bằng VNĐ.
-- Trả { "error": mã } hoặc { "code", "status" }.
CREATE OR REPLACE FUNCTION sua_bai_toan_rd(p_business_id INT, p_code TEXT, p_data JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_row      business_problem%ROWTYPE;
    v_name     TEXT;
    v_skill_id INT;
BEGIN
    SELECT * INTO v_row FROM business_problem
     WHERE problem_code = p_code AND business_id = p_business_id AND deleted_at IS NULL
       FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('error', 'NOT_FOUND'); END IF;
    IF v_row.status NOT IN ('Open', 'Rejected') THEN
        RETURN jsonb_build_object('error', 'INVALID_STATE', 'status', v_row.status);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM field WHERE field_id = (p_data ->> 'fieldId')::INT) THEN
        RETURN jsonb_build_object('error', 'FIELD_NOT_FOUND');
    END IF;

    UPDATE business_problem SET
        title = p_data ->> 'title', requirement = p_data ->> 'requirement', field_id = (p_data ->> 'fieldId')::INT,
        problem_type = p_data ->> 'problemType', funding = (p_data ->> 'funding')::NUMERIC,
        funding_min = (p_data ->> 'fundingMin')::NUMERIC, location = p_data ->> 'location',
        deadline = (p_data ->> 'deadline')::DATE,
        accepted_partners = ARRAY(SELECT jsonb_array_elements_text(p_data -> 'acceptedPartners'))::VARCHAR(10)[],
        team_size_min = (p_data ->> 'teamSizeMin')::SMALLINT, team_size_max = (p_data ->> 'teamSizeMax')::SMALLINT,
        trl_level = (p_data ->> 'trlLevel')::SMALLINT,
        deliverables = ARRAY(SELECT jsonb_array_elements_text(p_data -> 'deliverables'))::VARCHAR(60)[],
        selection_criteria = p_data ->> 'selectionCriteria',
        nda_required = COALESCE((p_data ->> 'ndaRequired')::BOOLEAN, false), start_date = (p_data ->> 'startDate')::DATE,
        duration_weeks = (p_data ->> 'durationWeeks')::SMALLINT, work_mode = p_data ->> 'workMode',
        status = 'Pending_Approval', reviewed_at = NULL
     WHERE problem_id = v_row.problem_id;

    DELETE FROM problem_skill WHERE problem_id = v_row.problem_id;
    FOR v_name IN SELECT value FROM jsonb_array_elements_text(p_data -> 'skills') LOOP
        v_skill_id := NULL;
        SELECT skill_id INTO v_skill_id FROM skill WHERE lower(name) = lower(v_name) ORDER BY skill_id LIMIT 1;
        IF v_skill_id IS NULL THEN
            INSERT INTO skill (name) VALUES (v_name) ON CONFLICT (name) DO NOTHING RETURNING skill_id INTO v_skill_id;
            IF v_skill_id IS NULL THEN
                SELECT skill_id INTO v_skill_id FROM skill WHERE name = v_name;
            END IF;
        END IF;
        INSERT INTO problem_skill (problem_id, skill_id) VALUES (v_row.problem_id, v_skill_id) ON CONFLICT DO NOTHING;
    END LOOP;

    DELETE FROM problem_milestone WHERE problem_id = v_row.problem_id;
    INSERT INTO problem_milestone (problem_id, seq, name, due_week, budget_percent)
    SELECT v_row.problem_id, m.ord, m.item ->> 'name', (m.item ->> 'week')::SMALLINT, (m.item ->> 'percent')::SMALLINT
      FROM jsonb_array_elements(p_data -> 'milestones') WITH ORDINALITY AS m(item, ord);

    RETURN jsonb_build_object('code', p_code, 'status', 'Pending_Approval');
END;
$$;

-- Trả { "error": mã } hoặc { "code", "declined": số proposal bị từ chối theo }.
CREATE OR REPLACE FUNCTION xoa_bai_toan_rd(p_business_id INT, p_code TEXT, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_row      business_problem%ROWTYPE;
    v_declined INT;
BEGIN
    SELECT * INTO v_row FROM business_problem
     WHERE problem_code = p_code AND business_id = p_business_id AND deleted_at IS NULL
       FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('error', 'NOT_FOUND'); END IF;
    IF v_row.status = 'In_Progress'
       OR EXISTS (SELECT 1 FROM connection_request WHERE problem_id = v_row.problem_id AND status IN ('Contracted', 'Completed')) THEN
        RETURN jsonb_build_object('error', 'IN_PROGRESS');
    END IF;
    IF v_row.approved_at IS NOT NULL AND length(btrim(coalesce(p_reason, ''))) < 10 THEN
        RETURN jsonb_build_object('error', 'REASON_REQUIRED');
    END IF;

    UPDATE business_problem
       SET status = 'Closed', deleted_at = now(), delete_reason = nullif(btrim(coalesce(p_reason, '')), '')
     WHERE problem_id = v_row.problem_id;
    UPDATE connection_request
       SET status = 'Declined', decline_reason = 'Doanh nghiệp đã gỡ bài toán này.'
     WHERE problem_id = v_row.problem_id AND status IN ('Submitted', 'Scheduled', 'In_Discussion');
    GET DIAGNOSTICS v_declined = ROW_COUNT;
    RETURN jsonb_build_object('code', p_code, 'declined', v_declined);
END;
$$;

REVOKE ALL ON FUNCTION sua_bai_toan_rd(INT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION sua_bai_toan_rd(INT, TEXT, JSONB) TO service_role;
REVOKE ALL ON FUNCTION xoa_bai_toan_rd(INT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION xoa_bai_toan_rd(INT, TEXT, TEXT) TO service_role;

COMMIT;
