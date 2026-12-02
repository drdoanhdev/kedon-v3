/** Status helpers — Gửi/Nhận trên status legacy (pending/approved/completed). */

export const TRANSFER_STATUS = {
  /** Nháp — chưa trừ kho */
  DRAFT: 'pending',
  /** Đang chuyển — đã trừ kho gửi (shipped_at có giá trị). Legacy approved chưa trừ nếu shipped_at null. */
  IN_TRANSIT: 'approved',
  /** Đã nhận — đã cộng kho nhận */
  RECEIVED: 'completed',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
} as const;

export const OPEN_TRANSFER_STATUSES = new Set<string>([
  TRANSFER_STATUS.DRAFT,
  TRANSFER_STATUS.IN_TRANSIT,
]);

export function isDraftLike(status: string): boolean {
  return status === TRANSFER_STATUS.DRAFT;
}

export function isInTransitLike(status: string): boolean {
  return status === TRANSFER_STATUS.IN_TRANSIT;
}

export function isReceivedLike(status: string): boolean {
  return status === TRANSFER_STATUS.RECEIVED;
}

/** Legacy approved chưa trừ kho (trước redesign Gửi/Nhận). */
export function needsDeductOnReceive(transfer: { status: string; shipped_at?: string | null }): boolean {
  return transfer.status === TRANSFER_STATUS.IN_TRANSIT && !transfer.shipped_at;
}

export function normalizeLoai(loai: string): 'lens' | 'thuoc' | 'gong' {
  if (loai === 'lens' || loai === 'thuoc' || loai === 'gong') return loai;
  throw new Error('Loại hàng chưa được hỗ trợ điều chuyển');
}
