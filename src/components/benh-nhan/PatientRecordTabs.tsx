import React from 'react';
import Link from 'next/link';
import {
  BellRing,
  Building2,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  Eye,
  NotebookPen,
  Pill,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import FamilyCard from '@/components/FamilyCard';
import { TRANG_THAI_MAP } from '@/lib/patient/constants';
import type {
  BenhNhan,
  ChainHistory,
  ChiTietDonThuoc,
  DonKinh,
  DonThuoc,
  HenKham,
  PatientNote,
} from '@/lib/patient/types';
import { useFeatureGate } from '@/hooks/useFeatureGate';

export type FilteredDonThuoc = DonThuoc & {
  chiTietList: ChiTietDonThuoc[];
  dienTien: string;
};

export interface PatientRecordTabsProps {
  patient: BenhNhan;
  activeTab: string;
  onTabChange: (tab: string) => void;
  isMultiBranch: boolean;
  filteredDonThuocs: FilteredDonThuoc[];
  donKinhs: DonKinh[];
  henKhams: HenKham[];
  historyNotesByPatient: Record<number, PatientNote[]>;
  loadingHistoryPatientId: number | null;
  chainHistory: ChainHistory | null;
  loadingChainHistory: boolean;
  openPatientNotesManager: (bn: BenhNhan) => void;
  onSelectFamilyMember: (id: number) => void;
  showTabBar?: boolean;
}

type HistoryTabId = 'don-thuoc' | 'don-kinh' | 'lich-hen' | 'gia-dinh' | 'ghi-chu' | 'chuoi';

function tabButtonClass(isActive: boolean): string {
  return [
    'inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition-colors',
    isActive
      ? 'border-blue-600 text-blue-700'
      : 'border-transparent text-slate-500 hover:border-blue-200 hover:text-blue-600',
  ].join(' ');
}

function CountBadge({ value, active }: { value: number; active: boolean }) {
  return (
    <span
      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
        active ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'
      }`}
    >
      {value}
    </span>
  );
}

function DateChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
      {children}
    </span>
  );
}

function BranchChip({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
      <Building2 className="h-3 w-3" />
      {name}
    </span>
  );
}

function EmptyState({ message }: { message: string }) {
  return <p className="py-6 text-center text-xs text-slate-400">{message}</p>;
}

function RecordRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2.5 transition-colors hover:border-slate-300">
      {children}
    </div>
  );
}

export function PatientRecordTabs({
  patient,
  activeTab,
  onTabChange,
  isMultiBranch,
  filteredDonThuocs,
  donKinhs,
  henKhams,
  historyNotesByPatient,
  loadingHistoryPatientId,
  chainHistory,
  loadingChainHistory,
  openPatientNotesManager,
  onSelectFamilyMember,
  showTabBar = true,
}: PatientRecordTabsProps) {
  const { isModuleEnabled, customerNoun } = useFeatureGate();
  const showMedicine = isModuleEnabled('prescription_medicine');
  const patientId = patient.id;
  const notes = (historyNotesByPatient[patientId!] || []).filter((a) => !a.deleted_at);

  const tabs: Array<{
    id: HistoryTabId;
    label: string;
    icon: LucideIcon;
    count?: number;
  }> = [
    ...(showMedicine
      ? [{ id: 'don-thuoc' as const, label: 'Đơn thuốc', icon: Pill, count: filteredDonThuocs.length }]
      : []),
    { id: 'don-kinh', label: 'Đơn kính', icon: Eye, count: donKinhs.length },
    { id: 'lich-hen', label: 'Lịch hẹn', icon: CalendarDays, count: henKhams.length },
    { id: 'gia-dinh', label: 'Gia đình', icon: Users },
    { id: 'ghi-chu', label: 'Ghi chú', icon: NotebookPen, count: notes.length },
  ];
  if (isMultiBranch) {
    tabs.push({ id: 'chuoi', label: 'Chuỗi', icon: Building2 });
  }

  const content = (
    <div className="max-h-[400px] overflow-y-auto">
      {showMedicine && activeTab === 'don-thuoc' &&
        (filteredDonThuocs.length === 0 ? (
          <EmptyState message="Chưa có đơn thuốc nào." />
        ) : (
          <div className="space-y-2">
            {filteredDonThuocs.map((don) => (
              <RecordRow key={don.id}>
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <DateChip>{new Date(don.ngay_kham).toLocaleDateString('vi-VN')}</DateChip>
                    {isMultiBranch && don.branch?.ten_chi_nhanh && (
                      <BranchChip name={don.branch.ten_chi_nhanh} />
                    )}
                    <span className="text-xs font-semibold text-slate-800">{don.chandoan || '-'}</span>
                  </div>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-700">
                    {(don.tongtien / 1000).toFixed(0)}k
                  </span>
                </div>
                {don.chiTietList.length > 0 && (
                  <div className="mb-1.5 flex flex-wrap gap-1">
                    {don.chiTietList.map((ct, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center rounded-md bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700 ring-1 ring-inset ring-slate-200/80"
                      >
                        {ct.thuoc.tenthuoc}
                        <span className="ml-1 font-semibold text-slate-500">×{ct.soluong}</span>
                      </span>
                    ))}
                  </div>
                )}
                {don.dienTien !== '-' && (
                  <div className="text-[11px] italic text-slate-500">Diễn tiến: {don.dienTien}</div>
                )}
              </RecordRow>
            ))}
          </div>
        ))}

      {activeTab === 'don-kinh' &&
        (donKinhs.length === 0 ? (
          <EmptyState message="Chưa có đơn kính nào." />
        ) : (
          <div className="space-y-2">
            {donKinhs.map((don) => {
              const tongTienKinh = (don.giatrong || 0) + (don.giagong || 0);
              const conNo = tongTienKinh - (don.sotien_da_thanh_toan || 0);
              return (
                <RecordRow key={don.id}>
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <DateChip>{new Date(don.ngaykham).toLocaleDateString('vi-VN')}</DateChip>
                      {isMultiBranch && don.branch?.ten_chi_nhanh && (
                        <BranchChip name={don.branch.ten_chi_nhanh} />
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold tabular-nums text-slate-700">
                        {(tongTienKinh / 1000).toFixed(0)}k
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                          conNo <= 0
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-100'
                            : 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-100'
                        }`}
                      >
                        {conNo <= 0 ? 'Đã TT' : `Nợ: ${(conNo / 1000).toFixed(0)}k`}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-x-6 text-[11px] text-slate-600">
                    <div>
                      <span className="font-medium text-slate-700">MP:</span> {don.sokinh_moi_mp || 'Chưa có'}
                    </div>
                    <div>
                      <span className="font-medium text-slate-700">MT:</span> {don.sokinh_moi_mt || 'Chưa có'}
                    </div>
                    {don.ten_gong && (
                      <div className="col-span-2 mt-0.5 text-slate-400">Gọng: {don.ten_gong}</div>
                    )}
                  </div>
                </RecordRow>
              );
            })}
          </div>
        ))}

      {activeTab === 'lich-hen' &&
        (henKhams.length === 0 ? (
          <EmptyState message="Chưa có lịch hẹn nào." />
        ) : (
          <div className="space-y-2">
            {henKhams.map((hen) => {
              const st = TRANG_THAI_MAP[hen.trang_thai] || TRANG_THAI_MAP.cho;
              return (
                <RecordRow key={hen.id}>
                  <div className="mb-1.5 flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <DateChip>
                        {new Date(hen.ngay_hen).toLocaleDateString('vi-VN')}
                        {hen.gio_hen && ` ${hen.gio_hen.substring(0, 5)}`}
                      </DateChip>
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${st.bg} ${st.color}`}>
                        {st.label}
                      </span>
                    </div>
                  </div>
                  {hen.ly_do && <div className="mb-0.5 text-xs font-semibold text-slate-800">{hen.ly_do}</div>}
                  {hen.ghichu && <div className="text-[11px] italic text-slate-500">{hen.ghichu}</div>}
                </RecordRow>
              );
            })}
          </div>
        ))}

      {activeTab === 'gia-dinh' && patientId != null && (
        <FamilyCard
          benhnhanId={patientId}
          patientName={patient.ten || ''}
          onSelectMember={onSelectFamilyMember}
        />
      )}

      {activeTab === 'ghi-chu' && (
        <div className="space-y-2">
          {loadingHistoryPatientId === patientId ? (
            <p className="text-xs text-slate-500">Đang tải ghi chú...</p>
          ) : notes.length === 0 ? (
            <EmptyState message="Chưa có ghi chú nào." />
          ) : (
            <div className="space-y-2">
              {notes.map((a) => (
                <RecordRow key={a.id}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs text-slate-500">
                      {new Date(a.created_at).toLocaleTimeString('vi-VN')} -{' '}
                      {new Date(a.created_at).toLocaleDateString('vi-VN')}
                    </p>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${
                        a.note_type === 'important'
                          ? 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-100'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {a.note_type === 'important' ? 'Quan trọng' : 'Thông thường'}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">{a.content}</p>
                </RecordRow>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              className="h-8"
              onClick={() => openPatientNotesManager(patient)}
            >
              <BellRing className="mr-1 h-3.5 w-3.5" /> Quản lý ghi chú
            </Button>
            <Button size="sm" variant="outline" className="h-8" asChild>
              <Link
                href={`/nhac-viec?pham_vi=khach_hang&benhnhan_id=${patient.id}&ten=${encodeURIComponent(patient.ten || '')}&new=1`}
              >
                <CheckSquare className="mr-1 h-3.5 w-3.5" /> Thêm việc
              </Link>
            </Button>
          </div>
        </div>
      )}

      {activeTab === 'chuoi' && isMultiBranch && (
        <div className="space-y-3">
          {loadingChainHistory ? (
            <p className="text-xs text-slate-500">Đang tải lịch sử chuỗi...</p>
          ) : !chainHistory ? (
            <EmptyState message="Không tải được lịch sử chuỗi." />
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {(chainHistory.by_branch || []).map((b, i) => (
                  <span
                    key={i}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                  >
                    {b.ten}: {b.don_kinh} kính / {b.don_thuoc} thuốc
                  </span>
                ))}
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-700">Đơn kính toàn chuỗi</p>
                {(chainHistory.don_kinh || []).length === 0 ? (
                  <p className="text-xs text-slate-400">Chưa có đơn kính.</p>
                ) : (
                  (chainHistory.don_kinh || []).slice(0, 30).map((d) => (
                    <div
                      key={d.id}
                      className="mb-1.5 flex justify-between gap-2 rounded-lg border border-slate-200/80 bg-white p-2.5 text-xs"
                    >
                      <div>
                        <span className="text-slate-500">
                          {d.ngay_kham ? new Date(d.ngay_kham).toLocaleDateString('vi-VN') : '—'}
                        </span>
                        <span className="ml-2 text-slate-700">
                          MP {d.sph_mp}/{d.cyl_mp} · MT {d.sph_mt}/{d.cyl_mt}
                          {d.lab_status ? ` · Lab: ${d.lab_status}` : ''}
                        </span>
                      </div>
                      <span className="whitespace-nowrap text-slate-600">
                        {d.branch?.ten_chi_nhanh || '—'}
                      </span>
                    </div>
                  ))
                )}
              </div>
              {showMedicine && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate-700">Đơn thuốc toàn chuỗi</p>
                  {(chainHistory.don_thuoc || []).length === 0 ? (
                    <p className="text-xs text-slate-400">Chưa có đơn thuốc.</p>
                  ) : (
                    (chainHistory.don_thuoc || []).slice(0, 30).map((d) => (
                      <div
                        key={d.id}
                        className="mb-1.5 flex justify-between rounded-lg border border-slate-200/80 bg-white p-2.5 text-xs"
                      >
                        <span>
                          {d.ngay_kham ? new Date(d.ngay_kham).toLocaleDateString('vi-VN') : '—'}
                        </span>
                        <span className="text-slate-600">{d.branch?.ten_chi_nhanh || '—'}</span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );

  if (!showTabBar) {
    return content;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-slate-700">
        <ClipboardList className="h-4 w-4 text-blue-600" />
        <h3 className="text-sm font-semibold">Hồ sơ {customerNoun.lower}</h3>
      </div>
      <div className="-mx-1 overflow-x-auto px-1">
        <div className="flex min-w-max gap-0.5 border-b border-slate-200">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={tabButtonClass(isActive)}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && <CountBadge value={tab.count} active={isActive} />}
              </button>
            );
          })}
        </div>
      </div>
      {content}
    </div>
  );
}
