/** Profile photos and the logos of contractors. The browser sends a small picture; the backend checks it, writes it anew and hands out addresses that work for a quarter of an hour. */
import { authenticatedRequest } from '../auth/apiClient';
import { Refusal } from './problems';
import type { components } from './schema';

type Schemas = components['schemas'];
/** Larger than what is kept, so that nothing is lost on the way. */
const FACE = 768, LOGO = 1024, LEAST = 64;

/** Opens a picture and draws a part of it anew. The browser turns it upright, and an SVG becomes pixels. */
async function redraw(file: File, type: string, plan: (w: number, h: number, drawn: boolean) => { from: [number, number, number, number]; to: [number, number]; ground?: string }): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url;
    await img.decode().catch(() => { throw new Refusal(['This picture cannot be opened. Try a JPG or PNG.', 'تعذّر فتح هذه الصورة. جرّب JPG أو PNG.']); });
    const { from, to: [w, h], ground } = plan(img.naturalWidth || LOGO, img.naturalHeight || LOGO, file.type === 'image/svg+xml'), cv = document.createElement('canvas'), cx = cv.getContext('2d')!;
    cv.width = w; cv.height = h; cx.imageSmoothingQuality = 'high';
    if (ground) { cx.fillStyle = ground; cx.fillRect(0, 0, w, h); }
    cx.drawImage(img, ...from, 0, 0, w, h);
    return await new Promise((done, lost) => cv.toBlob((b) => (b ? done(b) : lost(new Error('no picture'))), type, .9));
  } finally { URL.revokeObjectURL(url); }
}
const small = (): never => { throw new Refusal(['This picture is too small. It needs at least 64 pixels on each side.', 'هذه الصورة صغيرة جدًا. يجب ألا يقل كل جانب عن ٦٤ بكسل.']); };

/** The middle square of a photo, small enough for a weak connection. */
export const faceOf = (file: File) => redraw(file, 'image/jpeg', (w, h) => {
  const side = Math.min(w, h), size = Math.min(side, FACE);
  return side < LEAST ? small() : { from: [(w - side) / 2, (h - side) / 2, side, side], to: [size, size], ground: '#fff' };
});
/** The whole logo, with what is see-through in it. */
export const logoOf = (file: File) => redraw(file, 'image/png', (w, h, drawn) => {
  const most = Math.max(w, h), by = drawn ? LOGO / most : Math.min(1, LOGO / most);
  return !drawn && most < LEAST ? small() : { from: [0, 0, w, h], to: [Math.max(1, Math.round(w * by)), Math.max(1, Math.round(h * by))] };
});

/** Without an id it is the photo of the person signed in. */
const at = (id?: string) => (id ? `/api/v1/users/${encodeURIComponent(id)}/photo` : '/api/v1/me/photo'), logoAt = (id: string) => `/api/v1/contractors/${encodeURIComponent(id)}/logo`;
/** Both return the address of what is kept now. */
export const sendPhoto = async (body: Blob, id?: string) => (await authenticatedRequest<Schemas['UserPhoto']>(at(id), { method: 'PUT', body })).photo_url ?? '';
export const sendLogo = async (body: Blob, id: string) => (await authenticatedRequest<Schemas['Contractor']>(logoAt(id), { method: 'PUT', body })).logo_url ?? '';
export const removePhoto = (id?: string) => authenticatedRequest<void>(at(id), { method: 'DELETE' });
export const removeLogo = (id: string) => authenticatedRequest<void>(logoAt(id), { method: 'DELETE' });
