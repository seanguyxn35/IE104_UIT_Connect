-- Dữ liệu mẫu "Học bổng & tài trợ" (SV-10, DN-10). Chạy trong Supabase → SQL Editor, sau migration 020 và seed_dn.sql.
-- Chạy lại được: cập nhật hạn nộp về "hôm nay + n ngày" nên chương trình luôn còn mở khi demo.
-- ID dải 9051–9061. Nhà tài trợ doanh nghiệp là các DN có thật trong seed_dn.sql (V-Tech 9501, 9511–9525);
-- nội dung chương trình là DỮ LIỆU MINH HỌA cho đồ án, không phải thông báo thật của các doanh nghiệp đó.
-- field_id: 1 AI, 4 Vi mạch, 5 Nhúng & IoT, 6 ATTT, 10 Fintech, 11 Y tế số, 12 CNPM, 3 NLP.
-- faculty_id: 1 KHMT, 2 KTMT, 3 HTTT, 4 CNPM, 5 MMT&TT, 6 KH&KTTT.

INSERT INTO scholarship_program
 (program_id, program_code, program_type, provider_type, provider_business_id, provider_name, title, description,
  field_id, amount, amount_unit, slots, benefits, min_gpa, min_training_score, min_study_year, max_study_year,
  language_requirement, other_requirement, deadline, is_featured, status)
