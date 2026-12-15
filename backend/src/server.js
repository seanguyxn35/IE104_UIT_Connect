// Máy chủ UIT Connect: phục vụ API và thư mục frontend/ trên cùng một địa chỉ
// (giao diện gọi /api/... cùng nguồn nên không vướng CORS).
// Chạy: cd backend && npm start  ->  http://localhost:3000/pages/sv/07_cho-ghep-nhom.html
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { AppError } from './shared/errors.js';
import { labApplicationsRouter } from './sv/07-cho-ghep-nhom/ung-tuyen-lab.routes.js';
import { labTopicsRouter } from './sv/07-cho-ghep-nhom/de-tai-lab.routes.js';
import { teamRecruitmentsMarketRouter } from './sv/07-cho-ghep-nhom/tin-tuyen-nhom.routes.js';
import { studentSearchRouter } from './sv/01-trang-chu/tim-kiem.routes.js';
import { studentResourcesRouter } from './sv/02-kho-tai-nguyen/kho-tai-nguyen.routes.js';
import { studentSavedResourcesRouter } from './sv/12-kho-da-luu/kho-da-luu.routes.js';
import { advisorsRouter } from './sv/08-co-van/danh-ba-giang-vien.routes.js';
import { advisorRequestsRouter } from './sv/08-co-van/yeu-cau-co-van.routes.js';
import { studentSkillsRouter } from './sv/04-ho-so-nang-luc-cv/ky-nang.routes.js';
import { studentAvatarRouter } from './sv/04-ho-so-nang-luc-cv/anh-dai-dien.routes.js';
import { profileVisibilityRouter } from './sv/04-ho-so-nang-luc-cv/che-do-hien-thi.routes.js';
import { studentProfileRouter } from './sv/04-ho-so-nang-luc-cv/lien-ket.routes.js';
import { studentCvRouter } from './sv/04-ho-so-nang-luc-cv/cv.routes.js';
import { studentAchievementsRouter } from './sv/04-ho-so-nang-luc-cv/thanh-tich.routes.js';
import { studentShowcaseRouter } from './sv/04-ho-so-nang-luc-cv/cong-trinh-trung-bay.routes.js';
import { studentProjectsRouter } from './sv/05-de-tai-cua-toi/de-tai.routes.js';
import { teamProfileRouter } from './sv/06-quan-tri-nhom/ho-so-nhom.routes.js';
import { teamAvatarRouter } from './sv/06-quan-tri-nhom/anh-nhom.routes.js';
import { teamInviteRouter, myInvitationRouter } from './sv/06-quan-tri-nhom/loi-moi.routes.js';
import { studentTeamsRouter } from './sv/06-quan-tri-nhom/don-gia-nhap.routes.js';
import { teamMemberRouter } from './sv/06-quan-tri-nhom/thanh-vien.routes.js';
import { teamRecruitmentRouter } from './sv/06-quan-tri-nhom/tin-tuyen.routes.js';
import { teamPortfolioRouter } from './sv/06-quan-tri-nhom/thanh-tich-nhom.routes.js';
import { studentScholarshipsRouter } from './sv/10-hoc-bong-tai-tro/hoc-bong.routes.js';
import { businessScholarshipsRouter } from './dn/10-hoc-bong-tai-tro/hoc-bong.routes.js';
import { businessProfileRouter } from './dn/02-03-ho-so-doanh-nghiep/ho-so.routes.js';
import { adminOverviewRouter } from './admin/01-tong-quan/tong-quan.routes.js';
import { adminScholarshipsRouter } from './admin/05-duyet-hoc-bong/duyet-hoc-bong.routes.js';
import { adminProblemsRouter } from './admin/02-duyet-bai-toan/duyet-bai-toan.routes.js';
import { adminBusinessesRouter } from './admin/03-duyet-doanh-nghiep/duyet-doanh-nghiep.routes.js';
import { adminLogRouter } from './admin/04-nhat-ky-duyet/nhat-ky.routes.js';
import { businessInboxRouter } from './dn/08-hop-thu-ket-noi/hop-thu.routes.js';
import { businessNegotiationsRouter } from './dn/09-16-dam-phan/dam-phan.routes.js';
import { businessDashboardRouter } from './dn/01-ban-lam-viec/ban-lam-viec.routes.js';
import { studentRdProblemsRouter } from './sv/09-13-bai-toan-rd/bai-toan-rd.routes.js';
import { businessProblemsRouter } from './dn/05-dang-bai-toan/bai-toan.routes.js';
import { dangKyRouter } from './auth/dang-ky.routes.js';
import { accountRouter } from './auth/tai-khoan.routes.js';
import { authRouter } from './auth/auth.routes.js';
import { publicRouter } from './public/public.routes.js';
import { uploadsRouter } from './shared/taiTepLon.js';
import { napPhien, chiChoVaiTro } from './shared/authMiddleware.js';

const app = express();
const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend');

app.use('/api/business-problems/import/confirm', express.json({ limit: '1mb' }));
app.use(express.json());

