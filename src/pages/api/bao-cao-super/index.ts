import { NextApiRequest, NextApiResponse } from 'next';
import { requireTenant, resolveBranchAccess, requireFeature, setNoCacheHeaders } from '../../../lib/tenantApi';
import { requirePermission } from '../../../lib/permissions';
import { RATE_LIMITS } from '../../../lib/apiLimits';
import { enforceRateLimit, tenantUserRateLimitKey } from '../../../lib/rateLimit';
import { aggregateTaiChinh } from '../../../lib/baoCaoSuper/aggregateTaiChinh';
import { loadReportData } from '../../../lib/baoCaoSuper/loadReportData';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  setNoCacheHeaders(res);
  const startedAt = Date.now();
  const ctx = await requireTenant(req, res);
  if (!ctx) return;
  const { limit, windowMs } = RATE_LIMITS.reportSuper;
  if (!enforceRateLimit(
    res,
    tenantUserRateLimitKey(ctx.tenantId, ctx.userId, 'bao-cao-super'),
    limit,
    windowMs
  )) return;
  if (!(await requireFeature(ctx, res, 'advanced_reports', 'view_reports'))) return;
  if (!(await requirePermission(ctx, res, 'view_revenue'))) return;
  const branchAccess = await resolveBranchAccess(ctx, res, { requireForStaff: true, allowAllForOwner: true });
  if (!branchAccess) return;
  const { tenantId } = ctx;
  const { branchId } = branchAccess;

  if (req.method !== 'GET') {
    return res.status(405).json({ message: `Method ${req.method} not allowed` });
  }

  const { from, to } = req.query;
  if (!from || !to) {
    return res.status(400).json({ message: 'Thiếu tham số from hoặc to' });
  }

  try {
    const fromStr = from as string;
    const toDate = new Date(to as string);
    toDate.setDate(toDate.getDate() + 1);
    const toStr = toDate.toISOString().split('T')[0];

    const fromD = new Date(fromStr);
    const toD = new Date(to as string);
    const periodMs = toD.getTime() - fromD.getTime();
    const prevTo = new Date(fromD.getTime() - 1);
    const prevFrom = new Date(prevTo.getTime() - periodMs);
    const prevFromStr = prevFrom.toISOString().split('T')[0];
    const prevToD = new Date(prevTo);
    prevToD.setDate(prevToD.getDate() + 1);
    const prevToStr = prevToD.toISOString().split('T')[0];

    const data = await loadReportData({
      tenantId,
      branchId,
      fromStr,
      toStr,
      toInclusive: to as string,
      prevFromStr,
      prevToStr,
    });

    const tc = aggregateTaiChinh(
      data.donThuocs,
      data.donThuocsPrev,
      data.donKinhs,
      data.donKinhsPrev,
      data.chiTietThuocs
    );

    const now = new Date();
    const uniqueBN = new Set([
      ...data.donThuocs.map((d) => d.benhnhanid).filter((id): id is number => Boolean(id)),
      ...data.donKinhs.map((d) => d.benhnhanid).filter((id): id is number => Boolean(id)),
    ]);
    const arpu = uniqueBN.size > 0 ? tc.tongDT / uniqueBN.size : 0;

    const currentYear = now.getFullYear();
    const ageDist: Record<string, number> = {
      '0-18': 0, '19-30': 0, '31-45': 0, '46-60': 0, '60+': 0, 'N/A': 0,
    };
    data.benhNhans.forEach((bn) => {
      if (!bn.namsinh) { ageDist['N/A']++; return; }
      const birthYear = parseInt(bn.namsinh, 10);
      if (isNaN(birthYear)) { ageDist['N/A']++; return; }
      const age = currentYear - birthYear;
      if (age <= 18) ageDist['0-18']++;
      else if (age <= 30) ageDist['19-30']++;
      else if (age <= 45) ageDist['31-45']++;
      else if (age <= 60) ageDist['46-60']++;
      else ageDist['60+']++;
    });

    const totalHen = data.henKhams.length;
    const henDaDen = data.henKhams.filter((h) => h.trang_thai === 'da_den').length;
    const henHuy = data.henKhams.filter((h) => h.trang_thai === 'huy').length;
    const todayStr = now.toISOString().split('T')[0];
    const henQuaHan = data.henKhams.filter(
      (h) => h.trang_thai === 'qua_han' || (h.trang_thai === 'cho' && h.ngay_hen < todayStr)
    ).length;

    const thuocTonKho = data.thuocs.filter((t) => !t.la_thu_thuat);
    const giaTriTonThuoc = thuocTonKho.reduce(
      (s, t) => s + ((t.tonkho || 0) * (t.gianhap || 0)),
      0
    );
    const thuocSapHet = thuocTonKho.filter(
      (t) => (t.tonkho || 0) > 0 && (t.tonkho || 0) <= (t.muc_ton_can_co || 10)
    );
    const thuocHetHang = thuocTonKho.filter((t) => (t.tonkho || 0) <= 0);
    const giaTriTonGong = data.gongKinhs.reduce(
      (s, g) => s + ((g.ton_kho || 0) * (g.gia_nhap || 0)),
      0
    );
    const gongSapHet = data.gongKinhs.filter(
      (g) => (g.ton_kho ?? 0) <= (g.muc_ton_can_co ?? 2) && (g.ton_kho ?? 0) > 0
    );
    const gongHet = data.gongKinhs.filter((g) => (g.ton_kho ?? 0) <= 0);
    const chiPhiNhap = data.thuocNhaps.reduce(
      (s, n) => s + (n.thanh_tien || (n.so_luong * (n.don_gia || 0)) || 0),
      0
    );
    const soLuongHuy = data.thuocHuys.reduce((s, h) => s + (h.so_luong || 0), 0);

    const soLuotKham = data.donThuocs.length + data.donKinhs.length;
    const soNgay = tc.dtByDayArray.length || 1;
    const tyLeThanhToanDu = (() => {
      const total = data.donThuocs.length + data.donKinhs.length;
      if (total === 0) return 0;
      const paid =
        data.donThuocs.filter((d) => (d.sotien_da_thanh_toan || 0) >= (d.tongtien || 0)).length +
        data.donKinhs.filter(
          (d) => (d.sotien_da_thanh_toan || 0) >= ((d.giatrong || 0) + (d.giagong || 0))
        ).length;
      return (paid / total) * 100;
    })();

    const visitByHour: Record<number, number> = {};
    const addVisitHour = (dateVal: unknown) => {
      if (!dateVal) return;
      const h = new Date(String(dateVal)).getHours();
      if (!Number.isFinite(h)) return;
      visitByHour[h] = (visitByHour[h] || 0) + 1;
    };
    data.donThuocs.forEach((d) => addVisitHour(d.ngay_kham));
    data.donKinhs.forEach((d) => addVisitHour(d.ngaykham));
    const visitByHourArray = Object.entries(visitByHour)
      .map(([h, count]) => ({ hour: parseInt(h, 10), count }))
      .sort((a, b) => a.hour - b.hour);

    const elapsedMs = Date.now() - startedAt;
    if (elapsedMs > 5000) {
      console.warn(`[bao-cao-super] slow query tenant=${ctx.tenantId} durationMs=${elapsedMs}`);
    }

    res.status(200).json({
      data: {
        taiChinh: {
          tongDT: tc.tongDT,
          tongLai: tc.tongLai,
          tongNo: tc.tongNo,
          tyLeLai: tc.tongDT > 0 ? (tc.tongLai / tc.tongDT * 100) : 0,
          prevTongDT: tc.prevTongDT,
          prevTongLai: tc.prevTongLai,
          soSanhDT: tc.prevTongDT > 0 ? ((tc.tongDT - tc.prevTongDT) / tc.prevTongDT * 100) : 0,
          soSanhLai: tc.prevTongLai > 0
            ? ((tc.tongLaiHeader - tc.prevTongLai) / tc.prevTongLai * 100)
            : 0,
          coCauDT: tc.coCauDT,
          dtByDay: tc.dtByDayArray,
          dtByMonth: tc.dtByMonthArray,
          topDrugs: tc.topDrugs,
          aging: tc.aging,
          soGiaoDich: tc.soGiaoDich,
        },
        benhNhan: {
          tongBN: data.tongBN,
          bnMoi: data.bnMoi,
          bnTrongKy: uniqueBN.size,
          arpu,
          tyLeDenHen: totalHen > 0 ? (henDaDen / totalHen * 100) : 0,
          henTotal: totalHen,
          henDaDen,
          henHuy,
          henQuaHan,
          ageDist,
        },
        tonKho: {
          giaTriTonThuoc,
          giaTriTonGong,
          tongGiaTriTon: giaTriTonThuoc + giaTriTonGong,
          thuocSapHet: thuocSapHet.slice(0, 10).map((t) => ({
            id: t.id, ten: t.tenthuoc, tonkho: t.tonkho, mucMin: t.muc_ton_can_co,
          })),
          thuocHetHang: thuocHetHang.length,
          gongSapHet: gongSapHet.length,
          gongHet: gongHet.length,
          trongSapHet: data.lensAlerts.filter((l) => l.trang_thai_ton === 'SAP_HET').length,
          trongHet: data.lensAlerts.filter((l) => l.trang_thai_ton === 'HET').length,
          chiPhiNhap,
          soLuongHuy,
        },
        hieuSuat: {
          soLuotKham,
          donThuocTBNgay: Math.round((data.donThuocs.length / soNgay) * 10) / 10,
          donKinhTBNgay: Math.round((data.donKinhs.length / soNgay) * 10) / 10,
          tyLeThanhToanDu: Math.round(tyLeThanhToanDu * 10) / 10,
          visitByHour: visitByHourArray,
          soNgayCoDoanhThu: tc.dtByDayArray.length,
          dtTBNgay: tc.dtByDayArray.length > 0 ? tc.tongDT / tc.dtByDayArray.length : 0,
        },
      },
      meta: { from: fromStr, to: to as string, generatedAt: new Date().toISOString() },
    });
  } catch (error) {
    const err = error as Error;
    console.error('Lỗi API bao-cao-super:', err);
    res.status(500).json({ message: 'Lỗi server', error: err.message });
  }
}
