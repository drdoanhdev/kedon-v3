import { Filter } from 'lucide-react';
import { LOAI_MAP, PHAM_VI_MAP, TRANG_THAI_MAP, UU_TIEN_MAP } from '@/lib/nhac-viec/constants';
import type { PhamVi, TrangThai } from '@/lib/nhac-viec/types';

export type HubScope = '' | PhamVi | 'ghi_chu';

export interface TaskFiltersProps {
  filterScope: HubScope;
  setFilterScope: (v: HubScope) => void;
  filterLoai: string;
  setFilterLoai: (v: string) => void;
  filterUuTien: string;
  setFilterUuTien: (v: string) => void;
  filterAssignedMe: boolean;
  setFilterAssignedMe: (v: boolean) => void;
  hideCompleted: boolean;
  setHideCompleted: (v: boolean) => void;
  countByStatus: (status: TrangThai) => number;
  countByPhamVi: (phamVi: PhamVi) => number;
  notesCount?: number;
}

export function TaskFilters({
  filterScope, setFilterScope,
  filterLoai, setFilterLoai,
  filterUuTien, setFilterUuTien,
  filterAssignedMe, setFilterAssignedMe,
  hideCompleted, setHideCompleted,
  countByStatus, countByPhamVi,
  notesCount = 0,
}: TaskFiltersProps) {
  const showTaskFilters = filterScope !== 'ghi_chu';

  return (
    <div className="space-y-3 mb-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilterScope('')}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
            filterScope === '' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          Tất cả
        </button>
        {(Object.entries(PHAM_VI_MAP) as [PhamVi, (typeof PHAM_VI_MAP)[PhamVi]][]).map(([k, v]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilterScope(k)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
              filterScope === k ? 'bg-blue-600 text-white' : `${v.bg} ${v.color} hover:opacity-90`
            }`}
          >
            {v.label}
            <span className="ml-1.5 opacity-70">{countByPhamVi(k)}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setFilterScope('ghi_chu')}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
            filterScope === 'ghi_chu'
              ? 'bg-rose-600 text-white'
              : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
          }`}
        >
          Ghi chú BN
          {notesCount > 0 && <span className="ml-1.5 opacity-80">{notesCount}</span>}
        </button>
      </div>

      {showTaskFilters && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 text-sm text-gray-500">
            <Filter className="w-4 h-4" />
            <span>Lọc:</span>
          </div>

          {filterScope !== 'khach_hang' && (
            <select
              value={filterLoai}
              onChange={(e) => setFilterLoai(e.target.value)}
              className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Tất cả loại</option>
              {Object.entries(LOAI_MAP).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          )}

          <select
            value={filterUuTien}
            onChange={(e) => setFilterUuTien(e.target.value)}
            className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Tất cả độ ưu tiên</option>
            {Object.entries(UU_TIEN_MAP).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>

          <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={filterAssignedMe}
              onChange={(e) => setFilterAssignedMe(e.target.checked)}
              className="rounded"
            />
            Của tôi
          </label>

          <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hideCompleted}
              onChange={(e) => setHideCompleted(e.target.checked)}
              className="rounded"
            />
            Ẩn đã xong/hủy
          </label>

          <div className="ml-auto flex items-center gap-2">
            {(Object.entries(TRANG_THAI_MAP) as [TrangThai, (typeof TRANG_THAI_MAP)[TrangThai]][]).map(([k, v]) => {
              const c = countByStatus(k);
              if (c === 0) return null;
              return (
                <span key={k} className={`text-xs px-2 py-0.5 rounded-full font-medium ${v.color} ${v.bg}`}>
                  {v.label}: {c}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
