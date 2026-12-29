/** A message to the support team. The server mails it and adds who wrote it; the inbox is known only there. */
import { useState, type FormEvent } from 'react';
import { sendSupportMessage, type SupportTopic } from '../../auth/apiClient';
import { AuthApiError } from '../../auth/types';
import { GpmIcon, type IconName } from '../icons';

type Text = readonly [string, string];
const TOPICS: { k: SupportTopic; n: Text; icon: IconName; hint: Text }[] = [
  { k: 'problem', n: ['Problem', 'مشكلة'], icon: 'issue', hint: ['What happened, and what did you expect?', 'ماذا حدث، وماذا كنت تتوقع؟'] },
  { k: 'question', n: ['Question', 'سؤال'], icon: 'info', hint: ['What would you like to know?', 'ما الذي تود معرفته؟'] },
  { k: 'idea', n: ['Idea', 'اقتراح'], icon: 'spark', hint: ['What would make your work easier?', 'ما الذي يسهّل عملك؟'] },
  { k: 'account', n: ['Account', 'الحساب'], icon: 'person', hint: ['What should change in your account?', 'ما الذي يجب تغييره في حسابك؟'] },
];
const MIN = 5, MAX = 4000;
const fresh = () => ({ id: crypto.randomUUID(), topic: 'problem' as SupportTopic, text: '' });
/** Outlives the panel, so that closing it does not lose what was written. It belongs to one user. */
let kept = { user: '', ...fresh() };

export function Support({ ar, user, contact, screen }: { ar: boolean; user: string; contact: string | null; screen: string }) {
  const T = (en: string, a: string) => (ar ? a : en), t = (x: Text) => x[ar ? 1 : 0], D = (n: number) => n.toLocaleString(ar ? 'ar-SA-u-nu-arab' : 'en');
  const [v, setV] = useState(() => (kept.user === user ? kept : { user, ...fresh() })), [busy, setBusy] = useState(false), [bad, setBad] = useState(''), [sent, setSent] = useState(false);
  // A changed message is a new one; an unchanged one keeps its id, so trying again cannot deliver it twice.
  const put = (part: Partial<typeof v>) => { kept = { ...v, ...part, id: crypto.randomUUID() }; setV(kept); setBad(''); };
  const topic = TOPICS.find((x) => x.k === v.topic)!;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const message = v.text.trim();
    if (message.length < MIN) return setBad(T('Write a few words first.', 'اكتب بضع كلمات أولًا.'));
    setBusy(true); setBad('');
    try {
      await sendSupportMessage({ id: v.id, topic: v.topic, message, screen });
      kept = { user, ...fresh() }; setV(kept); setSent(true);
    } catch (x) {
      const err = x instanceof AuthApiError ? x : null;
      setBad(err?.code === 'rate_limited' ? T('Several messages were sent just now. Try again in a minute.', 'أُرسلت عدة رسائل للتو. حاول بعد دقيقة.')
        : err?.code === 'network_error' || err?.code === 'timeout' ? T('No answer from the server. Your text is kept; try again.', 'لا رد من الخادم. نصّك محفوظ، حاول مرة أخرى.')
          : T('The message was not sent. Your text is kept; try again later.', 'لم تُرسل الرسالة. نصّك محفوظ، حاول لاحقًا.'));
    } finally { setBusy(false); }
  };

  if (sent) return <div className="su-done" role="status">
    <span><GpmIcon name="check" size={44} /></span>
    <h3>{T('Your message is on its way', 'رسالتك في الطريق')}</h3>
    <p>{contact ? <>{T('Our team answers to', 'سيرد فريقنا على')} <bdi dir="ltr">{contact}</bdi></> : T('Our team has received your name and company.', 'وصل اسمك وشركتك إلى فريقنا.')}</p>
    <button type="button" className="st-link" onClick={() => setSent(false)}>{T('Write another message', 'كتابة رسالة أخرى')}</button>
  </div>;

  return <form className="su" noValidate onSubmit={(e) => void send(e)}>
    <h3 className="su-head">{T('How can we help?', 'كيف نساعدك؟')}</h3>
    <p className="su-open"><i className="cp-dot" />{T('You can write at any time, day or night.', 'يمكنك الكتابة في أي وقت، ليلًا أو نهارًا.')}</p>
    <div className="su-topics" role="group" aria-label={T('Topic', 'الموضوع')}>{TOPICS.map((x) => <button key={x.k} type="button" aria-pressed={x.k === v.topic} disabled={busy} onClick={() => put({ topic: x.k })}><GpmIcon name={x.icon} size={26} /><span>{t(x.n)}</span></button>)}</div>
    <label className="su-text"><span>{T('Message', 'الرسالة')}</span><textarea dir={v.text ? 'auto' : ar ? 'rtl' : 'ltr'} rows={8} maxLength={MAX} value={v.text} disabled={busy} placeholder={t(topic.hint)} aria-invalid={!!bad} onChange={(e) => put({ text: e.target.value })} /></label>
    <p className="su-count">{D(v.text.length)} / {D(MAX)}</p>
    {bad && <p className="st-note bad" role="alert">{bad}</p>}
    <div className="st-send"><button type="submit" className="cp-go" disabled={busy}>{busy ? T('Sending…', 'جارٍ الإرسال…') : T('Send message', 'إرسال الرسالة')}</button></div>
    <p className="st-note">{T('Sent with it: your name, contact, company, role and the screen you are on.', 'يُرسل معها: اسمك وبيانات التواصل والشركة والدور والشاشة الحالية.')}{contact && <> {T('The answer comes to', 'يصلك الرد على')} <bdi dir="ltr">{contact}</bdi></>}</p>
  </form>;
}
