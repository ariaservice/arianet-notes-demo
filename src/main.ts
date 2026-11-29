import 'vazirmatn/Vazirmatn-Variable-font-face.css'
import './style.css'

import { BAAS_URL, configured, DOCS, REPO_URL } from './config'
import type { Session } from './lib/arianet'
import { baas } from './notes'
import { authPanel } from './ui/auth-panel'
import { h, icon, toast } from './ui/dom'
import { errorMessage } from './ui/format'
import { landing } from './ui/landing'
import { notesView } from './ui/notes-view'
import { currentTheme, toggleTheme } from './ui/theme'

const root = document.getElementById('app') as HTMLElement
const userSlot = h('div', { class: 'user-slot' })
let shownUser: string | null | undefined
let dispose: (() => void) | null = null

function themeButton(): HTMLButtonElement {
  const button = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'تغییر پوسته' })
  const sync = (): void => {
    const dark = currentTheme() === 'dark'
    button.replaceChildren(icon(dark ? 'sun' : 'moon'))
    button.setAttribute('aria-label', dark ? 'پوستهٔ روشن' : 'پوستهٔ تیره')
    button.title = dark ? 'پوستهٔ روشن' : 'پوستهٔ تیره'
  }
  button.addEventListener('click', () => {
    toggleTheme()
    sync()
  })
  sync()
  return button
}

function header(): HTMLElement {
  return h(
    'header',
    { class: 'topbar' },
    h(
      'div',
      { class: 'container topbar-inner' },
      h('a', { class: 'brand', href: './', 'aria-label': 'یادداشت‌ها، صفحهٔ اصلی' }, h('span', { class: 'brand-mark' }, icon('note')), h('span', {}, 'یادداشت‌ها'), h('span', { class: 'badge' }, 'نمونهٔ BaaS')),
      h('div', { class: 'topbar-actions' }, userSlot, themeButton())
    )
  )
}

/** The public demo keeps nothing: arianet/config.toml deletes notes and images after 10 minutes. */
function demoBanner(): HTMLElement {
  return h(
    'div',
    { class: 'demo-banner', role: 'note' },
    h('div', { class: 'container' }, h('strong', {}, 'نسخهٔ نمایشی:'), ' همهٔ یادداشت‌ها و تصاویر ۱۰ دقیقه بعد کاملاً حذف می‌شوند.')
  )
}

function footer(): HTMLElement {
  return h(
    'footer',
    { class: 'footer' },
    h(
      'div',
      { class: 'container footer-inner' },
      h('p', {}, 'ساخته‌شده با ', h('a', { href: DOCS.home, target: '_blank', rel: 'noopener' }, 'Arianet BaaS'), '؛ منتشرشده با «Git و Deploy».'),
      h(
        'nav',
        { 'aria-label': 'پیوندها' },
        h('a', { href: REPO_URL, target: '_blank', rel: 'noopener' }, 'کد این برنامه'),
        h('a', { href: DOCS.quickstart, target: '_blank', rel: 'noopener' }, 'شروع سریع'),
        h('a', { href: DOCS.git, target: '_blank', rel: 'noopener' }, 'Git و Deploy')
      )
    )
  )
}

function setupNotice(): HTMLElement {
  return h(
    'section',
    { class: 'card setup', 'aria-labelledby': 'setup-title' },
    h('h2', { id: 'setup-title', class: 'card-title' }, icon('plug'), 'برنامه به Project وصل نیست'),
    h('p', {}, 'آدرس و Anon Key پروژه پیدا نشد. وقتی Repository را با «Git و Deploy» وصل کنید، هر دو هنگام Build خودکار تنظیم می‌شوند.'),
    h('p', {}, 'برای اجرای محلی، فایل ', h('code', { dir: 'ltr' }, '.env.example'), ' را به ', h('code', { dir: 'ltr' }, '.env'), ' کپی کنید و مقدارها را از بخش «API Keys و اتصال» پنل بگذارید:'),
    h('pre', { dir: 'ltr' }, h('code', {}, 'ARIANET_BAAS_URL=https://<ref>.baas.arianet.app\nARIANET_BAAS_ANON_KEY=<anon key>')),
    h('p', {}, h('a', { href: DOCS.quickstart, target: '_blank', rel: 'noopener' }, 'راهنمای شروع سریع'))
  )
}

function renderUser(session: Session | null): void {
  userSlot.replaceChildren()
  if (!session) {
    return
  }
  const who = session.user.email || (session.user.is_anonymous ? 'مهمان' : 'حساب شما')
  const out = h('button', { type: 'button', class: 'btn btn-small btn-ghost' }, icon('logout'), 'خروج')
  out.addEventListener('click', async () => {
    out.disabled = true
    await baas.auth.signOut()
    toast('از حساب خارج شدید.')
  })
  userSlot.append(h('span', { class: 'who', dir: 'auto', title: who }, who), out)
}

/** Renders the screen for the current session; only a change of user rebuilds it (not a token refresh). */
function render(session: Session | null): void {
  renderUser(session)
  const userId = session?.user.id ?? null
  if (userId === shownUser) {
    return
  }
  shownUser = userId
  dispose?.()
  dispose = null
  const main = document.getElementById('main') as HTMLElement
  if (!configured()) {
    main.replaceChildren(h('div', { class: 'container layout' }, landing(), h('aside', { class: 'side' }, setupNotice())))
    return
  }
  if (session) {
    const view = notesView(session.user)
    dispose = view.dispose
    main.replaceChildren(h('div', { class: 'container' }, view.element))
  } else {
    main.replaceChildren(h('div', { class: 'container layout' }, landing(), h('aside', { class: 'side' }, authPanel())))
  }
}

async function start(): Promise<void> {
  root.replaceChildren(
    h('a', { class: 'skip-link', href: '#main' }, 'رفتن به محتوای اصلی'),
    header(),
    demoBanner(),
    h('main', { id: 'main', tabindex: -1 }),
    footer(),
    h('div', { id: 'toasts', class: 'toasts', 'aria-live': 'polite' })
  )
  if (configured()) {
    try {
      const failure = await baas.auth.handleRedirect()
      if (failure) {
        toast(`ورود با لینک ممکن نشد: ${failure}`, 'error')
      }
    } catch (err) {
      toast(errorMessage(err), 'error')
    }
    baas.auth.onChange(render)
    // A stored session may be past its hour: renew it before the first request.
    if (baas.auth.current()) {
      await baas.auth.accessToken()
    }
  } else {
    console.info('arianet-baas-starter: ARIANET_BAAS_URL / ARIANET_BAAS_ANON_KEY are not set.', BAAS_URL)
  }
  render(baas.auth.current())
}

void start()
