import { useCallback, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  planHasFeature,
  roleHasPermission,
  getRequiredUpgrade,
  PLAN_LABELS,
  type FeatureKey,
  type Permission,
  type PlanKey,
} from '../lib/featureConfig';
import {
  getCustomerNoun,
  profileHasFeature,
  resolveBusinessProfile,
  type BusinessProfile,
  type CustomerNoun,
} from '../lib/businessProfile';

interface FeatureGateResult {
  /** Feature được loại hình + plan cho phép (dùng cho nav ẩn/hiện) */
  canAccessFeature: (feature: FeatureKey) => boolean;
  /** Chỉ theo plan — bỏ qua loại hình (hiếm khi cần) */
  canAccessByPlan: (feature: FeatureKey) => boolean;
  /** Loại hình có module này không (false = ẩn hẳn, không upsell) */
  isModuleEnabled: (feature: FeatureKey) => boolean;
  /** Kiểm tra user có permission không (theo role trong tenant) */
  hasPermission: (permission: Permission) => boolean;
  /** Kiểm tra cả module + feature (plan) + permission (role) */
  canAccess: (feature: FeatureKey, permission?: Permission) => boolean;
  /**
   * Gói cần nâng cấp. null = đã có plan hoặc module bị tắt theo loại hình
   * (không hiện upsell khi module disabled).
   */
  getUpgradePlan: (feature: FeatureKey) => { key: PlanKey; label: string } | null;
  /** Plan hiện tại của tenant */
  currentPlan: string;
  /** Role hiện tại trong tenant */
  currentRole: string | null;
  /** Gói trial / basic (1 user) — không cần phân quyền role */
  isSingleUserPlan: boolean;
  /** Loại hình kinh doanh đã resolve */
  businessProfile: BusinessProfile;
  /** "Khách hàng" với cửa hàng kính; "Bệnh nhân" với phòng khám */
  customerNoun: CustomerNoun;
}

export function useFeatureGate(): FeatureGateResult {
  const { currentTenant, currentRole } = useAuth();

  const currentPlan = currentTenant?.plan || 'trial';
  const isSingleUserPlan = currentPlan === 'trial' || currentPlan === 'basic';
  const businessProfile = resolveBusinessProfile(currentTenant?.settings ?? null);
  const customerNoun = getCustomerNoun(businessProfile);

  const isModuleEnabled = useCallback(
    (feature: FeatureKey): boolean => {
      return profileHasFeature(businessProfile, feature);
    },
    [businessProfile]
  );

  const canAccessByPlan = useCallback(
    (feature: FeatureKey): boolean => {
      return planHasFeature(currentPlan, feature);
    },
    [currentPlan]
  );

  const canAccessFeature = useCallback(
    (feature: FeatureKey): boolean => {
      if (!profileHasFeature(businessProfile, feature)) return false;
      return planHasFeature(currentPlan, feature);
    },
    [businessProfile, currentPlan]
  );

  const hasPermission = useCallback(
    (permission: Permission): boolean => {
      // Gói 1 user → owner → có tất cả quyền
      if (isSingleUserPlan) return true;
      return roleHasPermission(currentRole, permission);
    },
    [currentRole, isSingleUserPlan]
  );

  const canAccess = useCallback(
    (feature: FeatureKey, permission?: Permission): boolean => {
      if (!canAccessFeature(feature)) return false;
      if (permission && !hasPermission(permission)) return false;
      return true;
    },
    [canAccessFeature, hasPermission]
  );

  const getUpgradePlan = useCallback(
    (feature: FeatureKey): { key: PlanKey; label: string } | null => {
      // Module tắt theo loại hình → không gợi ý nâng gói
      if (!profileHasFeature(businessProfile, feature)) return null;
      const upgrade = getRequiredUpgrade(currentPlan, feature);
      if (!upgrade) return null;
      return { key: upgrade, label: PLAN_LABELS[upgrade] };
    },
    [businessProfile, currentPlan]
  );

  return useMemo(
    () => ({
      canAccessFeature,
      canAccessByPlan,
      isModuleEnabled,
      hasPermission,
      canAccess,
      getUpgradePlan,
      currentPlan,
      currentRole,
      isSingleUserPlan,
      businessProfile,
      customerNoun,
    }),
    [
      canAccessFeature,
      canAccessByPlan,
      isModuleEnabled,
      hasPermission,
      canAccess,
      getUpgradePlan,
      currentPlan,
      currentRole,
      isSingleUserPlan,
      businessProfile,
      customerNoun,
    ]
  );
}
