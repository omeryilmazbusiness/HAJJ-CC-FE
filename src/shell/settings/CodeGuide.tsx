/** The code guide: what the code under a QR is made of, a reader for any code, and the lists behind it. */
import { Fragment, useState, type CSSProperties, type ReactNode } from 'react';
import { FLAG_URL } from '../../dashboard/assets';
import { COUNTRIES, SECTOR_NAMES, type Text } from '../../screens/site/data';
import { GpmIcon } from '../icons';
import { EXAMPLES, ITEM_CODES, LEVELS, REGION_CODES, SECTOR_CODES, SPOTS, readCode } from './code';
import { QR_PATH, QR_SIZE } from './qr';

const tint = (c: string) => ({ '--c': c }) as CSSProperties;
const FLAGS = ['iq', 'my', 'sy', 'ru', 'eg', 'kg', 'kz', 'xk'];
const SAMPLE = EXAMPLES[EXAMPLES.length - 1].code;

/** A code with each part in the colour of its level. */
const Coloured = ({ code }: { code: string }) => <>{readCode(code).parts.map((p, i) => <Fragment key={p.level}>{i > 0 && <i>{p.level === 'item' ? '/' : '-'}</i>}<b style={tint(LEVELS[p.level].c)}>{p.text}</b></Fragment>)}</>;

