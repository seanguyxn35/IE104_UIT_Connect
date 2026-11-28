/* SV-08 "Danh bạ giảng viên cố vấn": sinh viên gửi / rút yêu cầu xin GV hướng dẫn (bảng advisor_request, chốt 28/11/2026).
   - Cá nhân (Individual): chính SV gửi. Theo nhóm (Team): CHỈ Leader gửi; nhóm phải Active và CHƯA có cố vấn.
   - GV phải đang nhận hướng dẫn và còn suất. Suất đã dùng = số nhóm Active có advisor_lecturer_id là GV đó
     + số yêu cầu cá nhân đã Accepted. Yêu cầu đang chờ KHÔNG giữ suất.
   - Mỗi nhóm / mỗi SV cá nhân: một yêu cầu đang chờ cho mỗi GV (chỉ mục duy nhất), tối đa 3 yêu cầu đang chờ cùng lúc.
   - Rút: người gửi (cá nhân) hoặc Leader hiện tại của nhóm, khi yêu cầu còn chờ -> Cancelled.
   - GV xử lý (GV-05) chưa có: khi có, Accepted thì gán student_team.advisor_lecturer_id và hủy các yêu cầu chờ khác của nhóm.
   Khóa: theo nhóm thì khóa dòng student_team, cá nhân thì khóa dòng student_profile, TRƯỚC khi kiểm tra.
   Chỉ backend (service_role) được gọi. Không sửa hay xóa dữ liệu có sẵn. Chạy lại nhiều lần vẫn an toàn.
   LƯU Ý: MAX_PENDING (3) phải khớp backend/src/sv/08-co-van/yeu-cau-co-van.service.js. */

BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS ux_advisor_request_pending_team
    ON advisor_request (lecturer_id, team_id)
    WHERE status IN ('Pending','Meeting_Scheduled') AND request_type = 'Team';
CREATE UNIQUE INDEX IF NOT EXISTS ux_advisor_request_pending_individual
    ON advisor_request (lecturer_id, student_id)
    WHERE status IN ('Pending','Meeting_Scheduled') AND request_type = 'Individual';
CREATE INDEX IF NOT EXISTS ix_advisor_request_student ON advisor_request (student_id, status);
CREATE INDEX IF NOT EXISTS ix_advisor_request_team ON advisor_request (team_id, status);
CREATE INDEX IF NOT EXISTS ix_advisor_request_lecturer ON advisor_request (lecturer_id, status);

-- Số suất GV đang dùng (dùng chung cho kiểm tra lúc gửi; backend tính cùng công thức khi hiển thị)
CREATE OR REPLACE FUNCTION so_suat_co_van_da_dung(p_lecturer_id INT)
RETURNS INT
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
    SELECT (SELECT count(*) FROM student_team WHERE advisor_lecturer_id = p_lecturer_id AND status = 'Active')::INT
         + (SELECT count(*) FROM advisor_request
             WHERE lecturer_id = p_lecturer_id AND request_type = 'Individual' AND status = 'Accepted')::INT;
$$;

-- p_type: 'Individual' | 'Team' (Team thì p_team_id bắt buộc). Độ dài, định dạng do máy chủ kiểm tra.
-- Trả { "error": mã } hoặc { "requestId" }.
CREATE OR REPLACE FUNCTION gui_yeu_cau_co_van(
    p_actor_id INT, p_lecturer_id INT, p_type TEXT, p_team_id INT,
    p_title TEXT, p_description TEXT, p_letter TEXT, p_field_id INT, p_resource_id INT)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_team      student_team%ROWTYPE;
    v_role      team_member.role_in_team%TYPE;
    v_lecturer  lecturer_profile%ROWTYPE;
    v_pending   INT;
    v_id        INT;
    v_owner     TEXT;
