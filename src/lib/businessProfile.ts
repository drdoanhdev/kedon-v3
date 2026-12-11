/**
 * Loại hình kinh doanh của tenant — ẩn module không liên quan (khác plan-gate).
 * Lưu tại tenants.settings.businessProfile
 */

import type { FeatureKey } from './featureConfig';

export type BusinessProfile = 'optical_shop' | 'eye_clinic';

export const BUSINESS_PROFILE_LABELS: Record<BusinessProfile, string> = {
  optical_shop: 'Cửa hàng kính',
  eye_clinic: 'Phòng khám mắt',
};

/** Feature thuộc nhóm thuốc — ẩn với cửa hàng kính */
export const MEDICINE_FEATURES: readonly FeatureKey[] = [
  'prescription_medicine',
  'drug_catalog',
  'inventory_drug',
] as const;

const MEDICINE_FEATURE_SET = new Set<FeatureKey>(MEDICINE_FEATURES);

export function isMedicineFeature(feature: FeatureKey): boolean {
  return MEDICINE_FEATURE_SET.has(feature);
}

/**
 * Tenant cũ không có field → eye_clinic (giữ menu thuốc).
 */
export function resolveBusinessProfile(
  settings: Record<string, unknown> | null | undefined
): BusinessProfile {
  const raw = settings?.businessProfile;
  if (raw === 'optical_shop' || raw === 'eye_clinic') return raw;
  return 'eye_clinic';
}

/**
 * Profile có cho phép feature này không.
 * optical_shop ẩn nhóm thuốc; eye_clinic cho phép tất cả.
 */
export function profileHasFeature(
  profile: BusinessProfile,
  feature: FeatureKey
): boolean {
  if (profile === 'optical_shop' && isMedicineFeature(feature)) return false;
  return true;
}

export function isValidBusinessProfile(value: unknown): value is BusinessProfile {
  return value === 'optical_shop' || value === 'eye_clinic';
}

/** Thuật ngữ gọi người đến cửa hàng / phòng khám */
export type CustomerNoun = {
  /** Viết hoa đầu câu / tiêu đề menu: "Khách hàng" | "Bệnh nhân" */
  title: string;
  /** Trong câu thường: "khách hàng" | "bệnh nhân" */
  lower: string;
};

export function getCustomerNoun(profile: BusinessProfile): CustomerNoun {
  if (profile === 'optical_shop') {
    return { title: 'Khách hàng', lower: 'khách hàng' };
  }
  return { title: 'Bệnh nhân', lower: 'bệnh nhân' };
}
