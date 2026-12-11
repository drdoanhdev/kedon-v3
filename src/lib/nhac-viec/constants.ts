import { AlertTriangle, Flag } from 'lucide-react';
import type { DoUuTien, LoaiViec, PhamVi, TaskFormState, TrangThai } from './types';

export {
  OPEN_TASK_STATUSES,
  VALID_LOAI,
  VALID_PHAM_VI,
  VALID_TRANG_THAI,
  VALID_UU_TIEN,
} from './valid';

export const LOAI_MAP: Record<LoaiViec, { label: string; color: string; bg: string }> = {
  general: { label: 'Chung', color: 'text-gray-700', bg: 'bg-gray-100' },
  policy: { label: 'Chính sách', color: 'text-blue-700', bg: 'bg-blue-100' },
  training: { label: 'Đào tạo', color: 'text-purple-700', bg: 'bg-purple-100' },
  inventory: { label: 'Kho hàng', color: 'text-orange-700', bg: 'bg-orange-100' },
  other: { label: 'Khác', color: 'text-slate-700', bg: 'bg-slate-100' },
};

export const UU_TIEN_MAP: Record<DoUuTien, { label: string; color: string; icon: typeof Flag }> = {
  low: { label: 'Thấp', color: 'text-gray-400', icon: Flag },
  normal: { label: 'Bình thường', color: 'text-blue-500', icon: Flag },
  high: { label: 'Cao', color: 'text-orange-500', icon: Flag },
  urgent: { label: 'Khẩn', color: 'text-red-600', icon: AlertTriangle },
};

export const TRANG_THAI_MAP: Record<TrangThai, { label: string; color: string; bg: string; border: string }> = {
  chua_lam: { label: 'Cần làm', color: 'text-gray-700', bg: 'bg-gray-50', border: 'border-gray-200' },
  dang_lam: { label: 'Đang làm', color: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200' },
  hoan_thanh: { label: 'Xong', color: 'text-green-700', bg: 'bg-green-50', border: 'border-green-200' },
  da_huy: { label: 'Đã hủy', color: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200' },
};

export const PHAM_VI_MAP: Record<PhamVi, { label: string; color: string; bg: string }> = {
  noi_bo: { label: 'Nội bộ', color: 'text-slate-700', bg: 'bg-slate-100' },
  khach_hang: { label: 'Khách hàng', color: 'text-teal-700', bg: 'bg-teal-50' },
};

export const KANBAN_COLUMNS: TrangThai[] = ['chua_lam', 'dang_lam', 'hoan_thanh'];

export const EMPTY_FORM: TaskFormState = {
  tieu_de: '',
  mo_ta: '',
  loai: 'general',
  do_uu_tien: 'normal',
  pham_vi: 'noi_bo',
  benhnhan_id: '',
  benhnhan_ten: '',
  assigned_to: '',
  han_chot: '',
};
