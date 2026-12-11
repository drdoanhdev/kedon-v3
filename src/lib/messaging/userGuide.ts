/**
 * Nội dung hướng dẫn setup nhắn tin tự động (Zalo OA + ZNS) cho chủ cửa hàng.
 * Phân biệt bước làm trên Optigo vs bước phải tự làm trên Zalo (tìm trên web/YouTube).
 */

export type GuideStepOwner = 'optigo' | 'zalo' | 'both';

export interface GuideSearchKeyword {
  label: string;
  /** Chuỗi gõ vào Google / YouTube */
  query: string;
}

export interface GuideStep {
  id: string;
  title: string;
  owner: GuideStepOwner;
  summary: string;
  details: string[];
  keywords?: GuideSearchKeyword[];
}

export interface GuideChecklistItem {
  id: string;
  label: string;
}

export const MESSAGING_GUIDE_INTRO = {
  title: 'Hướng dẫn bật nhắn tin cho khách hàng',
  subtitle:
    'Kết nối OA trong Optigo chưa đủ để gửi tin. Tin nhắc hẹn dùng ZNS của Zalo: gửi theo số điện thoại, theo mẫu đã duyệt. Phần Zalo (tạo OA, duyệt mẫu, nạp tiền) cửa hàng tự làm — Optigo không làm hộ được.',
};

export const MESSAGING_GUIDE_CHECKLIST: GuideChecklistItem[] = [
  { id: 'oa', label: 'Đã có Zalo Official Account của cửa hàng' },
  { id: 'zns-service', label: 'Đã bật dịch vụ ZNS / Zalo Cloud và nạp tiền (nếu Zalo yêu cầu)' },
  { id: 'zns-template', label: 'Đã có mẫu ZNS được duyệt + copy mã template' },
  { id: 'optigo-connect', label: 'Đã kết nối OA trong Optigo và bật “Gửi tự động”' },
  { id: 'workflow', label: 'Đã tạo workflow và điền đúng Mã ZNS template' },
  { id: 'test', label: 'Đã tạo lịch hẹn thử và thấy trạng thái “sent” ở lịch sử gửi' },
];

