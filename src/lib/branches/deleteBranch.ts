import type { SupabaseClient } from '@supabase/supabase-js';
import { OPEN_TRANSFER_STATUSES } from './transferStatus';

export type DeleteBranchResult =
  | { ok: true }
  | { ok: false; status: 400; error: string };

function isMissingRelation(error: { message?: string; code?: string } | null): boolean {
  const msg = (error?.message || '').toLowerCase();
  return error?.code === '42P01' || msg.includes('does not exist') || msg.includes('schema cache');
}

async function countEq(
  supabase: SupabaseClient,
  table: string,
  tenantId: string,
  branchId: string,
  extra?: { column: string; gt: number },
): Promise<number> {
  let query = supabase
    .from(table)
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .eq('branch_id', branchId);

  if (extra) {
    query = query.gt(extra.column, extra.gt);
  }

  const { count, error } = await query;
  if (error) throw error;
  return count || 0;
}

async function deleteByBranchId(
  supabase: SupabaseClient,
  table: string,
  tenantId: string,
  branchId: string,
): Promise<void> {
  const { error } = await supabase
    .from(table)
    .delete()
    .eq('tenant_id', tenantId)
    .eq('branch_id', branchId);
  if (error && !isMissingRelation(error)) throw error;
}

async function nullifyBranchColumn(
  supabase: SupabaseClient,
  table: string,
  column: string,
  tenantId: string,
  branchId: string,
): Promise<void> {
  const { error } = await supabase
    .from(table)
    .update({ [column]: null })
    .eq('tenant_id', tenantId)
    .eq(column, branchId);
  if (error && !isMissingRelation(error)) throw error;
}

/**
 * Xóa chi nhánh khi không còn BN/đơn/tồn > 0.
 * Tự dọn lịch sử kho, phiếu chuyển, BH/lab/PO gắn CN này.
 */
