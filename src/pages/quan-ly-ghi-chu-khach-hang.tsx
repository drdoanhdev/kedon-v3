import { useEffect } from 'react';
import { useRouter } from 'next/router';
import ProtectedRoute from '../components/ProtectedRoute';

/** Redirect cũ → hub Việc cần làm (tab Ghi chú BN). */
export default function QuanLyGhiChuKhachHangRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/nhac-viec?tab=ghi_chu');
  }, [router]);

  return (
    <ProtectedRoute>
      <div className="flex justify-center py-20 text-sm text-gray-400">
        Đang chuyển tới Việc cần làm → Ghi chú BN...
      </div>
    </ProtectedRoute>
  );
}
