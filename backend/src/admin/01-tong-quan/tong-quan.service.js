// Tổng quan Admin: số việc đang chờ. Đếm bằng truy vấn count của CSDL (không tải dòng về tự đếm).
import { supabase } from '../../db.js';

async function dem(truyVan) {
  const { count, error } = await truyVan;
  if (error) throw error;
  return count ?? 0;
}

export async function getOverview() {
  const dn = () => supabase.from('business_profile').select('business_id', { count: 'exact', head: true });
  const bai = () => supabase.from('business_problem').select('problem_id', { count: 'exact', head: true });
  const [baiCho, baiMo, baiTuChoi, dnChoCoGiayTo, dnChoThieuGiayTo, dnDaXacMinh, dnTuChoi] = await Promise.all([
    dem(bai().eq('status', 'Pending_Approval')),
    dem(bai().in('status', ['Open', 'In_Progress'])),
    dem(bai().eq('status', 'Rejected')),
    dem(dn().eq('verified_status', 'Pending').not('license_file_url', 'is', null)),
    dem(dn().eq('verified_status', 'Pending').is('license_file_url', null)),
    dem(dn().eq('verified_status', 'Verified')),
    dem(dn().eq('verified_status', 'Rejected')),
  ]);
  return {
    problems: { pending: baiCho, published: baiMo, rejected: baiTuChoi },
    businesses: { pendingWithLicense: dnChoCoGiayTo, pendingNoLicense: dnChoThieuGiayTo, verified: dnDaXacMinh, rejected: dnTuChoi },
  };
}
