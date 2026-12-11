import type { DoUuTien, LoaiViec, PhamVi, TrangThai } from './types';

export const VALID_LOAI: LoaiViec[] = ['general', 'policy', 'training', 'inventory', 'other'];
export const VALID_UU_TIEN: DoUuTien[] = ['low', 'normal', 'high', 'urgent'];
export const VALID_TRANG_THAI: TrangThai[] = ['chua_lam', 'dang_lam', 'hoan_thanh', 'da_huy'];
export const VALID_PHAM_VI: PhamVi[] = ['noi_bo', 'khach_hang'];
export const OPEN_TASK_STATUSES = new Set<string>(['chua_lam', 'dang_lam']);
