export type PhamVi = 'noi_bo' | 'khach_hang';
export type LoaiViec = 'general' | 'policy' | 'training' | 'inventory' | 'other';
export type DoUuTien = 'low' | 'normal' | 'high' | 'urgent';
export type TrangThai = 'chua_lam' | 'dang_lam' | 'hoan_thanh' | 'da_huy';
export type ViewMode = 'list' | 'kanban';

export interface Member {
  id: string;
  email: string;
  display_name?: string;
  full_name?: string;
  role?: string;
}

export interface NhacViecPatient {
  id: number;
  ten: string | null;
  dienthoai?: string | null;
  mabenhnhan?: string | null;
}

export interface NhacViec {
  id: number;
  tieu_de: string;
  mo_ta: string | null;
  loai: LoaiViec;
  do_uu_tien: DoUuTien;
  trang_thai: TrangThai;
  pham_vi: PhamVi;
  benhnhan_id: number | null;
  assigned_to: string | null;
  created_by: string;
  han_chot: string | null;
  hoan_thanh_luc: string | null;
  created_at: string;
  branch_id: string | null;
  creator?: { id: string; email: string } | null;
  assignee?: { id: string; email: string } | null;
  benhnhan?: NhacViecPatient | null;
}

export type TaskFormState = {
  tieu_de: string;
  mo_ta: string;
  loai: LoaiViec;
  do_uu_tien: DoUuTien;
  pham_vi: PhamVi;
  benhnhan_id: string;
  benhnhan_ten: string;
  assigned_to: string;
  han_chot: string;
};
