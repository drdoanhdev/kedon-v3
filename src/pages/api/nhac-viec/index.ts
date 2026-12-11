import { NextApiRequest, NextApiResponse } from 'next';
import { requireTenant, supabaseAdmin as supabase, setNoCacheHeaders } from '../../../lib/tenantApi';
import {
  VALID_LOAI,
  VALID_PHAM_VI,
  VALID_TRANG_THAI,
  VALID_UU_TIEN,
} from '../../../lib/nhac-viec/valid';
import type { PhamVi } from '../../../lib/nhac-viec/types';

function parsePositiveInt(raw: unknown): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function parsePhamVi(raw: unknown): PhamVi | null {
  const v = String(raw || '').trim();
  return VALID_PHAM_VI.includes(v as PhamVi) ? (v as PhamVi) : null;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  setNoCacheHeaders(res);
  const ctx = await requireTenant(req, res);
  if (!ctx) return;
  const { tenantId, userId, role } = ctx;
  const isAdminOrOwner = role === 'owner' || role === 'admin';

  const ensurePatientInTenant = async (benhnhanId: number) => {
    const { data } = await supabase
      .from('BenhNhan')
      .select('id, ten, dienthoai, mabenhnhan, branch_id')
      .eq('id', benhnhanId)
      .eq('tenant_id', tenantId)
      .maybeSingle();
    return data;
  };

  // ── GET ───────────────────────────────────────────────────────────────
  if (req.method === 'GET') {
    const { trang_thai, assigned_to_me, branch_id, pham_vi, benhnhan_id } = req.query;
    const phamVi = parsePhamVi(pham_vi);
    const benhnhanId = parsePositiveInt(benhnhan_id);

    let query = supabase
      .from('nhac_viec')
      .select(`
        id, tieu_de, mo_ta, loai, do_uu_tien, trang_thai, pham_vi, benhnhan_id,
        assigned_to, created_by, han_chot, hoan_thanh_luc, created_at, updated_at, branch_id,
        benhnhan:BenhNhan(id, ten, dienthoai, mabenhnhan)
      `)
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });

    if (trang_thai && VALID_TRANG_THAI.includes(String(trang_thai) as typeof VALID_TRANG_THAI[number])) {
      query = query.eq('trang_thai', trang_thai);
    }
    if (phamVi) {
      query = query.eq('pham_vi', phamVi);
    }
    if (benhnhanId) {
      query = query.eq('benhnhan_id', benhnhanId);
    }
    if (assigned_to_me === 'true') {
      query = query.or(`assigned_to.eq.${userId},assigned_to.is.null`);
    }
    if (branch_id) {
      query = query.or(`branch_id.eq.${branch_id},branch_id.is.null`);
    }

    const { data, error } = await query;
    if (error) return res.status(500).json({ message: 'Lỗi tải danh sách', details: error.message });
    return res.status(200).json({ data: data || [] });
  }

  // ── POST ──────────────────────────────────────────────────────────────
  if (req.method === 'POST') {
    const {
      tieu_de, mo_ta, loai, do_uu_tien, assigned_to, han_chot, branch_id,
      pham_vi, benhnhan_id,
    } = req.body;

    if (!tieu_de?.trim()) {
      return res.status(400).json({ message: 'Tiêu đề là bắt buộc' });
    }

    const phamVi: PhamVi = parsePhamVi(pham_vi) || 'noi_bo';
    const benhnhanId = parsePositiveInt(benhnhan_id);

    if (phamVi === 'khach_hang') {
      if (!benhnhanId) {
        return res.status(400).json({ message: 'Việc khách hàng cần chọn bệnh nhân' });
      }
      const patient = await ensurePatientInTenant(benhnhanId);
      if (!patient) {
        return res.status(404).json({ message: 'Không tìm thấy bệnh nhân' });
      }
    } else if (benhnhanId) {
      return res.status(400).json({ message: 'Việc nội bộ không gắn bệnh nhân' });
    }

    const payload: Record<string, unknown> = {
      tenant_id: tenantId,
      tieu_de: tieu_de.trim(),
      mo_ta: mo_ta?.trim() || null,
      loai: VALID_LOAI.includes(loai) ? loai : 'general',
      do_uu_tien: VALID_UU_TIEN.includes(do_uu_tien) ? do_uu_tien : 'normal',
      trang_thai: 'chua_lam',
      pham_vi: phamVi,
      benhnhan_id: phamVi === 'khach_hang' ? benhnhanId : null,
      assigned_to: assigned_to || null,
      created_by: userId,
      han_chot: han_chot || null,
      branch_id: branch_id || null,
    };

    const { data, error } = await supabase
      .from('nhac_viec')
      .insert([payload])
      .select(`
        id, tieu_de, mo_ta, loai, do_uu_tien, trang_thai, pham_vi, benhnhan_id,
        assigned_to, created_by, han_chot, hoan_thanh_luc, created_at, updated_at, branch_id,
        benhnhan:BenhNhan(id, ten, dienthoai, mabenhnhan)
      `)
      .single();

    if (error) return res.status(500).json({ message: 'Lỗi tạo nhắc việc', details: error.message });

    if (assigned_to && assigned_to !== userId) {
      const scopeLabel = phamVi === 'khach_hang' ? 'Việc KH' : 'Nhắc việc';
      await supabase.from('thong_bao').insert([{
        tenant_id: tenantId,
        user_id: assigned_to,
        tieu_de: `${scopeLabel} mới: ${tieu_de.trim()}`,
        noi_dung: mo_ta?.trim() || 'Bạn được giao một công việc mới.',
        loai: 'reminder',
        created_by: userId,
      }]).select().maybeSingle();
    }

    return res.status(200).json({ data });
  }

  // ── PATCH ─────────────────────────────────────────────────────────────
  if (req.method === 'PATCH') {
    const {
      id, trang_thai, tieu_de, mo_ta, loai, do_uu_tien, assigned_to, han_chot,
      pham_vi, benhnhan_id,
    } = req.body;
    if (!id) return res.status(400).json({ message: 'Thiếu id' });

    const { data: existing, error: fetchErr } = await supabase
      .from('nhac_viec')
      .select('id, created_by, trang_thai, pham_vi, benhnhan_id')
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .single();

    if (fetchErr || !existing) return res.status(404).json({ message: 'Không tìm thấy nhắc việc' });

    const canEdit = isAdminOrOwner || existing.created_by === userId;

    if (!canEdit && tieu_de !== undefined) {
      return res.status(403).json({ message: 'Không có quyền sửa nội dung việc này' });
    }

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (trang_thai !== undefined && VALID_TRANG_THAI.includes(trang_thai) ) {
      updates.trang_thai = trang_thai;
      if (trang_thai === 'hoan_thanh') {
        updates.hoan_thanh_luc = new Date().toISOString();
      } else {
        updates.hoan_thanh_luc = null;
      }
    }

    if (canEdit) {
      if (tieu_de !== undefined) updates.tieu_de = tieu_de.trim();
      if (mo_ta !== undefined) updates.mo_ta = mo_ta?.trim() || null;
      if (loai !== undefined && VALID_LOAI.includes(loai)) updates.loai = loai;
      if (do_uu_tien !== undefined && VALID_UU_TIEN.includes(do_uu_tien)) updates.do_uu_tien = do_uu_tien;
      if (assigned_to !== undefined) updates.assigned_to = assigned_to || null;
      if (han_chot !== undefined) updates.han_chot = han_chot || null;

      const nextPhamVi = pham_vi !== undefined
        ? (parsePhamVi(pham_vi) || existing.pham_vi)
        : existing.pham_vi;
      const nextBnRaw = benhnhan_id !== undefined ? benhnhan_id : existing.benhnhan_id;
      const nextBn = nextPhamVi === 'khach_hang' ? parsePositiveInt(nextBnRaw) : 0;

      if (pham_vi !== undefined || benhnhan_id !== undefined) {
        if (nextPhamVi === 'khach_hang') {
          if (!nextBn) {
            return res.status(400).json({ message: 'Việc khách hàng cần chọn bệnh nhân' });
          }
          const patient = await ensurePatientInTenant(nextBn);
          if (!patient) {
            return res.status(404).json({ message: 'Không tìm thấy bệnh nhân' });
          }
          updates.pham_vi = 'khach_hang';
          updates.benhnhan_id = nextBn;
        } else {
          updates.pham_vi = 'noi_bo';
          updates.benhnhan_id = null;
        }
      }
    }

    const { data, error } = await supabase
      .from('nhac_viec')
      .update(updates)
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .select(`
        id, tieu_de, mo_ta, loai, do_uu_tien, trang_thai, pham_vi, benhnhan_id,
        assigned_to, created_by, han_chot, hoan_thanh_luc, created_at, updated_at, branch_id,
        benhnhan:BenhNhan(id, ten, dienthoai, mabenhnhan)
      `)
      .single();

    if (error) return res.status(500).json({ message: 'Lỗi cập nhật', details: error.message });
    return res.status(200).json({ data });
  }

  // ── DELETE ────────────────────────────────────────────────────────────
  if (req.method === 'DELETE') {
    const { id } = req.query;
    if (!id) return res.status(400).json({ message: 'Thiếu id' });

    const { data: existing } = await supabase
      .from('nhac_viec')
      .select('id, created_by')
      .eq('id', Number(id))
      .eq('tenant_id', tenantId)
      .single();

    if (!existing) return res.status(404).json({ message: 'Không tìm thấy nhắc việc' });
    if (!isAdminOrOwner && existing.created_by !== userId) {
      return res.status(403).json({ message: 'Không có quyền xóa việc này' });
    }

    const { error } = await supabase
      .from('nhac_viec')
      .delete()
      .eq('id', Number(id))
      .eq('tenant_id', tenantId);

    if (error) return res.status(500).json({ message: 'Lỗi xóa', details: error.message });
    return res.status(200).json({ message: 'Đã xóa' });
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
