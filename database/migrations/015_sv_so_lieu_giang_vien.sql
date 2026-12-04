/* SV-08 Danh bạ cố vấn: số liệu từng giảng viên do CSDL đếm (số công bố, suất đã dùng, đề tài Lab đang mở).
   Trước đây backend tải toàn bộ publication / student_team / advisor_request / lab_topic rồi tự đếm; Supabase chỉ
   trả tối đa 1000 dòng mỗi truy vấn nên số liệu sẽ thiếu mà không báo lỗi khi bảng lớn. View trả một dòng mỗi GV.
   - Suất đã dùng dùng lại so_suat_co_van_da_dung (migration 014) để khớp với kiểm tra lúc gửi yêu cầu.
   - Đề tài đang mở: status Open và chưa quá hạn theo ngày Việt Nam.
   security_invoker: view chạy với quyền người gọi (chỉ backend / service_role), không bỏ qua RLS.
   Chạy sau migration 014. Không sửa dữ liệu. Chạy lại nhiều lần vẫn an toàn. */

BEGIN;

CREATE OR REPLACE VIEW v_giang_vien_so_lieu WITH (security_invoker = true) AS
SELECT l.lecturer_id,
       (SELECT count(*) FROM publication p WHERE p.lecturer_id = l.lecturer_id)::INT AS publication_count,
       so_suat_co_van_da_dung(l.lecturer_id) AS used_slots,
       (SELECT count(*) FROM lab_topic t
         WHERE t.lecturer_id = l.lecturer_id AND t.status = 'Open'
           AND (t.deadline IS NULL OR t.deadline >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE))::INT AS open_topics
  FROM lecturer_profile l;

REVOKE ALL ON v_giang_vien_so_lieu FROM PUBLIC, anon, authenticated;
GRANT SELECT ON v_giang_vien_so_lieu TO service_role;

COMMIT;
