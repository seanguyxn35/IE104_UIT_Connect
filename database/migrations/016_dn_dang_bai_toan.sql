/* DN-05 "Đăng bài toán R&D": ghi business_problem, problem_skill, problem_milestone trong MỘT transaction.
   - Bài mới luôn ở Pending_Approval (chờ Admin duyệt).
   - Mã bài RD-<năm theo giờ VN>-<số lớn nhất trong năm + 1>, ít nhất 3 chữ số. Khóa advisory nên hai yêu cầu
     cùng lúc không lấy trùng số.
   - Kỹ năng gửi theo tên: so không phân biệt hoa thường, chưa có thì thêm vào danh mục (như hồ sơ nhóm SV).
   - Độ dài, khoảng giá trị, tổng % giải ngân do máy chủ kiểm tra (src/dn/05-dang-bai-toan/kiem-tra.js).
   Cần migration 004 và 006. Chỉ backend (service_role) được gọi. Chỉ thêm hàm, chạy lại nhiều lần vẫn an toàn. */

BEGIN;

-- p_data: dữ liệu đã chuẩn hóa từ máy chủ, tiền tính bằng VNĐ. Trả { "error": mã } hoặc { "problemId", "code" }.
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
        business_id, problem_code, title, requirement, field_id, problem_type, funding, funding_min, location, deadline,
        status, accepted_partners, team_size_min, team_size_max, trl_level, deliverables, selection_criteria,
        nda_required, start_date, duration_weeks, work_mode)
    VALUES (
        p_business_id, v_code, p_data ->> 'title', p_data ->> 'requirement', (p_data ->> 'fieldId')::INT,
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

REVOKE ALL ON FUNCTION tao_bai_toan_rd(INT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION tao_bai_toan_rd(INT, JSONB) TO service_role;

COMMIT;
