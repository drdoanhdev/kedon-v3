import { supabaseAdmin as supabase } from '../tenantApi';
import { fetchAllRecords } from '../fetchAllRecords';
import type {
  ChiTietRow,
  DonKinhRow,
  DonThuocRow,
  GongKinhRow,
  ThuocRow,
} from './types';

type LoadArgs = {
  tenantId: string;
  branchId: string | null;
  fromStr: string;
  toStr: string;
  toInclusive: string;
  prevFromStr: string;
  prevToStr: string;
};

export async function loadReportData({
  tenantId,
  branchId,
  fromStr,
  toStr,
  toInclusive,
  prevFromStr,
  prevToStr,
}: LoadArgs) {
  /** Apply branch_id when staff is scoped to one chi nhánh. */
  const bq = <Q>(q: Q): Q => {
    if (!branchId) return q;
    return (q as { eq: (column: string, value: string) => Q }).eq('branch_id', branchId);
  };
  const logPrefix = `bao-cao-super:${tenantId}`;

  const [
    donThuocs,
    donThuocsPrev,
    donKinhs,
    donKinhsPrev,
    benhNhans,
    henKhams,
    thuocs,
    lensAlerts,
    gongKinhs,
    thuocNhaps,
    thuocHuys,
    benhNhanCountRes,
    benhNhanNewRes,
  ] = await Promise.all([
    fetchAllRecords<DonThuocRow>(
      bq(supabase.from('DonThuoc')
        .select('id, ngay_kham, tongtien, sotien_da_thanh_toan, benhnhanid, lai')
        .eq('tenant_id', tenantId)
        .gte('ngay_kham', fromStr).lt('ngay_kham', toStr)),
      { tableName: 'DonThuoc', logPrefix }
    ),
    fetchAllRecords<Pick<DonThuocRow, 'id' | 'tongtien' | 'lai'>>(
      bq(supabase.from('DonThuoc')
        .select('id, tongtien, lai')
        .eq('tenant_id', tenantId)
        .gte('ngay_kham', prevFromStr).lt('ngay_kham', prevToStr)),
      { tableName: 'DonThuoc-prev', logPrefix }
    ),
    fetchAllRecords<DonKinhRow>(
      bq(supabase.from('DonKinh')
        .select('id, ngaykham, giatrong, giagong, sotien_da_thanh_toan, lai, benhnhanid')
        .eq('tenant_id', tenantId)
        .gte('ngaykham', fromStr).lt('ngaykham', toStr)),
      { tableName: 'DonKinh', logPrefix }
    ),
    fetchAllRecords<Pick<DonKinhRow, 'id' | 'giatrong' | 'giagong' | 'lai'>>(
      bq(supabase.from('DonKinh')
        .select('id, giatrong, giagong, lai')
        .eq('tenant_id', tenantId)
        .gte('ngaykham', prevFromStr).lt('ngaykham', prevToStr)),
      { tableName: 'DonKinh-prev', logPrefix }
    ),
    fetchAllRecords<{ id: number; namsinh: string | null }>(
      bq(supabase.from('BenhNhan').select('id, namsinh').eq('tenant_id', tenantId)),
      { tableName: 'BenhNhan', logPrefix }
    ),
    fetchAllRecords<{ id: number; ngay_hen: string; trang_thai: string }>(
      bq(supabase.from('hen_kham_lai')
        .select('id, ngay_hen, trang_thai')
        .eq('tenant_id', tenantId)
        .gte('ngay_hen', fromStr).lte('ngay_hen', toInclusive)),
      { tableName: 'hen_kham_lai', logPrefix }
    ),
    fetchAllRecords<ThuocRow>(
      supabase.from('Thuoc')
        .select('id, tenthuoc, donvitinh, giaban, gianhap, tonkho, muc_ton_can_co, la_thu_thuat')
        .eq('tenant_id', tenantId)
        .eq('ngung_kinh_doanh', false),
      { tableName: 'Thuoc', logPrefix }
    ),
    fetchAllRecords<{ id: number; trang_thai_ton: string }>(
      supabase.from('lens_stock')
        .select('id, trang_thai_ton')
        .eq('tenant_id', tenantId)
        .in('trang_thai_ton', ['HET', 'SAP_HET']),
      { tableName: 'lens_stock', logPrefix }
    ),
    fetchAllRecords<GongKinhRow>(
      bq(supabase.from('GongKinh')
        .select('id, ten_gong, gia_nhap, gia_ban, ton_kho, muc_ton_can_co')
        .eq('tenant_id', tenantId))
        .not('trang_thai', 'eq', false),
      { tableName: 'GongKinh', logPrefix }
    ),
    fetchAllRecords<{ so_luong: number; don_gia: number | null; thanh_tien: number | null }>(
      supabase.from('thuoc_nhap_kho')
        .select('id, thuoc_id, so_luong, don_gia, thanh_tien, ngay_nhap')
        .eq('tenant_id', tenantId)
        .gte('ngay_nhap', fromStr).lt('ngay_nhap', toStr),
      { tableName: 'thuoc_nhap_kho', logPrefix }
    ),
    fetchAllRecords<{ so_luong: number }>(
      supabase.from('thuoc_huy')
        .select('id, thuoc_id, so_luong, ly_do, ngay_huy')
        .eq('tenant_id', tenantId)
        .gte('ngay_huy', fromStr).lt('ngay_huy', toStr),
      { tableName: 'thuoc_huy', logPrefix }
    ),
    bq(supabase.from('BenhNhan').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId)),
    bq(supabase.from('BenhNhan')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .gte('created_at', fromStr).lt('created_at', toStr)),
  ]);

  const donThuocIds = donThuocs.map((d) => d.id);
  let chiTietThuocs: ChiTietRow[] = [];
  if (donThuocIds.length > 0) {
    for (let i = 0; i < donThuocIds.length; i += 100) {
      const batch = donThuocIds.slice(i, i + 100);
      const batchData = await fetchAllRecords<ChiTietRow>(
        supabase.from('ChiTietDonThuoc')
          .select('donthuocid, soluong, don_gia_ban, don_gia_von, thuoc:thuocid(id, tenthuoc, giaban, gianhap, donvitinh, la_thu_thuat)')
          .in('donthuocid', batch),
        { tableName: `ChiTietDonThuoc-${i / 100 + 1}`, logPrefix }
      );
      chiTietThuocs = chiTietThuocs.concat(batchData);
    }
  }

  return {
    donThuocs,
    donThuocsPrev,
    donKinhs,
    donKinhsPrev,
    chiTietThuocs,
    benhNhans,
    henKhams,
    thuocs,
    lensAlerts,
    gongKinhs,
    thuocNhaps,
    thuocHuys,
    tongBN: benhNhanCountRes.count || 0,
    bnMoi: benhNhanNewRes.count || 0,
  };
}
