import axios from 'axios';
import { uploadMediaBinary } from './clientUpload';
import { readImageDimensions } from './compressImage';
import type { DraftUploadItemLike, MediaUploadScope } from './backgroundUploadPersistence';

export type PrescriptionMediaOwnerField = 'don_kinh_id' | 'don_thuoc_id';

export interface UploadPrescriptionDraftItem extends DraftUploadItemLike {
  file: File;
}

export interface UploadPrescriptionQueueResult {
  successCount: number;
  failedCount: number;
  failedItems: UploadPrescriptionDraftItem[];
}

const SCOPE_CONFIG: Record<
  MediaUploadScope,
  { apiBasePath: string; ownerIdField: PrescriptionMediaOwnerField; loaiAnh: string }
> = {
  don_kinh: {
    apiBasePath: '/api/don-kinh/media',
    ownerIdField: 'don_kinh_id',
    loaiAnh: 'don_kinh',
  },
  don_thuoc: {
    apiBasePath: '/api/don-thuoc/media',
    ownerIdField: 'don_thuoc_id',
    loaiAnh: 'don_thuoc',
  },
};

/**
 * Upload tuần tự queue ảnh draft sau khi đã có id đơn (đơn kính hoặc đơn thuốc).
 */
export async function uploadPrescriptionMediaQueue(
  scope: MediaUploadScope,
  ownerId: number,
  draftQueue: UploadPrescriptionDraftItem[]
): Promise<UploadPrescriptionQueueResult> {
  const config = SCOPE_CONFIG[scope];
  let successCount = 0;
  let failedCount = 0;
  const failedItems: UploadPrescriptionDraftItem[] = [];

  for (const draft of draftQueue) {
    let mediaId: number | null = null;

    try {
      const createRes = await axios.post(config.apiBasePath, {
        [config.ownerIdField]: ownerId,
        loai_anh: config.loaiAnh,
        mime_type: draft.file.type || 'image/jpeg',
        size_bytes: draft.file.size,
        original_filename: draft.file.name,
        source_device: draft.sourceDevice,
        captured_at: new Date().toISOString(),
      });

      const uploadMeta = createRes.data?.upload as
        | { method?: 'PUT'; signedUrl?: string; proxyUrl?: string; contentType?: string }
        | undefined;
      mediaId = Number(createRes.data?.data?.id || 0) || null;

      if (!uploadMeta?.signedUrl && !uploadMeta?.proxyUrl) {
        throw new Error('Không nhận được signed upload URL');
      }

      const uploadRes = await uploadMediaBinary(uploadMeta, draft.file);
      if (!uploadRes.ok) {
        throw new Error(`Upload thất bại (${uploadRes.status})`);
      }

      const imageDimensions = await readImageDimensions(draft.file);
      if (mediaId) {
        await axios.patch(config.apiBasePath, {
          id: mediaId,
          status: 'uploaded',
          width: imageDimensions?.width,
          height: imageDimensions?.height,
          size_bytes: draft.file.size,
        });
      }

      successCount += 1;
    } catch {
      failedCount += 1;
      failedItems.push(draft);
      if (mediaId) {
        await axios.patch(config.apiBasePath, { id: mediaId, status: 'failed' }).catch(() => {});
      }
    }
  }

  return { successCount, failedCount, failedItems };
}

export function getPrescriptionMediaApiBase(scope: MediaUploadScope): string {
  return SCOPE_CONFIG[scope].apiBasePath;
}
