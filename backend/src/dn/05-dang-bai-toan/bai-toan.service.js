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
