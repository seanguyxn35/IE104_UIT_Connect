/* DN: đăng nhiều bài toán từ Excel.
   - Bảng problem_import_batch: mỗi batch_key chỉ ghi một lần (bấm xác nhận hai lần không đăng trùng).
   - tao_lo_bai_toan_rd: ghi tối đa 20 bài trong MỘT transaction bằng tao_bai_toan_rd; một bài lỗi thì không ghi bài nào.
   - tao_bai_toan_rd: thêm cột tóm tắt (summary).
   Cần migration 016. Chỉ backend (service_role). Không sửa hay xóa dữ liệu có sẵn. Chạy lại nhiều lần vẫn an toàn. */

BEGIN;

CREATE TABLE IF NOT EXISTS problem_import_batch (
    batch_key   UUID CONSTRAINT pk_problem_import_batch PRIMARY KEY,
    business_id INT NOT NULL CONSTRAINT fk_problem_import_batch_business
                    REFERENCES business_profile(business_id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE problem_import_batch ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON problem_import_batch FROM anon, authenticated;
GRANT ALL ON problem_import_batch TO service_role;

CREATE OR REPLACE FUNCTION tao_bai_toan_rd(p_business_id INT, p_data JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_year     TEXT := to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY');
    v_next     INT;
    v_code     TEXT;
    v_id       INT;
    v_name     TEXT;
    v_skill_id INT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM business_profile WHERE business_id = p_business_id) THEN
        RETURN jsonb_build_object('error', 'BUSINESS_NOT_FOUND');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM field WHERE field_id = (p_data ->> 'fieldId')::INT) THEN
        RETURN jsonb_build_object('error', 'FIELD_NOT_FOUND');
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext('business_problem.problem_code'));
    SELECT COALESCE(max(substring(problem_code FROM '^RD-[0-9]{4}-([0-9]{1,9})$')::INT), 0) + 1 INTO v_next
      FROM business_problem
     WHERE problem_code LIKE 'RD-' || v_year || '-%';
    v_code := 'RD-' || v_year || '-' || lpad(v_next::TEXT, greatest(3, length(v_next::TEXT)), '0');

    INSERT INTO business_problem (
        business_id, problem_code, title, summary, requirement, field_id, problem_type, funding, funding_min, location, deadline,
        status, accepted_partners, team_size_min, team_size_max, trl_level, deliverables, selection_criteria,
        nda_required, start_date, duration_weeks, work_mode)
    VALUES (
        p_business_id, v_code, p_data ->> 'title', p_data ->> 'summary', p_data ->> 'requirement', (p_data ->> 'fieldId')::INT,
        p_data ->> 'problemType', (p_data ->> 'funding')::NUMERIC, (p_data ->> 'fundingMin')::NUMERIC,
        p_data ->> 'location', (p_data ->> 'deadline')::DATE, 'Pending_Approval',
        ARRAY(SELECT jsonb_array_elements_text(p_data -> 'acceptedPartners'))::VARCHAR(10)[],
        (p_data ->> 'teamSizeMin')::SMALLINT, (p_data ->> 'teamSizeMax')::SMALLINT, (p_data ->> 'trlLevel')::SMALLINT,
        ARRAY(SELECT jsonb_array_elements_text(p_data -> 'deliverables'))::VARCHAR(60)[],
        p_data ->> 'selectionCriteria', COALESCE((p_data ->> 'ndaRequired')::BOOLEAN, false), (p_data ->> 'startDate')::DATE,
        (p_data ->> 'durationWeeks')::SMALLINT, p_data ->> 'workMode')
    RETURNING problem_id INTO v_id;

    FOR v_name IN SELECT value FROM jsonb_array_elements_text(p_data -> 'skills') LOOP
        v_skill_id := NULL;
        SELECT skill_id INTO v_skill_id FROM skill WHERE lower(name) = lower(v_name) ORDER BY skill_id LIMIT 1;
        IF v_skill_id IS NULL THEN
            INSERT INTO skill (name) VALUES (v_name) ON CONFLICT (name) DO NOTHING RETURNING skill_id INTO v_skill_id;
            IF v_skill_id IS NULL THEN  -- giao dịch khác vừa thêm cùng tên
                SELECT skill_id INTO v_skill_id FROM skill WHERE name = v_name;
            END IF;
        END IF;
        INSERT INTO problem_skill (problem_id, skill_id) VALUES (v_id, v_skill_id) ON CONFLICT DO NOTHING;
    END LOOP;

    INSERT INTO problem_milestone (problem_id, seq, name, due_week, budget_percent)
    SELECT v_id, m.ord, m.item ->> 'name', (m.item ->> 'week')::SMALLINT, (m.item ->> 'percent')::SMALLINT
      FROM jsonb_array_elements(p_data -> 'milestones') WITH ORDINALITY AS m(item, ord);

    RETURN jsonb_build_object('problemId', v_id, 'code', v_code);
END;
$$;

-- Trả { "created": [{ "problemId", "code" }] } hoặc { "error", "index"? }.
CREATE OR REPLACE FUNCTION tao_lo_bai_toan_rd(p_business_id INT, p_batch_key UUID, p_items JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_item    JSONB;
    v_result  JSONB;
    v_created JSONB := '[]'::JSONB;
    v_index   INT := 0;
    v_loi     TEXT;
BEGIN
    IF jsonb_array_length(p_items) NOT BETWEEN 1 AND 20 THEN RETURN jsonb_build_object('error', 'BATCH_SIZE'); END IF;
    -- Khối con: lỗi ở một bài hoàn tác cả batch_key lẫn các bài đã ghi
    BEGIN
        INSERT INTO problem_import_batch (batch_key, business_id) VALUES (p_batch_key, p_business_id)
        ON CONFLICT (batch_key) DO NOTHING;
        IF NOT FOUND THEN RETURN jsonb_build_object('error', 'BATCH_DUPLICATE'); END IF;
        FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
            v_index := v_index + 1;
            v_result := tao_bai_toan_rd(p_business_id, v_item);
            IF v_result ? 'error' THEN RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = v_result ->> 'error'; END IF;
            v_created := v_created || v_result;
        END LOOP;
    EXCEPTION WHEN raise_exception THEN
        GET STACKED DIAGNOSTICS v_loi = MESSAGE_TEXT;
        RETURN jsonb_build_object('error', v_loi, 'index', v_index);
    END;
    RETURN jsonb_build_object('created', v_created);
END;
$$;

REVOKE ALL ON FUNCTION tao_bai_toan_rd(INT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION tao_bai_toan_rd(INT, JSONB) TO service_role;
REVOKE ALL ON FUNCTION tao_lo_bai_toan_rd(INT, UUID, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION tao_lo_bai_toan_rd(INT, UUID, JSONB) TO service_role;

COMMIT;
