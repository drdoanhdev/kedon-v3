/**
 * Catalog dùng chung (branch_id null) + tồn theo chi nhánh.
 * Overlay số tồn từ hàng branch lên catalog shared; giữ branch_only nếu chưa có catalog.
 */

export type StockSource = 'shared_zero' | 'branch_stock' | 'branch_only';

type OverlayOpts<T extends Record<string, unknown>> = {
  rows: T[];
  branchId: string;
  /** Ưu tiên mã (mathuoc / ma_gong), fallback tên */
  getCode: (row: T) => string;
  getName: (row: T) => string;
  stockField: keyof T & string;
  extraFromBranch?: (shared: T, branchRow: T) => Partial<T>;
};

function norm(value: unknown): string {
  return String(value ?? '').trim().toLowerCase();
}

export function overlayBranchStockCatalog<T extends Record<string, unknown>>(
  opts: OverlayOpts<T>,
): Array<T & { stock_source: StockSource; stock_branch_id: string; stock_row_id?: number }> {
  const { rows, branchId, getCode, getName, stockField, extraFromBranch } = opts;

  const shared = rows.filter((item) => !item.branch_id);
  const branchRows = rows.filter((item) => item.branch_id === branchId);

  if (shared.length === 0) {
    return branchRows.map((br) => ({
      ...br,
      stock_source: 'branch_only' as const,
      stock_branch_id: branchId,
    }));
  }

  const byCode = new Map<string, T>();
  const byName = new Map<string, T>();
  for (const br of branchRows) {
    const code = norm(getCode(br));
    const name = norm(getName(br));
    if (code) byCode.set(code, br);
    if (name) byName.set(name, br);
  }

  const result: Array<T & { stock_source: StockSource; stock_branch_id: string; stock_row_id?: number }> = shared.map((item) => {
    const code = norm(getCode(item));
    const name = norm(getName(item));
    const br = (code && byCode.get(code)) || (name && byName.get(name)) || null;
    if (!br) {
      return {
        ...item,
        [stockField]: 0,
        stock_branch_id: branchId,
        stock_source: 'shared_zero' as const,
      };
    }
    return {
      ...item,
      [stockField]: br[stockField] ?? 0,
      ...(extraFromBranch ? extraFromBranch(item, br) : {}),
      stock_row_id: Number(br.id),
      stock_branch_id: branchId,
      stock_source: 'branch_stock' as const,
    };
  });

  const sharedCodes = new Set(shared.map((s) => norm(getCode(s))).filter(Boolean));
  const sharedNames = new Set(shared.map((s) => norm(getName(s))).filter(Boolean));
  for (const br of branchRows) {
    const code = norm(getCode(br));
    const name = norm(getName(br));
    const matched = (code && sharedCodes.has(code)) || (name && sharedNames.has(name));
    if (!matched) {
      result.push({ ...br, stock_source: 'branch_only', stock_branch_id: branchId });
    }
  }

  return result;
}

/** Payload tạo mới: catalog shared + tồn tại CN (nếu có branch). */
export function splitCatalogAndBranchStock<T extends Record<string, unknown>>(
  data: T,
  branchId: string | null,
  stockField: string,
): { catalog: T; branchStock: (T & { branch_id: string }) | null } {
  if (!branchId) {
    return { catalog: data, branchStock: null };
  }
  const ton = Number((data as Record<string, unknown>)[stockField] ?? 0) || 0;
  const catalog = { ...data, [stockField]: 0, branch_id: null } as T;
  const branchStock = { ...data, [stockField]: ton, branch_id: branchId } as T & { branch_id: string };
  return { catalog, branchStock };
}
