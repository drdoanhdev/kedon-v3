import {
  CategoryBucket,
  ChiTietRow,
  DayBucket,
  DonKinhRow,
  DonThuocRow,
  emptyBucket,
  giaBanTaiThoiDiem,
  giaVonTaiThoiDiem,
} from './types';

type PrevDonThuoc = Pick<DonThuocRow, 'id' | 'tongtien' | 'lai'>;
type PrevDonKinh = Pick<DonKinhRow, 'id' | 'giatrong' | 'giagong' | 'lai'>;

export function aggregateTaiChinh(
  donThuocs: DonThuocRow[],
  donThuocsPrev: PrevDonThuoc[],
  donKinhs: DonKinhRow[],
  donKinhsPrev: PrevDonKinh[],
  chiTietThuocs: ChiTietRow[]
) {
  const chiTietByDon = new Map<number, ChiTietRow[]>();
  for (const ct of chiTietThuocs) {
    const list = chiTietByDon.get(ct.donthuocid);
    if (list) list.push(ct);
    else chiTietByDon.set(ct.donthuocid, [ct]);
  }

  const dtThuoc = donThuocs.reduce((s, d) => s + (d.tongtien || 0), 0);
  const noThuoc = donThuocs.reduce(
    (s, d) => s + Math.max(0, (d.tongtien || 0) - (d.sotien_da_thanh_toan || 0)),
    0
  );
  const dtKinh = donKinhs.reduce((s, d) => s + ((d.giatrong || 0) + (d.giagong || 0)), 0);
  const laiKinh = donKinhs.reduce((s, d) => s + (d.lai || 0), 0);
  const noKinh = donKinhs.reduce((s, d) => {
    const t = (d.giatrong || 0) + (d.giagong || 0);
    return s + Math.max(0, t - (d.sotien_da_thanh_toan || 0));
  }, 0);

  const laiThuocFromDetail = chiTietThuocs.reduce((s, ct) => {
    if (!ct.thuoc) return s;
    return s + ct.soluong * (giaBanTaiThoiDiem(ct) - giaVonTaiThoiDiem(ct));
  }, 0);

  const tongDT = dtThuoc + dtKinh;
  const tongLai = laiThuocFromDetail + laiKinh;
  const tongNo = noThuoc + noKinh;

  const prevTongDT =
    donThuocsPrev.reduce((s, d) => s + (d.tongtien || 0), 0) +
    donKinhsPrev.reduce((s, d) => s + ((d.giatrong || 0) + (d.giagong || 0)), 0);
  const tongLaiHeader = donThuocs.reduce((s, d) => s + (d.lai || 0), 0) + laiKinh;
  const prevTongLai =
    donThuocsPrev.reduce((s, d) => s + (d.lai || 0), 0) +
    donKinhsPrev.reduce((s, d) => s + (d.lai || 0), 0);

  const dtByCategory: Record<string, CategoryBucket> = {
    Thuốc: emptyBucket(),
    'Thủ thuật': emptyBucket(),
    Kính: emptyBucket(),
  };

  donThuocs.forEach((don) => {
    const chiTiets = (chiTietByDon.get(don.id) || []).filter((ct) => ct.thuoc);
    const thuocList = chiTiets.filter(
      (ct) => ct.thuoc && !ct.thuoc.la_thu_thuat && ct.thuoc.donvitinh !== 'lần'
    );
    const ttList = chiTiets.filter(
      (ct) => ct.thuoc && (ct.thuoc.la_thu_thuat || ct.thuoc.donvitinh === 'lần')
    );

    const dtT = thuocList.reduce((s, ct) => s + ct.soluong * giaBanTaiThoiDiem(ct), 0);
    const dtTT = ttList.reduce((s, ct) => s + ct.soluong * giaBanTaiThoiDiem(ct), 0);
    const laiT = thuocList.reduce(
      (s, ct) => s + ct.soluong * (giaBanTaiThoiDiem(ct) - giaVonTaiThoiDiem(ct)),
      0
    );
    const laiTT = ttList.reduce(
      (s, ct) => s + ct.soluong * (giaBanTaiThoiDiem(ct) - giaVonTaiThoiDiem(ct)),
      0
    );
    const noTotal = Math.max(0, (don.tongtien || 0) - (don.sotien_da_thanh_toan || 0));
    const noT = don.tongtien ? (dtT / don.tongtien) * noTotal : 0;
    const noTT = don.tongtien ? (dtTT / don.tongtien) * noTotal : 0;

    if (dtT > 0) {
      dtByCategory.Thuốc.doanhthu += dtT;
      dtByCategory.Thuốc.lai += laiT;
      dtByCategory.Thuốc.no += noT;
      dtByCategory.Thuốc.count += 1;
    }
    if (dtTT > 0) {
      dtByCategory['Thủ thuật'].doanhthu += dtTT;
      dtByCategory['Thủ thuật'].lai += laiTT;
      dtByCategory['Thủ thuật'].no += noTT;
      dtByCategory['Thủ thuật'].count += 1;
    }
  });

  donKinhs.forEach((don) => {
    const t = (don.giatrong || 0) + (don.giagong || 0);
    dtByCategory.Kính.doanhthu += t;
    dtByCategory.Kính.lai += (don.lai || 0);
    dtByCategory.Kính.no += Math.max(0, t - (don.sotien_da_thanh_toan || 0));
    dtByCategory.Kính.count += 1;
  });

  const coCauBase = Object.values(dtByCategory).reduce((s, v) => s + v.doanhthu, 0);
  const coCauDT = Object.entries(dtByCategory)
    .filter(([, v]) => v.doanhthu > 0)
    .map(([name, v]) => ({
      name,
      ...v,
      pct: coCauBase > 0 ? (v.doanhthu / coCauBase * 100) : 0,
    }));

  const donById = new Map(donThuocs.map((d) => [d.id, d]));
  const dtByDay: Record<string, DayBucket> = {};
  donThuocs.forEach((d) => {
    const day = (d.ngay_kham || '').split('T')[0];
    if (!day) return;
    if (!dtByDay[day]) dtByDay[day] = emptyBucket();
    dtByDay[day].doanhthu += (d.tongtien || 0);
    dtByDay[day].no += Math.max(0, (d.tongtien || 0) - (d.sotien_da_thanh_toan || 0));
    dtByDay[day].count += 1;
  });
  chiTietThuocs.forEach((ct) => {
    if (!ct.thuoc) return;
    const don = donById.get(ct.donthuocid);
    if (!don) return;
    const day = (don.ngay_kham || '').split('T')[0];
    if (!day || !dtByDay[day]) return;
    dtByDay[day].lai += ct.soluong * (giaBanTaiThoiDiem(ct) - giaVonTaiThoiDiem(ct));
  });
  donKinhs.forEach((d) => {
    const day = (d.ngaykham || '').split('T')[0];
    if (!day) return;
    if (!dtByDay[day]) dtByDay[day] = emptyBucket();
    dtByDay[day].doanhthu += (d.giatrong || 0) + (d.giagong || 0);
    dtByDay[day].lai += (d.lai || 0);
    dtByDay[day].no += Math.max(
      0,
      ((d.giatrong || 0) + (d.giagong || 0)) - (d.sotien_da_thanh_toan || 0)
    );
    dtByDay[day].count += 1;
  });
  const dtByDayArray = Object.entries(dtByDay)
    .map(([day, v]) => ({ day, ...v }))
    .sort((a, b) => b.day.localeCompare(a.day));

  const dtByMonth: Record<string, DayBucket> = {};
  dtByDayArray.forEach((d) => {
    const m = d.day.substring(0, 7);
    if (!dtByMonth[m]) dtByMonth[m] = emptyBucket();
    dtByMonth[m].doanhthu += d.doanhthu;
    dtByMonth[m].lai += d.lai;
    dtByMonth[m].no += d.no;
    dtByMonth[m].count += d.count;
  });
  const dtByMonthArray = Object.entries(dtByMonth)
    .map(([month, v]) => ({ month, ...v }))
    .sort((a, b) => b.month.localeCompare(a.month));

  const drugSales: Record<number, { id: number; ten: string; doanhthu: number; lai: number; soluong: number }> = {};
  chiTietThuocs.forEach((ct) => {
    if (!ct.thuoc) return;
    const tid = ct.thuoc.id;
    if (!drugSales[tid]) {
      drugSales[tid] = { id: tid, ten: ct.thuoc.tenthuoc || '', doanhthu: 0, lai: 0, soluong: 0 };
    }
    drugSales[tid].doanhthu += ct.soluong * giaBanTaiThoiDiem(ct);
    drugSales[tid].lai += ct.soluong * (giaBanTaiThoiDiem(ct) - giaVonTaiThoiDiem(ct));
    drugSales[tid].soluong += ct.soluong;
  });
  const topDrugs = Object.values(drugSales)
    .sort((a, b) => b.doanhthu - a.doanhthu)
    .slice(0, 10);

  const now = new Date();
  const aging = { under30: 0, d30_60: 0, d60_90: 0, over90: 0 };
  donThuocs.forEach((d) => {
    const debt = Math.max(0, (d.tongtien || 0) - (d.sotien_da_thanh_toan || 0));
    if (debt <= 0) return;
    const daysSince = Math.floor((now.getTime() - new Date(d.ngay_kham).getTime()) / 86400000);
    if (daysSince < 30) aging.under30 += debt;
    else if (daysSince < 60) aging.d30_60 += debt;
    else if (daysSince < 90) aging.d60_90 += debt;
    else aging.over90 += debt;
  });
  donKinhs.forEach((d) => {
    const total = (d.giatrong || 0) + (d.giagong || 0);
    const debt = Math.max(0, total - (d.sotien_da_thanh_toan || 0));
    if (debt <= 0) return;
    const daysSince = Math.floor((now.getTime() - new Date(d.ngaykham).getTime()) / 86400000);
    if (daysSince < 30) aging.under30 += debt;
    else if (daysSince < 60) aging.d30_60 += debt;
    else if (daysSince < 90) aging.d60_90 += debt;
    else aging.over90 += debt;
  });

  return {
    tongDT,
    tongLai,
    tongNo,
    prevTongDT,
    prevTongLai,
    tongLaiHeader,
    coCauDT,
    dtByDayArray,
    dtByMonthArray,
    topDrugs,
    aging,
    soGiaoDich: donThuocs.length + donKinhs.length,
  };
}