export function CodeGuide({ ar }: { ar: boolean }) {
  const T = (en: string, a: string) => (ar ? a : en), t = (x: Text) => x[ar ? 1 : 0];
  const [code, setCode] = useState(SAMPLE), [open, setOpen] = useState('');
  const { parts, wrong } = readCode(code), known = parts.filter((p) => p.name);
  const Fold = (k: string, name: Text, n: number, body: ReactNode) => (
    <div className="cp-line st-fold" key={k}>
      <button type="button" aria-expanded={open === k} onClick={() => setOpen(open === k ? '' : k)}><span>{t(name)}</span><small>{n}</small><GpmIcon name="down" size={16} /></button>
      <div className={`cp-fold${open === k ? ' open' : ''}`} inert={open !== k}><div><dl>{body}</dl></div></div>
    </div>
  );
  const Term = (k: string, c: string, body: ReactNode) => <div key={k}><dt dir="ltr" style={tint(c)}>{k}</dt><dd>{body}</dd></div>;
  return <>
    <section className="cg-top">
      <figure>
        <svg viewBox={`-3 -3 ${QR_SIZE + 6} ${QR_SIZE + 6}`} role="img" aria-label={T('Sample QR', 'رمز QR نموذجي')} shapeRendering="crispEdges"><rect x="-3" y="-3" width={QR_SIZE + 6} height={QR_SIZE + 6} rx="2.500" fill="#fff" /><path d={QR_PATH} fill="#0B1220" /></svg>
        <figcaption dir="ltr">{SAMPLE}</figcaption>
      </figure>
      <div>
        <h3>{T('One sticker, two ways to use it', 'ملصق واحد وطريقتان لاستخدامه')}</h3>
        <p>{T('The phone reads the QR. People read the code under it, on the radio, by phone or when the QR is damaged.', 'الهاتف يقرأ رمز QR. والناس يقرؤون الرمز أسفله عبر اللاسلكي أو الهاتف أو إذا تلف رمز QR.')}</p>
      </div>
    </section>

    <section className="cg-read">
      <h3>{T('Read a code', 'اقرأ رمزًا')}</h3>
      <div className="cg-ex" role="group" aria-label={T('Examples', 'أمثلة')}>{EXAMPLES.map((x) => <button key={x.level} type="button" aria-pressed={code === x.code} style={tint(LEVELS[x.level].c)} onClick={() => setCode(x.code)}>{t(LEVELS[x.level].name)}</button>)}</div>
      <label className="cg-in"><GpmIcon name="search" size={18} /><input dir="ltr" value={code} spellCheck={false} autoComplete="off" autoCapitalize="characters" aria-label={T('Code under the QR', 'الرمز أسفل QR')} placeholder={SAMPLE} onChange={(e) => setCode(e.target.value)} />{code && <button type="button" className="cp-round" aria-label={T('Clear', 'مسح')} onClick={() => setCode('')}><GpmIcon name="close" size={18} /></button>}</label>
      <ol className="cg-parts" aria-live="polite">{parts.map((p) => (
        <li key={p.level} className={p.name ? '' : 'bad'} style={tint(p.name ? LEVELS[p.level].c : '#FB7185')}><code dir="ltr">{p.text}</code><span><b>{p.name ? t(p.name) : T('Unknown', 'غير معروف')}</b><small>{t(LEVELS[p.level].name)}{' · '}{t(p.note)}</small></span></li>
      ))}</ol>
      {wrong ? <p className="cg-say bad" role="status">{t(wrong)}</p> : known.length > 0 && <p className="cg-say" role="status"><small>{T('Say it like this', 'اقرأه هكذا')}</small>{[...known].reverse().map((p) => t(p.name!)).join(T(', ', '، '))}</p>}
    </section>

    <section className="cg-how">
      <h3>{T('How it is built', 'كيف يتكوّن الرمز')}</h3>
      <ol>
        <li><span>{T('Read from left to right. Every part is a smaller place inside the one before it.', 'اقرأ من اليسار إلى اليمين. كل جزء مكان أصغر داخل المكان الذي قبله.')}</span><code dir="ltr"><Coloured code="ARF-IRQ-C2156-T012" /></code></li>
        <li><span>{T('What follows the "/" is a thing in that tent. Without it, the code means the place itself.', 'ما يأتي بعد «/» هو شيء داخل تلك الخيمة. وبدونه يعني الرمز المكان نفسه.')}</span><code dir="ltr"><Coloured code={SAMPLE} /></code></li>
        <li><span>{T('A short code is a larger place. This one is a whole camp.', 'الرمز القصير يعني مكانًا أكبر. هذا مخيم كامل.')}</span><code dir="ltr"><Coloured code="MNA-EGY-C962" /></code></li>
        <li><span>{T('A word after the dot tells where the sticker hangs.', 'الكلمة بعد النقطة تبيّن مكان الملصق.')}</span><code dir="ltr"><Coloured code="ARF-IRQ-C2156-T012" /><em> · Entry</em></code></li>
      </ol>
    </section>

    <section>
      <h3>{T('All abbreviations', 'كل الاختصارات')}</h3>
      {Fold('s', ['Sectors', 'القطاعات'], SECTOR_CODES.length, SECTOR_CODES.map((k, i) => Term(k, LEVELS.sector.c, t(SECTOR_NAMES[i]))))}
      {Fold('r', ['Regions', 'المناطق'], REGION_CODES.length, REGION_CODES.map((k, i) => Term(k, LEVELS.region.c, <><img src={FLAG_URL[FLAGS[i]]} alt="" />{t(COUNTRIES[i].name)}</>)))}
      {Fold('i', ['Equipment', 'المعدات'], ITEM_CODES.length, ITEM_CODES.map((x) => Term(x.k, LEVELS.item.c, <><GpmIcon name={x.icon} size={18} />{t(x.name)}</>)))}
      {Fold('w', ['Words after the code', 'الكلمات بعد الرمز'], SPOTS.length, SPOTS.map((x) => Term(x.k, '#CFDAE7', t(x.name))))}
    </section>

    <section className="cg-note">
      <h3>{T('Good to know', 'معلومات مفيدة')}</h3>
      <p>{T('Every code exists only once.', 'كل رمز موجود مرة واحدة فقط.')}</p>
      <p>{T('The QR holds a secret link, not the code. Nobody can make a working QR from the code.', 'يحتوي رمز QR على رابط سري وليس على الرمز، فلا يمكن لأحد أن يصنع رمز QR صالحًا من الرمز المكتوب.')}</p>
      <p>{T('A replaced sticker gets a new QR. The code under it stays the same.', 'الملصق البديل يحصل على رمز QR جديد، أما الرمز أسفله فيبقى كما هو.')}</p>
    </section>
  </>;
}
