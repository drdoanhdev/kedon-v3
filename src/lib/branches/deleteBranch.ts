import type { SupabaseClient } from '@supabase/supabase-js';
import { OPEN_TRANSFER_STATUSES } from './transferStatus';

export type DeleteBranchResult =
  | { ok: true }
  | { ok: false; status: 400; error: string };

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

/**
 * Xóa chi nhánh khi không còn dữ liệu nghiệp vụ / tồn kho.
 * Tự dọn lịch sử phiếu chuyển kho + dòng tồn = 0 gắn CN này.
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

  // Dọn log + phiếu chuyển kho lịch sử (đã hoàn tất/hủy) — FK không CASCADE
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
    if (logErr) throw logErr;

    const { error: tfErr } = await supabase
      .from('branch_transfers')
      .delete()
      .eq('tenant_id', tenantId)
      .in('id', transferIds);
    if (tfErr) throw tfErr;
  }

  // Log còn sót theo cặp CN (nếu transfer_id null / lệch)
  const { error: orphanLogErr } = await supabase
    .from('branch_transfer_inventory_logs')
    .delete()
    .eq('tenant_id', tenantId)
    .or(`from_branch_id.eq.${branchId},to_branch_id.eq.${branchId}`);
  if (orphanLogErr) throw orphanLogErr;

  const { error: patientTfErr } = await supabase
    .from('patient_transfers')
    .delete()
    .eq('tenant_id', tenantId)
    .or(`from_branch_id.eq.${branchId},to_branch_id.eq.${branchId}`);
  if (patientTfErr) throw patientTfErr;

  // Xóa dòng tồn = 0 / catalog gắn CN (đã chặn ton > 0 ở trên)
  for (const table of ['lens_stock', 'GongKinh', 'Thuoc'] as const) {
    const { error } = await supabase
      .from(table)
      .delete()
      .eq('tenant_id', tenantId)
      .eq('branch_id', branchId);
    if (error) throw error;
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
          'Chi nhánh còn dữ liệu liên quan (nhập/xuất kho, bảo hành, lab…). Hãy ngưng hoạt động chi nhánh thay vì xóa, hoặc dọn hết dữ liệu gắn chi nhánh này.',
      };
    }
    throw deleteErr;
  }

  return { ok: true };
}
