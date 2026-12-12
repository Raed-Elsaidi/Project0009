export function getArabicError(error, fallback = 'تعذرت إتمام العملية. يرجى المحاولة مرة أخرى.') {
  const code = String(error?.code || '');
  const message = String(error?.message || '').toLowerCase();

  if (code === '23505') return 'هذه البيانات مسجلة مسبقًا.';
  if (code === '23503') return 'لا يمكن تنفيذ العملية لوجود بيانات مرتبطة بهذا السجل.';
  if (code === '23502') return 'يرجى استكمال جميع البيانات المطلوبة.';
  if (code === '42501' || code === 'PGRST301') return 'ليس لديك صلاحية لتنفيذ هذه العملية.';
  if (code === 'PGRST116') return 'البيانات المطلوبة غير موجودة أو لم تعد متاحة.';

  if (message.includes('network') || message.includes('fetch')) {
    return 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مجددًا.';
  }

  if (message.includes('jwt') || message.includes('token') || message.includes('unauthorized')) {
    return 'انتهت جلسة الدخول. يرجى تسجيل الدخول مرة أخرى.';
  }

  if (message.includes('permission') || message.includes('row-level security')) {
    return 'ليس لديك صلاحية للوصول إلى هذه البيانات.';
  }

  if (message.includes('duplicate')) return 'هذه البيانات موجودة مسبقًا.';
  if (message.includes('not found')) return 'البيانات المطلوبة غير موجودة.';
  if (message.includes('schema cache') || message.includes('could not find')) {
    return 'تعذر الوصول إلى بعض البيانات بسبب مشكلة في إعدادات النظام. يرجى إبلاغ مسؤول النظام.';
  }

  return fallback;
}
