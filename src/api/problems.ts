/** Why the backend refused something, in the words of the person using the screen. */
import { AuthApiError } from '../auth/types';

/** English, Arabic */
type Text = readonly [string, string];
/** Raised here, before anything is sent. */
export class Refusal extends Error { constructor(readonly text: Text) { super(text[0]); } }

const SAID: Record<string, Text> = {
  sso_invalid: ['Some of these values are not right yet.', 'بعض هذه القيم غير صحيحة بعد.'],
  sso_provider_unreachable: ['No provider answers for these details. Check the directory ID or the address.', 'لا يوجد مزوّد يستجيب لهذه البيانات. تحقق من معرّف الدليل أو العنوان.'],
  sso_client_refused: ['The provider refused the client ID or the client secret. Copy both again.', 'رفض المزوّد معرّف العميل أو السر. انسخهما مجددًا.'],
  sso_unavailable: ['Company sign-in is not switched on on this server yet.', 'الدخول بحساب الشركة غير مفعّل على هذا الخادم بعد.'],
  region_name_taken: ['This sector already has a region with this name.', 'توجد منطقة بهذا الاسم في هذا القطاع.'],
  region_code_taken: ['This sector already has this country.', 'هذه الدولة موجودة في هذا القطاع.'],
  region_invalid: ['The backend did not accept these values. Check the name and the country code.', 'لم تُقبل هذه القيم. تحقق من الاسم ورمز الدولة.'],
  camp_name_taken: ['This region already has a camp with this number.', 'يوجد مخيم بهذا الرقم في هذه المنطقة.'],
  // 7/56 and 75/6 would get the same sticker code.
  camp_number_taken: ['Another camp of this region has the same digits, so their QR codes would be the same.', 'يوجد مخيم آخر في هذه المنطقة بالأرقام نفسها، فيتطابق رمزا QR.'],
  camp_invalid: ['The backend did not accept this camp number. It may have up to five digits.', 'لم يُقبل رقم المخيم. الحد الأقصى خمسة أرقام.'],
  camp_place_invalid: ['The backend did not accept this place. Check the corners and the gate.', 'لم يُقبل هذا الموقع. تحقق من الزوايا والبوابة.'],
  camp_place_taken: ['Another camp already lies there.', 'يوجد مخيم آخر في هذا الموقع.'],
  tent_outside_camp: ['Some tents would stand outside the boundary of the camp.', 'ستقع بعض الخيام خارج حدود المخيم.'],
  tents_overlap: ['Some tents would stand on one another.', 'ستتداخل بعض الخيام مع بعضها.'],
  tent_name_taken: ['This camp already has a tent with this number.', 'توجد خيمة بهذا الرقم في هذا المخيم.'],
  tent_invalid: ['The backend did not accept these values. Check the number and the pilgrims.', 'لم تُقبل هذه القيم. تحقق من الرقم وعدد الحجاج.'],
  // The form checks everything else, so what is left is a number that another person has used meanwhile.
  tent_import_invalid: ['None of these tents was added, because some of the numbers are already taken in this camp.', 'لم تُضف أي خيمة، لأن بعض هذه الأرقام مستخدم في هذا المخيم.'],
  tent_items_invalid: ['The backend did not accept this list. A number may go up to 10,000,000.', 'لم تُقبل هذه القائمة. الحد الأقصى للعدد 10,000,000.'],
  contractor_inactive: ['One of these contractors is set to inactive. Choose another one, or set it to active first.', 'أحد هؤلاء المقاولين غير نشط. اختر مقاولًا آخر أو فعّله أولًا.'],
  camp_not_found: ['This camp no longer exists.', 'لم يعد هذا المخيم موجودًا.'],
  contractor_name_taken: ['There is already a contractor with this name.', 'يوجد مقاول بهذا الاسم.'],
  contractor_invalid: ['The backend did not accept this company name.', 'لم يُقبل اسم الشركة.'],
  contractor_profile_invalid: ['The backend did not accept these values. Check the email address and the length of the texts.', 'لم تُقبل هذه القيم. تحقق من البريد الإلكتروني وطول النصوص.'],
  user_identifier_taken: ['Somebody already has this phone number or email address.', 'رقم الهاتف أو البريد الإلكتروني مستخدم لشخص آخر.'],
  user_invalid: ['The backend did not accept these values. Check the name, the phone number and the email address.', 'لم تُقبل هذه القيم. تحقق من الاسم ورقم الهاتف والبريد الإلكتروني.'],
  assignment_invalid: ['This role cannot be given at this place.', 'لا يمكن إسناد هذا الدور في هذا المكان.'],
  role_not_junior: ['You can only give roles below your own.', 'يمكنك إسناد الأدوار الأدنى من دورك فقط.'],
  task_invalid: ['The backend did not accept these values. Check the length of the task and its details.', 'لم تُقبل هذه القيم. تحقق من طول المهمة وتفاصيلها.'],
  task_note_invalid: ['Write between 1 and 1,000 characters.', 'اكتب ما بين حرف واحد و1000 حرف.'],
  task_closed: ['This task is already finished or cancelled.', 'هذه المهمة منتهية أو ملغاة.'],
  task_not_found: ['This task no longer exists.', 'لم تعد هذه المهمة موجودة.'],
  assignee_not_found: ['This person no longer has an account.', 'لم يعد لهذا الشخص حساب.'],
  user_not_found: ['This person no longer has an account.', 'لم يعد لهذا الشخص حساب.'],
  contractor_contract_duplicate: ['There is already an agreement with this number.', 'توجد اتفاقية بهذا الرقم.'],
  contractor_contract_invalid: ['The backend did not accept these values. Check the dates and the value.', 'لم تُقبل هذه القيم. تحقق من التاريخين والقيمة.'],
  contractor_contract_not_found: ['This agreement no longer exists.', 'لم تعد هذه الاتفاقية موجودة.'],
  contractor_document_invalid: ['The backend did not accept this document.', 'لم يُقبل هذا المستند.'],
  media_object_missing: ['The file did not arrive. Try again.', 'لم يصل الملف. حاول مرة أخرى.'],
  photo_invalid: ['This picture cannot be used. Try a JPG or PNG of at least 64 pixels on each side.', 'لا يمكن استخدام هذه الصورة. جرّب JPG أو PNG لا يقل كل جانب فيها عن ٦٤ بكسل.'],
  logo_invalid: ['This logo cannot be used. Try a JPG or PNG of at least 64 pixels, with more than one colour.', 'لا يمكن استخدام هذا الشعار. جرّب JPG أو PNG لا يقل عن ٦٤ بكسل وفيه أكثر من لون.'],
  body_too_large: ['This file is too large.', 'حجم هذا الملف كبير جدًا.'],
  media_store_disabled: ['The storage for files is not set up.', 'لم يتم إعداد تخزين الملفات.'],
  announcement_invalid: ['The backend did not accept this announcement. Check the length of the text and the last day.', 'لم يُقبل هذا الإعلان. تحقق من طول النص واليوم الأخير.'],
  announcement_state_conflict: ['Somebody has published or taken down this announcement meanwhile.', 'قام شخص آخر بنشر هذا الإعلان أو إزالته في هذه الأثناء.'],
  announcement_not_found: ['This announcement no longer exists.', 'لم يعد هذا الإعلان موجودًا.'],
  announcement_scope_forbidden: ['Your account may not publish here.', 'لا يملك حسابك صلاحية النشر هنا.'],
  contractor_not_found: ['This contractor no longer exists.', 'لم يعد هذا المقاول موجودًا.'],
  tent_not_found: ['This tent no longer exists.', 'لم تعد هذه الخيمة موجودة.'],
  site_asset_exists: ['Somebody else is creating codes in the same tent. Try again.', 'يقوم شخص آخر بإنشاء رموز في الخيمة نفسها. حاول مرة أخرى.'],
  qms_ready_issue_not_found: ['This issue is no longer in the system.', 'لم تعد هذه المشكلة موجودة في النظام.'],
  qms_ready_issue_name_taken: ['This name is already in the list.', 'هذا الاسم موجود في القائمة.'],
  qms_ready_issue_invalid: ['The backend did not accept these values. A name may have up to 40 letters.', 'لم تُقبل هذه القيم. الحد الأقصى للاسم 40 حرفًا.'],
  qms_issue_transition_invalid: ['Somebody else was faster. The issue is shown as it is now.', 'سبقك شخص آخر. تُعرض المشكلة بحالتها الحالية.'],
  qms_step_not_allowed: ['Your account may not decide on this issue.', 'لا يملك حسابك صلاحية البت في هذه المشكلة.'],
  qms_issue_not_found: ['This issue is no longer in the system.', 'لم تعد هذه المشكلة موجودة في النظام.'],
  region_in_use: ['This region still has camps, people, tasks or issues, so it cannot be deleted.', 'ما زالت في هذه المنطقة مخيمات أو أشخاص أو مهام أو مشكلات، لذلك لا يمكن حذفها.'],
  camp_in_use: ['This camp still has tents, people, tasks or issues, so it cannot be deleted.', 'ما زالت في هذا المخيم خيام أو أشخاص أو مهام أو مشكلات، لذلك لا يمكن حذفه.'],
  tent_in_use: ['This tent still has people, tasks or issues, so it cannot be deleted.', 'ما زال في هذه الخيمة أشخاص أو مهام أو مشكلات، لذلك لا يمكن حذفها.'],
  contractor_in_use: ['This contractor still works in tents, so it cannot be deleted. You can set it to inactive.', 'ما زال هذا المقاول يعمل في خيام، لذلك لا يمكن حذفه. يمكنك جعله غير نشط.'],
  cannot_manage_self: ['You cannot do this to your own account.', 'لا يمكنك فعل ذلك بحسابك.'],
  last_admin: ['The company needs at least one administrator.', 'تحتاج الشركة إلى مسؤول واحد على الأقل.'],
  season_closed: ['The season is closed.', 'الموسم مغلق.'],
  region_not_found: ['This region no longer exists.', 'لم تعد هذه المنطقة موجودة.'],
  permission_denied: ['Your account may not do this.', 'لا يملك حسابك صلاحية لذلك.'],
  out_of_scope: ['Your account may not do this here.', 'لا يملك حسابك صلاحية لذلك هنا.'],
  rate_limited: ['Too many requests. Wait a minute and try again.', 'طلبات كثيرة. انتظر دقيقة ثم حاول مرة أخرى.'],
  network_error: ['No connection to the server. Try again.', 'لا يوجد اتصال بالخادم. حاول مرة أخرى.'],
  // The request may have arrived: a second try then says that the record exists.
  timeout: ['The server did not answer in time. Try again.', 'لم يرد الخادم في الوقت المحدد. حاول مرة أخرى.'],
  invalid_token: ['Your session has ended. Sign in again.', 'انتهت جلستك. سجّل الدخول مرة أخرى.'],
};
SAID.task_transition_invalid = SAID.task_closed;
SAID.tent_code_taken = SAID.tent_name_taken;
SAID.invalid_refresh_token = SAID.token_stale = SAID.invalid_token;

/** For removing: what is no longer there is as good as removed, by somebody else or by a first try whose answer got lost. */
export const unlessGone = (removed: Promise<void>) => removed.catch((e: unknown) => { if (!(e instanceof AuthApiError && e.serverCode?.endsWith('_not_found'))) throw e; });

/** `failed` is what it says when the reason is not known. */
export function explain(e: unknown, failed: Text = ['It was not saved. Try again.', 'لم يتم الحفظ. حاول مرة أخرى.']): Text {
  if (e instanceof Refusal) return e.text;
  // Where the backend says which camp or which tents are in the way, so does the screen.
  const at = e instanceof AuthApiError ? e.fields : undefined;
  if (at?.camp && e instanceof AuthApiError && e.serverCode === 'camp_place_taken') return [`Camp ${at.camp} already lies there.`, `يوجد مخيم ${at.camp} في هذا الموقع.`];
  if (at?.tents && e instanceof AuthApiError) { const [en, ar] = SAID[e.serverCode ?? ''] ?? failed; return [`${en} Tents: ${at.tents}`, `${ar} الخيام: ${at.tents}`]; }
  const known = e instanceof AuthApiError ? SAID[e.serverCode ?? ''] ?? SAID[e.code] : undefined;
  return known ?? failed;
}
