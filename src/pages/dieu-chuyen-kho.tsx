// Điều chuyển kho: Nháp → Gửi (đang chuyển) → Nhận
import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useBranch } from '../contexts/BranchContext';
import ProtectedRoute from '../components/ProtectedRoute';
import { FeatureGate } from '../components/FeatureGate';
import PageHeader from '../components/PageHeader';
import { fetchWithAuth } from '../lib/fetchWithAuth';
import toast from 'react-hot-toast';
import {
  ArrowRightLeft, Plus, CheckCircle, XCircle, Clock, Package,
  Save, Search, AlertTriangle, X, History, Inbox, Send, Building2, Truck,
} from 'lucide-react';

interface Branch {
  id: string;
  ten_chi_nhanh: string;
  is_main: boolean;
  status: string;
}

interface Transfer {
  id: string;
  from_branch_id: string;
  to_branch_id: string;
  loai: string;
  item_id: string;
  ten_san_pham: string | null;
  so_luong: number;
  so_luong_nhan?: number | null;
  don_gia: number;
  ghi_chu: string | null;
  status: string;
  shipped_at?: string | null;
  completed_at: string | null;
  created_at: string;
  from_branch?: { id: string; ten_chi_nhanh: string };
  to_branch?: { id: string; ten_chi_nhanh: string };
}

const LOAI_LABELS: Record<string, string> = {
  lens: 'Tròng kính',
  gong: 'Gọng kính',
  thuoc: 'Thuốc',
};

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof Clock }> = {
  pending: { label: 'Nháp', color: 'bg-amber-100 text-amber-700 border-amber-200', icon: Clock },
  approved: { label: 'Đang chuyển', color: 'bg-blue-100 text-blue-700 border-blue-200', icon: Truck },
  completed: { label: 'Đã nhận', color: 'bg-green-100 text-green-700 border-green-200', icon: CheckCircle },
  rejected: { label: 'Từ chối', color: 'bg-red-100 text-red-700 border-red-200', icon: XCircle },
  cancelled: { label: 'Đã hủy', color: 'bg-gray-100 text-gray-500 border-gray-200', icon: XCircle },
};

type InventoryItem = Record<string, unknown> & { id: number };

