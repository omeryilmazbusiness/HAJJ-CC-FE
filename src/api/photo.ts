/** Profile photos. The browser sends a small square; the backend checks it, writes it anew and hands out addresses that work for a quarter of an hour. */
import { authenticatedRequest } from '../auth/apiClient';
import { Refusal } from './problems';
import type { components } from './schema';

/** Larger than what is kept, so that nothing is lost on the way. */
const SIDE = 768, LEAST = 64;

/** The middle square of a picture, small enough for a weak connection. The browser turns it upright. */
async function square(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url;
    await img.decode().catch(() => { throw new Refusal(['This picture cannot be opened. Try a JPG or PNG.', 'تعذّر فتح هذه الصورة. جرّب JPG أو PNG.']); });
    const { naturalWidth: w, naturalHeight: h } = img, side = Math.min(w, h), size = Math.min(side, SIDE), cv = document.createElement('canvas'), cx = cv.getContext('2d')!;
    if (side < LEAST) throw new Refusal(['This picture is too small. It needs at least 64 pixels on each side.', 'هذه الصورة صغيرة جدًا. يجب ألا يقل كل جانب عن ٦٤ بكسل.']);
    cv.width = cv.height = size; cx.fillStyle = '#fff'; cx.fillRect(0, 0, size, size); cx.imageSmoothingQuality = 'high';
    cx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
    return await new Promise((done, lost) => cv.toBlob((b) => (b ? done(b) : lost(new Error('no picture'))), 'image/jpeg', .9));
  } finally { URL.revokeObjectURL(url); }
}

/** Without an id it is the photo of the person signed in. */
const at = (id?: string) => (id ? `/api/v1/users/${encodeURIComponent(id)}/photo` as const : '/api/v1/me/photo' as const);
/** Returns the address of the new photo. */
export const setPhoto = async (file: File, id?: string) => (await authenticatedRequest<components['schemas']['UserPhoto']>(at(id), { method: 'PUT', body: await square(file) })).photo_url ?? '';
export const removePhoto = (id?: string) => authenticatedRequest<void>(at(id), { method: 'DELETE' });