export async function deleteBranchIfEmpty(
  supabase: SupabaseClient,
  tenantId: string,
  branchId: string,
): Promise<DeleteBranchResult> {
  const { data: branch, error: branchErr } = await supabase
    .from('branches')
    .select('is_main')
    .eq('id', branchId)
    .eq('tenant_id', tenantId)
    .single();

  if (branchErr) throw branchErr;
  if (branch?.is_main) {
    return { ok: false, status: 400, error: 'Không thể xóa chi nhánh chính' };
  }

  const clinicalChecks: Array<{ table: string; label: string }> = [
    { table: 'BenhNhan', label: 'bệnh nhân' },
    { table: 'DonThuoc', label: 'đơn thuốc' },
    { table: 'DonKinh', label: 'đơn kính' },
  ];

  for (const check of clinicalChecks) {
    const n = await countEq(supabase, check.table, tenantId, branchId);
    if (n > 0) {
      return {
        ok: false,
        status: 400,
        error: `Chi nhánh còn ${n} ${check.label}. Hãy chuyển hoặc xóa dữ liệu trước.`,
      };
    }
  }

  const stockChecks: Array<{ table: string; column: string; label: string }> = [
    { table: 'lens_stock', column: 'ton_hien_tai', label: 'tồn tròng' },
    { table: 'GongKinh', column: 'ton_kho', label: 'tồn gọng' },
    { table: 'Thuoc', column: 'tonkho', label: 'tồn thuốc' },
  ];

  for (const check of stockChecks) {
    const n = await countEq(supabase, check.table, tenantId, branchId, {
      column: check.column,
      gt: 0,
    });
    if (n > 0) {
      return {
        ok: false,
        status: 400,
        error: `Chi nhánh còn ${check.label} (>0). Điều chuyển kho sang chi nhánh khác hoặc xóa tồn trước khi xóa chi nhánh.`,
      };
    }
  }

  const { count: openTransferCount, error: openErr } = await supabase
    .from('branch_transfers')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .or(`from_branch_id.eq.${branchId},to_branch_id.eq.${branchId}`)
    .in('status', [...OPEN_TRANSFER_STATUSES]);

  if (openErr) throw openErr;
  if (openTransferCount && openTransferCount > 0) {
    return {
      ok: false,
      status: 400,
      error: `Còn ${openTransferCount} phiếu điều chuyển kho đang mở (nháp/đang chuyển) liên quan chi nhánh này. Hủy hoặc nhận xong trước khi xóa.`,
    };
  }

  // --- Dọn dữ liệu phụ thuộc (FK không CASCADE) ---

  const { data: transferRows, error: transferListErr } = await supabase
    .from('branch_transfers')
    .select('id')
    .eq('tenant_id', tenantId)
    .or(`from_branch_id.eq.${branchId},to_branch_id.eq.${branchId}`);
  if (transferListErr) throw transferListErr;

  const transferIds = (transferRows || []).map((r) => r.id as string);
  if (transferIds.length > 0) {
    const { error: logErr } = await supabase
      .from('branch_transfer_inventory_logs')
      .delete()
      .eq('tenant_id', tenantId)
      .in('transfer_id', transferIds);
    if (logErr && !isMissingRelation(logErr)) throw logErr;

    const { error: tfErr } = await supabase
      .from('branch_transfers')
      .delete()
      .eq('tenant_id', tenantId)
      .in('id', transferIds);
    if (tfErr) throw tfErr;
  }

  const { error: orphanLogErr } = await supabase
    .from('branch_transfer_inventory_logs')
    .delete()
    .eq('tenant_id', tenantId)
    .or(`from_branch_id.eq.${branchId},to_branch_id.eq.${branchId}`);
  if (orphanLogErr && !isMissingRelation(orphanLogErr)) throw orphanLogErr;

  const { error: patientTfErr } = await supabase
    .from('patient_transfers')
    .delete()
    .eq('tenant_id', tenantId)
    .or(`from_branch_id.eq.${branchId},to_branch_id.eq.${branchId}`);
  if (patientTfErr && !isMissingRelation(patientTfErr)) throw patientTfErr;

  // Lịch sử nhập/xuất/hủy kho + sổ kho
  const inventoryHistoryTables = [
    'thuoc_nhap_kho',
    'thuoc_huy',
    'frame_import',
    'frame_export',
    'lens_import',
    'lens_export_sale',
    'lens_export_damaged',
    'nhom_gia_gong_nhap',
    'stock_movement',
    'ChoKham',
  ] as const;

  for (const table of inventoryHistoryTables) {
    await deleteByBranchId(supabase, table, tenantId, branchId);
  }

  // Nullify FK nullable trỏ tới CN (đơn/BH/lab/PO của CN khác có thể còn)
  await nullifyBranchColumn(supabase, 'DonKinh', 'lab_branch_id', tenantId, branchId);
  await nullifyBranchColumn(supabase, 'hen_kham_lai', 'branch_id', tenantId, branchId);
  await nullifyBranchColumn(supabase, 'branch_warranties', 'sale_branch_id', tenantId, branchId);
  await nullifyBranchColumn(supabase, 'branch_warranties', 'service_branch_id', tenantId, branchId);
  await nullifyBranchColumn(supabase, 'lens_purchase_order_items', 'branch_id', tenantId, branchId);

  // Dòng tồn = 0 / catalog gắn CN
  for (const table of ['lens_stock', 'GongKinh', 'Thuoc'] as const) {
    await deleteByBranchId(supabase, table, tenantId, branchId);
  }

  const { error: deleteErr } = await supabase
    .from('branches')
    .delete()
    .eq('id', branchId)
    .eq('tenant_id', tenantId);

  if (deleteErr) {
    const msg = deleteErr.message || '';
    if (msg.includes('foreign key') || msg.includes('fkey') || msg.includes('ràng buộc')) {
      return {
        ok: false,
        status: 400,
        error:
          'Vẫn còn dữ liệu gắn chi nhánh này (không dọn được tự động). Hãy ngưng hoạt động chi nhánh, hoặc liên hệ hỗ trợ kèm nội dung lỗi kỹ thuật.',
      };
    }
    throw deleteErr;
  }

  return { ok: true };
}
