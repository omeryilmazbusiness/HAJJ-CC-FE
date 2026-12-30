/** Connects the identity provider of the company, so that its people sign in with their company account. */
import { useEffect, useState, type FormEvent } from 'react';
import { getSignIn, putSignIn, type CompanySignIn, type SignInInput } from '../../api/signIn';
import { explain } from '../../api/problems';
import { AuthApiError } from '../../auth/types';
import { GpmIcon } from '../icons';
import './sso.css';

type Text = readonly [string, string];
type Provider = SignInInput['provider'];
const PROVIDERS: { k: Provider; n: Text }[] = [{ k: 'microsoft', n: ['Microsoft', 'Microsoft'] }, { k: 'google', n: ['Google', 'Google'] }, { k: 'oidc', n: ['Other', 'أخرى'] }];
const STEPS: Record<Provider, { link?: [string, string]; steps: Text[] }> = {
  microsoft: { link: ['entra.microsoft.com', 'https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade'], steps: [
    ['Open App registrations in Microsoft Entra and add a new one, for accounts in this directory only.', 'افتح App registrations في Microsoft Entra وأضف تسجيلًا جديدًا لحسابات هذا الدليل فقط.'],
    ['Choose Web as the platform and enter the return address below.', 'اختر Web كمنصة وأدخل عنوان العودة أدناه.'],
    ['Under Certificates & secrets create a client secret. Copy its value, not its ID.', 'أنشئ سرًا من Certificates & secrets، وانسخ قيمته (Value) لا معرّفه.']] },
  google: { link: ['console.cloud.google.com', 'https://console.cloud.google.com/apis/credentials'], steps: [
    ['In Google Cloud set the audience of the app to Internal.', 'في Google Cloud اجعل جمهور التطبيق Internal.'],
    ['Create an OAuth client ID of the kind Web application.', 'أنشئ OAuth client ID من نوع Web application.'],
    ['Enter the return address below as an authorised redirect URI.', 'أدخل عنوان العودة أدناه ضمن Authorised redirect URIs.']] },
  oidc: { steps: [
    ['Add a web application for OpenID Connect with the authorization code flow.', 'أضف تطبيق ويب يعمل عبر OpenID Connect بتدفق authorization code.'],
    ['Enter the return address below as its redirect URI.', 'أدخل عنوان العودة أدناه ليكون redirect URI.'],
    ['It has to send the email address and email_verified.', 'يجب أن يرسل البريد الإلكتروني وقيمة email_verified.']] },
};
const empty = { provider: 'microsoft' as Provider, directory_id: '', issuer: '', client_id: '', client_secret: '', domains: '', enabled: true };
type Form = typeof empty;
const formOf = (s: CompanySignIn): Form => (s.provider ? { provider: s.provider, directory_id: s.directory_id, issuer: s.provider === 'oidc' ? s.issuer : '', client_id: s.client_id, client_secret: '', domains: s.domains.join(', '), enabled: s.enabled } : empty);

