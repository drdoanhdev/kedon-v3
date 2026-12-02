import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizeLoai } from './transferStatus';

export type TransferCompletionResult = {
  sourceItemId: number;
  destinationItemId: number;
  unitCost: number;
};

type TransferRow = {
  id: string;
  tenant_id: string;
  from_branch_id: string;
  to_branch_id: string;
  loai: string;
  don_gia?: number | null;
  ten_san_pham?: string | null;
  ghi_chu?: string | null;
  so_luong?: number;
};

const parseRpcNumber = (raw: unknown): number | null => {
  if (typeof raw === 'number') return raw;
  if (Array.isArray(raw) && typeof raw[0] === 'number') return raw[0];
  if (Array.isArray(raw) && raw[0] && typeof raw[0] === 'object') {
    const firstVal = Object.values(raw[0] as Record<string, unknown>)[0];
    return typeof firstVal === 'number' ? firstVal : null;
  }
  return null;
};

function buildLensDestinationQuery(supabase: SupabaseClient, transfer: TransferRow, srcStock: {
  hang_trong_id: number;
  sph: number;
  cyl: number;
  add_power: number | null;
  mat: string | null;
}) {
  let query = supabase
    .from('lens_stock')
    .select('id')
    .eq('tenant_id', transfer.tenant_id)
    .eq('branch_id', transfer.to_branch_id)
    .eq('hang_trong_id', srcStock.hang_trong_id)
    .eq('sph', srcStock.sph)
    .eq('cyl', srcStock.cyl);

  if (srcStock.add_power === null || srcStock.add_power === undefined) query = query.is('add_power', null);
  else query = query.eq('add_power', srcStock.add_power);

  if (srcStock.mat === null || srcStock.mat === undefined) query = query.is('mat', null);
  else query = query.eq('mat', srcStock.mat);

  return query;
}

