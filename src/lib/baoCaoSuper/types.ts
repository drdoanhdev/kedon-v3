export type DonThuocRow = {
  id: number;
  ngay_kham: string;
  tongtien: number | null;
  sotien_da_thanh_toan: number | null;
  benhnhanid: number | null;
  lai: number | null;
};

export type DonKinhRow = {
  id: number;
  ngaykham: string;
  giatrong: number | null;
  giagong: number | null;
  sotien_da_thanh_toan: number | null;
  lai: number | null;
  benhnhanid: number | null;
};

export type ChiTietRow = {
  donthuocid: number;
  soluong: number;
  don_gia_ban: number | null;
  don_gia_von: number | null;
  thuoc: {
    id: number;
    tenthuoc: string;
    giaban: number;
    gianhap?: number;
    donvitinh: string;
    la_thu_thuat?: boolean;
  } | null;
};

export type CategoryBucket = {
  doanhthu: number;
  lai: number;
  no: number;
  count: number;
};

export type DayBucket = CategoryBucket;

export type ThuocRow = {
  id: number;
  tenthuoc: string;
  donvitinh: string;
  giaban: number;
  gianhap: number | null;
  tonkho: number | null;
  muc_ton_can_co: number | null;
  la_thu_thuat: boolean | null;
};

export type GongKinhRow = {
  id: number;
  ten_gong: string;
  gia_nhap: number | null;
  gia_ban: number | null;
  ton_kho: number | null;
  muc_ton_can_co: number | null;
};

export const emptyBucket = (): CategoryBucket => ({
  doanhthu: 0,
  lai: 0,
  no: 0,
  count: 0,
});

export const giaBanTaiThoiDiem = (ct: ChiTietRow): number =>
  (ct.don_gia_ban !== null && ct.don_gia_ban !== undefined && ct.don_gia_ban > 0)
    ? ct.don_gia_ban
    : (ct.thuoc?.giaban || 0);

export const giaVonTaiThoiDiem = (ct: ChiTietRow): number =>
  (ct.don_gia_von !== null && ct.don_gia_von !== undefined)
    ? ct.don_gia_von
    : (ct.thuoc?.gianhap || 0);
