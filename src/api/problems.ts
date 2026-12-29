/** Why the backend refused something, in the words of the person using the screen. */
import { AuthApiError } from '../auth/types';

/** English, Arabic */
type Text = readonly [string, string];
/** Raised here, before anything is sent. */
export class Refusal extends Error { constructor(readonly text: Text) { super(text[0]); } }

const SAID: Record<string, Text> = {
  region_name_taken: ['This sector already has a region with this name.', 'توجد منطقة بهذا الاسم في هذا القطاع.'],
  region_code_taken: ['This sector already has this country.', 'هذه الدولة موجودة في هذا القطاع.'],
  region_invalid: ['The backend did not accept these values. Check the name and the country code.', 'لم تُقبل هذه القيم. تحقق من الاسم ورمز الدولة.'],
  permission_denied: ['Your account may not do this.', 'لا يملك حسابك صلاحية لذلك.'],
  out_of_scope: ['Your account may not do this here.', 'لا يملك حسابك صلاحية لذلك هنا.'],
  rate_limited: ['Too many requests. Wait a minute and try again.', 'طلبات كثيرة. انتظر دقيقة ثم حاول مرة أخرى.'],
  network_error: ['No connection to the server. Try again.', 'لا يوجد اتصال بالخادم. حاول مرة أخرى.'],
  // The request may have arrived: a second try then says that the record exists.
  timeout: ['The server did not answer in time. Try again.', 'لم يرد الخادم في الوقت المحدد. حاول مرة أخرى.'],
  invalid_token: ['Your session has ended. Sign in again.', 'انتهت جلستك. سجّل الدخول مرة أخرى.'],
};
SAID.invalid_refresh_token = SAID.token_stale = SAID.invalid_token;

export function explain(e: unknown): Text {
  if (e instanceof Refusal) return e.text;
  const known = e instanceof AuthApiError ? SAID[e.serverCode ?? ''] ?? SAID[e.code] : undefined;
  return known ?? ['It was not saved. Try again.', 'لم يتم الحفظ. حاول مرة أخرى.'];
}
