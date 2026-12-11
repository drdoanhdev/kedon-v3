import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ChevronRight, Loader2, NotebookPen } from 'lucide-react';
import { fetchBranchPatientNotes } from '@/lib/patient/api';
import type { PatientNote } from '@/lib/patient/types';

export function ImportantNotesStrip({
  onOpenNotesTab,
  refreshKey = 0,
}: {
  onOpenNotesTab: () => void;
  refreshKey?: number;
}) {
  const [loading, setLoading] = useState(false);
  const [notes, setNotes] = useState<PatientNote[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const all = await fetchBranchPatientNotes(false);
      setNotes(
        all
          .filter((n) => !n.deleted_at && n.note_type === 'important')
          .slice(0, 5)
      );
    } catch {
      setNotes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load, refreshKey]);

  if (loading) {
    return (
      <div className="mb-4 rounded-xl border border-rose-100 bg-rose-50/40 px-4 py-3 flex items-center gap-2 text-sm text-rose-700">
        <Loader2 className="w-4 h-4 animate-spin" />
        Đang tải ghi chú quan trọng...
      </div>
    );
  }

  if (notes.length === 0) return null;

  return (
    <div className="mb-4 rounded-xl border border-rose-100 bg-rose-50/50 overflow-hidden">
      <div className="px-4 py-2.5 border-b border-rose-100 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-rose-800">
          <NotebookPen className="w-4 h-4" />
          Ghi chú quan trọng
          <span className="text-xs font-bold bg-rose-600 text-white px-1.5 py-0.5 rounded-full">{notes.length}+</span>
        </div>
        <button
          type="button"
          onClick={onOpenNotesTab}
          className="text-xs font-medium text-rose-700 hover:text-rose-900 inline-flex items-center gap-0.5"
        >
          Xem tất cả ghi chú <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="divide-y divide-rose-100/80">
        {notes.map((n) => (
          <div key={n.id} className="px-4 py-2.5 flex items-start gap-2 hover:bg-rose-50/80">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-500 mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1">
              {n.patient?.id ? (
                <Link
                  href={`/benh-nhan?focusId=${n.patient.id}`}
                  className="text-xs font-semibold text-rose-900 hover:underline"
                >
                  {n.patient.ten || 'BN'}
                </Link>
              ) : (
                <span className="text-xs font-semibold text-rose-900">BN</span>
              )}
              <p className="text-sm text-gray-800 line-clamp-1 mt-0.5">{n.content}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
