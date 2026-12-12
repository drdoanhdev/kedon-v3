import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PatientFormDialog } from '@/components/benh-nhan/PatientFormDialog';
import { usePatientFormSubmit } from '@/hooks/usePatientFormSubmit';
import type { BenhNhan } from '@/lib/patient/types';

/** Snapshot tối thiểu để mở form sửa (tương thích type BN local ở trang kê đơn). */
export type EditPatientSnapshot = {
  id?: number;
  mabenhnhan?: string | null;
  ten: string;
  namsinh: string;
  gioitinh?: string | null;
  dienthoai?: string | null;
  diachi?: string | null;
  tuoi?: number;
  ghichu?: string | null;
};

export type EditPatientDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Snapshot khi mở dialog; null khi chưa có BN. */
  patient: EditPatientSnapshot | null;
  onSaved: (patient: BenhNhan) => void;
  title?: string;
};

function emptyForm(): BenhNhan {
  return {
    ten: '',
    namsinh: '',
    gioitinh: '',
    dienthoai: '',
    diachi: '',
  };
}

function toForm(patient: EditPatientSnapshot): BenhNhan {
  return {
    id: patient.id,
    mabenhnhan: patient.mabenhnhan ?? null,
    ten: patient.ten || '',
    namsinh: patient.namsinh || '',
    gioitinh: patient.gioitinh ?? '',
    dienthoai: patient.dienthoai || '',
    diachi: patient.diachi || '',
    tuoi: patient.tuoi,
    ghichu: patient.ghichu,
  };
}

/** Dialog sửa hồ sơ BN — tái dùng PatientFormDialog + submitPatientForm (không xóa). */
export function EditPatientDialog({
  open,
  onOpenChange,
  patient,
  onSaved,
  title = 'Sửa thông tin bệnh nhân',
}: EditPatientDialogProps) {
  const { submit, isSubmitting } = usePatientFormSubmit();
  const [form, setForm] = useState<BenhNhan>(emptyForm);
  const tenRef = useRef<HTMLInputElement | null>(null);
  const namsinhRef = useRef<HTMLInputElement | null>(null);
  const dienthoaiRef = useRef<HTMLInputElement | null>(null);
  const diachiRef = useRef<HTMLInputElement | null>(null);

  useLayoutEffect(() => {
    if (!open || !patient) return;
    setForm(toForm(patient));
  }, [open, patient]);

  useEffect(() => {
    if (!open || !patient) return;
    const t = window.setTimeout(() => {
      tenRef.current?.focus();
      try {
        tenRef.current?.select?.();
      } catch {
        /* ignore */
      }
    }, 80);
    return () => window.clearTimeout(t);
  }, [open, patient]);

  const handleSubmit = async () => {
    const result = await submit({ form, isEditing: true });
    if (!result.ok) return;
    onSaved(result.patient);
    onOpenChange(false);
  };

  return (
    <PatientFormDialog
      open={open}
      onOpenChange={onOpenChange}
      isEditing
      form={form}
      setForm={setForm}
      isSubmitting={isSubmitting}
      onSubmit={() => {
        void handleSubmit();
      }}
      tenRef={tenRef}
      namsinhRef={namsinhRef}
      dienthoaiRef={dienthoaiRef}
      diachiRef={diachiRef}
      title={title}
    />
  );
}