VALUES
 (9051,'UIT-INOV-2026','Research_Fund','University',NULL,'Quỹ Phát triển UIT','Quỹ tài trợ Đổi mới sáng tạo 2026',
  'Tài trợ kinh phí thực hiện đề tài nghiên cứu về trí tuệ nhân tạo và vi mạch bán dẫn do nhóm sinh viên hoặc giảng viên đề xuất. Đề xuất gồm mục tiêu, kế hoạch 6–12 tháng và dự toán.',
  1,500000000,'Max_Per_Project',5,'+ Mentor là giảng viên UIT; + Được công bố kết quả trên cổng UIT Connect',NULL,NULL,NULL,NULL,NULL,'Đề xuất đề tài kèm dự toán',CURRENT_DATE+30,true,'Open'),
 (9052,'VTECH-AI-2026','Scholarship','Business',9501,'V-Tech Global','Học bổng Tài năng Trí tuệ Nhân tạo V-Tech 2026',
  'Dành cho sinh viên có nền tảng học máy tốt, muốn tham gia dự án AI và tự động hóa thanh toán tại V-Tech. Học bổng gồm hỗ trợ học phí và cơ hội thực tập có lương.',
  1,35000000,'Per_Slot',5,'+ Thực tập có lương; + Mentor kỹ sư V-Tech',8.0,NULL,3,4,NULL,NULL,CURRENT_DATE+24,false,'Open'),
 (9053,'FPT-AIC-2026','Scholarship','Business',9511,'FPT Software AIC','Học bổng AI Engineer tập sự FPT Software AIC',
  'Học bổng cho sinh viên muốn trở thành kỹ sư AI: được đào tạo về MLOps, thị giác máy tính và tham gia dự án thật cùng AI Center.',
  1,30000000,'Per_Slot',10,'+ Cơ hội nhận việc sau tốt nghiệp',7.5,80,3,4,NULL,NULL,CURRENT_DATE+35,false,'Open'),
 (9054,'VCS-CYBER-2026','Scholarship','Business',9512,'Viettel Cyber Security','Học bổng An ninh mạng Viettel Cyber Security',
  'Dành cho sinh viên đam mê an toàn thông tin: tham gia đội Red/Blue team, thực hành CTF và làm việc cùng chuyên gia của Viettel Cyber Security.',
  6,30000000,'Per_Slot',8,'+ Đào tạo chứng chỉ bảo mật; + Mentor 1-1',7.5,NULL,2,4,NULL,NULL,CURRENT_DATE+29,false,'Open'),
 (9055,'BOSCH-IOT-2026','Scholarship','Business',9513,'Bosch Global Software','Học bổng Phần mềm ô tô & IoT Bosch',
  'Hỗ trợ sinh viên theo hướng phần mềm nhúng ô tô, AUTOSAR và IoT. Có cơ hội thực tập tại Bosch Global Software Technologies.',
  5,40000000,'Per_Slot',4,'+ Thực tập hè; + Tham quan phòng thí nghiệm',8.0,80,3,4,'Tiếng Anh giao tiếp tốt',NULL,CURRENT_DATE+40,false,'Open'),
 (9056,'MOMO-FIN-2026','Scholarship','Business',9514,'MoMo Innovation Hub','Học bổng FinTech MoMo Innovation',
  'Học bổng cho sinh viên quan tâm thanh toán số, phân tích dữ liệu giao dịch và phát hiện gian lận. Tham gia sáng kiến của MoMo Innovation Hub.',
  10,25000000,'Per_Slot',6,'+ Mentor sản phẩm; + Hackathon nội bộ',7.8,NULL,2,4,NULL,NULL,CURRENT_DATE+27,false,'Open'),
 (9057,'VINBRAIN-HEALTH-2026','Scholarship','Business',9515,'VinBrain Healthcare AI','Học bổng AI trong Y tế VinBrain',
  'Dành cho sinh viên muốn ứng dụng thị giác máy tính vào ảnh y khoa (X-quang, CT). Làm việc cùng nhóm nghiên cứu của VinBrain.',
  11,30000000,'Per_Slot',4,'+ Truy cập bộ dữ liệu ảnh y khoa đã ẩn danh; + Hướng dẫn viết bài báo',8.0,NULL,3,4,NULL,'Có đồ án về thị giác máy tính',CURRENT_DATE+33,false,'Open'),
 (9058,'KMS-QA-2026','Scholarship','Business',9516,'KMS Technology','Học bổng Kỹ sư chất lượng phần mềm KMS',
  'Học bổng cho sinh viên theo hướng kiểm thử và đảm bảo chất lượng phần mềm: học kiểm thử tự động, CI/CD và làm dự án cùng đội QA của KMS.',
  12,20000000,'Per_Slot',10,'+ Khóa đào tạo ISTQB',7.0,NULL,2,4,NULL,NULL,CURRENT_DATE+45,false,'Open'),
 (9059,'UIT-NCKH-2026','Scholarship','University',NULL,'Quỹ Phát triển UIT','Học bổng Khuyến khích Nghiên cứu Khoa học UIT',
  'Khuyến khích sinh viên tham gia nghiên cứu khoa học: dành cho sinh viên có kết quả học tập tốt và tham gia nhóm nghiên cứu hoặc Lab của Khoa.',
  NULL,20000000,'Per_Year',20,NULL,8.0,90,NULL,NULL,NULL,'Có tham gia đề tài nghiên cứu',CURRENT_DATE+49,false,'Open'),
 (9060,'LABIC-FUND-2026','Research_Fund','Business',9518,'Lab Vi mạch số (IC Design)','Quỹ tài trợ đề tài Thiết kế vi mạch số',
  'Tài trợ đề tài thiết kế và kiểm chứng vi mạch số (RTL, FPGA) do nhóm sinh viên đề xuất, có giảng viên hướng dẫn.',
  4,100000000,'Max_Per_Project',3,'+ Sử dụng FPGA và công cụ EDA của Lab',NULL,NULL,3,4,NULL,'Đề xuất đề tài có giảng viên hướng dẫn',CURRENT_DATE+38,false,'Open'),
 (9061,'VNPT-NLP-2026','Research_Fund','Business',9524,'VNPT AI','Quỹ tài trợ đề tài Xử lý ngôn ngữ tiếng Việt',
  'Tài trợ đề tài xử lý ngôn ngữ tự nhiên cho tiếng Việt (nhận dạng giọng nói, tóm tắt, hỏi đáp) với dữ liệu và hạ tầng tính toán do VNPT AI hỗ trợ.',
  3,150000000,'Max_Per_Project',2,'+ Tài nguyên GPU; + Dữ liệu huấn luyện',NULL,NULL,NULL,NULL,NULL,'Đề xuất đề tài kèm kế hoạch thực nghiệm',CURRENT_DATE+42,false,'Open')
ON CONFLICT (program_id) DO UPDATE SET
  deadline = EXCLUDED.deadline, status = 'Open', title = EXCLUDED.title, description = EXCLUDED.description,
  amount = EXCLUDED.amount, benefits = EXCLUDED.benefits;

-- Khoa được nhận (không ghi dòng nào = mọi khoa)
DELETE FROM scholarship_eligible_faculty WHERE program_id BETWEEN 9051 AND 9061;
INSERT INTO scholarship_eligible_faculty (program_id, faculty_id) VALUES
 (9052,1),(9052,3),(9053,1),(9053,4),(9054,5),(9054,6),(9055,2),(9055,4),(9057,1),(9057,3),(9060,2);
