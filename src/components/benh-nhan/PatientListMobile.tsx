'use client';

/**
 * Khối layout mobile (block md:hidden) của trang /benh-nhan.
 * Props: search, onSearchChange, paginated, filtered, merge/swipe/history callbacks — xem PatientListMobileProps.
 */
import React from 'react';
import {
  Search,
  UserPlus,
  Users,
  Check,
  Pencil,
  Pill,
  Eye,
  Calendar,
  Phone,
  MapPin,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { SimplePagination } from '@/components/ui/pagination';
import { MOBILE_HEADER_BG } from '@/lib/pageMeta';
import type {
  BenhNhan,
  ChainHistory,
  DonKinh,
  HenKham,
  PatientNote,
} from '@/lib/patient/types';
import { PatientRecordTabs, type FilteredDonThuoc } from '@/components/benh-nhan/PatientRecordTabs';
import { useFeatureGate } from '@/hooks/useFeatureGate';

export interface PatientListMobileProps {
  search: string;
  onSearchChange: (value: string) => void;
  paginated: BenhNhan[];
  filteredCount: number;
  selectedForMerge: number[];
  onMergePatients: () => void;
  onCreatePatientFromSearch: () => void;
  openSwipePatientId: number | null;
  draggingPatientId: number | null;
  dragOffsetPx: number;
  swipeActionWidthPx: number;
  showMedicineActions: boolean;
  onCloseSwipe: () => void;
  onSwipeStart: (patientId: number, e: React.TouchEvent<HTMLDivElement>) => void;
  onSwipeMove: (patientId: number, e: React.TouchEvent<HTMLDivElement>) => void;
  onSwipeEnd: (patientId: number) => void;
  onToggleSelectForMerge: (id: number) => void;
  onEditPatient: (bn: BenhNhan) => void;
  onOpenPrescription: (bn: BenhNhan, type: 'thuoc' | 'kinh') => void;
  onSelectPatient: (id: number) => void;
  selectedBenhNhanId: number | null;
  activeTab: string;
  onHistoryTabChange: (tab: string) => void;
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
  currentPage: number;
  totalPages: number;
  onListPageChange: (page: number) => void;
  rowsPerPage: number;
  onRowsPerPageChange: (rows: number) => void;
}

export function PatientListMobile({
  search,
  onSearchChange,
  paginated,
  filteredCount,
  selectedForMerge,
  onMergePatients,
  onCreatePatientFromSearch,
  openSwipePatientId,
  draggingPatientId,
  dragOffsetPx,
  swipeActionWidthPx,
  showMedicineActions,
  onCloseSwipe,
  onSwipeStart,
  onSwipeMove,
  onSwipeEnd,
  onToggleSelectForMerge,
  onEditPatient,
  onOpenPrescription,
  onSelectPatient,
  selectedBenhNhanId,
  activeTab,
  onHistoryTabChange,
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
  currentPage,
  totalPages,
  onListPageChange,
  rowsPerPage,
  onRowsPerPageChange,
}: PatientListMobileProps) {
  const { customerNoun } = useFeatureGate();
  return (
  <div className="block md:hidden">
          {/* Header Mobile — cùng màu sticky bar trang chủ */}
          <div
            className="sticky top-0 z-30 -mx-2 px-2.5 py-2"
            style={{ backgroundColor: MOBILE_HEADER_BG }}
          >
            <div className="flex items-center gap-2">
              <Search className="w-[1.6rem] h-[1.6rem] text-white shrink-0" />
              <div className="flex-1 overflow-hidden">
                <Input
                  placeholder="Tên hoặc SĐT"
                  value={search}
                  onChange={(e) => {
                    onSearchChange(e.target.value)
                  }}
                  className="h-10 border-0 !bg-transparent text-white placeholder:text-white/80 shadow-none focus:!bg-white focus:text-gray-900 focus:placeholder:text-gray-400 focus-visible:ring-0 focus-visible:ring-offset-0"
                />
              </div>

              <Button
                type="button"
                variant="ghost"
                className={`shrink-0 rounded-none border-0 !bg-transparent text-white shadow-none hover:!bg-white/10 ${selectedForMerge.length > 0 ? 'h-10 px-2' : 'h-12 w-14 p-0'}`}
                onClick={() => {
                  if (selectedForMerge.length > 0) {
                    onMergePatients();
                    return;
                  }

                  onCreatePatientFromSearch();
                }}
              >
                {selectedForMerge.length > 0 ? (
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-5 h-5" />
                    Gộp BN
                  </span>
                ) : (
                  <UserPlus className="size-[1.6rem]" />
                )}
              </Button>
            </div>
          </div>

          {/* Patient List Mobile */}
          <div className="mt-0 -mx-2">
            <div className="space-y-0">
              {paginated.length === 0 ? (
                <p className="px-2 py-2 text-sm text-gray-500">
                  Không tìm thấy {customerNoun.lower}.
                </p>
              ) : (
                paginated.map((bn, index) => {
                  const isSelected = selectedForMerge.includes(bn.id!);
                  const isSwipeOpen = openSwipePatientId === bn.id;
                  const isDraggingThisCard = draggingPatientId === bn.id;
                  const ngaySinhText = typeof bn.namsinh === 'number' ? `${bn.namsinh}` : (bn.namsinh || '--');
                  const cardTranslateX = isDraggingThisCard
                    ? dragOffsetPx
                    : (isSwipeOpen ? -swipeActionWidthPx : 0);
                  
                  return (
                  <div key={bn.id} className="space-y-2">
                    {/* Vuốt ngang để lộ action panel giống FAB list */}
                    <div className={`relative bg-white overflow-hidden border-x border-b border-gray-200 ${index === 0 ? 'border-t' : ''}`}>
                      <div
                        className={`absolute inset-y-0 right-0 grid overflow-hidden rounded-l-lg ${
                          showMedicineActions ? 'grid-cols-3' : 'grid-cols-2'
                        }`}
                        style={{ width: swipeActionWidthPx }}
                      >
                        <button
                          type="button"
                          className="h-full bg-red-600 text-white text-[11px] font-semibold leading-tight active:bg-red-700 flex flex-col items-center justify-center gap-1 px-1"
                          onClick={() => {
                            onCloseSwipe();
                            onEditPatient(bn);
                          }}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Sửa
                        </button>
                        {showMedicineActions && (
                          <button
                            type="button"
                            className="h-full bg-blue-600 text-white text-[11px] font-semibold leading-tight active:bg-blue-700 flex flex-col items-center justify-center gap-1 px-1"
                            onClick={() => onOpenPrescription(bn, 'thuoc')}
                          >
                            <Pill className="w-3.5 h-3.5" />
                            Đơn thuốc
                          </button>
                        )}
                        <button
                          type="button"
                          className="h-full bg-emerald-600 text-white text-[11px] font-semibold leading-tight active:bg-emerald-700 flex flex-col items-center justify-center gap-1 px-1"
                          onClick={() => onOpenPrescription(bn, 'kinh')}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Đơn kính
                        </button>
                      </div>

                      <div
                        className={`relative p-3 touch-pan-y ${isDraggingThisCard ? '' : 'transition-transform duration-200 ease-out'} ${isSelected ? 'bg-blue-50' : 'bg-white'}`}
                        style={{
                          transform: `translateX(${cardTranslateX}px)`,
                          willChange: 'transform',
                        }}
                        onTouchStart={(e) => onSwipeStart(bn.id!, e)}
                        onTouchMove={(e) => onSwipeMove(bn.id!, e)}
                        onTouchEnd={() => onSwipeEnd(bn.id!)}
                        onTouchCancel={() => onSwipeEnd(bn.id!)}
                      >
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold border shrink-0 transition-colors ${
                              isSelected
                                ? 'bg-blue-600 border-blue-600 text-white'
                                : 'bg-blue-100 border-blue-200 text-blue-700'
                            }`}
                            onClick={() => onToggleSelectForMerge(bn.id!)}
                            aria-pressed={isSelected}
                            title={isSelected ? 'Bỏ chọn gộp' : 'Chọn để gộp'}
                          >
                            {isSelected ? <Check className="w-4 h-4" /> : (bn.ten || '?')[0]?.toUpperCase()}
                          </button>

                          <button
                            type="button"
                            className="flex-1 min-w-0 text-left"
                            onClick={() => {
                              onCloseSwipe();
                              onSelectPatient(bn.id!);
                            }}
                          >
                            <div className="flex items-center justify-between gap-2 min-w-0">
                              <span className={`flex-1 min-w-0 text-[16px] leading-5 truncate ${isSelected ? 'font-bold text-blue-800' : 'font-semibold text-gray-800'}`}>
                                {bn.ten}
                                {bn.gioitinh ? ` (${bn.gioitinh})` : ''}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[13px] text-gray-500 shrink-0 ml-2">
                                <Calendar className="w-4 h-4 text-gray-500 shrink-0" />
                                {ngaySinhText}
                              </span>
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-gray-700 min-w-0">
                              <span className="inline-flex items-center gap-1.5">
                                <Phone className="w-4 h-4 text-gray-500 shrink-0" />
                                {bn.dienthoai || '--'}
                              </span>
                              <span className="inline-flex items-center gap-1.5 min-w-0 flex-1">
                                <MapPin className="w-4 h-4 text-gray-500 shrink-0" />
                                <span className="truncate">{bn.diachi || '--'}</span>
                              </span>
                            </div>
                          </button>
                        </div>
                      </div>
                    </div>

                    {selectedBenhNhanId === bn.id && (
                      <div className="border-x border-b border-gray-200 bg-slate-50/80 px-3 py-3">
                        <div className="rounded-lg border border-slate-200 bg-white px-3 py-3 shadow-sm">
                          <PatientRecordTabs
                            patient={bn}
                            activeTab={activeTab}
                            onTabChange={onHistoryTabChange}
                            isMultiBranch={isMultiBranch}
                            filteredDonThuocs={filteredDonThuocs}
                            donKinhs={donKinhs}
                            henKhams={henKhams}
                            historyNotesByPatient={historyNotesByPatient}
                            loadingHistoryPatientId={loadingHistoryPatientId}
                            chainHistory={chainHistory}
                            loadingChainHistory={loadingChainHistory}
                            openPatientNotesManager={openPatientNotesManager}
                            onSelectFamilyMember={onSelectFamilyMember}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  );
                })
              )}
            </div>

            {/* Mobile Pagination */}
            <div className="mt-3 pt-3 px-2">
              <SimplePagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(page) => {
                  onListPageChange(page)
                }}
              />

              <div className="mt-2 flex items-center justify-between gap-2 text-xs text-gray-600">
                <span>
                  {filteredCount} {customerNoun.lower}
                </span>
                <div className="flex items-center gap-1.5">
                  <span>/ trang</span>
                  <select
                    value={rowsPerPage}
                    onChange={(e) => {
                      onRowsPerPageChange(+e.target.value)
                    }}
                    className="border px-2 py-1 rounded h-8 bg-white text-sm"
                  >
                    {[50, 100, 200].map((val) => (
                      <option key={val} value={val}>{val}</option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedForMerge.length > 0 && (
                <div className="mt-1 text-xs text-blue-600 font-medium">
                  Đã chọn {selectedForMerge.length} để gộp
                </div>
              )}
            </div>
          </div>
        </div>
  );
}