// Ghi log mỗi yêu cầu API (đối chiếu với tab Network khi kiểm thử). Không ghi mật khẩu, mã xác thực, token.
const TRUONG_AN = new Set(['password', 'newPassword', 'currentPassword', 'code', 'resetToken']);
function noiDungLog(body) {
  if (Buffer.isBuffer(body)) return `<tệp ${body.length} byte>`;
  return JSON.stringify(body ?? {}, (k, v) => (TRUONG_AN.has(k) ? '***' : v));
}
app.use('/api', (req, res, next) => {
  const started = Date.now();
  const log = (result) =>
    console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl} ${noiDungLog(req.body)} -> ${result} (${Date.now() - started} ms)`);
  res.on('finish', () => log(res.statusCode));
  // Trình duyệt đóng kết nối trước khi máy chủ kịp trả lời
  res.on('close', () => { if (!res.writableFinished) log('đóng kết nối trước khi phản hồi'); });
  next();
});

// Không cần phiên: dữ liệu công khai cho khách, đăng nhập. Mọi API khác đọc phiên rồi kiểm tra vai trò.
app.use('/api/public', publicRouter);
app.use('/api/auth/register', dangKyRouter);
app.use('/api/auth', authRouter);
app.use('/api', napPhien);
app.use('/api/account', chiChoVaiTro('Student', 'Lecturer', 'Business'), accountRouter);
const chiSv = chiChoVaiTro('Student');
const chiDn = chiChoVaiTro('Business');
const chiAdmin = chiChoVaiTro('Admin');
app.use('/api/lab-applications', chiSv, labApplicationsRouter);
app.use('/api/lab-topics', chiSv, labTopicsRouter);
app.use('/api/team-recruitments', chiSv, teamRecruitmentsMarketRouter);
app.use('/api/student-search', chiSv, studentSearchRouter);
app.use('/api/student-resources', chiSv, studentResourcesRouter);
app.use('/api/student-saved-resources', chiSv, studentSavedResourcesRouter);
app.use('/api/advisors', chiSv, advisorsRouter);
app.use('/api/advisor-requests', chiSv, advisorRequestsRouter);
app.use('/api/student-skills', chiSv, studentSkillsRouter);
app.use('/api/student-avatar', chiSv, studentAvatarRouter);
app.use('/api/profile-visibility', chiSv, profileVisibilityRouter);
app.use('/api/student-profile', chiSv, studentProfileRouter);
app.use('/api/student-cv', chiSv, studentCvRouter);
app.use('/api/student-achievements', chiSv, studentAchievementsRouter);
app.use('/api/student-showcase', chiSv, studentShowcaseRouter);
app.use('/api/student-rd-problems', chiSv, studentRdProblemsRouter);
app.use('/api/student-scholarships', chiSv, studentScholarshipsRouter);
app.use('/api/student-projects', chiSv, studentProjectsRouter);
app.use('/api/student-teams', chiSv, teamProfileRouter, teamAvatarRouter, teamInviteRouter, teamMemberRouter,
  teamRecruitmentRouter, teamPortfolioRouter, studentTeamsRouter);
app.use('/api/student-invitations', chiSv, myInvitationRouter);
app.use('/api/business-profile', chiDn, businessProfileRouter);
app.use('/api/admin/overview', chiAdmin, adminOverviewRouter);
app.use('/api/admin/problems', chiAdmin, adminProblemsRouter);
app.use('/api/admin/scholarships', chiAdmin, adminScholarshipsRouter);
app.use('/api/admin/businesses', chiAdmin, adminBusinessesRouter);
app.use('/api/admin/moderation-log', chiAdmin, adminLogRouter);
app.use('/api/business-scholarships', chiDn, businessScholarshipsRouter);
app.use('/api/business-problems', chiDn, businessProblemsRouter);
app.use('/api/uploads', chiChoVaiTro('Student', 'Business'), uploadsRouter);
app.use('/api/business-inbox', chiDn, businessInboxRouter);
app.use('/api/business-negotiations', chiDn, businessNegotiationsRouter);
app.use('/api/business-dashboard', chiDn, businessDashboardRouter);

app.use('/api', (req, res) => {
  res.status(404).json({ code: 'NOT_FOUND', message: 'API không tồn tại.' });
});

app.use(express.static(frontendDir));

// Bộ xử lý lỗi chung: mọi lỗi đều trả về dạng { code, message }
app.use((err, req, res, next) => {
  if (err instanceof AppError) {
    return res.status(err.status).json({ code: err.code, message: err.message });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 'INVALID_INPUT', message: 'Body không phải JSON hợp lệ.' });
  }
  if (err.type === 'entity.too.large') {
    // Giới hạn lấy từ chính route (ảnh 2 MB, PDF đề tài 10 MB, PDF yêu cầu cố vấn 5 MB...)
    const mb = err.limit ? Math.round((err.limit / 1048576) * 10) / 10 : null;
    return res.status(413).json({ code: 'FILE_TOO_LARGE', message: mb ? `Tệp tối đa ${mb} MB.` : 'Tệp quá lớn.' });
  }
  console.error(err);
  res.status(500).json({ code: 'SERVER_ERROR', message: 'Có lỗi xảy ra, vui lòng thử lại.' });
});

app.listen(config.port, () => {
  console.log(`UIT Connect: http://localhost:${config.port}`);
  console.log(`SV-07:       http://localhost:${config.port}/pages/sv/07_cho-ghep-nhom.html`);
  console.log(`Xác thực:    AUTH_MODE=${config.authMode}` + (config.authMode === 'test' ? ` (gọi API không kèm phiên → SV ${config.testStudentId}, DN ${config.testBusinessId})` : ' (bắt buộc đăng nhập)'));
  console.log(`SV-09:       http://localhost:${config.port}/pages/sv/09_cong-doanh-nghiep-rd.html`);
  console.log(`DN-01:       http://localhost:${config.port}/pages/dn/01_ban-lam-viec.html`);
});
