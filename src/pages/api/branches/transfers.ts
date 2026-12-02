// API: Điều chuyển kho — Gửi → Đang chuyển → Nhận
import { NextApiRequest, NextApiResponse } from 'next';
import {
  requireTenant,
  resolveBranchAccess,
  requireFeature,
  supabaseAdmin as supabase,
  setNoCacheHeaders,
} from '../../../lib/tenantApi';
import {
  creditDestinationStock,
  deductSourceStock,
  recordInventoryTransferLog,
  restoreSourceStock,
  validateSourceAvailability,
} from '../../../lib/branches/transferInventory';
import {
  TRANSFER_STATUS,
  isDraftLike,
  isInTransitLike,
  needsDeductOnReceive,
  normalizeLoai,
} from '../../../lib/branches/transferStatus';

const TRANSFER_SELECT = `
  *,
  from_branch:branches!branch_transfers_from_branch_id_fkey(id, ten_chi_nhanh),
  to_branch:branches!branch_transfers_to_branch_id_fkey(id, ten_chi_nhanh)
`;

const parsePositiveInt = (value: unknown): number => {
  const n = Number.parseInt(String(value), 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

function parseItemId(raw: unknown): number {
  return Number.parseInt(String(raw), 10);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  setNoCacheHeaders(res);

  const ctx = await requireTenant(req, res);
  if (!ctx) return;
  if (!(await requireFeature(ctx, res, 'branch_transfer', 'manage_inventory'))) return;
  const branchAccess = await resolveBranchAccess(ctx, res, { requireForStaff: true, allowAllForOwner: true });
  if (!branchAccess) return;

  const { tenantId, userId } = ctx;
  const { branchId } = branchAccess;
  const isAdminRole = ctx.role === 'owner' || ctx.role === 'admin';

  try {
    if (req.method === 'GET') {
      const { status, from_branch_id, to_branch_id, loai, page = '1', limit = '50' } = req.query;
      const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
      const limitNum = Math.min(100, parseInt(limit as string, 10) || 50);
      const offset = (pageNum - 1) * limitNum;

      let query = supabase
        .from('branch_transfers')
        .select(TRANSFER_SELECT, { count: 'exact' })
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false })
        .range(offset, offset + limitNum - 1);

      if (status) query = query.eq('status', status);
      if (from_branch_id) query = query.eq('from_branch_id', from_branch_id);
      if (to_branch_id) query = query.eq('to_branch_id', to_branch_id);
      if (loai) query = query.eq('loai', loai);
      if (branchId) query = query.or(`from_branch_id.eq.${branchId},to_branch_id.eq.${branchId}`);

      const { data, error, count } = await query;
      if (error) throw error;
      return res.status(200).json({ data: data || [], total: count || 0, page: pageNum, limit: limitNum });
    }

    if (req.method === 'POST') {
      const { from_branch_id, to_branch_id, loai, item_id, ten_san_pham, so_luong, don_gia, ghi_chu, send_now } = req.body;
      const itemId = parseItemId(item_id);
      const soLuong = parsePositiveInt(so_luong);

      if (!from_branch_id || !to_branch_id || !loai || !item_id || !so_luong || Number.isNaN(itemId)) {
        return res.status(400).json({ error: 'Thiếu thông tin: from_branch_id, to_branch_id, loai, item_id, so_luong' });
      }
      if (from_branch_id === to_branch_id) {
        return res.status(400).json({ error: 'Chi nhánh gửi và nhận phải khác nhau' });
      }
      if (soLuong <= 0) return res.status(400).json({ error: 'Số lượng phải lớn hơn 0' });
      if (loai === 'vat_tu') {
        return res.status(400).json({ error: 'Điều chuyển vật tư tạm thời chưa hỗ trợ (chưa có tồn theo chi nhánh)' });
      }
      try {
        normalizeLoai(loai);
      } catch (e: unknown) {
        return res.status(400).json({ error: e instanceof Error ? e.message : 'Loại hàng không hợp lệ' });
      }
      if (branchId && !isAdminRole && from_branch_id !== branchId) {
        return res.status(403).json({ error: 'Bạn chỉ được tạo phiếu xuất từ chi nhánh đang được phân công' });
      }

      const { data: branches } = await supabase
        .from('branches')
        .select('id')
        .eq('tenant_id', tenantId)
        .in('id', [from_branch_id, to_branch_id]);
      if (!branches || branches.length !== 2) {
        return res.status(400).json({ error: 'Chi nhánh không hợp lệ' });
      }

      try {
        await validateSourceAvailability(supabase, tenantId, from_branch_id, loai, itemId, soLuong);
      } catch (e: unknown) {
        return res.status(400).json({ error: e instanceof Error ? e.message : 'Tồn kho nguồn không hợp lệ' });
      }

      const { data, error } = await supabase
        .from('branch_transfers')
        .insert({
          tenant_id: tenantId,
          from_branch_id,
          to_branch_id,
          loai,
          item_id: String(itemId),
          ten_san_pham: ten_san_pham || null,
          so_luong: soLuong,
          don_gia: don_gia ? parseInt(String(don_gia), 10) : 0,
          ghi_chu: ghi_chu || null,
          status: TRANSFER_STATUS.DRAFT,
          nguoi_tao: userId,
        })
        .select(TRANSFER_SELECT)
        .single();
      if (error) throw error;

      if (send_now) {
        try {
          const sent = await dispatchTransfer(tenantId, userId, data, branchId, isAdminRole);
          return res.status(201).json(sent);
        } catch (sendErr: unknown) {
          await supabase.from('branch_transfers').delete().eq('id', data.id).eq('tenant_id', tenantId);
          throw sendErr;
        }
      }
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const { id, action, so_luong_nhan, ghi_chu } = req.body;
      if (!id || !action) return res.status(400).json({ error: 'Thiếu id và action' });

      const { data: transfer } = await supabase
        .from('branch_transfers')
        .select('*')
        .eq('id', id)
        .eq('tenant_id', tenantId)
        .maybeSingle();
      if (!transfer) return res.status(404).json({ error: 'Không tìm thấy phiếu điều chuyển' });
      if (branchId && !isAdminRole && transfer.from_branch_id !== branchId && transfer.to_branch_id !== branchId) {
        return res.status(403).json({ error: 'Bạn không có quyền xử lý phiếu điều chuyển này' });
      }

      // Legacy aliases → new actions
      const normalizedAction =
        action === 'approve' || action === 'complete_legacy_send'
          ? 'send'
          : action === 'complete'
            ? 'receive'
            : action;

      if (normalizedAction === 'send') {
        const updated = await dispatchTransfer(tenantId, userId, transfer, branchId, isAdminRole);
        return res.status(200).json(updated);
      }

      if (normalizedAction === 'receive') {
        const updated = await receiveTransfer(
          tenantId,
          userId,
          transfer,
          branchId,
          isAdminRole,
          so_luong_nhan,
          typeof ghi_chu === 'string' ? ghi_chu : undefined,
        );
        return res.status(200).json(updated);
      }

      if (normalizedAction === 'cancel' || normalizedAction === 'reject') {
        const updated = await cancelTransfer(tenantId, userId, transfer, branchId, isAdminRole, normalizedAction === 'reject');
        return res.status(200).json(updated);
      }

      return res.status(400).json({ error: 'Action không hợp lệ (send | receive | cancel)' });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err: unknown) {
    console.error('branch-transfers API error:', err);
    const message = err instanceof Error ? err.message : 'Lỗi server';
    const status = message.includes('không đủ') || message.includes('Không thể') || message.includes('chỉ được')
      ? 400
      : 500;
    return res.status(status).json({ error: message });
  }
}

async function dispatchTransfer(
  tenantId: string,
  userId: string,
  transfer: Record<string, unknown>,
  branchId: string | null,
  isAdminRole: boolean,
) {
  const status = String(transfer.status);
  if (!isDraftLike(status)) {
    throw new Error(`Không thể gửi hàng từ trạng thái ${status}`);
  }
  if (branchId && !isAdminRole && transfer.from_branch_id !== branchId) {
    throw new Error('Bạn chỉ được gửi hàng từ chi nhánh của mình');
  }

  const itemId = parseItemId(transfer.item_id);
  const soLuong = parsePositiveInt(transfer.so_luong);
  if (Number.isNaN(itemId) || soLuong <= 0) throw new Error('Phiếu có dữ liệu item/so_luong không hợp lệ');
  normalizeLoai(String(transfer.loai));

  const shippedAt = new Date().toISOString();
  let { data: locked, error: lockErr } = await supabase
    .from('branch_transfers')
    .update({
      status: TRANSFER_STATUS.IN_TRANSIT,
      shipped_at: shippedAt,
      nguoi_duyet: userId,
    })
    .eq('id', transfer.id)
    .eq('tenant_id', tenantId)
    .eq('status', status)
    .select(TRANSFER_SELECT)
    .maybeSingle();

  // Backward-compatible khi chưa chạy V095 (thiếu cột shipped_at)
  if (lockErr && (lockErr.code === '42703' || String(lockErr.message || '').includes('shipped_at'))) {
    const retry = await supabase
      .from('branch_transfers')
      .update({
        status: TRANSFER_STATUS.IN_TRANSIT,
        nguoi_duyet: userId,
      })
      .eq('id', transfer.id)
      .eq('tenant_id', tenantId)
      .eq('status', status)
      .select(TRANSFER_SELECT)
      .maybeSingle();
    locked = retry.data;
    lockErr = retry.error;
  }
  if (lockErr) throw lockErr;
  if (!locked) throw new Error('Phiếu đã được xử lý bởi yêu cầu khác, vui lòng tải lại');

  try {
    await deductSourceStock(supabase, tenantId, locked as never, itemId, soLuong);
  } catch (stockErr) {
    await supabase
      .from('branch_transfers')
      .update({ status, shipped_at: null, nguoi_duyet: null })
      .eq('id', transfer.id)
      .eq('tenant_id', tenantId)
      .eq('status', TRANSFER_STATUS.IN_TRANSIT);
    throw stockErr;
  }

  return locked;
}

async function receiveTransfer(
  tenantId: string,
  userId: string,
  transfer: Record<string, unknown>,
  branchId: string | null,
  isAdminRole: boolean,
  soLuongNhanRaw: unknown,
  ghiChu?: string,
) {
  const status = String(transfer.status);
  if (branchId && !isAdminRole && transfer.to_branch_id !== branchId) {
    throw new Error('Bạn chỉ được nhận hàng tại chi nhánh của mình');
  }

  const itemId = parseItemId(transfer.item_id);
  const soLuongGui = parsePositiveInt(transfer.so_luong);
  if (Number.isNaN(itemId) || soLuongGui <= 0) throw new Error('Phiếu có dữ liệu item/so_luong không hợp lệ');
  normalizeLoai(String(transfer.loai));

  const requestedNhan =
    soLuongNhanRaw === undefined || soLuongNhanRaw === null || soLuongNhanRaw === ''
      ? soLuongGui
      : parsePositiveInt(soLuongNhanRaw);
  if (requestedNhan <= 0) throw new Error('Số lượng nhận phải lớn hơn 0');
  if (requestedNhan > soLuongGui) throw new Error('Số lượng nhận không được lớn hơn số lượng gửi');

  if (!isInTransitLike(status)) {
    if (isDraftLike(status)) {
      throw new Error('Phiếu còn ở trạng thái nháp — hãy Gửi hàng trước khi nhận');
    }
    throw new Error(`Không thể nhận hàng từ trạng thái ${status}`);
  }
  const needsSourceDeduct = needsDeductOnReceive({
    status,
    shipped_at: typeof transfer.shipped_at === 'string' ? transfer.shipped_at : null,
  });


  const completedAt = new Date().toISOString();
  const updatePayload: Record<string, unknown> = {
    status: TRANSFER_STATUS.RECEIVED,
    nguoi_duyet: userId,
    completed_at: completedAt,
    so_luong_nhan: requestedNhan,
  };
  if (ghiChu !== undefined) updatePayload.ghi_chu = ghiChu;

  let { data: locked, error: lockErr } = await supabase
    .from('branch_transfers')
    .update(updatePayload)
    .eq('id', transfer.id)
    .eq('tenant_id', tenantId)
    .eq('status', status)
    .select(TRANSFER_SELECT)
    .maybeSingle();

  if (lockErr && (lockErr.code === '42703' || String(lockErr.message || '').includes('so_luong_nhan'))) {
    const { so_luong_nhan: _omit, ...withoutQty } = updatePayload;
    const retry = await supabase
      .from('branch_transfers')
      .update(withoutQty)
      .eq('id', transfer.id)
      .eq('tenant_id', tenantId)
      .eq('status', status)
      .select(TRANSFER_SELECT)
      .maybeSingle();
    locked = retry.data;
    lockErr = retry.error;
  }
  if (lockErr) throw lockErr;
  if (!locked) throw new Error('Phiếu đã được xử lý bởi yêu cầu khác, vui lòng tải lại');

  try {
    if (needsSourceDeduct) {
      await deductSourceStock(supabase, tenantId, locked as never, itemId, soLuongGui);
    }
    const completionResult = await creditDestinationStock(
      supabase,
      tenantId,
      locked as never,
      itemId,
      requestedNhan,
    );
    const shortfall = soLuongGui - requestedNhan;
    if (shortfall > 0) {
      // Phần thiếu hoàn về kho gửi (đã trừ khi Gửi / khi legacy approve)
      await restoreSourceStock(supabase, locked as never, itemId, shortfall);
    }
    await recordInventoryTransferLog(supabase, locked as never, completionResult, requestedNhan);
  } catch (stockErr) {
    await supabase
      .from('branch_transfers')
      .update({
        status,
        completed_at: null,
        so_luong_nhan: null,
      })
      .eq('id', transfer.id)
      .eq('tenant_id', tenantId)
      .eq('status', TRANSFER_STATUS.RECEIVED);
    throw stockErr;
  }

  return locked;
}

async function cancelTransfer(
  tenantId: string,
  userId: string,
  transfer: Record<string, unknown>,
  branchId: string | null,
  isAdminRole: boolean,
  asReject: boolean,
) {
  const status = String(transfer.status);
  if (isDraftLike(status)) {
    // ok
  } else   if (isInTransitLike(status)) {
    if (branchId && !isAdminRole && transfer.from_branch_id !== branchId) {
      throw new Error('Chỉ chi nhánh gửi mới được hủy phiếu đang chuyển');
    }
  } else if (!isDraftLike(status)) {
    throw new Error(`Không thể hủy phiếu ở trạng thái ${status}`);
  }

  const newStatus = asReject && isDraftLike(status) ? TRANSFER_STATUS.REJECTED : TRANSFER_STATUS.CANCELLED;
  const { data: locked, error } = await supabase
    .from('branch_transfers')
    .update({ status: newStatus, nguoi_duyet: userId })
    .eq('id', transfer.id)
    .eq('tenant_id', tenantId)
    .eq('status', status)
    .select(TRANSFER_SELECT)
    .maybeSingle();
  if (error) throw error;
  if (!locked) throw new Error('Phiếu đã được xử lý bởi yêu cầu khác, vui lòng tải lại');

  // Chỉ hoàn tồn khi đã trừ kho (có shipped_at)
  if (isInTransitLike(status) && transfer.shipped_at) {
    const itemId = parseItemId(transfer.item_id);
    const soLuong = parsePositiveInt(transfer.so_luong);
    if (!Number.isNaN(itemId) && soLuong > 0) {
      await restoreSourceStock(supabase, locked as never, itemId, soLuong);
    }
  }

  return locked;
}
