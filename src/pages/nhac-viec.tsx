'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import toast from 'react-hot-toast';
import {
  LayoutDashboard, LayoutList, Loader2, Plus, RefreshCw,
} from 'lucide-react';
import ProtectedRoute from '../components/ProtectedRoute';
import PageHeader from '../components/PageHeader';
import { Button } from '../components/ui/button';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useAuth } from '../contexts/AuthContext';
import { fetchWithAuth } from '../lib/fetchWithAuth';
import { OPEN_TASK_STATUSES } from '@/lib/nhac-viec/constants';
import type {
  Member, NhacViec, PhamVi, TaskFormState, TrangThai, ViewMode,
} from '@/lib/nhac-viec/types';
import { TaskDialog } from '@/components/nhac-viec/TaskDialog';
import { TaskFilters, type PhamViFilter } from '@/components/nhac-viec/TaskFilters';
import { TaskKanbanView } from '@/components/nhac-viec/TaskKanbanView';
import { TaskListView } from '@/components/nhac-viec/TaskListView';

export default function NhacViecPage() {
  const router = useRouter();
  const { user, currentRole } = useAuth();
  const { confirm } = useConfirm();
  const userId = user?.id || '';
  const isAdminOrOwner = currentRole === 'owner' || currentRole === 'admin';

  const [items, setItems] = useState<NhacViec[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('nhac_viec_view') as ViewMode) || 'list';
    }
    return 'list';
  });

  const [filterPhamVi, setFilterPhamVi] = useState<PhamViFilter>('');
  const [filterLoai, setFilterLoai] = useState('');
  const [filterUuTien, setFilterUuTien] = useState('');
  const [filterAssignedMe, setFilterAssignedMe] = useState(false);
  const [hideCompleted, setHideCompleted] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<NhacViec | null>(null);
  const [defaultPhamVi, setDefaultPhamVi] = useState<PhamVi>('noi_bo');
  const [defaultPatient, setDefaultPatient] = useState<{ id: number; ten: string } | null>(null);

  const [dragOverCol, setDragOverCol] = useState<TrangThai | null>(null);
  const dragItemId = useRef<number | null>(null);
  const urlBootstrapped = useRef(false);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterAssignedMe) params.set('assigned_to_me', 'true');
      const res = await fetchWithAuth(`/api/nhac-viec?${params}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || err?.details || 'Không thể tải danh sách');
      }
      const json = await res.json();
      setItems(json.data || []);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Không thể tải danh sách');
    } finally {
      setLoading(false);
    }
  }, [filterAssignedMe]);

  const fetchMembers = useCallback(async () => {
    try {
      const res = await fetchWithAuth('/api/tenants/members');
      if (!res.ok) return;
      const json = await res.json();
      setMembers(json.members || json.data || []);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { fetchItems(); }, [fetchItems]);
  useEffect(() => { fetchMembers(); }, [fetchMembers]);

  // Prefill từ URL: ?pham_vi=khach_hang&benhnhan_id=&ten=&new=1
  useEffect(() => {
    if (!router.isReady || urlBootstrapped.current) return;
    urlBootstrapped.current = true;

    const q = router.query;
    const phamVi = String(q.pham_vi || '');
    const bnId = Number(q.benhnhan_id);
    const ten = String(q.ten || '');
    const openNew = q.new === '1' || q.new === 'true';

    if (phamVi === 'noi_bo' || phamVi === 'khach_hang') {
      setFilterPhamVi(phamVi);
    }
    if (phamVi === 'khach_hang' && Number.isFinite(bnId) && bnId > 0) {
      setDefaultPhamVi('khach_hang');
      setDefaultPatient({ id: bnId, ten: ten || `BN #${bnId}` });
      if (openNew) {
        setEditingItem(null);
        setDialogOpen(true);
      }
    } else if (openNew) {
      setEditingItem(null);
      setDialogOpen(true);
    }

    if (openNew || phamVi || q.benhnhan_id) {
      const { pham_vi: _p, benhnhan_id: _b, ten: _t, new: _n, ...rest } = q;
      router.replace({ pathname: '/nhac-viec', query: rest }, undefined, { shallow: true });
    }
  }, [router]);

  const handleViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    if (typeof window !== 'undefined') localStorage.setItem('nhac_viec_view', mode);
  };

  const filtered = items.filter((item) => {
    const phamVi = item.pham_vi || 'noi_bo';
    if (filterPhamVi && phamVi !== filterPhamVi) return false;
    if (filterLoai && item.loai !== filterLoai) return false;
    if (filterUuTien && item.do_uu_tien !== filterUuTien) return false;
    if (filterAssignedMe && item.assigned_to !== userId && item.assigned_to !== null) return false;
    if (hideCompleted && (item.trang_thai === 'hoan_thanh' || item.trang_thai === 'da_huy')) return false;
    return true;
  });

  const countByStatus = (status: TrangThai) => items.filter((i) => i.trang_thai === status).length;
  const countByPhamVi = (phamVi: PhamVi) => items.filter((i) => (i.pham_vi || 'noi_bo') === phamVi).length;

  const handleSave = async (form: TaskFormState, id?: number) => {
    setSaving(true);
    try {
      const body = {
        ...(id ? { id } : {}),
        tieu_de: form.tieu_de,
        mo_ta: form.mo_ta,
        loai: form.loai,
        do_uu_tien: form.do_uu_tien,
        pham_vi: form.pham_vi,
        benhnhan_id: form.pham_vi === 'khach_hang' ? Number(form.benhnhan_id) : null,
        assigned_to: form.assigned_to || null,
        han_chot: form.han_chot || null,
      };
      const res = await fetchWithAuth('/api/nhac-viec', {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || err.details || 'Lỗi lưu');
      }
      toast.success(id ? 'Đã cập nhật' : 'Đã tạo việc');
      setDialogOpen(false);
      setEditingItem(null);
      setDefaultPatient(null);
      fetchItems();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Lỗi lưu');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    const ok = await confirm({ message: 'Xóa việc này?', variant: 'danger' });
    if (!ok) return;
    try {
      const res = await fetchWithAuth(`/api/nhac-viec?id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      toast.success('Đã xóa');
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch {
      toast.error('Lỗi xóa');
    }
  };

  const handleStatusChange = async (id: number, status: TrangThai) => {
    setItems((prev) => prev.map((i) => (i.id === id ? {
      ...i,
      trang_thai: status,
      hoan_thanh_luc: status === 'hoan_thanh' ? new Date().toISOString() : null,
    } : i)));
    try {
      const res = await fetchWithAuth('/api/nhac-viec', {
        method: 'PATCH',
        body: JSON.stringify({ id, trang_thai: status }),
      });
      if (!res.ok) throw new Error();
    } catch {
      toast.error('Lỗi cập nhật trạng thái');
      fetchItems();
    }
  };

  const onDragStart = (id: number) => { dragItemId.current = id; };
  const onDragOver = (e: React.DragEvent, col: TrangThai) => { e.preventDefault(); setDragOverCol(col); };
  const onDrop = (col: TrangThai) => {
    if (dragItemId.current !== null) {
      const item = items.find((i) => i.id === dragItemId.current);
      if (item && item.trang_thai !== col) handleStatusChange(dragItemId.current, col);
    }
    setDragOverCol(null);
    dragItemId.current = null;
  };

  const openCreate = (phamVi?: PhamVi) => {
    setEditingItem(null);
    setDefaultPhamVi(phamVi || (filterPhamVi || 'noi_bo'));
    if (phamVi !== 'khach_hang' && filterPhamVi !== 'khach_hang') {
      setDefaultPatient(null);
    }
    setDialogOpen(true);
  };

  const cardProps = (item: NhacViec) => ({
    item,
    members,
    userId,
    isAdminOrOwner,
    onEdit: (i: NhacViec) => { setEditingItem(i); setDialogOpen(true); },
    onDelete: handleDelete,
    onStatusChange: handleStatusChange,
  });

  const pendingCount = items.filter((i) => OPEN_TASK_STATUSES.has(i.trang_thai)).length;

  return (
    <ProtectedRoute>
      <div className="max-w-6xl mx-auto px-4 py-6">
        <PageHeader
          title="Việc cần làm"
          subtitle="Nội bộ và khách hàng — một chỗ theo dõi"
          meta={
            pendingCount > 0 ? (
              <span className="text-xs bg-amber-500 text-white px-2 py-0.5 rounded-full font-bold">
                {pendingCount}
              </span>
            ) : null
          }
          actions={
            <>
              <button type="button" onClick={fetchItems} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500" title="Tải lại">
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <div className="flex bg-gray-100 rounded-lg p-1 gap-1">
                <button
                  type="button"
                  onClick={() => handleViewMode('list')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition ${viewMode === 'list' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  <LayoutList className="w-4 h-4" />
                  <span className="hidden sm:inline">Danh sách</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleViewMode('kanban')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition ${viewMode === 'kanban' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span className="hidden sm:inline">Kanban</span>
                </button>
              </div>
              <Button onClick={() => openCreate()}>
                <Plus className="w-4 h-4 mr-1" />
                Thêm việc
              </Button>
            </>
          }
        />

        <TaskFilters
          filterPhamVi={filterPhamVi}
          setFilterPhamVi={setFilterPhamVi}
          filterLoai={filterLoai}
          setFilterLoai={setFilterLoai}
          filterUuTien={filterUuTien}
          setFilterUuTien={setFilterUuTien}
          filterAssignedMe={filterAssignedMe}
          setFilterAssignedMe={setFilterAssignedMe}
          hideCompleted={hideCompleted}
          setHideCompleted={setHideCompleted}
          countByStatus={countByStatus}
          countByPhamVi={countByPhamVi}
        />

        {loading && (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
          </div>
        )}

        {!loading && viewMode === 'list' && (
          <TaskListView filtered={filtered} cardProps={cardProps} />
        )}

        {!loading && viewMode === 'kanban' && (
          <TaskKanbanView
            filtered={filtered}
            cardProps={cardProps}
            dragOverCol={dragOverCol}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDragLeave={() => setDragOverCol(null)}
            onDrop={onDrop}
            onDragEnd={() => setDragOverCol(null)}
            onQuickAdd={() => openCreate()}
          />
        )}
      </div>

      <TaskDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setEditingItem(null);
          setDefaultPatient(null);
        }}
        onSave={handleSave}
        members={members}
        initial={editingItem}
        saving={saving}
        defaultPhamVi={defaultPhamVi}
        defaultPatient={defaultPatient}
      />
    </ProtectedRoute>
  );
}
