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

/** Persian and Arabic digits to Latin ones (for phone numbers and codes typed on a Persian keyboard). */
export function latinDigits(text: string): string {
  return text
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
}

/** An Iranian mobile number (09…, 9…, +989…, 00989…) as typed, or null when it is not one. */
export function normalizeIranMobile(input: string): string | null {
  const digits = latinDigits(input).replace(/[\s\-()]/g, '')
  const match = /^(?:\+98|0098|98|0)?(9\d{9})$/.exec(digits)
  return match ? `0${match[1]}` : null
}

const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: 'ایمیل یا رمز درست نیست.',
  email_not_confirmed: 'ایمیل هنوز تأیید نشده است. لینک ایمیل تأیید را باز کنید.',
  user_already_exists: 'با این ایمیل قبلاً حساب ساخته شده است؛ وارد شوید.',
  weak_password: 'رمز ضعیف است. رمز طولانی‌تری انتخاب کنید.',
  signup_disabled: 'ثبت‌نام در این برنامه بسته است.',
  otp_expired: 'کد نادرست است یا مهلتش تمام شده است.',
  over_sms_send_rate_limit: 'کمی صبر کنید و دوباره کد بخواهید.',
  over_email_send_rate_limit: 'کمی صبر کنید و دوباره امتحان کنید.',
  over_request_rate_limit: 'درخواست‌ها زیاد بود. کمی بعد دوباره امتحان کنید.',
  phone_provider_disabled: 'ورود با پیامک برای این Project روشن نیست.',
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
