/* Dữ liệu mẫu cho SV-08 "Danh bạ giảng viên cố vấn".
   - Bổ sung hồ sơ khoa học cho GV thử 9201, 9701–9703 và thêm 6 GV mẫu 9704–9709 (tài khoản Lecturer, không mật khẩu:
     chỉ để hiện trong danh bạ, không đăng nhập).
   - Gắn lĩnh vực, kỹ năng (theo TÊN có sẵn trong bảng skill), công bố, lịch tiếp SV.
   - Trạng thái để thử: 9703 đủ suất (max 1, đang cố vấn nhóm 9812), 9706 tạm ngừng nhận hướng dẫn.
   - Chạy SAU seed.sql, seed_dn.sql, seed_auth.sql. Chạy lại được: xóa rồi tạo lại lĩnh vực / kỹ năng / công bố / lịch
     của đúng các GV trên; không đụng yêu cầu cố vấn (advisor_request) đã có. */

BEGIN;

-- 1. Tài khoản + hồ sơ 6 GV mẫu
INSERT INTO account (account_id, email, password_hash, role, is_active, email_verified_at)
VALUES (9704, 'pham.thi.e.mau@uit.edu.vn', NULL, 'Lecturer', true, now()),
       (9705, 'do.minh.f.mau@uit.edu.vn', NULL, 'Lecturer', true, now()),
       (9706, 'hoang.van.d.mau@uit.edu.vn', NULL, 'Lecturer', true, now()),
       (9707, 'vu.thanh.g.mau@uit.edu.vn', NULL, 'Lecturer', true, now()),
       (9708, 'ngo.bao.h.mau@uit.edu.vn', NULL, 'Lecturer', true, now()),
       (9709, 'dinh.quang.k.mau@uit.edu.vn', NULL, 'Lecturer', true, now())
ON CONFLICT (account_id) DO UPDATE SET email = EXCLUDED.email, role = 'Lecturer', is_active = true;

INSERT INTO lecturer_profile (lecturer_id, full_name, lecturer_code, academic_title, faculty_id, lab_id, position_title,
                              research_area, h_index, citation_count, is_accepting_advisees, max_advisees)
VALUES
 (9704, 'Phạm Thị E', 'GV09704', 'PGS.TS', 1, 2, 'Phó trưởng Lab AI & Xử lý ngôn ngữ',
  'Mô hình ngôn ngữ lớn cho tiếng Việt, hệ thống hỏi đáp và chatbot chuyên ngành, đánh giá độ tin cậy của LLM.', 16, 640, true, 5),
 (9705, 'Đỗ Minh F', 'GV09705', 'TS', 4, NULL, 'Giảng viên Khoa Công nghệ Phần mềm',
  'Kiến trúc microservices, DevOps trên nền tảng đám mây, kiểm thử phần mềm tự động.', 11, 310, true, 3),
 (9706, 'Hoàng Văn D', 'GV09706', 'TS', 3, 6, 'Giảng viên Lab Khai phá dữ liệu',
  'Blockchain cho chuỗi cung ứng, dữ liệu lớn trong hệ thống thông tin doanh nghiệp.', 9, 150, false, 4),
 (9707, 'Vũ Thành G', 'GV09707', 'TS', 2, 3, 'Giảng viên Lab Vi mạch số',
  'Thiết kế ASIC / SoC, kiểm chứng phần cứng bằng UVM, tăng tốc phần cứng cho học máy.', 14, 420, true, 4),
 (9708, 'Ngô Bảo H', 'GV09708', 'PGS.TS', 5, 4, 'Trưởng Lab An toàn thông tin',
  'Mạng 5G/6G, mạng điều khiển bằng phần mềm (SDN), phát hiện xâm nhập dựa trên học máy.', 17, 720, true, 5),
 (9709, 'Đinh Quang K', 'GV09709', 'TS', 3, 6, 'Giảng viên Khoa Hệ thống Thông tin',
  'Đồ thị tri thức, khai phá dữ liệu và trí tuệ kinh doanh (BI).', 10, 205, true, 5)
