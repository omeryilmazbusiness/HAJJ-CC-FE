/** Words of the forgotten password and of the sign-in with the company account: English, Arabic. */
import type { SsoProvider } from '../auth/apiClient';

type Text = readonly [string, string];
export const W = {
  forgotTitle: ['Forgot password', 'نسيت كلمة المرور'],
  forgotAbout: ['We send you a link to choose a new one.', 'نرسل إليك رابطًا لاختيار كلمة مرور جديدة.'],
  identifier: ['EMAIL OR PHONE NUMBER', 'البريد الإلكتروني أو رقم الهاتف'],
  identifierNeeded: ['Write your email address, or your phone number with the country code.', 'اكتب بريدك الإلكتروني، أو رقم هاتفك مع رمز الدولة.'],
  send: ['Send the link', 'إرسال الرابط'], sending: ['Sending…', 'جارٍ الإرسال…'],
  back: ['Back to sign-in', 'العودة إلى تسجيل الدخول'],
  sentTitle: ['Check your email', 'تحقق من بريدك'],
  sent: ['If this account exists and has an email address, the link is on its way. It works once, for 30 minutes.', 'إذا كان الحساب موجودًا وله بريد إلكتروني، فالرابط في الطريق إليه. يعمل مرة واحدة خلال 30 دقيقة.'],
  sentHelp: ['Nothing after a few minutes? Look in the spam folder, or ask your manager for a new password.', 'لم يصل شيء بعد دقائق؟ ابحث في البريد غير المرغوب فيه، أو اطلب كلمة مرور جديدة من مديرك.'],
  again: ['Use another address', 'استخدام عنوان آخر'],
  notHere: ['Links by email are not switched on yet. Ask your manager for a new password.', 'إرسال الروابط بالبريد غير مفعّل بعد. اطلب كلمة مرور جديدة من مديرك.'],
  tooMany: ['Too many attempts. Wait a minute and try again.', 'محاولات كثيرة. انتظر دقيقة ثم حاول مجددًا.'],
  failed: ['That did not work. Try again.', 'لم ينجح ذلك. حاول مجددًا.'],

  resetTitle: ['Choose a new password', 'اختر كلمة مرور جديدة'],
  resetAbout: ['Every device will be signed out.', 'سيتم تسجيل الخروج من جميع الأجهزة.'],
  save: ['Save the new password', 'حفظ كلمة المرور الجديدة'], saving: ['Saving…', 'جارٍ الحفظ…'],
  doneTitle: ['Your password is changed', 'تم تغيير كلمة المرور'],
  done: ['Sign in with the new password, here or in the mobile app.', 'سجّل الدخول بكلمة المرور الجديدة، هنا أو في تطبيق الجوال.'],
  toSignIn: ['Go to sign-in', 'الانتقال إلى تسجيل الدخول'],
  deadTitle: ['This link no longer works', 'لم يعد هذا الرابط صالحًا'],
  dead: ['A link works once, for 30 minutes, and only the newest one counts.', 'يعمل الرابط مرة واحدة خلال 30 دقيقة، ولا يصلح إلا الأحدث.'],
  newLink: ['Send me a new link', 'أرسل لي رابطًا جديدًا'],
  personal: ['Choose a password without your email address or phone number in it, and not a common one.', 'اختر كلمة مرور غير شائعة ولا تحتوي على بريدك أو رقم هاتفك.'],
} satisfies Record<string, Text>;

export const SSO_BUTTON: Record<SsoProvider, Text> = {
  microsoft: ['Continue with Microsoft', 'المتابعة باستخدام Microsoft'], google: ['Continue with Google', 'المتابعة باستخدام Google'], oidc: ['Continue with your company account', 'المتابعة بحساب الشركة'],
};
const SSO_FAULTS: Record<string, Text> = {
  sso_cancelled: ['The company sign-in was cancelled.', 'تم إلغاء الدخول بحساب الشركة.'],
  sso_account_unknown: ['This company account has no access here. Ask your manager to add you with this email address.', 'ليس لحساب الشركة هذا صلاحية هنا. اطلب من مديرك إضافتك بهذا البريد.'],
  sso_admin_refused: ['Administrators sign in with their password.', 'يسجّل المسؤولون الدخول بكلمة المرور.'],
  sso_disabled: ['Your company does not use this way of signing in any more.', 'لم تعد شركتك تستخدم طريقة الدخول هذه.'],
  profile_not_authorized: ['Only the GPM can open this command center. Use the mobile app.', 'مركز القيادة هذا متاح لمدير المشروع العام فقط. استخدم تطبيق الجوال.'],
};
const SSO_FAILED: Text = ['The company sign-in was not completed. Try again.', 'لم يكتمل الدخول بحساب الشركة. حاول مجددًا.'];
export const ssoFault = (code: string): Text => SSO_FAULTS[code] ?? SSO_FAILED;
