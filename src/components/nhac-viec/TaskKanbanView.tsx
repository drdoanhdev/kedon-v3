import { Plus } from 'lucide-react';
import { KANBAN_COLUMNS, TRANG_THAI_MAP } from '@/lib/nhac-viec/constants';
import type { NhacViec, TrangThai } from '@/lib/nhac-viec/types';
import { TaskCard, type TaskCardProps } from './TaskCard';

type CardPropsFn = (item: NhacViec) => Omit<TaskCardProps, 'compact'>;

export interface TaskKanbanViewProps {
  filtered: NhacViec[];
  cardProps: CardPropsFn;
  dragOverCol: TrangThai | null;
  onDragStart: (id: number) => void;
  onDragOver: (e: React.DragEvent, col: TrangThai) => void;
  onDragLeave: () => void;
  onDrop: (col: TrangThai) => void;
  onDragEnd: () => void;
  onQuickAdd: () => void;
}

export function TaskKanbanView({
  filtered, cardProps, dragOverCol,
  onDragStart, onDragOver, onDragLeave, onDrop, onDragEnd, onQuickAdd,
}: TaskKanbanViewProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {KANBAN_COLUMNS.map((colStatus) => {
        const cfg = TRANG_THAI_MAP[colStatus];
        const colItems = filtered.filter((i) => i.trang_thai === colStatus);
        const isOver = dragOverCol === colStatus;

        return (
          <div
            key={colStatus}
            onDragOver={(e) => onDragOver(e, colStatus)}
            onDragLeave={onDragLeave}
            onDrop={() => onDrop(colStatus)}
            className={`rounded-xl border-2 transition-colors ${isOver ? 'border-blue-400 bg-blue-50/50' : `${cfg.border} ${cfg.bg}`} p-3 min-h-[300px]`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className={`font-semibold text-sm ${cfg.color}`}>{cfg.label}</span>
                <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${cfg.color} ${cfg.bg} border ${cfg.border}`}>
                  {colItems.length}
                </span>
              </div>
              {colStatus === 'chua_lam' && (
                <button
                  type="button"
                  onClick={onQuickAdd}
                  className="p-1 rounded-lg hover:bg-white text-gray-400 hover:text-blue-600 transition"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="space-y-2">
              {colItems.map((item) => (
                <div
                  key={item.id}
                  draggable
                  onDragStart={() => onDragStart(item.id)}
                  onDragEnd={onDragEnd}
                  className="cursor-grab active:cursor-grabbing"
                >
                  <TaskCard {...cardProps(item)} compact />
                </div>
              ))}
              {colItems.length === 0 && (
                <div className="text-center py-8 text-gray-300 text-xs">
                  {isOver ? 'Thả vào đây' : 'Chưa có việc'}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
