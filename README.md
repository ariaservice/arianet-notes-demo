<div dir="rtl">

# یادداشت‌ها: نمونهٔ کامل Arianet BaaS

یک برنامهٔ کوچک ولی واقعی به فارسی که همهٔ قسمت‌های [Arianet BaaS](https://docs.ariaservice.net/baas/overview) را کنار هم نشان می‌دهد و با **«Git و Deploy»** با یک Push منتشر می‌شود. کد را بخوانید، با دکمهٔ **Use this template** نسخهٔ خودتان را بسازید و آن را نقطهٔ شروع پروژهٔ خودتان کنید.

![صفحهٔ ورود و معرفی برنامهٔ یادداشت‌ها](docs/screenshot.jpg)

> **این Repository کد نسخهٔ نمایشی عمومی است.** نسخهٔ میزبانی‌شدهٔ آن دیگر در دسترس نیست و کد فقط برای مطالعه نگه داشته شده است. برای شروع پروژهٔ خودتان از قالب [arianet-baas-starter](https://github.com/ariaservice/arianet-baas-starter) استفاده کنید.
>
> تفاوت‌های نسخهٔ نمایشی با قالب، چون همه می‌توانند از آن استفاده کنند:
>
> - **فقط ورود مهمان:** `anonymous_enabled = true` و `email_enabled = false` و `phone_enabled = false` در [`arianet/config.toml`](arianet/config.toml)؛ هیچ ایمیل یا پیامکی از این Project فرستاده نمی‌شود.
> - **هیچ چیز ماندگار نیست:** یادداشت‌ها و تصاویر ۱۰ دقیقه بعد و حساب‌های مهمان یک ساعت بعد کاملاً حذف می‌شوند: [`0004_demo_cleanup.sql`](arianet/migrations/0004_demo_cleanup.sql) با دو Cron در `config.toml`، و Function [`demo-cleanup`](arianet/functions/demo-cleanup/index.ts) که فایل‌ها را با Storage API و کاربران را با Auth admin API حذف می‌کند (برای آن «Service key in functions» روشن است).

- راست‌به‌چپ، فونت وزیرمتن، پوستهٔ روشن و تیره، سازگار با موبایل و صفحه‌خوان
- Vite و TypeScript بدون فریم‌ورک؛ تنها وابستگی زمان اجرا فونت است
- همهٔ درخواست‌ها به API با یک کلاینت کوچک و خوانا در [`src/lib/arianet`](src/lib/arianet) فرستاده می‌شوند

## این نمونه چه چیزهایی را نشان می‌دهد

| قابلیت | در این برنامه | کجا ببینید |
|---|---|---|
| **ورود و ثبت‌نام** | ایمیل و رمز، و در صورت تمایل ورود مهمان (Anonymous) بدون ایمیل؛ تمدید خودکار نشست، بازگشت از لینک ایمیل تأیید | [`src/lib/arianet/auth.ts`](src/lib/arianet/auth.ts) · [مستندات](https://docs.ariaservice.net/baas/auth-api) |
| **Database و RLS** | Table یادداشت‌ها؛ هر کاربر فقط Rowهای خودش را می‌خواند، می‌سازد، ویرایش و حذف می‌کند | [`arianet/migrations/0001_notes.sql`](arianet/migrations/0001_notes.sql) · [مستندات](https://docs.ariaservice.net/baas/rest-api) |
| **Storage** | تصویر هر یادداشت در Bucket خصوصی `note-images`، در پوشهٔ خود کاربر؛ نمایش با Signed URL | [`arianet/migrations/0002_note_images_policies.sql`](arianet/migrations/0002_note_images_policies.sql) · [مستندات](https://docs.ariaservice.net/baas/storage-api) |
| **Realtime** | تغییر در یک تب یا دستگاه بی‌درنگ در بقیه دیده می‌شود (Postgres Changes با رعایت RLS) | [`src/lib/arianet/realtime.ts`](src/lib/arianet/realtime.ts) · [مستندات](https://docs.ariaservice.net/baas/realtime) |
| **Edge Function** | `note-stats` آمار متن یادداشت (کلمه، جمله، زمان مطالعه، واژه‌های پرتکرار) را حساب می‌کند؛ با `verify_jwt` | [`arianet/functions/note-stats`](arianet/functions/note-stats/index.ts) · [مستندات](https://docs.ariaservice.net/baas/functions) |
| **Git و Deploy** | با هر Push: Build سایت، Migrationها، تنظیمات Auth و Bucket، و Function؛ برای هر Branch یک Preview | [`arianet/config.toml`](arianet/config.toml) · [مستندات](https://docs.ariaservice.net/baas/git) |

## راه‌اندازی با یک کلیک

1. بالای همین صفحه **Use this template** و سپس **Create a new repository** را بزنید. Repository می‌تواند خصوصی باشد.
2. در [پنل آریانت](https://cloud.ariaservice.net) یک Project در **Arianet BaaS** بسازید (یا Project موجود را باز کنید).
3. در منوی Project به **Git و Deploy** بروید و **اتصال با GitHub** را بزنید.
4. در GitHub به آریانت اجازهٔ دسترسی به Repository تازه را بدهید و آن را انتخاب کنید.
5. در مرحلهٔ **تنظیمات**، Vite خودکار تشخیص داده می‌شود: دستور Build `npm run build` و پوشهٔ خروجی `dist`. یک نام برای Site بگذارید و اتصال را تأیید کنید.

همین. اولین Deploy خودکار شروع می‌شود و چند دقیقه بعد برنامه روی `https://<site>.site.arianet.app` بالا است:

- Migrationهای `arianet/migrations` به ترتیب نام اعمال می‌شوند (هر فایل فقط یک بار).
- تنظیمات `arianet/config.toml` (Auth، Bucket `note-images` و Function) با Project مقایسه و فقط تفاوت‌ها اعمال می‌شوند.
- Function `note-stats` از `arianet/functions` Deploy می‌شود.
- سایت با `ARIANET_BAAS_URL` و `ARIANET_BAAS_ANON_KEY` همین Project ساخته می‌شود؛ لازم نیست چیزی تنظیم کنید.

هر Push بعدی روی Branch اصلی Production را به‌روز می‌کند. هر Branch یا Pull Request دیگر یک **Preview** جدا روی `https://<branch>--<site>.site.arianet.app` می‌گیرد که به Production دست نمی‌زند. نتیجهٔ هر Deploy کنار Commit در GitHub دیده می‌شود.

> **نکتهٔ ایمیل تأیید:** پس از اولین Deploy، آدرس سایت را در `site_url` فایل `arianet/config.toml` بگذارید (نمونه‌اش در فایل هست) تا لینک ایمیل‌های تأیید و بازیابی به سایت شما برگردد.
>
> **ورود مهمان:** با `anonymous_enabled = true` در `arianet/config.toml` دکمهٔ «ورود به‌عنوان مهمان» نمایش داده می‌شود: یک حساب موقت با یک کلیک، بدون فرستادن ایمیل یا پیامک. ورود با پیامک در این برنامه نیست و `phone_enabled = false` آن را برای Project هم خاموش نگه می‌دارد.

### اختیاری: پاک‌سازی خودکار برای نسخهٔ نمایشی عمومی

اگر نسخه‌ای از برنامه را برای همه باز می‌گذارید، بهتر است محتوای کاربران ماندگار نباشد. الگوی پیشنهادی (در [نسخهٔ نمایشی](https://github.com/ariaservice/arianet-notes-demo) پیاده شده است):

- ورود فقط مهمان: `anonymous_enabled = true`، و `email_enabled = false` و `phone_enabled = false` تا هیچ ایمیل یا پیامکی فرستاده نشود.
- یک Migration با تابع SQL که یادداشت‌های قدیمی‌تر از چند دقیقه را حذف می‌کند، و یک Cron در `config.toml` که آن را هر دقیقه اجرا می‌کند:

  ```toml
  [cron.demo-notes-cleanup]
  schedule = "* * * * *"
  sql = "select public.demo_delete_old_notes();"
  ```

- برای تصاویر، حذف ردیف `storage.objects` با SQL کافی نیست: فایل باید با Storage API حذف شود. یک Function (با کلید Service Role، از «تنظیمات Function‌ها») فایل‌های قدیمی را با `DELETE /storage/v1/object/<bucket>` و کاربران مهمان قدیمی را با `DELETE /auth/v1/admin/users/<id>` حذف می‌کند، و یک Cron با `[cron.<name>.http]` آن را هر دقیقه صدا می‌زند.

## اجرای محلی

به Node.js نسخهٔ ۲۰٫۱۹ یا بالاتر نیاز دارید.

```bash
npm i
cp .env.example .env     # آدرس Project و Anon Key را از «API Keys و اتصال» پنل بگذارید
npm run dev
```

```dotenv
ARIANET_BAAS_URL=https://<ref>.baas.arianet.app
ARIANET_BAAS_ANON_KEY=<anon key>
```

Backend برنامه (Table، Policyها، Bucket و Function) باید روی Project شما باشد: یا یک بار با «Git و Deploy» Deploy کنید، یا با [CLI](https://docs.ariaservice.net/baas/cli):

```bash
arianet baas link <project-id>
arianet baas db push --dir arianet/migrations
arianet baas functions deploy note-stats
```

و Bucket `note-images` را از بخش Storage پنل بسازید (خصوصی، حداکثر ۵ مگابایت، فقط تصویر).

| دستور | کار |
|---|---|
| `npm run dev` | اجرای محلی با بارگذاری دوباره |
| `npm run build` | بررسی نوع‌ها (برنامه و Function) و ساخت خروجی در `dist` |
| `npm run typecheck` | فقط بررسی نوع‌ها |
| `npm run preview` | اجرای خروجی ساخته‌شده |

## ساختار Repository

```text
.
├── index.html                    صفحه و آیکون‌ها
├── src/
│   ├── main.ts                   راه‌اندازی، سربرگ و تعویض صفحهٔ ورود و یادداشت‌ها
│   ├── config.ts                 آدرس و Anon Key از محیط Build
│   ├── notes.ts                  کار با یادداشت‌ها: Table، تصویر و Function
│   ├── lib/arianet/              کلاینت کوچک API‌ها: auth، rest، storage، functions، realtime
│   ├── ui/                       صفحه‌ها: معرفی، ورود، یادداشت‌ها، قالب‌بندی فارسی، پوسته
│   └── style.css                 همهٔ ظاهر، با متغیرهای رنگ برای روشن و تیره
├── arianet/                      Backend برنامه؛ «Git و Deploy» آن را از همین پوشه می‌خواند
│   ├── config.toml               تنظیمات Auth، Bucket و Function
│   ├── migrations/               SQL، به ترتیب نام و هر فایل یک بار
│   │   ├── 0001_notes.sql        Table یادداشت‌ها و Policyهای RLS
│   │   ├── 0002_note_images_policies.sql   Policyهای فایل‌ها روی storage.objects
│   │   └── 0003_notes_realtime.sql         فعال‌کردن Realtime برای Table
│   └── functions/
│       ├── _shared/text-stats.ts کد مشترک همهٔ Functionها
│       └── note-stats/index.ts   Function آمار متن
├── types/deno.d.ts               نوع‌های Deno برای بررسی Functionها با tsc
├── docs/screenshot.jpg
├── .env.example
└── package.json                  دستور build همان است که «Git و Deploy» اجرا می‌کند
```

## از نمونه تا برنامهٔ خودتان

- **Table تازه:** فایل بعدی را در `arianet/migrations` بسازید (مثلاً `0004_tags.sql`). Migration اعمال‌شده را هرگز ویرایش نکنید؛ تغییر را در فایل جدید بنویسید.
- **همیشه RLS:** Anon Key داخل سایت است و مخفی نیست؛ امنیت داده‌ها را Policyها تأمین می‌کنند. [امنیت و بهترین روش‌ها](https://docs.ariaservice.net/baas/security)
- **Function تازه:** یک پوشه در `arianet/functions/<name>/index.ts` بسازید. Secretها را در پنل تعریف کنید، هرگز در Repository.
- **کتابخانهٔ کلاینت:** APIها با کتابخانه‌های کلاینت سازگار رایج هم کار می‌کنند؛ نمونه‌کد اتصال در بخش «API Keys و اتصال» پنل هست.

## ساخت با دستیار هوش مصنوعی

دستیارهای هوش مصنوعی (Claude Code، ChatGPT، Cursor و …) قواعد این Repository را از [`AGENTS.md`](AGENTS.md) می‌خوانند (Claude Code از طریق [`CLAUDE.md`](CLAUDE.md))؛ تفاوت‌های نسخهٔ نمایشی (فقط مهمان و پاک‌سازی خودکار) هم در همان فایل آمده است. راهنما: [ساخت با هوش مصنوعی روی آریانت](https://docs.ariaservice.net/baas/build-with-ai)

## مستندات

- [Git و Deploy](https://docs.ariaservice.net/baas/git) · [Sites](https://docs.ariaservice.net/baas/sites) · [شروع سریع](https://docs.ariaservice.net/baas/quickstart)
- [Auth API](https://docs.ariaservice.net/baas/auth-api) · [REST API](https://docs.ariaservice.net/baas/rest-api) · [Storage API](https://docs.ariaservice.net/baas/storage-api) · [Realtime](https://docs.ariaservice.net/baas/realtime) · [Edge Functions](https://docs.ariaservice.net/baas/functions)

</div>

---

## English

**Notes** is a small but complete Persian (RTL) app on [Arianet BaaS](https://docs.ariaservice.net/baas/overview), made to be read and used as a template. It shows:

- **Auth**: email and password, optional guest (anonymous) sign-in that sends no email or SMS, session refresh, the email link's return. Phone sign-in is off (`phone_enabled = false`).
- **Database with row level security**: a `notes` table where every user reads and writes only their own rows.
- **Storage**: one image per note in the private `note-images` bucket, each user limited to their own folder, shown through signed URLs.
- **Realtime**: Postgres Changes keep every open tab and device in sync, still filtered by RLS.
- **Edge Function**: `note-stats` computes text statistics; `verify_jwt` on, signed-in users only.
- **Git deploys**: every push builds the site and applies `arianet/migrations`, `arianet/config.toml` and `arianet/functions`; every other branch gets a preview.

**Deploy:** click **Use this template**, then in the Arianet panel open your BaaS project → **Git و Deploy** → **اتصال با GitHub**, pick the new repository and confirm (Vite is detected: `npm run build`, output `dist`). `ARIANET_BAAS_URL` and `ARIANET_BAAS_ANON_KEY` are set during the build automatically.

**Local development:** `npm i && cp .env.example .env` (fill in the URL and anon key from the panel's «API Keys و اتصال»), then `npm run dev`. `npm run build` type-checks the app and the functions and builds `dist`.

**This repository holds the code of the public demo.** The hosted demo is no longer online; the code is kept for reference. It is guests only (no email or SMS is ever sent), notes and images are deleted after 10 minutes and guest accounts after an hour, as described below. Start your own app from [arianet-baas-starter](https://github.com/ariaservice/arianet-baas-starter).

**Optional, for a public demo:** sign in as guests only (`anonymous_enabled = true`, `email_enabled = false`, `phone_enabled = false`), delete old notes with a SQL function run by a `[cron]` job, and delete old images and guest users through the Storage and Auth admin APIs from a Function that a `[cron.<name>.http]` job calls; deleting `storage.objects` rows with SQL alone leaves the files behind. [arianet-notes-demo](https://github.com/ariaservice/arianet-notes-demo) does exactly this.

**Building with an AI assistant:** [`AGENTS.md`](AGENTS.md) (read by Claude Code through [`CLAUDE.md`](CLAUDE.md)) gives assistants the repository's deploy rules and this demo's guest-only, self-cleaning specifics; see [Build with AI on Arianet](https://docs.ariaservice.net/en/baas/build-with-ai).

All API calls go through a small dependency-free client in [`src/lib/arianet`](src/lib/arianet), one file per API. Documentation: [docs.ariaservice.net/baas](https://docs.ariaservice.net/baas/overview). License: [MIT](LICENSE).
