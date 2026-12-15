/* =====================================================================
   DỮ LIỆU THỬ cho "Kho tài nguyên học thuật" (trang SV-02: tìm kiếm, lọc)
   Chạy SAU seed.sql: Supabase -> SQL Editor -> dán -> Run. Chạy lại nhiều lần được.
   KHÔNG cần migration: SV-02 chỉ đọc bảng academic_resource có sẵn.
   Toàn bộ là dữ liệu GIẢ, ID cố định dải 9351–9362 (resource) và 9351–9362 (academic_review_log).
   Cả 12 công trình đều Published và có phiếu thẩm định đạt, trải đủ 6 loại, nhiều khoa / lĩnh vực / TRL / từ khóa
   để thử các nút lọc. Khoa và lĩnh vực lấy từ bảng có sẵn (xoay vòng theo thứ tự id).

   Xóa dữ liệu thử: xem khối "DỌN DỮ LIỆU" ở cuối file.
   ===================================================================== */

DO $$
DECLARE
    v_lecturer INT := 9201;
    v_faculty  INT[] := ARRAY(SELECT faculty_id FROM faculty ORDER BY faculty_id);
    v_field    INT[] := ARRAY(SELECT field_id FROM field ORDER BY field_id);
BEGIN
    IF NOT EXISTS (SELECT 1 FROM lecturer_profile WHERE lecturer_id = v_lecturer)
       OR NOT EXISTS (SELECT 1 FROM account WHERE account_id IN (9101, 9102))
       OR coalesce(array_length(v_faculty, 1), 0) = 0 OR coalesce(array_length(v_field, 1), 0) = 0 THEN
        RAISE EXCEPTION 'Thiếu dữ liệu nền (GV 9201, tài khoản 9101/9102, khoa, lĩnh vực): chạy seed.sql trước';
    END IF;

    INSERT INTO academic_resource
        (resource_id, resource_code, created_by_account_id, owner_team_id, type, title, abstract, authors, keywords, venue,
         field_id, faculty_id, lecturer_id, trl_level, review_score, interest_count, status, published_at)
    VALUES
        (9351, 'SP-TEST-001', 9101, NULL, 'Product', '[TEST] Hệ thống Edge AI giám sát an toàn giao thông',
         'Phát hiện vi phạm làn đường và nhận diện biển số theo thời gian thực trên thiết bị nhúng biên.',
         'Nhóm VisionLab', 'PyTorch, YOLOv8, Edge AI, TensorRT', 'Lab CV&PR',
         v_field[1], v_faculty[1], v_lecturer, 6, 88.0, 42, 'Published', '2026-10-15'),
        (9352, 'DT-TEST-002', 9101, NULL, 'Project', '[TEST] Kiến trúc vi mạch NPU tăng tốc xử lý tín hiệu Radar',
         'Tối ưu đường ống FFT và bộ gia tốc ma trận, tiết kiệm năng lượng trên thiết bị bay tự hành.',
         'Nhóm CE-Robotics', 'RISC-V, Verilog, Vi mạch', 'Đồ án chuyên ngành',
         v_field[2 % array_length(v_field, 1) + 1], v_faculty[2 % array_length(v_faculty, 1) + 1], v_lecturer, 7, 91.5, 30, 'Published', '2026-10-02'),
        (9353, 'SP-TEST-003', 9102, NULL, 'Product', '[TEST] Mô hình ngôn ngữ lớn thu gọn cho trợ lý học tập',
         'Trợ lý học tập cá nhân hóa chạy cục bộ, tinh chỉnh trên tập dữ liệu tiếng Việt.',
         'Nhóm EduAI', 'PyTorch, NLP tiếng Việt, RAG', 'Cấp Khoa',
         v_field[1], v_faculty[1], v_lecturer, 5, 84.0, 55, 'Published', '2026-09-28'),
        (9354, 'BB-TEST-004', 9101, NULL, 'Paper', '[TEST] Tối ưu mô hình phát hiện vật thể trên thiết bị biên',
         'Nén và lượng tử hóa mô hình phát hiện vật thể, giữ độ chính xác trên bộ dữ liệu giao thông.',
         'Nguyễn Văn A; Trần Thị B', 'YOLOv8, Computer Vision, TensorRT', 'Hội nghị thử nghiệm 2026',
         v_field[1], v_faculty[1], v_lecturer, 4, 91.0, 12, 'Published', '2026-09-10'),
        (9355, 'BB-TEST-005', 9102, NULL, 'Paper', '[TEST] Phát hiện mã độc bằng học máy trên lưu lượng mạng',
         'Phân loại lưu lượng mạng bất thường với mô hình học sâu nhẹ.',
         'Lê Văn C', 'An toàn thông tin, PyTorch, Docker', 'Tạp chí thử nghiệm',
         v_field[3 % array_length(v_field, 1) + 1], v_faculty[2 % array_length(v_faculty, 1) + 1], v_lecturer, NULL, 79.5, 8, 'Published', '2026-08-20'),
        (9356, 'LV-TEST-006', 9101, NULL, 'Thesis', '[TEST] Luận văn: nhận dạng chữ viết tay tiếng Việt',
         'Xây dựng bộ nhận dạng chữ viết tay dựa trên mạng tích chập và attention.',
         'Phạm Thị D', 'Computer Vision, OCR, PyTorch', 'Khóa luận tốt nghiệp',
         v_field[1], v_faculty[1], v_lecturer, 3, 86.0, 20, 'Published', '2026-07-30'),
        (9357, 'GT-TEST-007', 9101, NULL, 'Textbook', '[TEST] Giáo trình nhập môn Thị giác máy tính',
         'Giáo trình cho môn học Thị giác máy tính bậc đại học.',
         'TS. Giảng viên thử', 'Computer Vision, OpenCV', NULL,
         v_field[1], v_faculty[1], v_lecturer, NULL, NULL, 65, 'Published', '2026-07-01'),
        (9358, 'BG-TEST-008', 9101, NULL, 'Slide', '[TEST] Bài giảng Học sâu: mạng tích chập',
         'Bộ slide bài giảng về mạng tích chập và các kiến trúc phổ biến.',
         'TS. Giảng viên thử', 'PyTorch, Học sâu', NULL,
         v_field[1], v_faculty[1], v_lecturer, NULL, NULL, 33, 'Published', '2026-06-18'),
        (9359, 'DT-TEST-009', 9102, NULL, 'Project', '[TEST] Nền tảng IoT giám sát chất lượng không khí',
         'Mạng cảm biến giá rẻ gửi dữ liệu về bảng điều khiển trực tuyến.',
         'Nhóm AirWatch', 'IoT, Docker, MQTT', 'Đồ án chuyên ngành',
         v_field[2 % array_length(v_field, 1) + 1], v_faculty[3 % array_length(v_faculty, 1) + 1], v_lecturer, 8, 82.0, 18, 'Published', '2026-06-02'),
        (9360, 'SP-TEST-010', 9101, NULL, 'Product', '[TEST] Ứng dụng quản lý phòng Lab bằng mã QR',
         'Ứng dụng web đăng ký và theo dõi thiết bị phòng Lab.',
         'Nhóm LabKeeper', 'Docker, Web, RAG', 'Cấp Trường',
         v_field[3 % array_length(v_field, 1) + 1], v_faculty[3 % array_length(v_faculty, 1) + 1], v_lecturer, 9, 77.0, 5, 'Published', '2026-05-15'),
        (9361, 'BB-TEST-011', 9102, NULL, 'Paper', '[TEST] Xử lý ngôn ngữ tự nhiên cho văn bản pháp lý tiếng Việt',
         'Trích xuất thực thể và quan hệ trong văn bản pháp lý bằng mô hình ngôn ngữ.',
         'Hoàng Văn E', 'NLP tiếng Việt, RAG, PyTorch', 'Hội nghị thử nghiệm 2025',
         v_field[1], v_faculty[1], v_lecturer, 2, 89.0, 27, 'Published', '2026-04-20'),
        (9362, 'LV-TEST-012', 9101, NULL, 'Thesis', '[TEST] Luận văn: thiết kế bộ giải mã video cho FPGA',
         'Thiết kế phần cứng giải mã video tiết kiệm tài nguyên trên FPGA.',
         'Vũ Thị F', 'Verilog, Vi mạch, FPGA', 'Khóa luận tốt nghiệp',
         v_field[2 % array_length(v_field, 1) + 1], v_faculty[2 % array_length(v_faculty, 1) + 1], v_lecturer, 5, 90.0, 9, 'Published', '2026-03-12')
    ON CONFLICT (resource_id) DO UPDATE SET
        title = EXCLUDED.title, abstract = EXCLUDED.abstract, keywords = EXCLUDED.keywords, type = EXCLUDED.type,
        field_id = EXCLUDED.field_id, faculty_id = EXCLUDED.faculty_id, trl_level = EXCLUDED.trl_level,
        review_score = EXCLUDED.review_score, interest_count = EXCLUDED.interest_count,
        status = EXCLUDED.status, published_at = EXCLUDED.published_at;

    -- Phiếu thẩm định đạt, cho phép công bố (đúng quy tắc: Published phải có phiếu Approved)
    INSERT INTO academic_review_log (log_id, resource_id, lecturer_id, decision, comment, total_score, allow_publish, review_date)
    SELECT r.resource_id, r.resource_id, v_lecturer, 'Approved', '[TEST] Đạt', coalesce(r.review_score, 80), true, r.published_at
    FROM academic_resource r
    WHERE r.resource_id BETWEEN 9351 AND 9362
    ON CONFLICT (log_id) DO NOTHING;
END $$;

-- Kiểm tra nhanh: phải ra 12 dòng
SELECT resource_id, type, status, trl_level, keywords FROM academic_resource WHERE resource_id BETWEEN 9351 AND 9362 ORDER BY resource_id;

/* ---------------------------------------------------------------------
   DỌN DỮ LIỆU (bỏ comment rồi chạy khi không cần nữa)
   DELETE FROM academic_review_log WHERE log_id BETWEEN 9351 AND 9362;
   DELETE FROM saved_resource      WHERE resource_id BETWEEN 9351 AND 9362;
   DELETE FROM academic_resource   WHERE resource_id BETWEEN 9351 AND 9362 AND title LIKE '[TEST]%';
   --------------------------------------------------------------------- */