export function SsoSetup({ ar }: { ar: boolean }) {
  const T = (en: string, a: string) => (ar ? a : en), t = (x: Text) => x[ar ? 1 : 0];
  const [kept, setKept] = useState<CompanySignIn | null>(null), [v, setV] = useState<Form>(empty), [busy, setBusy] = useState(false), [copied, setCopied] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null), [wrong, setWrong] = useState<Record<string, string>>({});
  useEffect(() => { let on = true; getSignIn().then((s) => { if (on) { setKept(s); setV(formOf(s)); } }, (e) => on && setSaid({ ok: false, text: t(explain(e)) })); return () => { on = false; }; }, []);
  const put = (part: Partial<Form>) => { setV({ ...v, ...part }); setSaid(null); setWrong({}); };

  if (!kept) return <p className={`st-note${said ? ' bad' : ''}`} role="status">{said?.text ?? T('Loading…', 'جارٍ التحميل…')}</p>;
  if (!kept.available) return <p className="st-note">{T('Company sign-in is not switched on on this server yet.', 'الدخول بحساب الشركة غير مفعّل على هذا الخادم بعد.')}</p>;

  // The stored secret belongs to one client of one provider.
  const same = kept.has_secret && kept.provider === v.provider && kept.client_id === v.client_id.trim() && (v.provider === 'microsoft' ? kept.directory_id === v.directory_id.trim().toLowerCase() : v.provider === 'google' || kept.issuer === v.issuer.trim());
  const FIELDS: Record<string, string> = {
    directory_id: T('It looks like 72f988bf-86f1-41af-91ab-2d7cd011db47', 'يشبه 72f988bf-86f1-41af-91ab-2d7cd011db47'), issuer: T('An address that begins with https://. For Google and Microsoft choose them above.', 'عنوان يبدأ بـ https://. لحسابات Google وMicrosoft اخترها أعلاه.'),
    client_id: T('Enter the client ID', 'أدخل معرّف العميل'), client_secret: T('Enter the client secret', 'أدخل سر العميل'), domains: T('Such as company.com, separated by commas', 'مثل company.com، مع فاصلة بين النطاقات'),
  };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const domains = v.domains.split(/[\s,،;]+/).filter(Boolean), miss: Record<string, string> = {};
    if (v.provider === 'microsoft' && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v.directory_id.trim())) miss.directory_id = FIELDS.directory_id;
    if (v.provider === 'oidc' && !v.issuer.trim()) miss.issuer = FIELDS.issuer;
    if (!v.client_id.trim()) miss.client_id = FIELDS.client_id;
    if (!same && !v.client_secret.trim()) miss.client_secret = FIELDS.client_secret;
    if (!domains.length) miss.domains = FIELDS.domains;
    setWrong(miss); if (Object.keys(miss).length) return;
    setBusy(true); setSaid(null);
    try {
      const s = await putSignIn({ provider: v.provider, directory_id: v.provider === 'microsoft' ? v.directory_id.trim() : '', issuer: v.provider === 'oidc' ? v.issuer.trim() : '', client_id: v.client_id.trim(), client_secret: v.client_secret.trim(), domains, enabled: v.enabled });
      setKept(s); setV(formOf(s));
      setSaid({ ok: true, text: s.enabled ? T('Connected. The sign-in page now offers it. Try it in a private window before you tell others.', 'تم الربط، ويظهر الخيار الآن في صفحة الدخول. جرّبه في نافذة خاصة قبل إبلاغ الآخرين.') : T('Saved. Company sign-in is switched off.', 'تم الحفظ. الدخول بحساب الشركة متوقف.') });
    } catch (x) {
      const fields = x instanceof AuthApiError ? x.fields : undefined;
      if (fields) setWrong(Object.fromEntries(Object.keys(fields).map((k) => [k, FIELDS[k] ?? fields[k]])));
      setSaid({ ok: false, text: t(explain(x)) });
    } finally { setBusy(false); }
  };
  const Row = (k: 'directory_id' | 'issuer' | 'client_id' | 'client_secret' | 'domains', label: string, hint = '') => <div key={k} className="cp-line"><label className="cp-lr"><span className="cp-lb">{label}</span>
    <input type={k === 'client_secret' ? 'password' : 'text'} dir="ltr" autoComplete="off" data-1p-ignore data-lpignore="true" spellCheck={false} value={v[k]} placeholder={hint} disabled={busy} aria-invalid={!!wrong[k]} onChange={(e) => put({ [k]: e.target.value })} /></label>{wrong[k] && <p className="cp-need">{wrong[k]}</p>}</div>;
  const how = STEPS[v.provider];
  const copy = () => void navigator.clipboard.writeText(kept.redirect_uri).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }, () => undefined);

  return <form noValidate onSubmit={(e) => void save(e)}>
    <section className="st-block"><div className="cp-line"><div className="cp-lr"><span className="cp-lb">{T('Accounts from', 'الحسابات من')}</span><span className="cp-seg" role="group" aria-label={T('Accounts from', 'الحسابات من')}>{PROVIDERS.map((p) => <button key={p.k} type="button" aria-pressed={p.k === v.provider} disabled={busy} onClick={() => put({ provider: p.k })}>{t(p.n)}</button>)}</span></div></div></section>
    <section className="st-block"><h3>{T('First, at the provider', 'أولًا: لدى المزوّد')}</h3>
      <ol className="so-steps">{how.steps.map((x) => <li key={x[0]}>{t(x)}</li>)}</ol>
      {how.link && <a className="st-link" href={how.link[1]} target="_blank" rel="noreferrer" dir="ltr">{how.link[0]}</a>}
      <div className="cp-line"><div className="so-copy"><code dir="ltr">{kept.redirect_uri}</code><button type="button" className="st-link" onClick={copy} aria-label={T('Copy the return address', 'نسخ عنوان العودة')}><GpmIcon name={copied ? 'check' : 'copy'} size={20} /></button></div></div>
    </section>
    <section className="st-block"><h3>{T('Then, here', 'ثم هنا')}</h3>
      {v.provider === 'microsoft' && Row('directory_id', T('Directory ID', 'معرّف الدليل'), 'Directory (tenant) ID')}
      {v.provider === 'oidc' && Row('issuer', T('Issuer', 'جهة الإصدار'), 'https://')}
      {Row('client_id', T('Client ID', 'معرّف العميل'))}
      {Row('client_secret', T('Client secret', 'سر العميل'), same ? T('Stored. Leave empty to keep it', 'محفوظ. اتركه فارغًا للإبقاء عليه') : '')}
      {Row('domains', T('Email domains', 'نطاقات البريد'), 'company.com')}
      <div className="cp-line"><button type="button" role="switch" aria-checked={v.enabled} className="st-switch" disabled={busy} onClick={() => put({ enabled: !v.enabled })}><span>{T('Offer it on the sign-in page', 'إظهاره في صفحة الدخول')}<small>{T('Passwords keep working', 'تبقى كلمات المرور صالحة')}</small></span><i /></button></div>
    </section>
    {said && <p className={`st-note ${said.ok ? 'ok' : 'bad'}`} role={said.ok ? 'status' : 'alert'}>{said.text}</p>}
    <div className="st-send"><button type="submit" className="cp-go" disabled={busy}>{busy ? T('Checking…', 'جارٍ الفحص…') : v.enabled ? T('Check and save', 'فحص وحفظ') : T('Save', 'حفظ')}</button></div>
    <p className="st-note">{T('Only people who already have an account here can sign in, found by their email address. Administrators keep using their password.', 'لا يدخل إلا من له حساب هنا، ويُعرف ببريده الإلكتروني. ويواصل المسؤولون استخدام كلمة المرور.')}</p>
  </form>;
}
