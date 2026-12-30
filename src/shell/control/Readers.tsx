/** Who an announcement has reached, and who has not read it yet. */
import { useEffect, useState } from 'react';
import { readers } from '../../api/announcements';

type Reached = Awaited<ReturnType<typeof readers>>;
export function Readers({ id, ar }: { id: string; ar: boolean }) {
  const [got, setGot] = useState<Reached | 'failed'>(), T = (en: string, a: string) => (ar ? a : en), n = (x: number) => x.toLocaleString(ar ? 'ar-u-nu-arab' : 'en');
  useEffect(() => { let on = true; readers(id).then((x) => { if (on) setGot(x); }, () => { if (on) setGot('failed'); }); return () => { on = false; }; }, [id]);
  if (!got) return null;
  if (got === 'failed') return <p className="cp-none" role="alert">{T('Who has read it could not be loaded.', 'تعذّر تحميل قائمة القرّاء.')}</p>;
  const { total, acknowledged } = got.summary, open = got.items.filter((x) => !x.acknowledged_at);
  return (
    <section className="cp-tile cp-read" aria-label={T('Read by', 'قرأه')}>
      <h3>{T(`Read by ${n(acknowledged)} of ${n(total)}`, `قرأه ${n(acknowledged)} من ${n(total)}`)}</h3>
      {open.length > 0 && acknowledged > 0 && <p>{T('Not yet: ', 'لم يقرأه بعد: ')}{open.slice(0, 12).map((x) => x.full_name).join(ar ? '، ' : ', ')}{open.length > 12 && ` +${n(open.length - 12)}`}</p>}
    </section>
  );
}
