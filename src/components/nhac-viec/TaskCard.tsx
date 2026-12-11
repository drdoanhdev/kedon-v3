import {
  AlertTriangle, Calendar, CheckCircle2, Circle, Pencil, Trash2, User, Users,
} from 'lucide-react';
import { LOAI_MAP, PHAM_VI_MAP, TRANG_THAI_MAP, UU_TIEN_MAP } from '@/lib/nhac-viec/constants';
import { formatHanChotDate, getAssigneeName, isOverdue } from '@/lib/nhac-viec/helpers';
import type { DoUuTien, LoaiViec, Member, NhacViec, TrangThai } from '@/lib/nhac-viec/types';

function PriorityBadge({ priority }: { priority: DoUuTien }) {
  const cfg = UU_TIEN_MAP[priority];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${cfg.color}`}>
      <Icon className="w-3 h-3" />
      {cfg.label}
    </span>
  );
}

function LoaiBadge({ loai }: { loai: LoaiViec }) {
  const cfg = LOAI_MAP[loai];
  return (
    <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${cfg.color} ${cfg.bg}`}>
      {cfg.label}
    </span>
  );
}

export interface TaskCardProps {
  item: NhacViec;
  members: Member[];
  userId: string;
  isAdminOrOwner: boolean;
  onEdit: (item: NhacViec) => void;
  onDelete: (id: number) => void;
  onStatusChange: (id: number, status: TrangThai) => void;
  compact?: boolean;
}

export function TaskCard({
  item, members, userId, isAdminOrOwner, onEdit, onDelete, onStatusChange, compact,
}: TaskCardProps) {
  const overdue = isOverdue(item.han_chot, item.trang_thai);
  const canEdit = isAdminOrOwner || item.created_by === userId;
  const phamVi = item.pham_vi || 'noi_bo';
  const phamCfg = PHAM_VI_MAP[phamVi];

  const nextStatus: Record<TrangThai, TrangThai | null> = {
    chua_lam: 'dang_lam',
    dang_lam: 'hoan_thanh',
    hoan_thanh: null,
    da_huy: null,
  };
  const next = nextStatus[item.trang_thai];

  return (
    <div className={`bg-white border rounded-xl shadow-sm hover:shadow-md transition group ${compact ? 'p-3' : 'p-4'}`}>
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={() => next && onStatusChange(item.id, next)}
          disabled={!next}
          className="mt-0.5 flex-shrink-0"
          title={next ? `Chuyển sang "${TRANG_THAI_MAP[next].label}"` : ''}
        >
          {item.trang_thai === 'hoan_thanh' ? (
            <CheckCircle2 className="w-5 h-5 text-green-500" />
          ) : item.trang_thai === 'da_huy' ? (
            <Circle className="w-5 h-5 text-red-300" />
          ) : (
            <Circle className={`w-5 h-5 ${next ? 'text-gray-300 hover:text-blue-500 cursor-pointer' : 'text-gray-200'}`} />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <p className={`font-medium text-sm leading-snug ${item.trang_thai === 'hoan_thanh' ? 'line-through text-gray-400' : 'text-gray-800'}`}>
            {item.tieu_de}
          </p>

          {!compact && item.mo_ta && (
            <p className="text-xs text-gray-500 mt-1 line-clamp-2">{item.mo_ta}</p>
          )}

          <div className="flex flex-wrap items-center gap-2 mt-2">
            <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${phamCfg.color} ${phamCfg.bg}`}>
              {phamCfg.label}
            </span>
            {phamVi === 'khach_hang' && item.benhnhan?.ten && (
              <span className="inline-flex items-center gap-1 text-xs text-teal-700">
                <Users className="w-3 h-3" />
                {item.benhnhan.ten}
              </span>
            )}
            {phamVi === 'noi_bo' && <LoaiBadge loai={item.loai} />}
            <PriorityBadge priority={item.do_uu_tien} />

            {item.han_chot && (
              <span className={`inline-flex items-center gap-1 text-xs ${overdue ? 'text-red-600 font-semibold' : 'text-gray-500'}`}>
                <Calendar className="w-3 h-3" />
                {overdue && <AlertTriangle className="w-3 h-3" />}
                {formatHanChotDate(item.han_chot)}
              </span>
            )}

            <span className="inline-flex items-center gap-1 text-xs text-gray-400">
              <User className="w-3 h-3" />
              {getAssigneeName(item, members)}
            </span>
          </div>
        </div>

        <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition flex gap-1">
          {canEdit && (
            <button type="button" onClick={() => onEdit(item)} className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-blue-600">
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
          {canEdit && (
            <button type="button" onClick={() => onDelete(item.id)} className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-red-500">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