export default function DieuChuyenKho() {
  const { currentTenantId, tenancyLoading } = useAuth();
  const { currentBranchId } = useBranch();

  const [branches, setBranches] = useState<Branch[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState<'todo' | 'history'>('todo');
  const [filterLoai, setFilterLoai] = useState('');
  const [filterFromBranch, setFilterFromBranch] = useState('');
  const [filterToBranch, setFilterToBranch] = useState('');
  const [page, setPage] = useState(1);

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    from_branch_id: '',
    to_branch_id: '',
    loai: 'lens',
    item_id: '',
    ten_san_pham: '',
    so_luong: '',
    don_gia: '',
    ghi_chu: '',
  });
  const [productSearch, setProductSearch] = useState('');
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

  const [receiveTarget, setReceiveTarget] = useState<Transfer | null>(null);
  const [receiveQty, setReceiveQty] = useState('');
  const [receiveNote, setReceiveNote] = useState('');
  const [receiving, setReceiving] = useState(false);

  const loadBranches = useCallback(async () => {
    if (!currentTenantId) return;
    try {
      const res = await fetchWithAuth('/api/branches?status=active');
      if (res.ok) setBranches(await res.json());
    } catch { /* ignore */ }
  }, [currentTenantId]);

  const loadTransfers = useCallback(async () => {
    if (!currentTenantId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '50' });
      if (filterLoai) params.set('loai', filterLoai);
      const res = await fetchWithAuth(`/api/branches/transfers?${params}`);
      if (res.ok) {
        const result = await res.json();
        setTransfers(result.data || []);
        setTotal(result.total || 0);
      }
    } catch { /* ignore */ }
    setLoading(false);
  }, [currentTenantId, page, filterLoai]);

  const loadInventoryItems = useCallback(async () => {
    if (!form.from_branch_id || !form.loai) {
      setInventoryItems([]);
      return;
    }
    setLoadingItems(true);
    try {
      let endpoint = '';
      if (form.loai === 'lens') endpoint = '/api/inventory/lens-stock';
      else if (form.loai === 'thuoc') endpoint = '/api/thuoc';
      else if (form.loai === 'gong') endpoint = '/api/gong-kinh';
      if (endpoint) {
        const res = await fetchWithAuth(endpoint, {
          headers: { 'x-branch-id': form.from_branch_id },
        });
        if (res.ok) {
          const data = await res.json();
          setInventoryItems(Array.isArray(data) ? data : data.data || []);
        } else setInventoryItems([]);
      }
    } catch { /* ignore */ }
    setLoadingItems(false);
  }, [form.from_branch_id, form.loai]);

  useEffect(() => {
    if (!tenancyLoading && currentTenantId) {
      loadBranches();
      loadTransfers();
    }
  }, [tenancyLoading, currentTenantId, loadBranches, loadTransfers]);

  useEffect(() => {
    if (form.from_branch_id && form.loai) loadInventoryItems();
  }, [form.from_branch_id, form.loai, loadInventoryItems]);

  useEffect(() => {
    if (showForm && currentBranchId && !form.from_branch_id) {
      setForm((f) => ({ ...f, from_branch_id: currentBranchId }));
    }
  }, [showForm, currentBranchId, form.from_branch_id]);

  const getItemName = useCallback((item: InventoryItem) => {
    if (form.loai === 'lens') {
      const hang = item.HangTrong as { ten_hang?: string } | undefined;
      return `${hang?.ten_hang || 'Tròng'} SPH:${item.sph} CYL:${item.cyl}${item.add_power ? ` ADD:${item.add_power}` : ''}`;
    }
    if (form.loai === 'thuoc') return String(item.tenthuoc || item.mathuoc || `Thuốc #${item.id}`);
    if (form.loai === 'gong') return String(item.ten_gong || item.ma_gong || `Gọng #${item.id}`);
    return String(item.id);
  }, [form.loai]);

  const getItemStock = useCallback((item: InventoryItem) => {
    if (form.loai === 'lens') return Number(item.ton_hien_tai ?? 0);
    if (form.loai === 'thuoc') return Number(item.tonkho ?? 0);
    if (form.loai === 'gong') return Number(item.ton_kho ?? 0);
    return 0;
  }, [form.loai]);

  const getItemCost = useCallback((item: InventoryItem) => {
    if (form.loai === 'lens') {
      const hang = item.HangTrong as { gia_nhap?: number } | undefined;
      return Number(hang?.gia_nhap ?? 0);
    }
    if (form.loai === 'thuoc') return Number(item.gianhap ?? 0);
    if (form.loai === 'gong') return Number(item.gia_nhap ?? 0);
    return 0;
  }, [form.loai]);

  const filteredItems = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return inventoryItems
      .filter((i) => getItemStock(i) > 0)
      .filter((i) => !q || getItemName(i).toLowerCase().includes(q));
  }, [inventoryItems, productSearch, getItemName, getItemStock]);

  const selectedItem = useMemo(
    () =>
      inventoryItems.find((i) => {
        const stockId = i.stock_row_id != null ? String(i.stock_row_id) : String(i.id);
        return stockId === form.item_id || String(i.id) === form.item_id;
      }),
    [inventoryItems, form.item_id],
  );
  const selectedStock = selectedItem ? getItemStock(selectedItem) : 0;
  const overStock = !!form.so_luong && selectedItem && parseInt(form.so_luong, 10) > selectedStock;

  const pickItem = (item: InventoryItem) => {
    const cost = Number(getItemCost(item)) || 0;
    // Overlay catalog shared: tồn thật nằm ở stock_row_id (hàng theo CN)
    const stockId = item.stock_row_id != null ? Number(item.stock_row_id) : Number(item.id);
    setForm((f) => ({
      ...f,
      item_id: String(stockId),
      ten_san_pham: getItemName(item),
      don_gia: String(Math.max(0, Math.round(cost))),
    }));
    setProductSearch('');
  };

  const resetForm = () => {
    setForm({
      from_branch_id: currentBranchId || '',
      to_branch_id: '',
      loai: 'lens',
      item_id: '',
      ten_san_pham: '',
      so_luong: '',
      don_gia: '',
      ghi_chu: '',
    });
    setProductSearch('');
    setInventoryItems([]);
  };

  const callAction = async (
    transferId: string,
    action: string,
    extra?: Record<string, unknown>,
  ): Promise<boolean> => {
    try {
      const res = await fetchWithAuth('/api/branches/transfers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: transferId, action, ...extra }),
      });
      if (res.ok) return true;
      const err = await res.json();
      toast.error(err.error || `Không thể ${action}`);
      return false;
    } catch {
      toast.error('Lỗi kết nối');
      return false;
    }
  };

  const handleSubmit = async (sendNow: boolean) => {
    if (!form.from_branch_id || !form.to_branch_id || !form.item_id || !form.so_luong) {
      toast.error('Vui lòng điền đầy đủ thông tin bắt buộc');
      return;
    }
    if (form.from_branch_id === form.to_branch_id) {
      toast.error('Chi nhánh gửi và nhận phải khác nhau');
      return;
    }
    if (overStock) {
      toast.error(`Chỉ có ${selectedStock} trong kho`);
      return;
    }
    setSaving(true);
    try {
      const res = await fetchWithAuth('/api/branches/transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          so_luong: parseInt(form.so_luong, 10),
          don_gia: form.don_gia ? parseInt(form.don_gia, 10) : 0,
          send_now: sendNow,
        }),
      });
      if (res.ok) {
        toast.success(sendNow ? 'Đã gửi hàng — chờ chi nhánh nhận' : 'Đã lưu phiếu nháp');
        setShowForm(false);
        resetForm();
        loadTransfers();
      } else {
        const err = await res.json();
        toast.error(err.error || 'Lỗi');
      }
    } catch {
      toast.error('Lỗi kết nối');
    }
    setSaving(false);
  };

  const handleSend = async (transferId: string) => {
    if (!confirm('Gửi hàng? Tồn kho chi nhánh gửi sẽ bị trừ ngay.')) return;
    if (await callAction(transferId, 'send')) {
      toast.success('Đã gửi hàng');
      loadTransfers();
    }
  };

  const openReceive = (t: Transfer) => {
    setReceiveTarget(t);
    setReceiveQty(String(t.so_luong));
    setReceiveNote('');
  };

  const confirmReceive = async () => {
    if (!receiveTarget) return;
    const qty = parseInt(receiveQty, 10);
    if (!Number.isFinite(qty) || qty <= 0) {
      toast.error('Số lượng nhận không hợp lệ');
      return;
    }
    if (qty > receiveTarget.so_luong) {
      toast.error('Số lượng nhận không được lớn hơn số gửi');
      return;
    }
    if (qty < receiveTarget.so_luong && !receiveNote.trim()) {
      toast.error('Nhập ghi chú khi nhận thiếu');
      return;
    }
    setReceiving(true);
    const ok = await callAction(receiveTarget.id, 'receive', {
      so_luong_nhan: qty,
      ghi_chu: receiveNote.trim() || receiveTarget.ghi_chu,
    });
    setReceiving(false);
    if (ok) {
      toast.success('Đã nhận hàng vào kho');
      setReceiveTarget(null);
      loadTransfers();
    }
  };

  const handleCancel = async (transferId: string, isDraft: boolean) => {
    if (!confirm(isDraft ? 'Hủy phiếu nháp này?' : 'Hủy phiếu đang chuyển? Tồn sẽ hoàn về chi nhánh gửi.')) return;
    if (await callAction(transferId, 'cancel')) {
      toast.success('Đã hủy phiếu');
      loadTransfers();
    }
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleString('vi-VN', {
      day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit',
    });

  const isOpenStatus = (s: string) => s === 'pending' || s === 'approved';

  const visibleTransfers = useMemo(() => {
    return transfers.filter((t) => {
      if (activeView === 'todo' && !isOpenStatus(t.status)) return false;
      if (activeView === 'history' && isOpenStatus(t.status)) return false;
      if (filterFromBranch && t.from_branch_id !== filterFromBranch) return false;
      if (filterToBranch && t.to_branch_id !== filterToBranch) return false;
      return true;
    });
  }, [transfers, activeView, filterFromBranch, filterToBranch]);

  const todoCount = transfers.filter((t) => isOpenStatus(t.status)).length;
  const inTransitCount = transfers.filter((t) => t.status === 'approved').length;

  if (tenancyLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <ProtectedRoute>
      <FeatureGate feature="branch_transfer" permission="manage_inventory">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <PageHeader
            title="Điều chuyển kho"
            subtitle="Gửi hàng → chi nhánh nhận xác nhận (trừ/cộng tồn đúng lúc)"
            actions={
              <button
                onClick={() => { resetForm(); setShowForm(true); }}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Tạo phiếu chuyển kho
              </button>
            }
          />

          {inTransitCount > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 mb-4 flex items-center gap-3">
              <Truck className="w-5 h-5 text-blue-600 flex-shrink-0" />
              <div className="flex-1 text-sm">
                <span className="font-semibold text-blue-800">{inTransitCount} phiếu đang chuyển</span>
                <span className="text-blue-700 ml-1">— chi nhánh nhận cần xác nhận khi hàng tới.</span>
              </div>
              <button
                onClick={() => setActiveView('todo')}
                className="px-3 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
              >
                Xem ngay
              </button>
            </div>
          )}

          <div className="flex gap-1 mb-4 bg-gray-100 rounded-lg p-1 w-fit">
            <button
              onClick={() => setActiveView('todo')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors flex items-center gap-1.5 ${
                activeView === 'todo' ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              <Inbox className="w-4 h-4" />
              Cần xử lý
              {todoCount > 0 && (
                <span className="text-[10px] bg-amber-500 text-white px-1.5 py-0.5 rounded-full font-bold">{todoCount}</span>
              )}
            </button>
            <button
              onClick={() => setActiveView('history')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors flex items-center gap-1.5 ${
                activeView === 'history' ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              <History className="w-4 h-4" />
              Lịch sử
            </button>
          </div>

          <div className="flex gap-2 mb-4 flex-wrap">
            <select value={filterFromBranch} onChange={(e) => setFilterFromBranch(e.target.value)} className="border rounded-lg px-3 py-2 text-sm bg-white">
              <option value="">Tất cả chi nhánh gửi</option>
              {branches.map((b) => <option key={b.id} value={b.id}>Từ: {b.ten_chi_nhanh}</option>)}
            </select>
            <select value={filterToBranch} onChange={(e) => setFilterToBranch(e.target.value)} className="border rounded-lg px-3 py-2 text-sm bg-white">
              <option value="">Tất cả chi nhánh nhận</option>
              {branches.map((b) => <option key={b.id} value={b.id}>Đến: {b.ten_chi_nhanh}</option>)}
            </select>
            <select
              value={filterLoai}
              onChange={(e) => { setFilterLoai(e.target.value); setPage(1); }}
              className="border rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="">Tất cả loại hàng</option>
              {Object.entries(LOAI_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <span className="text-sm text-gray-400 self-center ml-auto">{visibleTransfers.length} / {total} phiếu</span>
          </div>

          {loading ? (
            <div className="text-center py-10 text-gray-400">Đang tải...</div>
          ) : visibleTransfers.length === 0 ? (
            <div className="text-center py-16 text-gray-400 bg-white rounded-xl border border-dashed">
              <Package className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p className="font-medium">{activeView === 'todo' ? 'Không có phiếu nào cần xử lý' : 'Chưa có lịch sử điều chuyển'}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleTransfers.map((t) => {
                const sc = STATUS_CONFIG[t.status] || STATUS_CONFIG.pending;
                const StatusIcon = sc.icon;
                const isDraft = t.status === 'pending';
                const isTransit = t.status === 'approved';
                return (
                  <div
                    key={t.id}
                    className={`bg-white rounded-xl border p-4 shadow-sm ${
                      isTransit ? 'border-blue-200 ring-1 ring-blue-100' : 'border-gray-200'
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-3 flex-wrap">
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 rounded-lg border border-gray-200">
                        <Building2 className="w-3.5 h-3.5 text-gray-500" />
                        <span className="text-sm font-medium text-gray-800">{t.from_branch?.ten_chi_nhanh || '—'}</span>
                      </div>
                      <ArrowRightLeft className="w-5 h-5 text-blue-500 flex-shrink-0" />
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 rounded-lg border border-blue-200">
                        <Building2 className="w-3.5 h-3.5 text-blue-500" />
                        <span className="text-sm font-medium text-blue-800">{t.to_branch?.ten_chi_nhanh || '—'}</span>
                      </div>
                      <span className={`text-[11px] px-2 py-1 rounded-full font-semibold border ${sc.color}`}>
                        <StatusIcon className="w-3 h-3 inline mr-1" />{sc.label}
                      </span>
                      <span className="text-[11px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                        {LOAI_LABELS[t.loai] || t.loai}
                      </span>
                      <span className="ml-auto text-xs text-gray-400">{formatDate(t.created_at)}</span>
                    </div>

                    <div className="flex items-center gap-4 flex-wrap">
                      <div className="flex-1 min-w-[200px]">
                        <p className="text-sm font-semibold text-gray-900">{t.ten_san_pham || `Mã: ${t.item_id}`}</p>
                        <div className="flex gap-3 mt-1 text-xs text-gray-500">
                          <span>SL gửi: <strong className="text-gray-800">{t.so_luong}</strong></span>
                          {t.so_luong_nhan != null && (
                            <span>SL nhận: <strong className="text-gray-800">{t.so_luong_nhan}</strong></span>
                          )}
                        </div>
                        {t.ghi_chu && <p className="text-xs text-gray-500 italic mt-1">{t.ghi_chu}</p>}
                      </div>

                      <div className="flex gap-1.5 flex-wrap">
                        {isDraft && (
                          <>
                            <button
                              onClick={() => handleSend(t.id)}
                              className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium shadow-sm"
                            >
                              <Send className="w-3.5 h-3.5" /> Gửi hàng
                            </button>
                            <button
                              onClick={() => handleCancel(t.id, true)}
                              className="px-3 py-1.5 text-xs bg-gray-50 text-gray-600 rounded-lg hover:bg-gray-100 font-medium border border-gray-200"
                            >
                              Hủy
                            </button>
                          </>
                        )}
                        {isTransit && (
                          <>
                            <button
                              onClick={() => openReceive(t)}
                              className="flex items-center gap-1 px-3 py-1.5 text-xs bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium shadow-sm"
                            >
                              <CheckCircle className="w-3.5 h-3.5" /> Nhận hàng
                            </button>
                            <button
                              onClick={() => handleCancel(t.id, false)}
                              className="px-3 py-1.5 text-xs bg-gray-50 text-gray-600 rounded-lg hover:bg-gray-100 font-medium border border-gray-200"
                            >
                              Hủy hoàn tồn
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {total > 50 && (
            <div className="flex justify-center gap-2 mt-6">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1.5 text-sm border rounded-lg disabled:opacity-30 hover:bg-gray-50">Trước</button>
              <span className="px-3 py-1.5 text-sm text-gray-500">Trang {page} / {Math.ceil(total / 50)}</span>
              <button onClick={() => setPage((p) => p + 1)} disabled={page >= Math.ceil(total / 50)} className="px-3 py-1.5 text-sm border rounded-lg disabled:opacity-30 hover:bg-gray-50">Sau</button>
            </div>
          )}

          {showForm && (
            <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 backdrop-blur-sm overflow-y-auto p-4">
              <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl my-8">
                <div className="flex items-center justify-between px-5 py-4 border-b">
                  <div>
                    <h3 className="font-semibold text-gray-900 text-lg flex items-center gap-2">
                      <ArrowRightLeft className="w-5 h-5 text-blue-600" />
                      Tạo phiếu chuyển kho
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">Lưu nháp hoặc gửi ngay (trừ tồn chi nhánh gửi).</p>
                  </div>
                  <button onClick={() => { setShowForm(false); resetForm(); }} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-5 space-y-5">
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">1. Chi nhánh</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="text-sm font-medium text-gray-700 mb-1 block">Từ chi nhánh *</label>
                        <select
                          value={form.from_branch_id}
                          onChange={(e) => setForm((f) => ({ ...f, from_branch_id: e.target.value, item_id: '', ten_san_pham: '' }))}
                          className="w-full border rounded-lg px-3 py-2.5 text-sm"
                        >
                          <option value="">-- Chọn chi nhánh gửi --</option>
                          {branches.map((b) => <option key={b.id} value={b.id}>{b.ten_chi_nhanh}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-700 mb-1 block">Đến chi nhánh *</label>
                        <select
                          value={form.to_branch_id}
                          onChange={(e) => setForm((f) => ({ ...f, to_branch_id: e.target.value }))}
                          className="w-full border rounded-lg px-3 py-2.5 text-sm"
                        >
                          <option value="">-- Chọn chi nhánh nhận --</option>
                          {branches.filter((b) => b.id !== form.from_branch_id).map((b) => (
                            <option key={b.id} value={b.id}>{b.ten_chi_nhanh}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">2. Loại hàng</p>
                    <div className="flex gap-2 flex-wrap">
                      {Object.entries(LOAI_LABELS).map(([k, v]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setForm((f) => ({ ...f, loai: k, item_id: '', ten_san_pham: '' }))}
                          className={`px-4 py-2 text-sm rounded-lg border font-medium ${
                            form.loai === k ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-200'
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">3. Sản phẩm</p>
                    {!form.from_branch_id ? (
                      <div className="text-sm text-gray-400 bg-gray-50 rounded-lg px-4 py-3 border border-dashed">
                        Chọn chi nhánh gửi trước để xem tồn.
                      </div>
                    ) : loadingItems ? (
                      <div className="text-sm text-gray-400 px-3 py-2">Đang tải...</div>
                    ) : (
                      <>
                        <div className="relative mb-2">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input
                            type="text"
                            value={productSearch}
                            onChange={(e) => setProductSearch(e.target.value)}
                            placeholder="Tìm sản phẩm..."
                            className="w-full border rounded-lg pl-10 pr-3 py-2.5 text-sm"
                          />
                        </div>
                        {selectedItem && (
                          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-2 flex items-center gap-3">
                            <Package className="w-5 h-5 text-blue-600 flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-blue-900 truncate">{form.ten_san_pham}</p>
                              <p className="text-xs text-blue-700">Tồn: <strong>{selectedStock}</strong></p>
                            </div>
                            <button onClick={() => setForm((f) => ({ ...f, item_id: '', ten_san_pham: '', so_luong: '' }))} className="text-blue-700 hover:bg-blue-100 p-1 rounded">
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                        {!selectedItem && (
                          <div className="border rounded-lg max-h-56 overflow-y-auto divide-y bg-white">
                            {filteredItems.length === 0 ? (
                              <div className="px-4 py-6 text-center text-sm text-gray-400">Không có sản phẩm còn tồn.</div>
                            ) : (
                              filteredItems.slice(0, 100).map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => pickItem(item)}
                                  className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center justify-between gap-2"
                                >
                                  <span className="text-sm text-gray-800 truncate">{getItemName(item)}</span>
                                  <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded font-mono">Tồn: {getItemStock(item)}</span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {selectedItem && (
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">4. Số lượng</p>
                      <input
                        type="number"
                        min="1"
                        max={selectedStock}
                        value={form.so_luong}
                        onChange={(e) => setForm((f) => ({ ...f, so_luong: e.target.value }))}
                        placeholder={`Tối đa ${selectedStock}`}
                        className={`w-full border rounded-lg px-3 py-2.5 text-sm ${overStock ? 'border-red-300 bg-red-50' : ''}`}
                      />
                      {overStock && (
                        <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> Vượt tồn kho ({selectedStock})
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-1 block">Ghi chú</label>
                    <input
                      type="text"
                      value={form.ghi_chu}
                      onChange={(e) => setForm((f) => ({ ...f, ghi_chu: e.target.value }))}
                      className="w-full border rounded-lg px-3 py-2 text-sm"
                      placeholder="VD: Bổ sung kho cho chi nhánh đang thiếu..."
                    />
                  </div>
                </div>

                <div className="flex gap-2 px-5 py-4 border-t bg-gray-50 rounded-b-xl flex-wrap">
                  <button
                    onClick={() => handleSubmit(true)}
                    disabled={saving || overStock || !form.item_id}
                    className="flex items-center gap-2 px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    {saving ? 'Đang gửi...' : 'Gửi hàng ngay'}
                  </button>
                  <button
                    onClick={() => handleSubmit(false)}
                    disabled={saving || overStock || !form.item_id}
                    className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-white text-sm font-medium disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    Lưu nháp
                  </button>
                  <button onClick={() => { setShowForm(false); resetForm(); }} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg text-sm">
                    Đóng
                  </button>
                </div>
              </div>
            </div>
          )}

          {receiveTarget && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
              <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-5 space-y-4">
                <h3 className="font-semibold text-gray-900 text-lg">Nhận hàng</h3>
                <p className="text-sm text-gray-600">
                  {receiveTarget.ten_san_pham || receiveTarget.item_id} — gửi <strong>{receiveTarget.so_luong}</strong>
                </p>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">Số lượng thực nhận *</label>
                  <input
                    type="number"
                    min={1}
                    max={receiveTarget.so_luong}
                    value={receiveQty}
                    onChange={(e) => setReceiveQty(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                  />
                  <p className="text-xs text-gray-500 mt-1">Nhận thiếu sẽ hoàn phần còn lại về chi nhánh gửi.</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">Ghi chú nhận</label>
                  <input
                    type="text"
                    value={receiveNote}
                    onChange={(e) => setReceiveNote(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    placeholder="Bắt buộc nếu nhận thiếu"
                  />
                </div>
                <div className="flex gap-2 justify-end">
                  <button onClick={() => setReceiveTarget(null)} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Hủy</button>
                  <button
                    onClick={confirmReceive}
                    disabled={receiving}
                    className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium disabled:opacity-50"
                  >
                    {receiving ? 'Đang nhận...' : 'Xác nhận nhận hàng'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </FeatureGate>
    </ProtectedRoute>
  );
}