BEGIN
    IF p_type = 'Team' THEN
        SELECT * INTO v_team FROM student_team WHERE team_id = p_team_id FOR UPDATE;
        IF NOT FOUND THEN RETURN jsonb_build_object('error', 'TEAM_NOT_FOUND'); END IF;
        SELECT role_in_team INTO v_role FROM team_member WHERE team_id = p_team_id AND student_id = p_actor_id;
        IF NOT FOUND THEN RETURN jsonb_build_object('error', 'TEAM_NOT_FOUND'); END IF;
        IF v_role <> 'Leader' THEN RETURN jsonb_build_object('error', 'NOT_TEAM_LEADER'); END IF;
        IF v_team.status <> 'Active' THEN RETURN jsonb_build_object('error', 'TEAM_INACTIVE'); END IF;
        IF v_team.advisor_lecturer_id IS NOT NULL THEN RETURN jsonb_build_object('error', 'TEAM_HAS_ADVISOR'); END IF;
    ELSE
        PERFORM 1 FROM student_profile WHERE student_id = p_actor_id FOR UPDATE;
    END IF;

    SELECT l.* INTO v_lecturer FROM lecturer_profile AS l JOIN account AS a ON a.account_id = l.lecturer_id
     WHERE l.lecturer_id = p_lecturer_id AND a.is_active;
    IF NOT FOUND THEN RETURN jsonb_build_object('error', 'LECTURER_NOT_FOUND'); END IF;
    IF NOT v_lecturer.is_accepting_advisees THEN RETURN jsonb_build_object('error', 'NOT_ACCEPTING'); END IF;
    IF so_suat_co_van_da_dung(p_lecturer_id) >= v_lecturer.max_advisees THEN
        RETURN jsonb_build_object('error', 'LECTURER_FULL');
    END IF;

    IF EXISTS (SELECT 1 FROM advisor_request
                WHERE lecturer_id = p_lecturer_id AND status IN ('Pending','Meeting_Scheduled')
                  AND ((p_type = 'Team' AND request_type = 'Team' AND team_id = p_team_id)
                    OR (p_type = 'Individual' AND request_type = 'Individual' AND student_id = p_actor_id))) THEN
        RETURN jsonb_build_object('error', 'ALREADY_REQUESTED');
    END IF;
    SELECT count(*) INTO v_pending FROM advisor_request
     WHERE status IN ('Pending','Meeting_Scheduled')
       AND ((p_type = 'Team' AND request_type = 'Team' AND team_id = p_team_id)
         OR (p_type = 'Individual' AND request_type = 'Individual' AND student_id = p_actor_id));
    IF v_pending >= 3 THEN RETURN jsonb_build_object('error', 'REQUEST_LIMIT'); END IF;

    IF p_field_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM field WHERE field_id = p_field_id) THEN
        RETURN jsonb_build_object('error', 'FIELD_NOT_FOUND');
    END IF;
    -- Công trình đính kèm: của nhóm (theo nhóm) hoặc tài nguyên cá nhân do SV tạo (cá nhân); chưa bị từ chối / ẩn
    IF p_resource_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM academic_resource
         WHERE resource_id = p_resource_id AND status NOT IN ('Rejected','Hidden')
           AND ((p_type = 'Team' AND owner_team_id = p_team_id)
             OR (p_type = 'Individual' AND owner_team_id IS NULL AND created_by_account_id = p_actor_id))) THEN
        RETURN jsonb_build_object('error', 'RESOURCE_NOT_FOUND');
    END IF;

    INSERT INTO advisor_request (request_type, student_id, team_id, lecturer_id, attached_resource_id,
                                 proposed_title, proposed_description, field_id, cover_letter)
    VALUES (p_type, p_actor_id, CASE WHEN p_type = 'Team' THEN p_team_id END, p_lecturer_id, p_resource_id,
            p_title, p_description, p_field_id, p_letter)
    RETURNING request_id INTO v_id;

    SELECT CASE WHEN p_type = 'Team' THEN format('Nhóm "%s"', v_team.team_name)
                ELSE (SELECT format('Sinh viên %s (%s)', full_name, student_code) FROM student_profile WHERE student_id = p_actor_id) END
      INTO v_owner;
    INSERT INTO notification (account_id, category, title, content, link_url)
    SELECT p_lecturer_id, 'Connection', 'Yêu cầu hướng dẫn mới',
           left(format('%s xin Thầy/Cô hướng dẫn đề tài "%s".', v_owner, p_title), 1000),
           'pages/gv/05_yeu-cau-huong-dan.html'
     WHERE NOT EXISTS (SELECT 1 FROM notification_setting
                        WHERE account_id = p_lecturer_id AND category = 'Connection' AND NOT is_enabled);

    RETURN jsonb_build_object('requestId', v_id);
END;
$$;

-- Rút yêu cầu còn chờ. Cá nhân: chính người gửi; theo nhóm: Leader hiện tại.
-- Người không có quyền xem nhận REQUEST_NOT_FOUND; thành viên thường của nhóm nhận NOT_TEAM_LEADER.
CREATE OR REPLACE FUNCTION rut_yeu_cau_co_van(p_request_id INT, p_actor_id INT)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_req  advisor_request%ROWTYPE;
    v_role team_member.role_in_team%TYPE;
BEGIN
    SELECT * INTO v_req FROM advisor_request WHERE request_id = p_request_id;
    IF NOT FOUND THEN RETURN jsonb_build_object('error', 'REQUEST_NOT_FOUND'); END IF;
    IF v_req.request_type = 'Team' THEN
        PERFORM 1 FROM student_team WHERE team_id = v_req.team_id FOR UPDATE;
        SELECT role_in_team INTO v_role FROM team_member WHERE team_id = v_req.team_id AND student_id = p_actor_id;
        IF NOT FOUND THEN RETURN jsonb_build_object('error', 'REQUEST_NOT_FOUND'); END IF;
        IF v_role <> 'Leader' THEN RETURN jsonb_build_object('error', 'NOT_TEAM_LEADER'); END IF;
    ELSE
        IF v_req.student_id <> p_actor_id THEN RETURN jsonb_build_object('error', 'REQUEST_NOT_FOUND'); END IF;
        PERFORM 1 FROM student_profile WHERE student_id = p_actor_id FOR UPDATE;
    END IF;
    SELECT * INTO v_req FROM advisor_request WHERE request_id = p_request_id FOR UPDATE;
    IF v_req.status NOT IN ('Pending','Meeting_Scheduled') THEN
        RETURN jsonb_build_object('error', 'REQUEST_NOT_PENDING', 'status', v_req.status);
    END IF;
    UPDATE advisor_request SET status = 'Cancelled', responded_at = now() WHERE request_id = p_request_id;
    RETURN '{}'::jsonb;
END;
$$;

REVOKE ALL ON FUNCTION so_suat_co_van_da_dung(INT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION gui_yeu_cau_co_van(INT, INT, TEXT, INT, TEXT, TEXT, TEXT, INT, INT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION rut_yeu_cau_co_van(INT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION so_suat_co_van_da_dung(INT) TO service_role;
GRANT EXECUTE ON FUNCTION gui_yeu_cau_co_van(INT, INT, TEXT, INT, TEXT, TEXT, TEXT, INT, INT) TO service_role;
GRANT EXECUTE ON FUNCTION rut_yeu_cau_co_van(INT, INT) TO service_role;

COMMIT;
