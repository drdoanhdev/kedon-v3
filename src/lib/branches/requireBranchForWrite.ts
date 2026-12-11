import toast from 'react-hot-toast';

/** Toast / API message khi tạo BN hoặc đơn ở chế độ Tất cả chi nhánh. */
export const BRANCH_REQUIRED_FOR_WRITE_MESSAGE =
  'Chọn chi nhánh cụ thể trước khi tạo. Chế độ Tất cả chi nhánh chỉ dùng để xem.';

/**
 * Guard client: tenant đa chi nhánh phải chọn 1 CN trước khi tạo mới.
 * Tenant một cửa (không multi_branch) luôn cho phép.
 * @returns true nếu được tiếp tục
 */
export function requireBranchForWrite(
  isMultiBranch: boolean,
  currentBranchId: string | null | undefined,
): boolean {
  if (!isMultiBranch || currentBranchId) return true;
  toast.error(BRANCH_REQUIRED_FOR_WRITE_MESSAGE);
  return false;
}
