import type { Member, NhacViec, TrangThai } from './types';

export function formatHanChotDate(d: string | null | undefined): string {
  if (!d) return '';
  const parts = d.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return d;
}

export function isOverdue(han_chot: string | null, trang_thai: TrangThai): boolean {
  if (!han_chot || trang_thai === 'hoan_thanh' || trang_thai === 'da_huy') return false;
  return new Date(han_chot) < new Date(new Date().toISOString().split('T')[0]);
}

export function getAssigneeName(item: NhacViec, members: Member[]): string {
  if (!item.assigned_to) return 'Tất cả';
  const m = members.find((member) => member.id === item.assigned_to);
  return m?.display_name || m?.full_name || m?.email?.split('@')[0] || 'Nhân viên';
}

export function memberLabel(m: Member): string {
  return m.display_name || m.full_name || m.email?.split('@')[0] || m.email;
}
