import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  AlertTriangle, Loader2, NotebookPen, Pencil, Search, Trash2, User, RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useConfirm } from '@/components/ui/confirm-dialog';
import {
  fetchBranchPatientNotes,
  hardDeletePatientNoteApi,
  restorePatientNoteApi,
  softDeletePatientNoteApi,
  updatePatientNoteApi,
} from '@/lib/patient/api';
import type { PatientNote } from '@/lib/patient/types';

type NoteFilter = 'all' | 'important' | 'normal' | 'trash';
type EditForm = { content: string; note_type: 'important' | 'normal' };

function formatWhen(dt: string): string {
  const d = new Date(dt);
  return `${d.toLocaleDateString('vi-VN')} ${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;
}

export function HubNotesPanel({ refreshKey = 0 }: { refreshKey?: number }) {
  const { confirm } = useConfirm();
  const [loading, setLoading] = useState(false);
  const [notes, setNotes] = useState<PatientNote[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<NoteFilter>('all');
  const [editing, setEditing] = useState<PatientNote | null>(null);
  const [form, setForm] = useState<EditForm>({ content: '', note_type: 'normal' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setNotes(await fetchBranchPatientNotes(true));
    } catch {
      toast.error('Không tải được ghi chú');
      setNotes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load, refreshKey]);

  const filtered = useMemo(() => {
    let list = notes.filter((n) => {
      if (filter === 'trash') return Boolean(n.deleted_at);
      if (n.deleted_at) return false;
      if (filter === 'important') return n.note_type === 'important';
      if (filter === 'normal') return n.note_type === 'normal';
      return true;
    });
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((n) => {
        const hay = `${n.content} ${n.patient?.ten || ''} ${n.patient?.dienthoai || ''}`.toLowerCase();
        return hay.includes(q);
      });
    }
    return list;
  }, [notes, filter, search]);

  const importantCount = useMemo(
    () => notes.filter((n) => !n.deleted_at && n.note_type === 'important').length,
    [notes]
  );

  const startEdit = (n: PatientNote) => {
    setEditing(n);
    setForm({ content: n.content, note_type: n.note_type === 'important' ? 'important' : 'normal' });
  };

  const saveEdit = async () => {
    if (!editing || !form.content.trim()) {
      toast.error('Nội dung không được trống');
      return;
    }
    try {
      await updatePatientNoteApi({
        id: editing.id,
        content: form.content.trim(),
        note_type: form.note_type,
      });
      toast.success('Đã cập nhật ghi chú');
      setEditing(null);
      load();
    } catch {
      toast.error('Lỗi cập nhật ghi chú');
    }
  };

  const archive = async (id: number) => {
    try {
      await softDeletePatientNoteApi(id);
      toast.success('Đã chuyển vào thùng rác');
      load();
    } catch {
      toast.error('Lỗi xóa ghi chú');
    }
  };

  const restore = async (id: number) => {
    try {
      await restorePatientNoteApi(id);
      toast.success('Đã khôi phục');
      load();
    } catch {
      toast.error('Lỗi khôi phục');
    }
  };

  const purge = async (id: number) => {
    const ok = await confirm({
      message: 'Xóa vĩnh viễn ghi chú này? Không hoàn tác được.',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await hardDeletePatientNoteApi(id);
      toast.success('Đã xóa vĩnh viễn');
      load();
    } catch {
      toast.error('Lỗi xóa vĩnh viễn');
    }
  };

  const chips: { key: NoteFilter; label: string }[] = [
    { key: 'all', label: 'Tất cả' },
    { key: 'important', label: `Quan trọng (${importantCount})` },
    { key: 'normal', label: 'Thường' },
    { key: 'trash', label: 'Thùng rác' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 flex items-center rounded-xl border border-gray-200 bg-white px-3 h-10">
          <Search className="w-4 h-4 text-gray-400 mr-2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên, SĐT hoặc nội dung..."
            className="flex-1 bg-transparent outline-none text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setFilter(c.key)}
              className={`px-2.5 h-8 rounded-lg text-xs font-medium border transition ${
                filter === c.key
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-gray-500 flex items-center gap-1.5">
        <NotebookPen className="w-3.5 h-3.5" />
        Ghi chú bệnh nhân (không phải việc giao). Thêm từ hồ sơ BN / kê đơn.
      </p>

      {loading && (
        <div className="flex justify-center py-10">
          <Loader2 className="w-5 h-5 animate-spin text-rose-500" />
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="text-center py-14 text-gray-400">
          <NotebookPen className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <p className="font-medium">Không có ghi chú phù hợp</p>
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="space-y-2">
          {filtered.map((n) => {
            const important = n.note_type === 'important';
            const isTrash = Boolean(n.deleted_at);
            return (
              <div
                key={n.id}
                className={`rounded-xl border bg-white p-3.5 shadow-sm ${
                  important && !isTrash ? 'border-l-4 border-l-rose-400 border-rose-100 bg-rose-50/30' : 'border-gray-100'
                }`}
              >
                <div className="flex items-start gap-3">
                  <User className="w-8 h-8 rounded-full bg-gray-100 text-gray-400 p-1.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {n.patient?.id ? (
                        <Link
                          href={`/benh-nhan?focusId=${n.patient.id}`}
                          className="font-semibold text-sm text-gray-900 hover:text-blue-700 truncate"
                        >
                          {n.patient.ten || 'Không tên'}
                        </Link>
                      ) : (
                        <span className="font-semibold text-sm text-gray-900">Không tên</span>
                      )}
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                        important ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {important ? 'Quan trọng' : 'Thường'}
                      </span>
                      {important && <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />}
                    </div>
                    {(n.patient?.dienthoai || n.patient?.namsinh) && (
                      <p className="text-xs text-gray-400 mt-0.5">
                        {[n.patient.namsinh, n.patient.dienthoai].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    <p className="text-sm text-gray-800 mt-1.5 whitespace-pre-wrap line-clamp-3">{n.content}</p>
                    <p className="text-[11px] text-gray-400 mt-1.5">{formatWhen(n.created_at)}</p>
                  </div>
                  <div className="flex gap-0.5 shrink-0">
                    {isTrash ? (
                      <>
                        <button type="button" className="p-1.5 rounded hover:bg-cyan-50 text-cyan-700" title="Khôi phục" onClick={() => restore(n.id)}>
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" className="p-1.5 rounded hover:bg-red-50 text-red-500" title="Xóa vĩnh viễn" onClick={() => purge(n.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button type="button" className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-blue-600" title="Sửa" onClick={() => startEdit(n)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" className="p-1.5 rounded hover:bg-red-50 text-gray-400 hover:text-red-500" title="Xóa" onClick={() => archive(n.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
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

      <Dialog open={Boolean(editing)} onOpenChange={(v) => { if (!v) setEditing(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Sửa ghi chú</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-1">
            {editing?.patient?.ten && (
              <p className="text-sm text-gray-500">BN: <span className="font-medium text-gray-800">{editing.patient.ten}</span></p>
            )}
            <Textarea
              value={form.content}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              rows={4}
            />
            <select
              value={form.note_type}
              onChange={(e) => setForm((f) => ({ ...f, note_type: e.target.value as EditForm['note_type'] }))}
              className="h-9 w-full rounded-md border border-gray-300 px-3 text-sm"
            >
              <option value="normal">Thường</option>
              <option value="important">Quan trọng</option>
            </select>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>Hủy</Button>
              <Button type="button" onClick={saveEdit}>Lưu</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
