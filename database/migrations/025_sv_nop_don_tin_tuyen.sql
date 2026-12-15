/* SV-07 Chợ ghép nhóm: nộp đơn vào tin tuyển quân của nhóm, và sửa hai lỗi tìm thấy khi rà logic (15/12/2026).
   1. nop_don_tin_tuyen: nộp đơn trong MỘT transaction, khóa dòng student_team rồi team_recruitment (cùng thứ tự với
      chap_nhan_don_gia_nhap, dong_tin_tuyen, tra_loi_moi_vao_nhom nên không khóa chéo). Nhờ vậy đơn không thể rơi vào
      tin vừa đủ chỉ tiêu / vừa đóng / vừa bị xóa, và không thể nộp cho nhóm mà người nộp vừa vào bằng lời mời.
      Trả { "error": mã } hoặc { applyId, status, appliedAt }. Mỗi SV một đơn mỗi tin (uq_recruitment_application).
   2. chap_nhan_don_gia_nhap: chấp nhận xong thì các đơn chờ khác của người đó ở tin khác của cùng nhóm chuyển
      'Withdrawn' (trước đây treo Pending, Leader chỉ còn từ chối được).
   3. Dọn dữ liệu cũ: đơn chờ của người đã là thành viên nhóm đó chuyển 'Withdrawn'.
   Chỉ thêm / thay hàm và cập nhật các đơn treo; chạy lại nhiều lần vẫn an toàn. Chạy sau 009, 012, 013. */

BEGIN;

CREATE OR REPLACE FUNCTION chap_nhan_don_gia_nhap(p_team_id INT, p_apply_id INT, p_actor_id INT)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_team     student_team%ROWTYPE;
    v_app      recruitment_application%ROWTYPE;
    v_post     team_recruitment%ROWTYPE;
    v_role     team_member.role_in_team%TYPE;
    v_members  INT;
    v_accepted INT;
BEGIN
    SELECT * INTO v_team FROM student_team WHERE team_id = p_team_id FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('error', 'TEAM_NOT_FOUND'); END IF;

    -- Quyền xét theo vai trò trong nhóm; người ngoài nhóm coi như không thấy nhóm
    SELECT role_in_team INTO v_role FROM team_member WHERE team_id = p_team_id AND student_id = p_actor_id;
    IF NOT FOUND THEN RETURN jsonb_build_object('error', 'TEAM_NOT_FOUND'); END IF;
    IF v_role <> 'Leader' THEN RETURN jsonb_build_object('error', 'NOT_TEAM_LEADER'); END IF;

    -- Khóa cả đơn: người nộp rút đơn cùng lúc phải đợi
    SELECT a.* INTO v_app
      FROM recruitment_application AS a
      JOIN team_recruitment AS r ON r.recruit_id = a.recruit_id
     WHERE a.apply_id = p_apply_id AND r.team_id = p_team_id
       FOR UPDATE OF a;
    IF NOT FOUND THEN RETURN jsonb_build_object('error', 'APPLICATION_NOT_FOUND'); END IF;
    IF v_app.status <> 'Pending' THEN
        RETURN jsonb_build_object('error', 'APPLICATION_NOT_PENDING', 'status', v_app.status);
    END IF;
    IF v_team.status <> 'Active' THEN RETURN jsonb_build_object('error', 'TEAM_INACTIVE'); END IF;

    SELECT count(*) INTO v_members FROM team_member WHERE team_id = p_team_id;
    IF v_members >= v_team.max_members THEN
        RETURN jsonb_build_object('error', 'TEAM_FULL', 'maxMembers', v_team.max_members);
    END IF;
    IF EXISTS (SELECT 1 FROM team_member WHERE team_id = p_team_id AND student_id = v_app.student_id) THEN
        RETURN jsonb_build_object('error', 'ALREADY_MEMBER');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM account WHERE account_id = v_app.student_id AND is_active) THEN
        RETURN jsonb_build_object('error', 'APPLICANT_INACTIVE');
    END IF;

    -- Chỉ tiêu của tin. Tin đã đóng hoặc quá hạn vẫn xử lý nốt đơn đã nộp; chỉ chặn khi đã đủ chỉ tiêu.
    SELECT * INTO v_post FROM team_recruitment WHERE recruit_id = v_app.recruit_id FOR UPDATE;
    SELECT count(*) INTO v_accepted
      FROM recruitment_application WHERE recruit_id = v_post.recruit_id AND status = 'Accepted';
    IF v_post.status = 'Filled' OR v_accepted >= v_post.slots THEN
        RETURN jsonb_build_object('error', 'POST_FILLED');
    END IF;

    UPDATE recruitment_application
       SET status = 'Accepted', responded_at = now(), responded_by_account_id = p_actor_id
     WHERE apply_id = p_apply_id;
    INSERT INTO team_member (team_id, student_id, role_in_team) VALUES (p_team_id, v_app.student_id, 'Member');

    -- Người này đã vào nhóm: các đơn chờ khác của họ ở tin khác của CHÍNH nhóm này không còn ý nghĩa, rút để không treo
    -- (cùng cách với tra_loi_moi_vao_nhom, migration 012)
    UPDATE recruitment_application AS a SET status = 'Withdrawn', responded_at = now()
      FROM team_recruitment AS r
     WHERE r.recruit_id = a.recruit_id AND r.team_id = p_team_id
       AND a.student_id = v_app.student_id AND a.status = 'Pending';

    IF v_accepted + 1 >= v_post.slots AND v_post.status = 'Open' THEN
        UPDATE team_recruitment SET status = 'Filled' WHERE recruit_id = v_post.recruit_id;
        v_post.status := 'Filled';
    END IF;

    INSERT INTO notification (account_id, category, title, content, link_url)
    SELECT v_app.student_id, 'Team', 'Đơn xin gia nhập nhóm đã được chấp nhận',
           left(format('Bạn đã là thành viên của nhóm "%s" (tin tuyển "%s").', v_team.team_name, v_post.title), 1000),
           'pages/sv/06_quan-tri-nhom-portfolio.html'
     WHERE NOT EXISTS (SELECT 1 FROM notification_setting
                        WHERE account_id = v_app.student_id AND category = 'Team' AND NOT is_enabled);

    RETURN jsonb_build_object('memberCount', v_members + 1, 'maxMembers', v_team.max_members,
                              'recruitmentStatus', v_post.status);
