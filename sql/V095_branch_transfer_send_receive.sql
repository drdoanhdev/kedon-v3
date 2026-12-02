-- V095: Chuyển kho Gửi → Đang chuyển → Nhận
-- Chạy trên Supabase SQL Editor (hoặc migration runner).
-- Giữ status legacy: pending=nháp, approved=đang chuyển, completed=đã nhận.
-- shipped_at phân biệt approved mới (đã trừ kho) vs approved cũ (chưa trừ).

-- 1) Schema
ALTER TABLE branch_transfers
  ADD COLUMN IF NOT EXISTS so_luong_nhan INTEGER NULL,
  ADD COLUMN IF NOT EXISTS shipped_at TIMESTAMPTZ NULL;

COMMENT ON COLUMN branch_transfers.so_luong_nhan IS 'Số lượng thực nhận tại CN đích (có thể < so_luong gửi)';
COMMENT ON COLUMN branch_transfers.shipped_at IS 'Thời điểm trừ kho CN gửi (Gửi hàng). Null + approved = phiếu duyệt cũ chưa trừ kho.';

-- 2) Dọn phiếu vật tư đang mở
-- API/UI không còn hỗ trợ vat_tu (complete cũ cũng không đụng tồn).
-- Xoá nháp / đang duyệt / đang chuyển — an toàn vì chưa (hoặc không) trừ/cộng kho thật.
-- Log audit (nếu có) theo ON DELETE CASCADE.
DELETE FROM branch_transfers
WHERE loai = 'vat_tu'
  AND status IN ('pending', 'approved');

-- Phiếu vat_tu đã "completed" cũng không đổi tồn — đánh dấu cancelled để khỏi hiểu nhầm lịch sử.
UPDATE branch_transfers
SET
  status = 'cancelled',
  ghi_chu = COALESCE(
    NULLIF(trim(ghi_chu), ''),
    'V095: huỷ phiếu vật tư giả (không từng cập nhật tồn)'
  ),
  updated_at = now()
WHERE loai = 'vat_tu'
  AND status = 'completed';

-- 3) Không xoá:
-- - patient_transfers / BenhNhan (BN cách ly chỉ đổi UX, không purge)
-- - phiếu lens/gong/thuoc (kể cả pending/approved) — vẫn nhận được bằng luồng mới
-- - branch_transfer_inventory_logs của phiếu thật
