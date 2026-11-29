import { BaasError } from '../lib/arianet'

const numberFormat = new Intl.NumberFormat('fa-IR')
// fa-IR formats dates in the Persian (Jalali) calendar.
const dateFormat = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' })
const relativeFormat = new Intl.RelativeTimeFormat('fa-IR', { numeric: 'auto' })

export const faNumber = (n: number): string => numberFormat.format(n)

export function faDate(iso: string): string {
  return dateFormat.format(new Date(iso))
}

/** «۵ دقیقه پیش» for recent times, the full date otherwise. */
export function faRelative(iso: string): string {
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000)
  const abs = Math.abs(seconds)
  if (abs < 45) {
    return 'همین حالا'
  }
  if (abs < 3600) {
    return relativeFormat.format(Math.round(seconds / 60), 'minute')
  }
  if (abs < 86400) {
    return relativeFormat.format(Math.round(seconds / 3600), 'hour')
  }
  return faDate(iso)
}

const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: 'ایمیل یا رمز درست نیست.',
  email_not_confirmed: 'ایمیل هنوز تأیید نشده است. لینک ایمیل تأیید را باز کنید.',
  user_already_exists: 'با این ایمیل قبلاً حساب ساخته شده است؛ وارد شوید.',
  weak_password: 'رمز ضعیف است. رمز طولانی‌تری انتخاب کنید.',
  signup_disabled: 'ثبت‌نام در این برنامه بسته است.',
  over_email_send_rate_limit: 'کمی صبر کنید و دوباره امتحان کنید.',
  over_request_rate_limit: 'درخواست‌ها زیاد بود. کمی بعد دوباره امتحان کنید.',
  anonymous_provider_disabled: 'ورود مهمان برای این Project روشن نیست.',
  email_provider_disabled: 'ورود با ایمیل برای این Project روشن نیست.',
  validation_failed: 'اطلاعات واردشده درست نیست.',
  network_error: 'اتصال برقرار نشد. اینترنت را بررسی کنید.',
  sign_in_required: 'برای این کار وارد شوید.',
  text_too_long: 'متن یادداشت بیش از حد طولانی است.'
}

/** A Persian message for any error the app shows. */
export function errorMessage(err: unknown): string {
  if (err instanceof BaasError) {
    if (AUTH_MESSAGES[err.code]) {
      return AUTH_MESSAGES[err.code] as string
    }
    if (err.status === 413) {
      return 'حجم فایل بیش از حد مجاز است (حداکثر ۵ مگابایت).'
    }
    if (err.status === 415) {
      return 'این نوع فایل پذیرفته نمی‌شود؛ PNG، JPEG، WebP یا GIF بفرستید.'
    }
    if (err.status === 401 || err.status === 403) {
      return 'اجازهٔ این کار را ندارید. دوباره وارد شوید.'
    }
    if (err.status === 404) {
      return 'پیدا نشد. شاید Migrationهای Project هنوز اعمال نشده‌اند.'
    }
    return `خطا: ${err.message}`
  }
  return 'خطای غیرمنتظره‌ای رخ داد.'
}