ON CONFLICT (lecturer_id) DO UPDATE SET full_name = EXCLUDED.full_name, academic_title = EXCLUDED.academic_title,
  faculty_id = EXCLUDED.faculty_id, lab_id = EXCLUDED.lab_id, position_title = EXCLUDED.position_title,
  research_area = EXCLUDED.research_area, h_index = EXCLUDED.h_index, citation_count = EXCLUDED.citation_count,
  is_accepting_advisees = EXCLUDED.is_accepting_advisees, max_advisees = EXCLUDED.max_advisees, updated_at = now();

-- 2. Bổ sung hồ sơ khoa học cho GV thử đã có (không đổi tên, email, khoa, Lab)
UPDATE lecturer_profile SET position_title = 'Trưởng Lab CV&PR',
       research_area = 'Thị giác máy tính trên thiết bị biên, nhận dạng khuôn mặt và chống giả mạo, Document AI.',
       h_index = 18, citation_count = 980, is_accepting_advisees = true, max_advisees = 3, updated_at = now()
 WHERE lecturer_id = 9201;
UPDATE lecturer_profile SET position_title = 'Giảng viên Lab An toàn thông tin',
       research_area = 'Phát hiện xâm nhập, phân tích mã độc, an ninh hạ tầng 5G Core.',
       h_index = 15, citation_count = 560, is_accepting_advisees = true, max_advisees = 6, updated_at = now()
 WHERE lecturer_id = 9701;
UPDATE lecturer_profile SET position_title = 'Trưởng Lab AI & Xử lý ngôn ngữ',
       research_area = 'Học sâu cho xử lý ngôn ngữ tự nhiên, AI trong y tế, phân tích ảnh y khoa.',
       h_index = 21, citation_count = 1350, is_accepting_advisees = true, max_advisees = 5, updated_at = now()
 WHERE lecturer_id = 9702;
UPDATE lecturer_profile SET position_title = 'Trưởng Lab Robotics & IoT',
       research_area = 'Robot tự hành, SLAM đa cảm biến, Edge AI cho hệ thống nhúng.',
       h_index = 12, citation_count = 380, is_accepting_advisees = true, max_advisees = 1, updated_at = now()
 WHERE lecturer_id = 9703;

-- 3. Lĩnh vực, kỹ năng, công bố, lịch tiếp SV (xóa rồi tạo lại cho đúng các GV mẫu)
DELETE FROM lecturer_field WHERE lecturer_id IN (9201, 9701, 9702, 9703, 9704, 9705, 9706, 9707, 9708, 9709);
DELETE FROM lecturer_skill WHERE lecturer_id IN (9201, 9701, 9702, 9703, 9704, 9705, 9706, 9707, 9708, 9709);
DELETE FROM publication    WHERE lecturer_id IN (9201, 9701, 9702, 9703, 9704, 9705, 9706, 9707, 9708, 9709);
DELETE FROM office_hour    WHERE lecturer_id IN (9201, 9701, 9702, 9703, 9704, 9705, 9706, 9707, 9708, 9709);

INSERT INTO lecturer_field (lecturer_id, field_id)
VALUES (9201, 2), (9201, 1), (9701, 6), (9701, 9), (9702, 3), (9702, 11), (9702, 1), (9703, 8), (9703, 5),
       (9704, 3), (9704, 1), (9705, 12), (9705, 9), (9706, 10), (9706, 7), (9707, 4), (9708, 9), (9708, 6),
       (9709, 7), (9709, 1);

INSERT INTO lecturer_skill (lecturer_id, skill_id)
SELECT v.lecturer_id, s.skill_id
  FROM (VALUES
    (9201, 'Computer Vision'), (9201, 'PyTorch'), (9201, 'Edge AI'), (9201, 'OCR'),
    (9701, 'Network Security'), (9701, 'eBPF'), (9701, 'Zeek'), (9701, '5G Core'),
    (9702, 'LLM'), (9702, 'NLP Tiếng Việt'), (9702, 'Medical Imaging'), (9702, 'Deep Learning'),
    (9703, 'ROS2'), (9703, 'LiDAR SLAM'), (9703, 'Embedded Linux'), (9703, 'NVIDIA Jetson'),
    (9704, 'LLM'), (9704, 'LangChain'), (9704, 'NLP Tiếng Việt'), (9704, 'Vector DB'),
    (9705, 'Kubernetes'), (9705, 'Docker'), (9705, 'Software Testing'), (9705, 'TypeScript'),
    (9706, 'Kafka'), (9706, 'SQL'), (9706, 'Python'),
    (9707, 'Verilog'), (9707, 'FPGA'), (9707, 'RISC-V'), (9707, 'Vivado HLS'),
    (9708, '5G Core'), (9708, 'Network Security'), (9708, 'Suricata'),
    (9709, 'Scikit-learn'), (9709, 'SQL'), (9709, 'Python')
  ) AS v(lecturer_id, skill_name)
  JOIN skill AS s ON s.name = v.skill_name
