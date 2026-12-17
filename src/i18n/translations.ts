export type Locale = 'en' | 'ar';

export interface Translations {
  pageTitle: string;
  dashboardTitle: string;
  brandPanelAria: string;
  authPanelAria: string;
  languageGroupAria: string;
  brandMark: string;
  eyebrow: string;
  brandTitle: string;
  tagline: string;
  description: string;
  metrics: {
    sectorsValue: string;
    sectorsLabel: string;
    telemetryValue: string;
    telemetryLabel: string;
    coverageValue: string;
    coverageLabel: string;
  };
  footer: string;
  signInTitle: string;
  signInSubtitle: string;
  identifierLabel: string;
  identifierPlaceholder: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  showPasswordAria: string;
  hidePasswordAria: string;
  keepSignedIn: string;
  forgotPassword: string;
  signInButton: string;
  signingInButton: string;
  dividerOr: string;
  ssoButton: string;
  helpText: string;
  errors: {
    missingCredentials: string;
    invalidCredentials: string;
    profileNotAuthorized: string;
    tenantMismatch: string;
    rateLimited: (seconds?: number) => string;
    networkError: string;
    timeout: string;
    unknownError: string;
    ssoUnavailable: string;
    forgotPasswordInfo: string;
    passwordMismatch: string;
    passwordTooWeak: string;
    currentPasswordIncorrect: string;
  };
  passwordChange: {
    title: string;
    subtitle: string;
    currentLabel: string;
    newLabel: string;
    confirmLabel: string;
    requirements: string;
    submitButton: string;
    submittingButton: string;
    cancelButton: string;
  };
  dashboard: {
    profileBadge: string;
    accountLabel: string;
    signOut: string;
    signOutAll: string;
    signingOut: string;
    emptyTitle: string;
    emptySubtitle: string;
    sessionChecking: string;
  };
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  en: {
    pageTitle: 'HAJJ 360 — EMAAR Command Center',
    dashboardTitle: 'EMAAR — GPM Dashboard',
    brandPanelAria: 'HAJJ 360 Command Overview',
    authPanelAria: 'Sign in',
    languageGroupAria: 'Language',
    brandMark: 'HAJJ 360',
    eyebrow: 'COMMAND & OPERATIONAL GOVERNANCE',
    brandTitle: 'EMAAR',
    tagline: 'One standard of command across Arafat and Mina.',
    description:
      'Camps, tents, readiness, compliance and field coordination — held to a single measure and seen as it happens, so every decision is made with certainty.',
    metrics: {
      sectorsValue: '2',
      sectorsLabel: 'Sectors',
      telemetryValue: '24/7',
      telemetryLabel: 'Live telemetry',
      coverageValue: '100%',
      coverageLabel: 'Camp coverage',
    },
    footer: 'Peken & Fonten · Hajj Management',
    signInTitle: 'Sign in',
    signInSubtitle:
      'Welcome back. Enter your credentials to open the command center.',
    identifierLabel: 'EMAIL OR STAFF ID',
    identifierPlaceholder: 'name@company.com',
    passwordLabel: 'PASSWORD',
    passwordPlaceholder: '••••••••',
    showPasswordAria: 'Show password',
    hidePasswordAria: 'Hide password',
    keepSignedIn: 'Keep me signed in',
    forgotPassword: 'Forgot password?',
    signInButton: 'Sign in',
    signingInButton: 'Signing in…',
    dividerOr: 'or',
    ssoButton: 'Continue with company SSO',
    helpText: 'Need access? Contact your Sector GM or the GPM Office.',
    errors: {
      missingCredentials:
        'Please enter both your Email or Staff ID and password.',
      invalidCredentials:
        'Invalid credentials or account temporarily locked. Please check your details and try again.',
      profileNotAuthorized:
        'Access denied. Only the GPM profile is authorized for this EMAAR command center.',
      tenantMismatch:
        'Access denied. This account does not belong to the EMAAR workspace.',
      rateLimited: (seconds?: number) =>
        seconds
          ? `Too many sign-in attempts. Please wait ${seconds}s before trying again.`
          : 'Too many sign-in attempts. Please wait a moment and try again.',
      networkError:
        'Unable to reach the authentication server. Verify that the backend API is running.',
      timeout:
        'The authentication server did not respond in time. Please try again.',
      unknownError: 'Authentication failed. Please try again.',
      ssoUnavailable:
        'Company SSO is not configured for this environment. Please sign in with your EMAAR GPM credentials.',
      forgotPasswordInfo:
        'Password recovery is managed through the GPM Office.',
      passwordMismatch: 'New password and confirmation do not match.',
      passwordTooWeak:
        'Password must be at least 12 characters and include uppercase, lowercase, number, and symbol.',
      currentPasswordIncorrect: 'Current password is incorrect.',
    },
    passwordChange: {
      title: 'Update your password',
      subtitle:
        'Your account requires a new permanent password before entering the EMAAR GPM workspace.',
      currentLabel: 'CURRENT PASSWORD',
      newLabel: 'NEW PASSWORD',
      confirmLabel: 'CONFIRM NEW PASSWORD',
      requirements:
        'Minimum 12 characters with uppercase, lowercase, number, and symbol.',
      submitButton: 'Update password & continue',
      submittingButton: 'Updating…',
      cancelButton: 'Sign out',
    },
    dashboard: {
      profileBadge: 'GPM',
      accountLabel: 'EMAAR',
      signOut: 'Sign out',
      signOutAll: 'Sign out all devices',
      signingOut: 'Signing out…',
      emptyTitle: 'EMAAR Command Center',
      emptySubtitle: 'GPM workspace is active. No modules have been added yet.',
      sessionChecking: 'Verifying secure session…',
    },
  },
  ar: {
    pageTitle: 'حج 360 — مركز قيادة إعمار',
    dashboardTitle: 'إعمار — لوحة تحكم GPM',
    brandPanelAria: 'نظرة عامة على قيادة حج 360',
    authPanelAria: 'تسجيل الدخول',
    languageGroupAria: 'اللغة',
    brandMark: 'حج 360',
    eyebrow: 'القيادة والحوكمة التشغيلية',
    brandTitle: 'إعمار',
    tagline: 'معيار واحد للقيادة عبر عرفات ومنى.',
    description:
      'المخيمات، الخيام، الجاهزية، الامتثال والتنسيق الميداني — تُقاس بمعيار واحد وتُراقب لحظياً، ليُتخذ كل قرار بيقين تام.',
    metrics: {
      sectorsValue: '2',
      sectorsLabel: 'القطاعات',
      telemetryValue: '24/7',
      telemetryLabel: 'قياس حي مباشر',
      coverageValue: '100%',
      coverageLabel: 'تغطية المخيمات',
    },
    footer: 'بيكن وفونتن · إدارة الحج',
    signInTitle: 'تسجيل الدخول',
    signInSubtitle:
      'مرحباً بعودتك. أدخل بيانات الاعتماد لفتح مركز القيادة.',
    identifierLabel: 'البريد الإلكتروني أو الرقم الوظيفي',
    identifierPlaceholder: 'name@company.com',
    passwordLabel: 'كلمة المرور',
    passwordPlaceholder: '••••••••',
    showPasswordAria: 'إظهار كلمة المرور',
    hidePasswordAria: 'إخفاء كلمة المرور',
    keepSignedIn: 'إبقائي مسجلاً للدخول',
    forgotPassword: 'نسيت كلمة المرور؟',
    signInButton: 'تسجيل الدخول',
    signingInButton: 'جارٍ تسجيل الدخول…',
    dividerOr: 'أو',
    ssoButton: 'المتابعة عبر الدخول الموحّد للشركة (SSO)',
    helpText:
      'تحتاج إلى صلاحية؟ تواصل مع مدير القطاع أو مكتب إدارة المشاريع (GPM).',
    errors: {
      missingCredentials:
        'يرجى إدخال البريد الإلكتروني أو الرقم الوظيفي وكلمة المرور.',
      invalidCredentials:
        'بيانات الدخول غير صحيحة أو أن الحساب مقفل مؤقتاً. يرجى التحقق والمحاولة مجدداً.',
      profileNotAuthorized:
        'تم رفض الوصول. ملف GPM فقط مخوّل للدخول إلى مركز قيادة إعمار.',
      tenantMismatch: 'تم رفض الوصول. هذا الحساب لا يتبع لمساحة عمل إعمار.',
      rateLimited: (seconds?: number) =>
        seconds
          ? `محاولات تسجيل دخول كثيرة جداً. يرجى الانتظار ${seconds} ثانية قبل المحاولة مجدداً.`
          : 'محاولات تسجيل دخول كثيرة جداً. يرجى الانتظار قليلاً ثم المحاولة مجدداً.',
      networkError:
        'تعذّر الاتصال بخادم المصادقة. تأكد من تشغيل واجهة الخادم الخلفي.',
      timeout: 'انتهت مهلة الاتصال بخادم المصادقة. يرجى المحاولة مرة أخرى.',
      unknownError: 'فشلت عملية المصادقة. يرجى المحاولة مجدداً.',
      ssoUnavailable:
        'الدخول الموحّد (SSO) غير مفعّل في هذه البيئة. يرجى تسجيل الدخول ببيانات حساب GPM لإعمار.',
      forgotPasswordInfo:
        'تتم معالجة طلبات استعادة كلمة المرور عبر مكتب إدارة المشاريع (GPM).',
      passwordMismatch: 'كلمة المرور الجديدة وتأكيدها غير متطابقين.',
      passwordTooWeak:
        'يجب أن تتكون كلمة المرور من 12 حرفاً على الأقل وتشمل حرفاً كبيراً وصغيراً ورقماً ورمزاً.',
      currentPasswordIncorrect: 'كلمة المرور الحالية غير صحيحة.',
    },
    passwordChange: {
      title: 'تحديث كلمة المرور',
      subtitle:
        'يتطلب حسابك تعيين كلمة مرور دائمة جديدة قبل الدخول إلى مساحة عمل GPM لإعمار.',
      currentLabel: 'كلمة المرور الحالية',
      newLabel: 'كلمة المرور الجديدة',
      confirmLabel: 'تأكيد كلمة المرور الجديدة',
      requirements:
        '12 حرفاً على الأقل مع حرف كبير، حرف صغير، رقم، ورمز خاص.',
      submitButton: 'تحديث كلمة المرور والمتابعة',
      submittingButton: 'جارٍ التحديث…',
      cancelButton: 'تسجيل الخروج',
    },
    dashboard: {
      profileBadge: 'GPM',
      accountLabel: 'إعمار',
      signOut: 'تسجيل الخروج',
      signOutAll: 'تسجيل الخروج من جميع الأجهزة',
      signingOut: 'جارٍ تسجيل الخروج…',
      emptyTitle: 'مركز قيادة إعمار',
      emptySubtitle: 'مساحة عمل GPM نشطة. لم تتم إضافة أي وحدات بعد.',
      sessionChecking: 'جارٍ التحقق من الجلسة الآمنة…',
    },
  },
};
