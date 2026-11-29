import { baas } from '../notes'
import { h, icon, toast } from './dom'
import { errorMessage } from './format'

/** The sign-in methods the project has on, as GET /auth/v1/settings reports them. */
interface Methods {
  email: boolean
  guest: boolean
}

/**
 * The sign-in card. It shows what the project has turned on (GET /auth/v1/settings): email and
 * password (sign in or create an account) and, when anonymous sign-ins are on
 * (`anonymous_enabled` in arianet/config.toml), a guest button that makes a temporary account
 * without sending any email or message. A successful sign-in changes the session, and main.ts
 * switches to the notes.
 */
export function authPanel(): HTMLElement {
  const card = h('section', { class: 'card auth-card', 'aria-labelledby': 'auth-title' })
  const body = h('div', { class: 'auth-body', role: 'group', 'aria-labelledby': 'auth-title', 'aria-busy': 'true' }, h('p', { class: 'muted' }, 'در حال آماده‌سازی…'))

  card.append(h('h2', { id: 'auth-title', class: 'card-title' }, 'ورود به یادداشت‌ها'), body)

  const render = (methods: Methods): void => {
    body.removeAttribute('aria-busy')
    const parts: HTMLElement[] = []
    if (methods.guest) {
      parts.push(guestForm())
    }
    if (methods.guest && methods.email) {
      parts.push(h('p', { class: 'divider', role: 'separator' }, h('span', {}, 'یا')))
    }
    if (methods.email) {
      parts.push(h('p', { class: 'muted' }, 'حساب ندارید؟ همین‌جا در چند ثانیه بسازید.'), emailForm())
    }
    if (parts.length === 0) {
      parts.push(h('p', { class: 'muted' }, 'هیچ روش ورودی برای این Project روشن نیست. در arianet/config.toml یکی را روشن کنید.'))
    }
    body.replaceChildren(...parts)
  }

  baas.auth
    .settings()
    .then((s) => render({ email: s.external?.email !== false, guest: s.external?.anonymous_users === true }))
    // Without the settings, offer email and password, which every project has by default.
    .catch(() => render({ email: true, guest: false }))

  return card
}

/** One click: POST /auth/v1/signup with no credentials makes an anonymous user and signs it in. */
function guestForm(): HTMLElement {
  const submit = h('button', { type: 'button', class: 'btn btn-primary btn-block' }, 'ورود به‌عنوان مهمان')
  const error = formError()
  submit.addEventListener('click', async () => {
    busy(submit, true, 'ورود به‌عنوان مهمان')
    showError(error, null)
    try {
      await baas.auth.signInAnonymously()
      toast('با یک حساب مهمان وارد شدید.')
    } catch (err) {
      showError(error, errorMessage(err))
      busy(submit, false, 'ورود به‌عنوان مهمان')
    }
  })
  return h(
    'div',
    { class: 'form' },
    h('p', { class: 'muted' }, 'بدون ایمیل و رمز، با یک حساب موقت امتحان کنید.'),
    error,
    submit
  )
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