ON CONFLICT DO NOTHING;

INSERT INTO publication (lecturer_id, title, venue, publish_year, doi, indexed_in, quartile)
VALUES
 (9201, 'Real-time Edge AI for Urban Traffic Anomaly Detection', 'IEEE Transactions on Intelligent Transportation Systems', 2024, '10.1109/TITS.2024.3129841', 'Scopus', 'Q1'),
 (9201, 'Lightweight Face Anti-Spoofing on Mobile Devices', 'Journal of Systems Architecture', 2023, NULL, 'Scopus', 'Q1'),
 (9701, 'eBPF-based Intrusion Detection for 5G Core Networks', 'Computers & Security', 2024, NULL, 'Scopus', 'Q1'),
 (9702, 'Vietnamese Medical Question Answering with Retrieval-Augmented LLMs', 'ACL Findings', 2024, NULL, 'Scopus', NULL),
 (9702, '3D Brain Tumor Segmentation with Uncertainty Estimation', 'Medical Image Analysis', 2023, NULL, 'Scopus', 'Q1'),
 (9703, 'Multi-sensor SLAM for Warehouse AGVs', 'IEEE Access', 2024, NULL, 'Scopus', 'Q1'),
 (9704, 'Evaluating Hallucination of LLMs on Vietnamese Legal Texts', 'VLSP Workshop', 2024, NULL, NULL, NULL),
 (9705, 'Test Generation for Microservices with Static Analysis', 'Journal of Systems and Software', 2023, NULL, 'Scopus', 'Q1'),
 (9707, 'UVM-based Verification of a RISC-V Crypto Accelerator', 'IEEE ISCAS', 2024, NULL, 'Scopus', NULL),
 (9708, 'SDN-based Anomaly Detection for 6G Slicing', 'IEEE Network', 2024, NULL, 'Scopus', 'Q1'),
 (9709, 'Knowledge Graph for Enterprise BI', 'Expert Systems with Applications', 2023, NULL, 'Scopus', 'Q1');

INSERT INTO office_hour (lecturer_id, day_of_week, start_time, end_time, location)
VALUES (9201, 3, '14:00', '16:00', 'Phòng E4.12'), (9201, 5, '09:00', '11:00', 'Phòng E4.12'),
       (9701, 4, '13:30', '15:30', 'Phòng A2.05'), (9702, 2, '09:00', '11:00', 'Phòng B2.10'),
       (9703, 6, '14:00', '16:00', 'Phòng E8.2'), (9704, 3, '09:00', '11:00', 'Phòng B2.10'),
       (9705, 5, '14:00', '16:00', 'Phòng A4.06'), (9707, 4, '09:00', '11:00', 'Phòng C3.12'),
       (9708, 2, '14:00', '16:00', 'Phòng A2.05'), (9709, 6, '09:00', '11:00', 'Phòng B4.08');

COMMIT;

-- Kiểm tra nhanh
SELECT l.lecturer_id, l.academic_title, l.full_name, l.is_accepting_advisees, l.max_advisees,
       (SELECT count(*) FROM lecturer_field f WHERE f.lecturer_id = l.lecturer_id) AS linh_vuc,
       (SELECT count(*) FROM lecturer_skill s WHERE s.lecturer_id = l.lecturer_id) AS ky_nang,
       (SELECT count(*) FROM publication p WHERE p.lecturer_id = l.lecturer_id) AS cong_bo
  FROM lecturer_profile AS l WHERE l.lecturer_id IN (9201, 9701, 9702, 9703, 9704, 9705, 9706, 9707, 9708, 9709)
 ORDER BY l.lecturer_id;
