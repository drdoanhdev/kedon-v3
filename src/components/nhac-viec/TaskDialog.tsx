import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { EMPTY_FORM, LOAI_MAP, PHAM_VI_MAP, UU_TIEN_MAP } from '@/lib/nhac-viec/constants';
import { memberLabel } from '@/lib/nhac-viec/helpers';
import type { Member, NhacViec, PhamVi, TaskFormState } from '@/lib/nhac-viec/types';
import { usePatientSearch } from '@/hooks/usePatientSearch';

export interface TaskDialogProps {
  open: boolean;
  onClose: () => void;
  onSave: (form: TaskFormState, id?: number) => Promise<void>;
  members: Member[];
  initial?: NhacViec | null;
  saving: boolean;
  defaultPhamVi?: PhamVi;
  defaultPatient?: { id: number; ten: string } | null;
}

export function TaskDialog({
  open, onClose, onSave, members, initial, saving, defaultPhamVi, defaultPatient,
}: TaskDialogProps) {
  const [form, setForm] = useState<TaskFormState>(EMPTY_FORM);
  const patientSearchEnabled = open && form.pham_vi === 'khach_hang' && !form.benhnhan_id;
  const { term, setTerm, results, status, reset } = usePatientSearch(patientSearchEnabled, 8);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        tieu_de: initial.tieu_de,
        mo_ta: initial.mo_ta || '',
        loai: initial.loai,
        do_uu_tien: initial.do_uu_tien,
        pham_vi: initial.pham_vi || 'noi_bo',
        benhnhan_id: initial.benhnhan_id ? String(initial.benhnhan_id) : '',
        benhnhan_ten: initial.benhnhan?.ten || '',
        assigned_to: initial.assigned_to || '',
        han_chot: initial.han_chot || '',
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        pham_vi: defaultPhamVi || 'noi_bo',
        benhnhan_id: defaultPatient ? String(defaultPatient.id) : '',
        benhnhan_ten: defaultPatient?.ten || '',
      });
    }
    reset();
  }, [initial, open, defaultPhamVi, defaultPatient, reset]);

  const set = <K extends keyof TaskFormState>(k: K, v: TaskFormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
  };

  const canSave = Boolean(form.tieu_de.trim())
    && (form.pham_vi !== 'khach_hang' || Boolean(form.benhnhan_id));

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{initial ? 'Sửa việc cần làm' : 'Thêm việc cần làm'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div>
            <Label>Phạm vi</Label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {(Object.entries(PHAM_VI_MAP) as [PhamVi, (typeof PHAM_VI_MAP)[PhamVi]][]).map(([k, v]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    set('pham_vi', k);
                    if (k === 'noi_bo') {
                      set('benhnhan_id', '');
                      set('benhnhan_ten', '');
                      reset();
                    }
                  }}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                    form.pham_vi === k
                      ? `${v.bg} ${v.color} border-current`
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          {form.pham_vi === 'khach_hang' && (
            <div>
              <Label>Bệnh nhân <span className="text-red-500">*</span></Label>
              {form.benhnhan_id ? (
                <div className="mt-1 flex items-center justify-between rounded-lg border border-teal-200 bg-teal-50 px-3 py-2">
                  <span className="text-sm font-medium text-teal-800">{form.benhnhan_ten || `#${form.benhnhan_id}`}</span>
                  <button
                    type="button"
                    className="text-xs text-teal-700 hover:underline"
                    onClick={() => { set('benhnhan_id', ''); set('benhnhan_ten', ''); }}
                  >
                    Đổi
                  </button>
                </div>
              ) : (
                <div className="mt-1 relative">
                  <Input
                    placeholder="Tìm tên / SĐT / mã BN..."
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                  />
                  {(term.trim() || status === 'loading') && (
                    <div className="absolute z-10 mt-1 w-full rounded-lg border border-gray-200 bg-white shadow-lg max-h-48 overflow-y-auto">
                      {status === 'loading' && (
                        <div className="px-3 py-2 text-xs text-gray-400 flex items-center gap-2">
                          <Loader2 className="w-3 h-3 animate-spin" /> Đang tìm...
                        </div>
                      )}
                      {status !== 'loading' && results.length === 0 && term.trim() && (
                        <div className="px-3 py-2 text-xs text-gray-400">Không tìm thấy</div>
                      )}
                      {results.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className="w-full text-left px-3 py-2 text-sm hover:bg-teal-50 border-b border-gray-50 last:border-0"
                          onClick={() => {
                            set('benhnhan_id', String(p.id));
                            set('benhnhan_ten', p.ten);
                            reset();
                          }}
                        >
                          <span className="font-medium text-gray-800">{p.ten}</span>
                          <span className="text-xs text-gray-400 ml-2">
                            {[p.mabenhnhan, p.dienthoai].filter(Boolean).join(' · ')}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div>
            <Label>Tiêu đề <span className="text-red-500">*</span></Label>
            <Input
              placeholder={form.pham_vi === 'khach_hang' ? 'VD: Gọi nhắc tái khám...' : 'VD: Cập nhật giá kính...'}
              value={form.tieu_de}
              onChange={(e) => set('tieu_de', e.target.value)}
              className="mt-1"
            />
          </div>

          <div>
            <Label>Mô tả chi tiết</Label>
            <Textarea
              placeholder="Ghi thêm thông tin cụ thể..."
              value={form.mo_ta}
              onChange={(e) => set('mo_ta', e.target.value)}
              className="mt-1 min-h-[80px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {form.pham_vi === 'noi_bo' && (
              <div>
                <Label>Loại việc</Label>
                <select
                  value={form.loai}
                  onChange={(e) => set('loai', e.target.value as TaskFormState['loai'])}
                  className="mt-1 w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {Object.entries(LOAI_MAP).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </select>
              </div>
            )}
            <div className={form.pham_vi === 'khach_hang' ? 'col-span-2' : ''}>
              <Label>Độ ưu tiên</Label>
              <select
                value={form.do_uu_tien}
                onChange={(e) => set('do_uu_tien', e.target.value as TaskFormState['do_uu_tien'])}
                className="mt-1 w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {Object.entries(UU_TIEN_MAP).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Giao cho</Label>
              <select
                value={form.assigned_to}
                onChange={(e) => set('assigned_to', e.target.value)}
                className="mt-1 w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Tất cả nhân viên</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {memberLabel(m)}
                    {m.role ? ` (${m.role})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Hạn chót</Label>
              <Input
                type="date"
                value={form.han_chot}
                onChange={(e) => set('han_chot', e.target.value)}
                className="mt-1"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose} disabled={saving}>Hủy</Button>
            <Button onClick={() => onSave(form, initial?.id)} disabled={saving || !canSave}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {initial ? 'Lưu thay đổi' : 'Tạo việc'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