export const MESSAGING_GUIDE_STEPS: GuideStep[] = [
  {
    id: 'understand',
    title: 'Hiểu cách gửi tin',
    owner: 'both',
    summary: 'Optigo xếp lịch gửi; Zalo gửi thông báo ZNS tới SĐT khách đang dùng Zalo.',
    details: [
      'Không phải chat tay trong OA và không “tìm OA theo số rồi nhắn chat thường”.',
      'Tin khách nhận là thông báo ZNS (theo mẫu đã duyệt), tính phí khi Zalo gửi thành công.',
      'Khách không bắt buộc follow OA trước; SĐT trên lịch hẹn phải đúng số gắn Zalo của khách.',
      'Trong Optigo: gói Pro trở lên; chỉ Chủ / Admin cấu hình được.',
    ],
  },
  {
    id: 'create-oa',
    title: 'Tạo / chuẩn bị Zalo Official Account',
    owner: 'zalo',
    summary: 'Mỗi cửa hàng dùng OA riêng. Việc này làm trên Zalo, không trong Optigo.',
    details: [
      'Dùng OA doanh nghiệp của cửa hàng kính (không dùng Zalo cá nhân để gửi ZNS).',
      'Tài khoản quản trị OA phải đăng nhập được khi bấm “Kết nối Zalo OA” trong Optigo.',
      'Sau khi có OA, quay lại Optigo để kết nối.',
    ],
    keywords: [
      { label: 'Tạo Zalo OA doanh nghiệp', query: 'hướng dẫn tạo Zalo Official Account doanh nghiệp' },
      { label: 'Đăng ký OA cửa hàng', query: 'đăng ký Zalo OA cho cửa hàng kính' },
      { label: 'Video tạo OA', query: 'hướng dẫn tạo Zalo OA YouTube' },
    ],
  },
  {
    id: 'zns-wallet',
    title: 'Bật ZNS và nạp tiền trên Zalo Cloud',
    owner: 'zalo',
    summary: 'Kết nối OA miễn phí; phí phát sinh khi gửi ZNS thành công (Zalo thu).',
    details: [
      'Vào Zalo Cloud / Zalo Business với tài khoản quản trị OA.',
      'Đăng ký / bật dịch vụ gửi tin ZNS (ZBS Template).',
      'Nạp số dư theo hướng dẫn Zalo — Optigo không thu hộ phí từng tin Zalo.',
      'Chỉ trả tiền mà chưa có mẫu ZNS đã duyệt thì vẫn chưa gửi được.',
    ],
    keywords: [
      { label: 'Zalo Cloud ZNS', query: 'hướng dẫn đăng ký ZNS Zalo Cloud' },
      { label: 'Nạp tiền ZNS', query: 'nạp tiền gửi ZNS Zalo Official Account' },
      { label: 'Bảng giá ZNS', query: 'bảng giá ZNS Zalo Business 2025' },
      { label: 'Video ZNS', query: 'hướng dẫn gửi ZNS Zalo OA YouTube' },
    ],
  },
  {
    id: 'zns-template',
    title: 'Tạo và duyệt mẫu tin ZNS',
    owner: 'zalo',
    summary: 'Bắt buộc có mã template đã duyệt trước khi Optigo gửi được tin nhắc hẹn.',
    details: [
      'Tạo mẫu kiểu chăm sóc khách hàng: xác nhận / nhắc lịch hẹn (không spam quảng cáo).',
      'Thêm biến tham số (tên, ngày, giờ, tên cửa hàng…) theo form Zalo yêu cầu.',
      'Gửi duyệt và chờ Zalo duyệt (thường vài ngày làm việc).',
      'Khi đã duyệt: copy mã template (số) → dán vào trường “Mã ZNS template” trong Optigo.',
    ],
    keywords: [
      { label: 'Tạo mẫu ZNS', query: 'hướng dẫn tạo mẫu ZNS Zalo Cloud' },
      { label: 'Duyệt template ZNS', query: 'gửi duyệt mẫu ZNS Zalo Official Account' },
      { label: 'ZNS nhắc lịch hẹn', query: 'mẫu ZNS nhắc lịch hẹn khách hàng' },
      { label: 'Video tạo template', query: 'hướng dẫn tạo template ZNS YouTube' },
    ],
  },
  {
    id: 'optigo-connect',
    title: 'Kết nối OA và bật gửi trong Optigo',
    owner: 'optigo',
    summary: 'Làm trên trang Nhắn tin tự động của phần mềm.',
    details: [
      'Vào menu Nhắn tin tự động (hoặc Quản lý phòng khám → nhắn tin).',
      'Bấm “Kết nối Zalo OA”, cấp quyền bằng tài khoản quản trị OA cửa hàng.',
      'Khi trạng thái “Đã kết nối”, bật “Gửi tự động”.',
      'Nếu báo thiếu ZALO_APP_ID…: đây là cấu hình server Optigo — liên hệ hỗ trợ nền tảng, không phải lỗi cửa hàng.',
    ],
  },
  {
    id: 'optigo-workflow',
    title: 'Tạo quy trình (workflow) trong Optigo',
    owner: 'optigo',
    summary: 'Gắn sự kiện lịch hẹn với mẫu ZNS đã duyệt.',
    details: [
      'Thêm workflow: xác nhận khi tạo lịch (lệch 0) và/hoặc nhắc trước 1 ngày (lệch -1440).',
      'Kênh: Zalo OA. Bắt buộc điền đúng Mã ZNS template đã duyệt.',
      'Nội dung mẫu [Tên], [Ngày], [Giờ], [PhongKham] dùng trong Optigo; tin khách nhận theo mẫu Zalo.',
      'Giữ workflow ở trạng thái Bật. SMS và “Theo dõi sau khám” chưa hỗ trợ gửi thật ở giai đoạn này.',
    ],
  },
  {
    id: 'test-send',
    title: 'Kiểm tra bằng lịch hẹn thử',
    owner: 'both',
    summary: 'Chỉ tin trạng thái “sent” mới chắc đã gửi và có thể phát sinh phí Zalo.',
    details: [
      'Tạo lịch hẹn với SĐT Zalo thật của bạn (đúng số đang dùng Zalo).',
      'Xem “Lịch sử gửi gần đây”: pending = chờ giờ/worker; sent = OK; failed = đọc dòng lỗi.',
      'Lỗi thiếu template → điền mã ZNS rồi thử lịch mới.',
      'Mãi pending dù đã tới giờ → báo hỗ trợ Optigo kiểm tra máy gửi tin (cron).',
      'Khách không nhận được: kiểm tra SĐT có Zalo, mẫu đã duyệt, số dư Zalo Cloud.',
    ],
    keywords: [
      { label: 'ZNS không gửi được', query: 'lỗi gửi ZNS Zalo không thành công' },
      { label: 'SĐT nhận ZNS', query: 'ZNS gửi theo số điện thoại Zalo' },
    ],
  },
];

export function googleSearchUrl(query: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

export function youtubeSearchUrl(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}
