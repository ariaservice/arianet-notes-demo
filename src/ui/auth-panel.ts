import { baas } from '../notes'
import { h, icon, toast } from './dom'
import { errorMessage, faNumber, latinDigits, normalizeIranMobile } from './format'

type Method = 'email' | 'phone'

/**
 * The sign-in card: email and password (sign in or create an account) and, when the project has
 * SMS, a one-time code sent to an Iranian mobile number. A successful sign-in changes the session,
 * and main.ts switches to the notes.
 */
export function authPanel(): HTMLElement {
  const card = h('section', { class: 'card auth-card', 'aria-labelledby': 'auth-title' })
  let method: Method = 'email'
  let phoneAvailable = false

  const tabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'روش ورود' })
  const body = h('div', { class: 'auth-body' })

  function renderTabs(): void {
    tabs.replaceChildren()
    if (!phoneAvailable) {
      tabs.hidden = true
      return
    }
    tabs.hidden = false
    const items: [Method, string][] = [
      ['email', 'ایمیل و رمز'],
      ['phone', 'کد پیامکی']
    ]
    for (const [key, label] of items) {
      const selected = key === method
      tabs.appendChild(
        h(
          'button',
          {
            type: 'button',
            role: 'tab',
            class: 'tab',
            id: `tab-${key}`,
            'aria-selected': String(selected),
            'aria-controls': 'auth-panel',
            tabindex: selected ? 0 : -1,
            onclick: () => {
              method = key
              render()
            },
            onkeydown: (e: Event) => {
              const k = (e as KeyboardEvent).key
              if (k === 'ArrowLeft' || k === 'ArrowRight') {
                method = method === 'email' ? 'phone' : 'email'
                render()
                document.getElementById(`tab-${method}`)?.focus()
              }
            }
          },
          label
        )
      )
    }
  }

  function render(): void {
    renderTabs()
    body.replaceChildren(method === 'email' ? emailForm() : phoneForm())
    body.setAttribute('role', phoneAvailable ? 'tabpanel' : 'group')
    body.setAttribute('aria-labelledby', phoneAvailable ? `tab-${method}` : 'auth-title')
  }

  card.append(
    h('h2', { id: 'auth-title', class: 'card-title' }, 'ورود به یادداشت‌ها'),
    h('p', { class: 'muted' }, 'حساب ندارید؟ همین‌جا در چند ثانیه بسازید.'),
    tabs,
    h('div', { id: 'auth-panel' }, body)
  )
  render()

  // Show the SMS tab only when the project has phone sign-in on (plans with SMS).
  baas.auth
    .settings()
    .then((s) => {
      phoneAvailable = Boolean(s.external?.phone)
      render()
    })
    .catch(() => undefined)

  return card
}

function field(label: string, input: HTMLInputElement, hint?: string): HTMLElement {
  const hintId = hint ? `${input.id}-hint` : undefined
  if (hintId) {
    input.setAttribute('aria-describedby', hintId)
  }
  return h('div', { class: 'field' }, h('label', { for: input.id }, label), input, hint ? h('p', { class: 'hint', id: hintId }, hint) : null)
}

function busy(button: HTMLButtonElement, on: boolean, label: string): void {
  button.disabled = on
  button.setAttribute('aria-busy', String(on))
  button.textContent = on ? 'لطفاً صبر کنید…' : label
}

function formError(): HTMLElement {
  return h('p', { class: 'form-error', role: 'alert', hidden: true })
}

function showError(el: HTMLElement, message: string | null): void {
  el.hidden = !message
  el.textContent = message ?? ''
}

