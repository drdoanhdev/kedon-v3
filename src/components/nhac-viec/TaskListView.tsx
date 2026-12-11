import { CheckCircle2 } from 'lucide-react';
import { TRANG_THAI_MAP } from '@/lib/nhac-viec/constants';
import type { NhacViec, TrangThai } from '@/lib/nhac-viec/types';
import { TaskCard, type TaskCardProps } from './TaskCard';

type CardPropsFn = (item: NhacViec) => Omit<TaskCardProps, 'compact'>;

export function TaskListView({
  filtered,
  cardProps,
}: {
  filtered: NhacViec[];
  cardProps: CardPropsFn;
}) {
  if (filtered.length === 0) {
    return (
      <div className="text-center py-16 text-gray-400">
        <CheckCircle2 className="w-12 h-12 mx-auto mb-3 opacity-30" />
        <p className="font-medium">Không có việc nào</p>
        <p className="text-sm mt-1">Nhấn &quot;Thêm việc&quot; để tạo mới</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {(Object.entries(TRANG_THAI_MAP) as [TrangThai, (typeof TRANG_THAI_MAP)[TrangThai]][]).map(([status, cfg]) => {
        const group = filtered.filter((i) => i.trang_thai === status);
        if (group.length === 0) return null;
        return (
          <div key={status}>
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg ${cfg.bg} ${cfg.border} border mb-2`}>
              <span className={`text-sm font-semibold ${cfg.color}`}>{cfg.label}</span>
              <span className={`text-xs font-bold ${cfg.color}`}>{group.length}</span>
            </div>
            <div className="space-y-2 mb-4">
              {group.map((item) => (
                <TaskCard key={item.id} {...cardProps(item)} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
