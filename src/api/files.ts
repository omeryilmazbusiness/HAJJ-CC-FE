/** Files go straight to the storage; the backend only says where to, and keeps the name that it gave them. */
import { act } from './client';
import { Refusal } from './problems';

/** What the backend takes as a paper. */
export const PAPER_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MOST = 25 * 1024 * 1024;
const LOST = new Refusal(['The file did not arrive. Try again.', 'لم يصل الملف. حاول مرة أخرى.']);

/** Why a file cannot be a paper, before anything is sent. */
export function unfit(file: File): Refusal | undefined {
  if (!PAPER_TYPES.includes(file.type)) return new Refusal(['Choose a PDF, JPG or PNG file.', 'اختر ملف PDF أو JPG أو PNG.']);
  if (!file.size) return new Refusal(['This file is empty.', 'هذا الملف فارغ.']);
  return file.size > MOST ? new Refusal(['This file is larger than 25 MB.', 'حجم هذا الملف أكبر من ٢٥ م.ب.']) : undefined;
}
export async function uploadPaper(file: File): Promise<{ object_key: string; content_type: string }> {
  const no = unfit(file);
  if (no) throw no;
  const at = await act('/api/v1/media/uploads', {}, { purpose: 'document', content_type: file.type });
  const r = await fetch(at.upload_url, { method: 'PUT', headers: at.headers, body: file, credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(180_000) }).catch(() => { throw LOST; });
  if (!r.ok) throw LOST;
  return { object_key: at.object_key, content_type: at.content_type };
}
