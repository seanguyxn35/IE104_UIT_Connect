// DN-05: đăng một bài toán R&D và gửi Admin duyệt.
// Ghi business_problem + problem_skill + problem_milestone bằng hàm CSDL tao_bai_toan_rd (migration 016):
// một transaction, lỗi ở bước nào cũng không để lại dữ liệu dở dang. Hàm cũng sinh mã bài RD-<năm>-<số>.
// Doanh nghiệp chưa xác minh vẫn đăng được (quyết định 26/11/2026).
import { supabase } from '../../db.js';
import { AppError } from '../../shared/errors.js';

const ERRORS = {
  BUSINESS_NOT_FOUND: () => new AppError(404, 'BUSINESS_NOT_FOUND', 'Không tìm thấy hồ sơ doanh nghiệp.'),
  FIELD_NOT_FOUND: () => new AppError(400, 'FIELD_NOT_FOUND', 'Lĩnh vực đã chọn không tồn tại.'),
};

const ERRORS_SUA_XOA = {
  NOT_FOUND: () => new AppError(404, 'PROBLEM_NOT_FOUND', 'Không tìm thấy bài toán.'),
  INVALID_STATE: (d) => new AppError(409, 'INVALID_STATE', d.status === 'Pending_Approval'
    ? 'Bài toán đang chờ Admin duyệt nên chưa sửa được.'
    : 'Chỉ sửa được bài toán đang mở hoặc bị từ chối.'),
  FIELD_NOT_FOUND: () => new AppError(400, 'FIELD_NOT_FOUND', 'Lĩnh vực đã chọn không tồn tại.'),
  IN_PROGRESS: () => new AppError(409, 'IN_PROGRESS', 'Bài toán đang thực hiện theo thỏa thuận đã ký nên không xóa được.'),
  REASON_REQUIRED: () => new AppError(400, 'REASON_REQUIRED', 'Bài toán đã được duyệt: cần nêu lý do xóa (ít nhất 10 ký tự).'),
};

export async function listOptions() {
  const { data, error } = await supabase.from('field').select('field_id, name').order('name');
  if (error) throw error;
  return { fields: data.map((f) => ({ fieldId: f.field_id, name: f.name })) };
}

// input đã qua docBaiToan(); businessId lấy từ phiên đăng nhập
export async function createProblem(businessId, input) {
  const { data, error } = await supabase.rpc('tao_bai_toan_rd', { p_business_id: businessId, p_data: input });
  if (error) throw error;
  if (data.error) throw ERRORS[data.error]();
  return { problemId: data.problemId, code: data.code, status: 'Pending_Approval' };
}

// Sửa bài của chính doanh nghiệp (hàm CSDL sua_bai_toan_rd, migration 024): bài đang mở hoặc bị từ chối → chờ Admin duyệt lại.
export async function updateProblem(businessId, code, input) {
  const { data, error } = await supabase.rpc('sua_bai_toan_rd', { p_business_id: businessId, p_code: code, p_data: input });
  if (error) throw error;
  if (data.error) throw ERRORS_SUA_XOA[data.error](data);
  return { code: data.code, status: data.status };
}

// Xóa mềm (hàm CSDL xoa_bai_toan_rd, migration 024). Bài đã từng được duyệt phải có lý do.
export async function deleteProblem(businessId, code, reason) {
  const { data, error } = await supabase.rpc('xoa_bai_toan_rd', { p_business_id: businessId, p_code: code, p_reason: reason });
  if (error) throw error;
  if (data.error) throw ERRORS_SUA_XOA[data.error](data);
  return { code: data.code, declinedProposals: data.declined };
}
