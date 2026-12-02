// API endpoint cho gọng kính
import { NextApiRequest, NextApiResponse } from 'next';
import { requireTenant, resolveBranchAccess, supabaseAdmin as supabase, setNoCacheHeaders } from '../../lib/tenantApi';
import { requirePermission } from '../../lib/permissions';
import { getMediaStorageProviderForRow } from '../../lib/media/storage';
import { overlayBranchStockCatalog, splitCatalogAndBranchStock } from '../../lib/branches/branchStockOverlay';

const FRAME_MEDIA_READ_URL_TTL_SECONDS = 20 * 60;

type GongKinhListRow = {
  id: number;
  gia_ban?: number;
  gia_nhap?: number;
  [key: string]: any;
};

type GongKinhMediaLookupRow = {
  id: number;
  gong_kinh_id: number;
  loai_anh: 'mat_truoc' | 'mat_trai' | 'mat_phai' | string;
  storage_driver: string;
  bucket: string;
  object_path: string;
  status: string;
  created_at: string;
};

function mediaKindPriority(kind: string): number {
  if (kind === 'mat_truoc') return 0;
  if (kind === 'mat_trai') return 1;
  if (kind === 'mat_phai') return 2;
  return 99;
}

async function attachRepresentativeFrameImage(tenantId: string, rows: GongKinhListRow[]): Promise<GongKinhListRow[]> {
  if (!Array.isArray(rows) || rows.length === 0) return rows;

  const frameIds = rows
    .map((row) => Number(row.id))
    .filter((id) => Number.isFinite(id));

  if (frameIds.length === 0) {
    return rows.map((row) => ({ ...row, hinh_anh_url: null }));
  }

  const { data: mediaRaw, error: mediaError } = await supabase
    .from('gong_kinh_media')
    .select('id, gong_kinh_id, loai_anh, storage_driver, bucket, object_path, status, created_at')
    .eq('tenant_id', tenantId)
    .eq('status', 'uploaded')
    .in('gong_kinh_id', frameIds)
    .order('created_at', { ascending: false });

  if (mediaError) {
    console.warn('gong-kinh media lookup warning:', mediaError.message);
    return rows.map((row) => ({ ...row, hinh_anh_url: null }));
  }

  const mediaRows = ((mediaRaw || []) as unknown[]) as GongKinhMediaLookupRow[];
  const bestMediaByFrameId = new Map<number, GongKinhMediaLookupRow>();

  for (const media of mediaRows) {
    const frameId = Number(media.gong_kinh_id);
    if (!Number.isFinite(frameId)) continue;

    const current = bestMediaByFrameId.get(frameId);
    if (!current) {
      bestMediaByFrameId.set(frameId, media);
      continue;
    }

    if (mediaKindPriority(media.loai_anh) < mediaKindPriority(current.loai_anh)) {
      bestMediaByFrameId.set(frameId, media);
    }
  }

  const signedUrlByFrameId = new Map<number, string | null>();
  for (const [frameId, media] of bestMediaByFrameId.entries()) {
    try {
      const provider = getMediaStorageProviderForRow(media.storage_driver, media.bucket);
      const readUrl = await provider.createSignedReadUrl(media.object_path, FRAME_MEDIA_READ_URL_TTL_SECONDS);
      signedUrlByFrameId.set(frameId, readUrl || null);
    } catch (error) {
      console.warn(`cannot sign frame media URL for gong_kinh_id=${frameId}:`, error);
      signedUrlByFrameId.set(frameId, null);
    }
  }

  return rows.map((row) => ({
    ...row,
    hinh_anh_url: signedUrlByFrameId.get(Number(row.id)) || null,
  }));
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  setNoCacheHeaders(res);

  // Xác thực tenant
  const ctx = await requireTenant(req, res);
  if (!ctx) return;
  const branchAccess = await resolveBranchAccess(ctx, res, { requireForStaff: true, allowAllForOwner: true });
  if (!branchAccess) return;
  const { tenantId } = ctx;
  let { branchId } = branchAccess;
  const scope = Array.isArray(req.query.scope) ? req.query.scope[0] : req.query.scope;
  const isSharedScope = scope === 'shared';
  const includeEffectivePrice = req.query.effective_price === '1' || req.query.effective_price === 'true';

  if (req.method && req.method !== 'GET') {
    if (!(await requirePermission(ctx, res, 'manage_categories'))) return;
  }

  // Safety fallback: nếu thiếu x-branch-id nhưng tenant đã có chi nhánh,
  // mặc định khóa vào chi nhánh chính để tránh trả dữ liệu gọng toàn tenant.
  if (!isSharedScope && !branchId) {
    const { data: mainBranch } = await supabase
      .from('branches')
      .select('id')
      .eq('tenant_id', tenantId)
      .eq('status', 'active')
      .order('is_main', { ascending: false })
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (mainBranch?.id) {
      branchId = mainBranch.id;
    }
  }

  try {
    if (req.method === 'GET') {
      const { show_inactive } = req.query;
      let query = supabase
        .from('GongKinh')
        .select('*, NhaCungCap:nha_cung_cap_id(id, ten)')
        .eq('tenant_id', tenantId)
        .order('ten_gong');

      if (!show_inactive) {
        query = query.eq('trang_thai', true);
      }

      if (!isSharedScope && branchId) {
        query = query.or(`branch_id.eq.${branchId},branch_id.is.null`);
      }

      const { data, error } = await query;
      if (error) throw error;

      let rows = Array.isArray(data) ? data : [];
      if (!isSharedScope && branchId) {
        rows = overlayBranchStockCatalog({
          rows,
          branchId,
          getCode: (item) => String(item.ma_gong || ''),
          getName: (item) => String(item.ten_gong || ''),
          stockField: 'ton_kho',
          extraFromBranch: (shared, br) => ({
            muc_ton_can_co: br.muc_ton_can_co ?? shared.muc_ton_can_co,
          }),
        });
      }

      const rowsWithImage = await attachRepresentativeFrameImage(
        tenantId,
        (rows as unknown[]) as GongKinhListRow[]
      );

      if (includeEffectivePrice) {
        const rows = Array.isArray(rowsWithImage) ? rowsWithImage : [];
        const itemIds = rows.map((item: any) => Number(item.id)).filter((id: number) => Number.isFinite(id));

        const overrideByItemId = new Map<number, any>();
        if (branchId && itemIds.length > 0) {
          const { data: overrideRows, error: overrideErr } = await supabase
            .from('branch_price_overrides')
            .select('id, item_id, gia_ban_override, gia_von_override')
            .eq('tenant_id', tenantId)
            .eq('branch_id', branchId)
            .eq('item_type', 'gong_kinh')
            .in('item_id', itemIds)
            .is('deleted_at', null)
            .is('effective_to', null);

          if (overrideErr && overrideErr.code !== '42P01') {
            console.warn('gong-kinh effective price query warning:', overrideErr.message);
          } else {
            for (const row of (overrideRows || [])) {
              overrideByItemId.set(Number((row as any).item_id), row);
            }
          }
        }

        const effectiveRows = rows.map((item: any) => {
          const baseSell = Math.max(0, Math.round(Number(item.gia_ban) || 0));
          const baseCost = Math.max(0, Math.round(Number(item.gia_nhap) || 0));
          const override = overrideByItemId.get(Number(item.id));
          return {
            ...item,
            gia_ban: override ? Math.max(0, Math.round(Number(override.gia_ban_override ?? baseSell) || 0)) : baseSell,
            gia_nhap: override ? Math.max(0, Math.round(Number(override.gia_von_override ?? baseCost) || 0)) : baseCost,
            gia_ban_goc: baseSell,
            gia_nhap_goc: baseCost,
            gia_nguon: override ? 'branch_override' : 'catalog_default',
            gia_override_id: override ? Number(override.id) : null,
          };
        });

        return res.status(200).json(effectiveRows);
      }

      return res.status(200).json(rowsWithImage);
    }

    if (req.method === 'POST') {
      const { ten_gong, chat_lieu, hang_san_xuat, gia_nhap, gia_ban, mo_ta, ma_gong, mau_sac, kich_co, nha_cung_cap_id, ton_kho, muc_ton_can_co } = req.body;
      const useBranchStock = !isSharedScope && Boolean(branchId);
      const basePayload = {
        ten_gong,
        chat_lieu: chat_lieu || '',
        hang_san_xuat: hang_san_xuat || null,
        gia_nhap: parseInt(gia_nhap, 10) || 0,
        gia_ban: parseInt(gia_ban, 10) || 0,
        mo_ta: mo_ta || '',
        ma_gong: ma_gong || null,
        mau_sac: mau_sac || null,
        kich_co: kich_co || null,
        nha_cung_cap_id: nha_cung_cap_id ? parseInt(nha_cung_cap_id, 10) : null,
        ton_kho: parseInt(ton_kho, 10) || 0,
        muc_ton_can_co: parseInt(muc_ton_can_co, 10) || 2,
        tenant_id: tenantId,
      };
      const { catalog, branchStock } = useBranchStock
        ? splitCatalogAndBranchStock(basePayload, branchId, 'ton_kho')
        : { catalog: basePayload, branchStock: null };

      const { data, error } = await supabase
        .from('GongKinh')
        .insert(catalog)
        .select('*, NhaCungCap:nha_cung_cap_id(id, ten)');

      if (error) throw error;

      if (branchStock) {
        const { error: stockErr } = await supabase.from('GongKinh').insert({
          ...branchStock,
          tenant_id: tenantId,
          ma_gong: data[0].ma_gong ?? branchStock.ma_gong,
          ten_gong: data[0].ten_gong,
        });
        if (stockErr) console.warn('gong branch stock create warning:', stockErr.message);
      }

      const responseRow = useBranchStock && branchId
        ? {
            ...data[0],
            ton_kho: parseInt(ton_kho, 10) || 0,
            stock_branch_id: branchId,
            stock_source: 'branch_stock',
          }
        : data[0];
      return res.status(200).json(responseRow);
    }

    if (req.method === 'PUT') {
      const { id, ten_gong, chat_lieu, hang_san_xuat, gia_nhap, gia_ban, mo_ta, ma_gong, mau_sac, kich_co, nha_cung_cap_id, muc_ton_can_co } = req.body;
      
      const { data, error } = await supabase
        .from('GongKinh')
        .update({
          ten_gong,
          chat_lieu: chat_lieu || '',
          hang_san_xuat: hang_san_xuat || null,
          gia_nhap: parseInt(gia_nhap) || 0,
          gia_ban: parseInt(gia_ban) || 0,
          mo_ta: mo_ta || '',
          ma_gong: ma_gong || null,
          mau_sac: mau_sac || null,
          kich_co: kich_co || null,
          nha_cung_cap_id: nha_cung_cap_id ? parseInt(nha_cung_cap_id) : null,
          muc_ton_can_co: parseInt(muc_ton_can_co) || 2,
        })
        .eq('id', id)
        .eq('tenant_id', tenantId)
        .match(!isSharedScope && branchId ? { branch_id: branchId } : {})
        .select('*, NhaCungCap:nha_cung_cap_id(id, ten)');

      if (error) throw error;
      return res.status(200).json(data[0]);
    }

    if (req.method === 'DELETE') {
      const { id } = req.body;
      
      const { error } = await supabase
        .from('GongKinh')
        .update({ trang_thai: false })
        .eq('id', id)
        .eq('tenant_id', tenantId)
        .match(!isSharedScope && branchId ? { branch_id: branchId } : {});

      if (error) throw error;
      return res.status(200).json({ message: 'Đã xóa gọng kính' });
    }

    return res.status(405).json({ message: 'Method not allowed' });
  } catch (error: any) {
    console.error('API Error:', error);
    return res.status(500).json({ message: error.message });
  }
}