export async function validateSourceAvailability(
  supabase: SupabaseClient,
  tenantId: string,
  fromBranchId: string,
  loai: string,
  itemId: number,
  soLuong: number,
) {
  const kind = normalizeLoai(loai);

  if (kind === 'lens') {
    const { data, error } = await supabase
      .from('lens_stock')
      .select('id, ton_hien_tai')
      .eq('id', itemId)
      .eq('tenant_id', tenantId)
      .eq('branch_id', fromBranchId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Không tìm thấy tồn kho tròng ở chi nhánh gửi');
    if ((data.ton_hien_tai ?? 0) < soLuong) throw new Error('Tồn kho tròng ở chi nhánh gửi không đủ');
    return;
  }

  if (kind === 'thuoc') {
    const { data, error } = await supabase
      .from('Thuoc')
      .select('id, tonkho')
      .eq('id', itemId)
      .eq('tenant_id', tenantId)
      .eq('branch_id', fromBranchId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Không tìm thấy thuốc ở chi nhánh gửi');
    if ((data.tonkho ?? 0) < soLuong) throw new Error('Tồn kho thuốc ở chi nhánh gửi không đủ');
    return;
  }

  const { data, error } = await supabase
    .from('GongKinh')
    .select('id, ton_kho')
    .eq('id', itemId)
    .eq('tenant_id', tenantId)
    .eq('branch_id', fromBranchId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Không tìm thấy gọng ở chi nhánh gửi');
  if ((data.ton_kho ?? 0) < soLuong) throw new Error('Tồn kho gọng ở chi nhánh gửi không đủ');
}

export async function deductSourceStock(
  supabase: SupabaseClient,
  tenantId: string,
  transfer: TransferRow,
  itemId: number,
  soLuong: number,
): Promise<void> {
  const kind = normalizeLoai(transfer.loai);

  if (kind === 'lens') {
    const { data: srcStock, error: srcErr } = await supabase
      .from('lens_stock')
      .select('id, ton_hien_tai')
      .eq('id', itemId)
      .eq('tenant_id', tenantId)
      .eq('branch_id', transfer.from_branch_id)
      .maybeSingle();
    if (srcErr) throw srcErr;
    if (!srcStock) throw new Error('Không tìm thấy tồn kho tròng ở chi nhánh gửi');
    if ((srcStock.ton_hien_tai ?? 0) < soLuong) throw new Error('Tồn kho tròng ở chi nhánh gửi không đủ');

    const { data: deductedRaw, error: deductErr } = await supabase.rpc('adjust_lens_stock', {
      p_lens_stock_id: itemId,
      p_delta: -soLuong,
    });
    if (deductErr) throw deductErr;
    const deductedTon = parseRpcNumber(deductedRaw);
    if (typeof deductedTon === 'number' && deductedTon < 0) {
      await supabase.rpc('adjust_lens_stock', { p_lens_stock_id: itemId, p_delta: soLuong });
      throw new Error('Điều chuyển bị từ chối vì tồn kho tròng không đủ');
    }
    return;
  }

  if (kind === 'thuoc') {
    const { data: deductedTon, error: deductErr } = await supabase.rpc('adjust_thuoc_stock', {
      p_thuoc_id: itemId,
      p_delta: -soLuong,
      p_ref_type: 'branch_transfer',
      p_ref_id: transfer.id,
    });
    if (deductErr) {
      if (String(deductErr.message || '').includes('Tồn kho không đủ')) {
        throw new Error('Tồn kho thuốc ở chi nhánh gửi không đủ');
      }
      throw deductErr;
    }
    if (typeof deductedTon === 'number' && deductedTon < 0) {
      await supabase.rpc('adjust_thuoc_stock', {
        p_thuoc_id: itemId,
        p_delta: soLuong,
        p_ref_type: 'branch_transfer_rollback',
        p_ref_id: transfer.id,
      });
      throw new Error('Điều chuyển bị từ chối vì tồn kho thuốc không đủ');
    }
    return;
  }

  const { data: deductedRaw, error: deductErr } = await supabase.rpc('adjust_frame_stock', {
    p_gong_kinh_id: itemId,
    p_delta: -soLuong,
  });
  if (deductErr) throw deductErr;
  const deductedTon = parseRpcNumber(deductedRaw);
  if (typeof deductedTon === 'number' && deductedTon < 0) {
    await supabase.rpc('adjust_frame_stock', { p_gong_kinh_id: itemId, p_delta: soLuong });
    throw new Error('Điều chuyển bị từ chối vì tồn kho gọng không đủ');
  }
}

export async function restoreSourceStock(
  supabase: SupabaseClient,
  transfer: TransferRow,
  itemId: number,
  soLuong: number,
): Promise<void> {
  const kind = normalizeLoai(transfer.loai);
  if (kind === 'lens') {
    await supabase.rpc('adjust_lens_stock', { p_lens_stock_id: itemId, p_delta: soLuong });
    return;
  }
  if (kind === 'thuoc') {
    await supabase.rpc('adjust_thuoc_stock', {
      p_thuoc_id: itemId,
      p_delta: soLuong,
      p_ref_type: 'branch_transfer_cancel',
      p_ref_id: transfer.id,
    });
    return;
  }
  await supabase.rpc('adjust_frame_stock', { p_gong_kinh_id: itemId, p_delta: soLuong });
}

async function creditLens(
  supabase: SupabaseClient,
  tenantId: string,
  transfer: TransferRow,
  itemId: number,
  soLuong: number,
): Promise<TransferCompletionResult> {
  const { data: srcStock, error: srcErr } = await supabase
    .from('lens_stock')
    .select('id, hang_trong_id, sph, cyl, add_power, mat, muc_ton_can_co')
    .eq('id', itemId)
    .eq('tenant_id', tenantId)
    .eq('branch_id', transfer.from_branch_id)
    .maybeSingle();
  if (srcErr) throw srcErr;
  if (!srcStock) throw new Error('Không tìm thấy tồn kho tròng nguồn để cộng kho nhận');

  const destQuery = buildLensDestinationQuery(supabase, { ...transfer, tenant_id: tenantId }, srcStock);
  const { data: destStock, error: destErr } = await destQuery.maybeSingle();
  if (destErr) throw destErr;

  if (destStock) {
    const { error: addDestErr } = await supabase.rpc('adjust_lens_stock', {
      p_lens_stock_id: destStock.id,
      p_delta: soLuong,
    });
    if (addDestErr) throw addDestErr;
    return {
      sourceItemId: itemId,
      destinationItemId: Number(destStock.id),
      unitCost: Math.max(0, Math.round(Number(transfer.don_gia) || 0)),
    };
  }

  const { data: insertedDest, error: insertDestErr } = await supabase
    .from('lens_stock')
    .insert({
      tenant_id: tenantId,
      branch_id: transfer.to_branch_id,
      hang_trong_id: srcStock.hang_trong_id,
      sph: srcStock.sph,
      cyl: srcStock.cyl,
      add_power: srcStock.add_power,
      mat: srcStock.mat,
      ton_dau_ky: 0,
      ton_hien_tai: soLuong,
      muc_ton_can_co: srcStock.muc_ton_can_co ?? 10,
    })
    .select('id')
    .single();

  if (insertDestErr) {
    if (insertDestErr.code === '23505' && String(insertDestErr.message).includes('lens_stock_unique_combo')) {
      const { data: retriedDest } = await buildLensDestinationQuery(
        supabase,
        { ...transfer, tenant_id: tenantId },
        srcStock,
      ).maybeSingle();
      if (retriedDest?.id) {
        const { error: addRetriedErr } = await supabase.rpc('adjust_lens_stock', {
          p_lens_stock_id: retriedDest.id,
          p_delta: soLuong,
        });
        if (addRetriedErr) throw addRetriedErr;
        return {
          sourceItemId: itemId,
          destinationItemId: Number(retriedDest.id),
          unitCost: Math.max(0, Math.round(Number(transfer.don_gia) || 0)),
        };
      }
      throw new Error('Schema lens_stock hiện chưa hỗ trợ unique theo chi nhánh. Vui lòng chạy migration V051_fix_lens_stock_unique_per_branch.sql');
    }
    throw insertDestErr;
  }

  return {
    sourceItemId: itemId,
    destinationItemId: Number(insertedDest.id),
    unitCost: Math.max(0, Math.round(Number(transfer.don_gia) || 0)),
  };
}

async function creditThuoc(
  supabase: SupabaseClient,
  tenantId: string,
  transfer: TransferRow,
  itemId: number,
  soLuong: number,
): Promise<TransferCompletionResult> {
  const { data: srcThuoc, error: srcErr } = await supabase
    .from('Thuoc')
    .select('*')
    .eq('id', itemId)
    .eq('tenant_id', tenantId)
    .eq('branch_id', transfer.from_branch_id)
    .maybeSingle();
  if (srcErr) throw srcErr;
  if (!srcThuoc) throw new Error('Không tìm thấy thuốc nguồn để cộng kho nhận');

  let destQuery = supabase
    .from('Thuoc')
    .select('id, tonkho')
    .eq('tenant_id', tenantId)
    .eq('branch_id', transfer.to_branch_id);

  if (srcThuoc.mathuoc) destQuery = destQuery.eq('mathuoc', srcThuoc.mathuoc);
  else destQuery = destQuery.eq('tenthuoc', srcThuoc.tenthuoc || '').eq('donvitinh', srcThuoc.donvitinh || '');

  const { data: destThuoc, error: destErr } = await destQuery.maybeSingle();
  if (destErr) throw destErr;

  if (destThuoc) {
    const { error: addErr } = await supabase.rpc('adjust_thuoc_stock', {
      p_thuoc_id: destThuoc.id,
      p_delta: soLuong,
      p_ref_type: 'branch_transfer',
      p_ref_id: transfer.id,
    });
    if (addErr) throw addErr;
    return {
      sourceItemId: itemId,
      destinationItemId: Number(destThuoc.id),
      unitCost: Math.max(0, Math.round(Number(transfer.don_gia) || Number(srcThuoc.gianhap) || 0)),
    };
  }

  const { id: _id, tenant_id: _t, branch_id: _b, tonkho: _ton, ...clone } = srcThuoc;
  const { data: insertedDest, error: insertErr } = await supabase
    .from('Thuoc')
    .insert({ ...clone, tenant_id: tenantId, branch_id: transfer.to_branch_id, tonkho: soLuong })
    .select('id')
    .single();
  if (insertErr) throw insertErr;

  return {
    sourceItemId: itemId,
    destinationItemId: Number(insertedDest.id),
    unitCost: Math.max(0, Math.round(Number(transfer.don_gia) || Number(srcThuoc.gianhap) || 0)),
  };
}

async function creditGong(
  supabase: SupabaseClient,
  tenantId: string,
  transfer: TransferRow,
  itemId: number,
  soLuong: number,
): Promise<TransferCompletionResult> {
  const { data: srcGong, error: srcErr } = await supabase
    .from('GongKinh')
    .select('*')
    .eq('id', itemId)
    .eq('tenant_id', tenantId)
    .eq('branch_id', transfer.from_branch_id)
    .maybeSingle();
  if (srcErr) throw srcErr;
  if (!srcGong) throw new Error('Không tìm thấy gọng nguồn để cộng kho nhận');

  let destQuery = supabase
    .from('GongKinh')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('branch_id', transfer.to_branch_id);

  if (srcGong.ma_gong) destQuery = destQuery.eq('ma_gong', srcGong.ma_gong);
  else {
    destQuery = destQuery.eq('ten_gong', srcGong.ten_gong || '');
    if (srcGong.mau_sac === null || srcGong.mau_sac === undefined) destQuery = destQuery.is('mau_sac', null);
    else destQuery = destQuery.eq('mau_sac', srcGong.mau_sac);
  }

  const { data: destGong, error: destErr } = await destQuery.maybeSingle();
  if (destErr) throw destErr;

  if (destGong) {
    const { error: addErr } = await supabase.rpc('adjust_frame_stock', {
      p_gong_kinh_id: destGong.id,
      p_delta: soLuong,
    });
    if (addErr) throw addErr;
    return {
      sourceItemId: itemId,
      destinationItemId: Number(destGong.id),
      unitCost: Math.max(0, Math.round(Number(transfer.don_gia) || Number(srcGong.gia_nhap) || 0)),
    };
  }

  const { id: _id, tenant_id: _t, branch_id: _b, ton_kho: _ton, ...clone } = srcGong;
  const { data: insertedDest, error: insertErr } = await supabase
    .from('GongKinh')
    .insert({ ...clone, tenant_id: tenantId, branch_id: transfer.to_branch_id, ton_kho: soLuong })
    .select('id')
    .single();
  if (insertErr) throw insertErr;

  return {
    sourceItemId: itemId,
    destinationItemId: Number(insertedDest.id),
    unitCost: Math.max(0, Math.round(Number(transfer.don_gia) || Number(srcGong.gia_nhap) || 0)),
  };
}

export async function creditDestinationStock(
  supabase: SupabaseClient,
  tenantId: string,
  transfer: TransferRow,
  itemId: number,
  soLuong: number,
): Promise<TransferCompletionResult> {
  const kind = normalizeLoai(transfer.loai);
  if (kind === 'lens') return creditLens(supabase, tenantId, transfer, itemId, soLuong);
  if (kind === 'thuoc') return creditThuoc(supabase, tenantId, transfer, itemId, soLuong);
  return creditGong(supabase, tenantId, transfer, itemId, soLuong);
}

export async function recordInventoryTransferLog(
  supabase: SupabaseClient,
  transfer: TransferRow,
  result: TransferCompletionResult,
  soLuong: number,
) {
  const { error } = await supabase.from('branch_transfer_inventory_logs').insert({
    transfer_id: transfer.id,
    tenant_id: transfer.tenant_id,
    loai: transfer.loai,
    from_branch_id: transfer.from_branch_id,
    to_branch_id: transfer.to_branch_id,
    source_item_id: result.sourceItemId,
    destination_item_id: result.destinationItemId,
    so_luong: soLuong,
    don_gia: result.unitCost,
    ten_san_pham: transfer.ten_san_pham || null,
    ghi_chu: transfer.ghi_chu || null,
  });
  if (error && error.code !== '42P01') {
    console.warn('branch transfer audit log warning:', error.message);
  }
}
