import { DOCS, REPO_URL } from '../config'
import { h, icon } from './dom'

const FEATURES = [
  {
    icon: 'user',
    title: 'ورود و ثبت‌نام',
    text: 'ایمیل و رمز، و در صورت روشن بودن، ورود مهمان بدون ایمیل؛ نشست خودکار تمدید می‌شود.',
    href: DOCS.auth,
    file: 'src/lib/arianet/auth.ts'
  },
  {
    icon: 'database',
    title: 'Database با RLS',
    text: 'Table یادداشت‌ها با Policy «فقط صاحب Row»: هر کاربر فقط یادداشت‌های خودش را می‌بیند.',
    href: DOCS.security,
    file: 'arianet/migrations/0001_notes.sql'
  },
  {
    icon: 'image',
    title: 'Storage خصوصی',
    text: 'تصویر هر یادداشت در Bucket خصوصی، در پوشهٔ خود کاربر؛ نمایش با Signed URL.',
    href: DOCS.storage,
    file: 'arianet/migrations/0002_note_images_policies.sql'
  },
  {
    icon: 'bolt',
    title: 'Realtime',
    text: 'هر تغییر در یک تب یا دستگاه، بی‌درنگ در بقیه دیده می‌شود؛ باز هم با رعایت RLS.',
    href: DOCS.realtime,
    file: 'src/lib/arianet/realtime.ts'
  },
  {
    icon: 'function',
    title: 'Edge Function',
    text: 'تابع note-stats آمار متن را حساب می‌کند؛ با verify_jwt فقط کاربران واردشده.',
    href: DOCS.functions,
    file: 'arianet/functions/note-stats/index.ts'
  },
  {
    icon: 'branch',
    title: 'Git و Deploy',
    text: 'با هر Push: Build سایت، Migrationها، تنظیمات و Function؛ برای هر Branch یک Preview.',
    href: DOCS.git,
    file: 'arianet/config.toml'
  }
]

const STEPS = [
  { title: 'از این قالب بسازید', text: 'در GitHub دکمهٔ «Use this template» را بزنید تا Repository خودتان ساخته شود.' },
  { title: 'Repository را وصل کنید', text: 'در پنل، Project را باز کنید و در «Git و Deploy» گزینهٔ «اتصال با GitHub» را بزنید.' },
  { title: 'Push کنید', text: 'هر Push روی Branch اصلی Production را به‌روز می‌کند و بقیهٔ Branchها Preview می‌گیرند.' }
]

/** The introduction beside the sign-in card: what the sample shows and how to make it yours. */
export function landing(): HTMLElement {
  return h(
    'div',
    { class: 'landing' },
    h(
      'section',
      { class: 'hero', 'aria-labelledby': 'hero-title' },
      h('p', { class: 'eyebrow' }, icon('spark'), 'نمونهٔ کامل Arianet BaaS'),
      h('h1', { id: 'hero-title' }, 'یادداشت‌های شما، ', h('span', { class: 'accent' }, 'امن و زنده'), '.'),
      h(
        'p',
        { class: 'lead' },
        'یک برنامهٔ کوچک ولی واقعی که همهٔ قسمت‌های Arianet BaaS را کنار هم نشان می‌دهد: ورود، Database با امنیت سطح Row، فایل، تغییرات زنده و Function. کدش را بخوانید، از آن قالب بسازید و با یک Push منتشرش کنید.'
      ),
      h(
        'div',
        { class: 'hero-actions' },
        h('a', { class: 'btn btn-primary', href: REPO_URL, target: '_blank', rel: 'noopener' }, icon('github'), 'کد در GitHub'),
        h('a', { class: 'btn btn-ghost', href: DOCS.git, target: '_blank', rel: 'noopener' }, icon('book'), 'راهنمای Git و Deploy')
      )
    ),
    h(
      'section',
      { class: 'features', 'aria-labelledby': 'features-title' },
      h('h2', { id: 'features-title', class: 'section-title' }, 'این نمونه چه چیزهایی را نشان می‌دهد'),
      h(
        'ul',
        { class: 'feature-grid', role: 'list' },
        ...FEATURES.map((f) =>
          h(
            'li',
            { class: 'feature' },
            h('span', { class: 'feature-icon' }, icon(f.icon)),
            h('h3', {}, f.title),
            h('p', {}, f.text),
            h(
              'p',
              { class: 'feature-links' },
              h('code', { dir: 'ltr' }, f.file),
              h('a', { href: f.href, target: '_blank', rel: 'noopener' }, 'مستندات', h('span', { class: 'sr-only' }, `: ${f.title}`))
            )
          )
        )
      )
    ),
    h(
      'section',
      { class: 'steps', 'aria-labelledby': 'steps-title' },
      h('h2', { id: 'steps-title', class: 'section-title' }, 'در سه قدم مال شما'),
      h(
        'ol',
        { class: 'step-list' },
        ...STEPS.map((s) => h('li', { class: 'step' }, h('strong', {}, s.title), h('span', {}, s.text)))
      )
    )
  )
}