function emailForm(): HTMLElement {
  let signUp = false
  const email = h('input', { id: 'email', type: 'email', required: true, autocomplete: 'email', dir: 'ltr', inputmode: 'email', placeholder: 'you@example.com' })
  const password = h('input', { id: 'password', type: 'password', required: true, minlength: 6, autocomplete: 'current-password', dir: 'ltr' })
  const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, 'ورود')
  const switcher = h('button', { type: 'button', class: 'link-btn' }, 'حساب ندارم؛ ثبت‌نام')
  const error = formError()

  const sync = (): void => {
    submit.textContent = signUp ? 'ساخت حساب' : 'ورود'
    switcher.textContent = signUp ? 'حساب دارم؛ ورود' : 'حساب ندارم؛ ثبت‌نام'
    password.autocomplete = signUp ? 'new-password' : 'current-password'
    showError(error, null)
  }
  switcher.addEventListener('click', () => {
    signUp = !signUp
    sync()
  })

  const form = h(
    'form',
    { class: 'form', novalidate: true },
    field('ایمیل', email),
    field('رمز', password, 'دست‌کم ۶ نویسه.'),
    error,
    submit,
    h('p', { class: 'switch' }, switcher)
  )
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (!email.checkValidity()) {
      showError(error, 'یک ایمیل درست وارد کنید.')
      email.focus()
      return
    }
    if (password.value.length < 6) {
      showError(error, 'رمز دست‌کم ۶ نویسه است.')
      password.focus()
      return
    }
    const label = submit.textContent ?? ''
    busy(submit, true, label)
    showError(error, null)
    try {
      if (signUp) {
        const session = await baas.auth.signUp(email.value.trim(), password.value, location.origin + location.pathname)
        if (!session) {
          form.replaceChildren(
            h(
              'div',
              { class: 'notice', role: 'status' },
              icon('mail'),
              h('div', {}, h('strong', {}, 'ایمیلتان را ببینید'), h('p', {}, `لینک تأیید به ${email.value.trim()} فرستاده شد. با باز کردن آن، همین‌جا وارد می‌شوید.`))
            )
          )
          return
        }
        toast('حساب ساخته شد. خوش آمدید!')
      } else {
        await baas.auth.signInWithPassword(email.value.trim(), password.value)
      }
    } catch (err) {
      showError(error, errorMessage(err))
    } finally {
      if (submit.isConnected) {
        busy(submit, false, label)
      }
    }
  })
  return form
}

function phoneForm(): HTMLElement {
  const wrap = h('div', {})
  let phone = ''
  let timer: number | undefined

  function askNumber(): void {
    window.clearInterval(timer)
    const input = h('input', { id: 'phone', type: 'tel', required: true, autocomplete: 'tel', dir: 'ltr', inputmode: 'tel', placeholder: '09121234567', value: phone })
    const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, 'ارسال کد')
    const error = formError()
    const form = h('form', { class: 'form', novalidate: true }, field('شمارهٔ موبایل', input, 'مثل ۰۹۱۲۱۲۳۴۵۶۷؛ رقم فارسی هم پذیرفته می‌شود.'), error, submit)
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      const normalized = normalizeIranMobile(input.value)
      if (!normalized) {
        showError(error, 'شمارهٔ موبایل ایران را به شکل ۰۹… وارد کنید.')
        input.focus()
        return
      }
      busy(submit, true, 'ارسال کد')
      try {
        const sent = await baas.auth.sendSmsCode(normalized)
        phone = normalized
        askCode(sent.expires_in)
      } catch (err) {
        showError(error, errorMessage(err))
        busy(submit, false, 'ارسال کد')
      }
    })
    wrap.replaceChildren(form)
    input.focus()
  }

  function askCode(expiresIn: number): void {
    const input = h('input', { id: 'otp', type: 'text', required: true, autocomplete: 'one-time-code', dir: 'ltr', inputmode: 'numeric', maxlength: 10, class: 'otp-input' })
    const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, 'تأیید و ورود')
    const resend = h('button', { type: 'button', class: 'link-btn', disabled: true }, '')
    const change = h('button', { type: 'button', class: 'link-btn', onclick: askNumber }, 'تغییر شماره')
    const error = formError()
    const form = h(
      'form',
      { class: 'form', novalidate: true },
      h('p', { class: 'muted' }, 'کد پیامک‌شده به ', h('bdi', { dir: 'ltr' }, phone), ' را وارد کنید.'),
      field('کد تأیید', input),
      error,
      submit,
      h('p', { class: 'switch' }, resend, ' · ', change)
    )

    // One code per number per 60 seconds; the code itself is valid for expires_in seconds.
    let wait = Math.min(60, expiresIn)
    const tick = (): void => {
      resend.disabled = wait > 0
      resend.textContent = wait > 0 ? `ارسال دوباره تا ${faNumber(wait)} ثانیهٔ دیگر` : 'ارسال دوبارهٔ کد'
      wait -= 1
    }
    tick()
    window.clearInterval(timer)
    timer = window.setInterval(() => (wait >= 0 ? tick() : window.clearInterval(timer)), 1000)

    resend.addEventListener('click', async () => {
      try {
        const sent = await baas.auth.sendSmsCode(phone)
        toast('کد دوباره فرستاده شد.')
        askCode(sent.expires_in)
      } catch (err) {
        showError(error, errorMessage(err))
      }
    })
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      const code = latinDigits(input.value).replace(/\D/g, '')
      if (code.length < 4) {
        showError(error, 'کد را کامل وارد کنید.')
        input.focus()
        return
      }
      busy(submit, true, 'تأیید و ورود')
      try {
        await baas.auth.verifySmsCode(phone, code)
        window.clearInterval(timer)
      } catch (err) {
        showError(error, errorMessage(err))
        busy(submit, false, 'تأیید و ورود')
      }
    })
    wrap.replaceChildren(form)
    input.focus()
  }

  askNumber()
  return wrap
}