END;
$$;

CREATE OR REPLACE FUNCTION nop_don_tin_tuyen(p_student_id INT, p_recruit_id INT, p_message TEXT, p_share_gpa BOOLEAN)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_team_id     INT;
    v_team_status student_team.status%TYPE;
    v_post        team_recruitment%ROWTYPE;
    v_accepted    INT;
    v_app         recruitment_application%ROWTYPE;
BEGIN
    SELECT team_id INTO v_team_id FROM team_recruitment WHERE recruit_id = p_recruit_id;
    IF NOT FOUND THEN RETURN jsonb_build_object('error', 'POST_NOT_FOUND'); END IF;

    -- Khóa nhóm trước, rồi tin (thứ tự chung với các hàm khác)
    SELECT status INTO v_team_status FROM student_team WHERE team_id = v_team_id FOR UPDATE;
    SELECT * INTO v_post FROM team_recruitment WHERE recruit_id = p_recruit_id FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('error', 'POST_NOT_FOUND'); END IF; -- bị xóa trong lúc chờ khóa

    SELECT count(*) INTO v_accepted
      FROM recruitment_application WHERE recruit_id = p_recruit_id AND status = 'Accepted';
    IF v_team_status <> 'Active' OR v_post.status <> 'Open' OR v_accepted >= v_post.slots
       OR (v_post.deadline IS NOT NULL AND v_post.deadline < (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) THEN
        RETURN jsonb_build_object('error', 'POST_CLOSED');
    END IF;

    IF EXISTS (SELECT 1 FROM team_member WHERE team_id = v_team_id AND student_id = p_student_id) THEN
        RETURN jsonb_build_object('error', 'ALREADY_MEMBER');
    END IF;
    IF EXISTS (SELECT 1 FROM recruitment_application WHERE recruit_id = p_recruit_id AND student_id = p_student_id) THEN
        RETURN jsonb_build_object('error', 'ALREADY_APPLIED');
    END IF;

    INSERT INTO recruitment_application (recruit_id, student_id, message, share_gpa)
    VALUES (p_recruit_id, p_student_id, p_message, COALESCE(p_share_gpa, false))
    RETURNING * INTO v_app;

    RETURN jsonb_build_object('applyId', v_app.apply_id, 'status', v_app.status, 'appliedAt', v_app.applied_at);
END;
$$;

REVOKE ALL ON FUNCTION nop_don_tin_tuyen(INT, INT, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION nop_don_tin_tuyen(INT, INT, TEXT, BOOLEAN) TO service_role;

-- Dọn đơn chờ đã treo từ trước (người nộp đã là thành viên của nhóm có tin đó)
UPDATE recruitment_application AS a SET status = 'Withdrawn', responded_at = now()
  FROM team_recruitment AS r
 WHERE r.recruit_id = a.recruit_id AND a.status = 'Pending'
   AND EXISTS (SELECT 1 FROM team_member AS m WHERE m.team_id = r.team_id AND m.student_id = a.student_id);

COMMIT;
