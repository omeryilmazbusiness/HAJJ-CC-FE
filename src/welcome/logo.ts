/** What the backend takes for a logo, in characters of a data URL. */
const MOST = 380_000, SIDE = 640;
const read = (f: File) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error('unreadable')); r.readAsDataURL(f); });
const show = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('not a picture')); i.src = src; });

/** The chosen file as a data URL, drawn smaller when it is too large. */
export async function logoOf(file: File): Promise<string> {
  const src = await read(file), img = await show(src);
  if (src.length <= MOST) return src;
  const k = Math.min(1, SIDE / Math.max(img.naturalWidth, img.naturalHeight, 1)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k)); c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  const png = c.toDataURL('image/png'); if (png.length <= MOST) return png;
  const small = c.toDataURL('image/webp', .85); if (small.length <= MOST) return small;
  throw new Error('too large');
}
