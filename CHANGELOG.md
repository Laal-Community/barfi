# Changelog

All notable changes to Barfi are recorded here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and Barfi uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).


## [Unreleased]

### Added
- **مدت پلن برای کد تخفیف:** در «کدهای تخفیف» برای هر کد می‌شود مدت پلن را گذاشت (چند روز، چند ماه یا دائمی). کد رایگان با مدت (مثلاً ۱۰۰٪ برفی پلاس با ۳۰ روز) همان لحظه پلن را برای آن مدت فعال می‌کند؛ کد پولی با مدت، هنگام فعال کردن پرداخت، همان مدت را می‌دهد. خط هر کد مدت را هم می‌گوید: «۱۰۰٪ تخفیف · برفی پلاس · ۳۰ روز رایگان». کدهای قبلی مثل قبل کار می‌کنند (مدت عادی). نیاز به migration 0026.
- Plan length on discount codes (days, months or no end). A free code with a length (e.g. 100% Barfi Plus with 30 days) switches the plan on at once for that length; a paid code with a length sets the plan's end when the admin activates it (and for a HesabPay purchase). Each code's line shows it: «۱۰۰٪ تخفیف · برفی پلاس · ۳۰ روز رایگان». Older codes keep today's behaviour. Needs `supabase/migrations/0026_discount_code_durations.sql` (Pashto strings need a native review).

### Fixed
- **کدهای تخفیف روی موبایل:** کارت هر کد دیگر از صفحه بیرون نمی‌زند؛ آمار در دو ستون، نام کد کوتاه می‌شود و با یک لمس کامل و کپی می‌شود، دکمه‌های ویرایش و غیرفعال همیشه دیده می‌شوند.
- Admin › Discount codes on phones (360–430 px, RTL): each code's card no longer overflows; stats in a 2-column grid, long code names are cut and a tap copies and shows them in full, Edit and Turn off are always visible.

## [0.24.0] - 2027-01-01

برفی پلاس (۴۹ افغانی برای ۳۰ روز)، کد تخفیف، مزایای تازهٔ سوپر برفی، قیمت ویژهٔ ایران، و برفی سه‌بعدی روی کامپیوترهایی که حرکت کم را می‌خواهند. نسخهٔ اندروید 2400.
Barfi Plus (49 AFN for 30 days), discount codes, new Barfi Super perks, the Iran price switch, and 3D Barfi on computers that ask for reduced motion. Android versionCode 2400.

### Added
- **برفی پلاس:** پلن تازه ۴۹ افغانی برای ۳۰ روز، با همهٔ امکانات سوپر برفی به جز برداشتن تبلیغات: ۲ برابر انرژی (۶۰)، روزی ۲ تماس ۵ دقیقه‌ای و روزی ۱۵ پیام به برفی (این محدودیت‌ها در جزئیات پلاس نشان داده می‌شوند؛ محدودیت‌های سوپر هنوز نه). نشان تأیید خاکستری برای پلاس، آبی برای سوپر و هیچ نشانی برای رایگان. با هر بار فعال شدن سوپر ۲ سپر روز پیاپی و با پلاس ۱ سپر هدیه داده می‌شود. قیمت سپر در فروشگاه دو برابر شد: ۱۰۰ الماس (قبلاً ۵۰) و سه سپر ۲۴۰ الماس (قبلاً ۱۲۰).
- **کد تخفیف:** در صفحهٔ خرید سوپر و پلاس، کد تخفیف (درصدی یا مبلغ ثابت افغانی، برای یک یا هر دو پلن) روی سرور بررسی می‌شود و قیمت تازه و پیام آمادهٔ واتس‌اپ نشان داده می‌شود؛ هر کاربر هر کد را یک بار استفاده می‌کند و قیمت هیچ‌وقت کمتر از صفر نمی‌شود. بخش «کدهای تخفیف» در صفحهٔ مدیریت با آمار هر کد. لینک دعوت سوپر برای کاربران فعال سوپر دیگر نشان داده نمی‌شود.
- Barfi Plus: a new 49 AFN / 30-day plan with everything in Barfi Super except ad removal: 2x energy (60), 2 calls a day of 5 minutes, 15 messages a day (shown on its details; Super's limits are still not shown). Gray verified badge for Plus, blue for Super, none for free. Each Super period gives 2 streak shields, each Plus period 1. Shield prices doubled: one 100 gems (was 50), three 240 (was 120).
- Discount codes on the Buy page (percent or fixed AFN, per plan, optional max uses and expiry), checked on the server, one use per learner, never below 0; Admin › Discount codes with per-code stats; Admin › Super Barfi can grant Plus. The Super link is no longer shown to learners who have Super. Needs `supabase/migrations/0025_barfi_plus_and_discount_codes.sql` (run in the Supabase SQL editor).

- **ویژهٔ سوپر برفی:** مرور اشتباه‌ها در تمرین فقط برای سوپر است (رایگان آن را با نشان «سوپر» و صفحهٔ توضیح می‌بیند). امتحان پرش برای سوپر بی‌نهایت و برای رایگان هفته‌ای ۱ بار است (هفته از شنبه، شمرده روی همین دستگاه). شال سوپر برای برفی (دوبعدی و سه‌بعدی)، قاب سوپر و رنگ «سوپر برفی» بدون الماس و فقط تا وقتی سوپر فعال است؛ بعد از تمام شدن سوپر خودشان برداشته می‌شوند و در فروشگاه می‌مانند. فهرست مزایای سوپر و برنامهٔ رایگان در اپ و صفحهٔ /super به‌روز شد.
- Barfi Super only: mistakes practice (free learners see it with a Super chip and an explanation sheet); unlimited jump exams (free plan: 1 a week, weeks start on Saturday, counted on this device); the Super scarf for Barfi (2D and 3D), the Super frame and the "Barfi Super" colour theme, free of gems and worn only while Super is active (they come off by themselves when it ends and stay owned). Super and free plan lists updated in the app and on /super.

- **یک نام همه‌جا: سوپر برفی.** «لینک پرو» حالا «لینک سوپر» است و در هیچ متن برنامه نام «پرو» نیست (دری، پشتو، انگلیسی). نام فایل‌ها و بخش‌های کد هم به Super عوض شد (`SuperInvite`، `SuperAnnouncement`، `i18n/superInvite.ts`). نام جدول‌ها و ستون‌های سرور (`pro_*` در مهاجرت 0024) دست نخورد تا سرور زنده نشکند.
- One name everywhere: Barfi Super. The "pro link" is now the "Super link"; no app text says "Pro" (Dari, Pashto, English). Code files and names renamed to Super (`SuperInvite`, `SuperAnnouncement`, `i18n/superInvite.ts`). Server table and column names (`pro_*`, migration 0024) are unchanged so the live server keeps working.
- Buy Super page: Iran / Afghanistan switch; Iran shows 441,144 toman struck through and the special price 399,000 toman, a 3D bank card for card to card, and the note to send the receipt and account email on WhatsApp.

### Fixed
- **سه‌بعدی با حرکت کم:** روی کامپیوترهایی که تنظیم «حرکت کم» دارند (مثلاً ویندوز با جلوه‌های انیمیشن خاموش)، شخصیت‌ها دیگر به عکس ساکن تبدیل نمی‌شوند و سه‌بعدی با حالت آرام (حرکت آهسته‌تر، بدون کاغذ رنگی) می‌مانند (#139).
- 3D characters stay in 3D when the system asks to reduce motion (e.g. Windows with animation effects off), using the stage's calm mode (slower clips, no confetti); the still picture is kept only for no WebGL, a missing model or a lost context (#139).

## [0.23.0] - 2026-12-30

تأیید گواهی‌نامه با کد QR، نشان آبی سوپر برفی کنار نام، لینک دعوت پرو، گواهی‌نامه‌ها از سطح A2 به بالا، و قلم «لعل» در پاسخ‌های تایپی دری. نسخهٔ اندروید 2300.
Certificate verification with a QR code, the Barfi Super badge beside names, the pro invite link, certificates from A2 up, and the Laal font in typed Dari answers. Android versionCode 2300.

### Added
- تأیید گواهی‌نامه: هر گواهی‌نامه یک شناسهٔ تأیید ۱۶ حرفی از سرور می‌گیرد (بار اولی که آنلاین نشان داده شود) و روی گواهی‌نامه کد QR و لینک barfiaf.vercel.app/verify/… چاپ می‌شود. صفحهٔ عمومی /verify بدون ورود نشان می‌دهد گواهی‌نامه معتبر، باطل‌شده یا ناموجود است، با نام، دوره و تاریخ، به دری، پښتو و English. در صفحهٔ گواهی‌نامه‌ها می‌شود شناسه را نوشت و بررسی کرد.
- Certificate verification: every certificate gets a 16-character verification ID from the server (the first time it is shown online) and prints a QR code and the link barfiaf.vercel.app/verify/…; the public /verify page (no sign-in) shows valid, revoked or not found with the name, course and date, in Dari, Pashto and English. The certificates page has a "Verify a certificate" box. One switch (`CERT_VERIFY_FOR` in `src/lib/certVerify.ts`) can limit it to Super later. Needs `supabase/migrations/0023_certificate_verification.sql`.
- نشان آبی سوپر برفی کنار نام کسانی که سوپر برفی‌شان فعال است، در همه جا: تازه‌ها، لیگ، پروفایل، دوستان، هم‌درس‌ها، روزهای پیاپی با دوست، تبریک‌گویان، دعوت، صفحهٔ تأیید گواهی‌نامه و فهرست‌های ادمین. با تمام شدن سوپر، نشان هم می‌رود.
- A blue Barfi Super badge beside the name of learners whose Super is active, everywhere a name is shown (feed, league, profiles, friends, study buddies, friend streaks, who congratulated, invites, the certificate page and admin lists); it goes away when Super ends (`src/components/SuperBadge.tsx`).
- **لینک دعوت پرو**: هر کس یک لینک دعوت پرو جدا دارد. وقتی ۳ دوست با همین لینک وارد شوند و اولین درسشان را تمام کنند، خودِ دعوت‌کننده یک ماه سوپر برفی رایگان می‌گیرد (یک بار؛ اگر سوپر دارد، به آخرش اضافه می‌شود). دوستان دعوت‌شده سوپر نمی‌گیرند و مثل هر دعوت ۲۰۰ الماس می‌گیرند. دعوت‌های عادی برای این ماه رایگان حساب نمی‌شوند. بنر متحرک در صفحهٔ اصلی و بخش دعوت با پیشرفت ۰ از ۳، کپی و اشتراک لینک پرو، و حالت «سوپر باز شد».
- Pro invite link: every learner gets a separate pro invite link. When 3 friends join with it and finish their first lesson, the inviter (only) gets one month of Super Barfi free, once; it is added after any Super they already have. Invited friends get no Super, only the usual 200 gems. Normal invite links don't count toward it. Animated banner on the home screen (can be put away for a week) and in the invite section and invite sheet, with 0/3 progress, copy/share of the pro link, the note that normal invites don't count, and a "Super unlocked" state; the normal invite card says the same. Respects reduced motion. Server: `supabase/migrations/0024_certificates_and_pro_invites.sql` (rollback in `supabase/rollback/`).
- **اعلان مهم لینک دعوت پرو**: پیام لینک دعوت پرو حالا به شکل یک اعلان شناور و متحرک روی صفحهٔ اصلی هم نشان داده می‌شود: در اولین باز کردن برنامه (برای کاربران تازه بعد از ثبت‌نام، و برای کاربران قبلی در اولین باز کردن این نسخه) و بعد هر ۳ بار باز کردن (۱، ۴، ۷، …). «بعداً» یا × فقط همان بار آن را می‌بندد. بعد از گرفتن ماه رایگان سوپر دیگر نشان داده نمی‌شود. هیچ‌وقت وسط معرفی اول یا درس نمی‌آید. مهمان‌ها هم آن را می‌بینند و دکمه‌شان اول به ورود می‌برد. بنر لینک پرو در پروفایل، درست زیر دعوت عادی، و در صفحهٔ سوپر برفی و بخش سوپر برفی هم هست.
- Pro invite as an important announcement: a floating, animated sheet over the home screen (bottom sheet on phones, centred card on wide screens) with the same message as the banner: invite 3 friends with your pro link and you, the inviter, get Super Barfi free for one month; normal invite links don't count; 0/3 progress; copy and share the pro link. It shows on the 1st app opening counted for the account on the device (new learners after onboarding, existing learners the first time they open this version) and then on every 3rd opening (1, 4, 7, …); × and "Later" close it for that opening only. Never after the free Super month was given, never when the server lacks migration 0024, never during onboarding or a lesson, only on the Learn tab with no other dialog open. Guests see it too (when the device has seen a server with 0024); their button opens sign-in first. Modal dialog with focus kept inside, Escape and the Android back button close it, reduced motion respected; Dari, Pashto and English (`src/components/ProAnnouncement.tsx`). The pro invite banner is also in Profile, right under the normal invite, on the Buy Super page and in the Super Barfi tab.
- **دعوت فقط برای یادگیرنده‌های تازه**: دعوت (عادی یا پرو) فقط وقتی حساب می‌شود (برای گواهی‌نامه‌ها، ۳ دوست پرو و ۲۰۰ الماس) که دوست واقعاً تازه باشد: حسابش بعد از باز کردن لینک ساخته شده باشد و برنامه او را از قبل نشناسد (وارد حساب بوده یا روی دستگاه پیشرفت داشته). به کسی که حسابش از قبل وجود دارد، پیامی دوستانه نشان داده می‌شود: «این دعوت فقط برای یادگیرنده‌های تازه است. حساب تو از قبل وجود دارد، برای همین این پیشنهاد شامل تو نمی‌شود.» هم‌درس شدن مثل قبل انجام می‌شود.
- Invites count only for genuinely new learners: a referral (normal or pro; it drives the certificate unlock, the pro 3 and the 200 gems) is made only when the friend's account was created after they opened the invite link (10 minutes' grace; a typed code counts from the moment it is entered) and the app did not already know them when the link was opened (signed in, or progress on the device, also as a guest). The app keeps when the link was opened (the deferred-install flow uses the time the invite page was opened on the server) and sends it to `public.buddy_accept`, which now takes `p_opened_ago` and `p_existing`; `public.referral_counted` tells the app whether it counted. An existing learner sees "This invite is for new learners only. Your account already exists, so this promotion doesn't apply." in Dari, Pashto and English; they still become study buddies. Server: `supabase/migrations/0024_certificates_and_pro_invites.sql` (and its rollback).
- پاسخ‌هایی که در درس‌های دری به دری تایپ می‌شوند، با قلم «لعل» نوشته می‌شوند: زیر کلمه‌ای که املایش شاید غلط باشد خط سرخ می‌آید. بار اول یک راهنمای کوتاه زیر خانه نشان داده می‌شود. بررسی پاسخ تغییری نکرده است.
- Typed answers in Dari lessons that accept a Dari answer use Laal Lite (Laal Community, about 350 KB), the small edition of the Laal font, which draws a red line under a word that may be misspelled; a short hint explains it the first time. Self-hosted and precached, so it works offline and in the Android app; grading is unchanged (`src/lib/laal.ts`, `src/laal.css`, `scripts/update-laal-font.mjs`).

### Changed
- **گواهی‌نامه‌ها کمتر و بزرگ‌تر**: دیگر برای A0 و A1 گواهی‌نامه داده نمی‌شود؛ فقط برای یک سطح کامل از A2 به بالا (A2، B1، B2، C1) در انگلیسی، آلمانی و ترکی، برای خط شکستهٔ انگلیسی، و برای هر دورهٔ کامل برنامه‌نویسی. گواهی‌نامه‌های A0 و A1 که قبلاً گرفته شده بودند از دستگاه و از سرور پاک می‌شوند؛ گواهی‌نامه‌های سطح‌های دیگر که قبلاً گرفته شده‌اند می‌مانند.
- Certificates are fewer and bigger: none for A0 or A1 any more; only for a whole level from A2 up (A2, B1, B2, C1) in English, German and Turkish, for English cursive handwriting, and for each whole programming course. One rule for app and server (`src/share/certRules.ts`, `public.certificate_track_eligible`). A0/A1 certificates already earned are removed from the device on the next open and from the server by the migration; certificates of other levels that learners already had stay.
- **باز شدن گواهی‌نامه با ۲ دعوت**: گواهی‌نامهٔ تازه تا وقتی ۲ دوست با لینک دعوت تو (عادی یا پرو) وارد نشوند و اولین درسشان را تمام نکنند قفل است، با پیشرفت ۰ از ۲ و دکمهٔ دعوت. سرور هم بدون ۲ دعوت گواهی‌نامهٔ تازه ثبت نمی‌کند.
- New certificates unlock after 2 successful invites (a friend who joined with your normal or pro link and finished their first lesson). Until then an earned certificate shows locked with "0 of 2 friends invited" and an Invite button; the server refuses to register a new certificate before that. Guests and offline learners see the locked state.

## [0.22.0] - 2026-12-30

صفحه‌های عمومی تازه با سئو، آدرس جدا برای هر زبان، و قیمت سوپر برفی ۹۹ افغانی در همه‌جا. نسخهٔ اندروید 2200.
New public pages with SEO, a separate address for each language, and Barfi Super at 99 AFN everywhere. Android versionCode 2200.

### Added
- **صفحهٔ /super** (سوپر برفی) به سه زبان: قیمت ۹۹ افغانی برای ۳۰ روز، امکانات در برابر برنامهٔ رایگان، روش خرید با کریدت موبایل و واتس‌اپ، سؤال‌های رایج و تصویر اشتراک‌گذاری؛ دکمهٔ آن اپ را روی صفحهٔ خرید سوپر باز می‌کند (`?view=super`).
- Public `/super` page in fa/ps/en (src/super): price, benefits vs free plan, how to buy, FAQ, share image `img/og-super.png`, JSON-LD Product with a 99 AFN offer and FAQPage; `?view=super` opens Buy Super in the app (#132).
- **آدرس جدا برای هر زبان**: `/download/ps`، `/download/en`، `/super/ps`، `/super/en`، `/privacy/fa`، `/privacy/ps`، `/terms/fa`، `/terms/ps`؛ با hreflang و sitemap کامل.
- Separate URL per language for /download, /super, /privacy, /terms (src/lib/pageRoutes.ts), hreflang + x-default on every page and `xhtml:link` alternates in the sitemap; `/download/fa`, `/privacy/en` and the like redirect to the plain address (#133).

### Changed
- **صفحهٔ دانلود**: عنوان و توضیح برای جستجوی «دانلود برفی»، بخش «چه یاد می‌گیری»، اسکرین‌شات‌ها، سؤال‌های رایج، داده‌های ساختاریافته و تصویر اشتراک‌گذاری تازه؛ نسخهٔ اپ‌خانه ۰.۲۱.۰.
- `/download`: search title and description, features, screenshots, FAQ, JSON-LD (WebPage, BreadcrumbList, MobileApplication, FAQPage), new `img/og-download.png`; AppKhana release data 0.21.0 (#130).
- **حریم خصوصی و شرایط استفاده** طراحی تازه گرفتند (فهرست، کارت برای هر بخش) و به‌روز شدند (تاریخ اجرا ۳۰ دسامبر ۲۰۲۶): سوپر برفی ۹۹ افغانی با کریدت موبایل، و معلوماتی که هنگام هماهنگی در واتس‌اپ می‌گیریم.
- Privacy Policy and Terms redesigned (contents card, section cards) with per-language SEO; updated (effective 2026-12-30): Barfi Super 99 AFN bought with mobile credit after WhatsApp, and what we receive when it is arranged on WhatsApp (#133).
- **قیمت سوپر برفی در همه‌جا ۹۹ افغانی** (اپ، صفحه‌ها و قیمت حساب‌پی در سرور؛ یک ثابت در `src/lib/superPrice.ts`).
- Barfi Super is 99 AFN everywhere: app, pages and the server's HesabPay price (was 50), one constant in `src/lib/superPrice.ts` (#132).

### Added
- **صفحه‌های درباره ما، بلاگ و تبلیغات** به سه زبان: فارسی (پیش‌فرض، `/about`)، پښتو (`/about/ps`) و انگلیسی (`/about/en`)؛ با سئو کامل (canonical، hreflang، Open Graph، JSON-LD، مانیفست) و دکمهٔ تغییر زبان. بلاگ و تبلیغات فعلاً «به‌زودی».
- Public info pages /about, /blog, /ads in Dari (default), Pashto (/…/ps) and English (/…/en): static HTML (src/pages), canonical + hreflang + x-default, Open Graph (new `img/og-about.png`), JSON-LD (AboutPage, Organization, breadcrumbs), manifest link, language toggle; Blog and Ads are coming-soon pages. Added to vercel.json, the sitemap, the service-worker denylist and the stale-worker guard.

### Changed (desktop rail, follow-up)
- Rail footer: all five pages linked; a small centred "ساخت لعل کامیونیتی" linking to Laal on GitHub; install button glow and sweep are gold; the rail scrolls and tightens on short desktop windows so the footer stays reachable.

### Changed (desktop rail)
- **ستون کناری دسکتاپ** (روی موبایل تغییری نیست): کارت سطح حذف شد؛ هدف روزانه و درس بعدی در یک کارت؛ دکمهٔ نصب برفی انیمیشن ملایم دارد؛ پایین: «ساخت لعل» و فهرست صفحه‌ها (درباره ما، بلاگ، شرایط استفاده، حریم خصوصی، تبلیغات).
- Desktop rail only (phones unchanged): level card removed; daily goal and next lesson merged into one card; animated install button (bounce, glow, light sweep; off with reduced motion); footer "ساخت لعل" with page links (Terms and Privacy linked; About, Blog and Ads listed until their pages exist).

### Changed
- **سئوی صفحهٔ اول**: نام «Barfi | برفی» در عنوان، مانیفست و داده‌های ساختاریافته؛ توضیح تازه، تگ‌های robots و نصب روی آیفون/اندروید، و تصویر پیش‌نمایش تازه.
- Home page SEO: the name "Barfi | برفی" in the title, manifest (`id`, `categories`), JSON-LD and Open Graph; new description, robots/application-name/Apple web-app tags, og:image type and alt, and a new 1200×630 share card (`public/img/og-card.png`).

## [0.21.1] - 2026-12-28

نسخهٔ اصلاحی برای اپ‌خانه: فایل‌های پایتون (Pyodide) دوباره داخل اپ اندروید هستند. نسخهٔ اندروید 2101.
Hotfix for AppKhana: the Python (Pyodide) files are back inside the Android app. Android versionCode 2101.

### Added
- محیط کدنویسی Python حالا تمام صفحه را می‌گیرد و دکمهٔ «بازگشت» همیشه بالای صفحه پیداست؛ ادیتور و خروجی هر کدام دکمهٔ تمام‌صفحه دارند و دکمهٔ بازگشت، حرکت برگشت اندروید یا Escape اول از تمام‌صفحه بیرون می‌آورد. تا وقتی Python بار اول آماده شود، یک اسکلتون (ادیتور، دکمه‌ها و خروجی) نشان داده می‌شود و «اجرا» غیرفعال است؛ اگر Python بار نشود، پیام روشن با «دوباره امتحان کن» می‌آید (#127)
- The Python IDE now covers the whole screen with a back button always in sight; the editor and the output each have a fullscreen toggle, and the back button, the Android back gesture or Escape leave fullscreen first. Until Python is ready the first time, a skeleton (editor, keys, Run and output) stands in and Run is disabled; a failed load shows a clear error with Retry and the small built-in Python as a way on (`src/ide/PythonIDE.tsx`, #127)

### Fixed
- فایل‌های پایتون (Pyodide) در بستهٔ اندروید هستند؛ بستهٔ 0.21.0 در اپ‌خانه آن‌ها را نداشت و درس‌های پایتون اجرا نمی‌شد.
- The Android package includes the Python (Pyodide) files again; the 0.21.0 build on AppKhana shipped without them, so Python lessons could not run.
- صفحهٔ `/download` (و حریم خصوصی و شرایط) حالا برای همه باز می‌شود؛ گوشی‌ای که سرویس‌ورکر قدیمی داشت به جای آن صفحهٔ ورود اپ را نشان می‌داد.
- `/download`, `/privacy` and `/terms` open for everyone: a phone with an older service worker showed the app's sign-in screen instead; the app now drops that worker and loads the page again (`src/lib/staticPageGuard.ts`).

## [0.21.0] - 2026-12-27

خوش‌نویسی انگلیسی، زیردوره‌های انگلیسی با آیکون هر سطح، صفحهٔ دانلود، صفحهٔ تازهٔ سوپر برفی و ورود با گوگل به نام برفی. نسخهٔ اندروید 2100.
English cursive handwriting, English sub-courses with a badge per level, a download page, a new Barfi Super page and Google sign-in under Barfi's name. Android versionCode 2100.

### Added
- **خوش‌نویسی انگلیسی (Cursive handwriting)**: ۲۱ درس در ۷ فصل، به ترتیب: اول حروف A تا Z تک‌تک (بزرگ و کوچک) و مرور، بعد کلمه‌های آسان، بعد جمله‌های کوتاه؛ با کشیدن انگشت روی صفحه و یادآوری تمرین روی کاغذ.
- Cursive handwriting sub-course of English: 21 lessons in 7 chapters, in order: every letter A to Z alone (big and small) and a review, then easy words, then short sentences, traced with a finger, with a reminder to practise on paper (`src/lib/cursive.ts`, `scripts/build_cursive.py`).
- **صفحهٔ دانلود `/download`**: نسخهٔ اندروید از اپ‌خانه و دکمهٔ APK مستقیم، آموزش نصب PWA برای اندروید و آیفون به دری، پشتو و انگلیسی، طراحی تازه با برفی سه‌بعدی.
- Download page `/download`: the Android app on AppKhana and a direct APK button, PWA install steps for Android and iPhone in Dari, Pashto and English, meta tags, JSON-LD and sitemap; modern redesign with a 3D Barfi (#122).
- **خرید سوپر برفی**: شمارهٔ واتس‌اپ ایران و کارت ایمیل پشتیبانی.
- Buy Super: an Iran WhatsApp number and a support email card.

### Changed
- **انگلیسی زیردوره دارد**: هر سطح بعد از سطح قبلی باز می‌شود، خوش‌نویسی از اول باز است، و هر زیردوره آیکون سطح خودش را دارد (ABC، A0، A1، A2، B1، B2، C1). گواهی‌نامه‌ها همچنان یکی برای هر سطح است.
- English is a course of sub-courses like software engineering: each level opens after the one before it, cursive is open from the start, and each sub-course has its own level badge (ABC, A0, A1, A2, B1, B2, C1). Certificates stay one per level.
- **صفحهٔ سوپر برفی** طراحی تازه شد: ۹۹ افغانی برای ۳۰ روز، پیام نامحدود و وقت تماس بیشتر، انیمیشن‌ها و بخش حمایت از مأموریت برفی.
- Barfi Super page redesign: 99 AFN for 30 days, unlimited messages and more call time, animations and a support-the-mission section (#123).
- **ورود با گوگل در وب** حالا نام برفی را نشان می‌دهد (پنجرهٔ گوگل و signInWithIdToken، با redirect به‌عنوان جایگزین).
- Google sign-in on the website names Barfi: Google popup button and signInWithIdToken with a nonce, redirect fallback (#119).
- متن نمونهٔ چت «پیام به برفی» به زبان جواب‌ها نوشته می‌شود.
- Text Barfi: the chat's sample text follows the answer language.
- ایمیل پشتیبانی و صفحه‌های قانونی: barfi.support@gmail.com.
- Support email on the legal pages is barfi.support@gmail.com.

## [0.20.0] - 2026-12-27

نسخهٔ اندروید 2000. استاد برفی (تماس و پیام) برای همه، سوپر برفی، و انرژی ۱۸ ساعته.
Android versionCode 2000. Barfi tutor (calls and texts) for everyone, Barfi Super, and 18-hour energy.

### Added
- **استاد برفی برای همه**: «تماس با برفی» (صدا با Gemini Live و جایگزین خودکار، لب‌خوانی سه‌بعدی) و «پیام به برفی». رایگان: روزی ۱ تماس ۲ دقیقه‌ای و ۵ پیام؛ سوپر برفی: روزی ۲ تماس ۵ دقیقه‌ای و ۳۰ پیام در هر ۱۲ ساعت. محدودیت‌ها روی سرور.
- Barfi tutor for everyone: Call Barfi (Gemini Live voice with automatic fallback, streaming voice, 3D lip sync) and Text Barfi. Free: 1 two-minute call and 5 messages a day; Barfi Super: 2 five-minute calls a day and 30 messages per 12 hours. Limits are enforced on the server.
- **صفحهٔ خرید سوپر برفی**: مزیت‌ها، قیمت، حساب‌پی «به‌زودی»، و خرید با کریدت موبایل (اول در واتس‌اپ پیام بده).
- Buy Barfi Super page: benefits, price, HesabPay "Coming soon", and buying with mobile credit (message on WhatsApp first).
- **پنل ادمین › سوپر برفی**: آمار رایگان/پولی، فهرست با جست‌وجو و فیلتر، افزودن با ایمیل (رایگان یا پولی و مدت لازم)، پایان دادن و حذف.
- Admin › Super Barfi: free vs paid analytics, searchable and filterable list, add by email (free or paid, required duration), expire and remove.

### Changed
- **انرژی در ۱۸ ساعت پر می‌شود** (هر ۳۶ دقیقه یک انرژی؛ پیش‌تر ۶ ساعت). سوپر برفی انرژی بی‌پایان دارد؛ کاربرانی که ادمین سوپر می‌کند هم.
- Energy refills in 18 hours (one point every 36 minutes; was 6 hours). Barfi Super, including admin-added Super users, has unlimited energy.
- **آمار بازدید با Google Analytics 4**: فقط نام صفحه‌ها (بدون متن معلم، ایمیل یا هر چیز نوشته‌شده)، IP ناشناس، بدون انترنت بی‌صدا خاموش. پالیسی حریم خصوصی به‌روز شد.
- Google Analytics 4 page views: screen names only (never tutor text, emails or anything typed), IP anonymised, silent when offline. Privacy policy updated.

### Fixed
- **پنل ادمین › فروش**: جایی که جدول purchases وجود ندارد، به جای خطا «هنوز فروشی نیست» نشان می‌دهد.
- Admin › Sales: shows "no sales yet" instead of failing where the purchases table does not exist.

### Added
- Install dialog pictures: the web manifest lists two phone screenshots (`screens/narrow-*.webp`, 1080x2400) and one desktop screenshot (`screens/wide-home.webp`, 1920x1200), so Chrome and Edge show the richer install sheet. They are left out of the offline precache.
- Profile trophy shelf: a picture of the shelf (`img/shelf-still.webp`) shows at once and fades out when the 3D is live; on a weak network the 3D starts 1.5 s later so the picture paints first, and without WebGL the picture stays instead of the drawn plank.

### Changed
- README rewritten: badges, live link, screenshots, course table with real lesson counts, grouped features, install steps, tech table, quick start, and maintainer setup folded into sections.
- The learner's own character is redrawn in a friendly, Duolingo-like style with a soft 3D finish: bigger round head lit from the top, large glossy eyes, a button nose, fuller hair with a shine band, and a shaded shirt. Same choices and colours as before, so every saved character keeps its look.

### Fixed
- Profile: Barfi's friends faces in the «دوستان برفی» card show each whole head centred in its circle, and the first circle is no longer cut at the edge.
- Desktop: the lesson card on the learning path opens right under the tapped lesson again (it was placed from the screen edge, not the path column, and landed under the side menu).

### Changed
- Cloud save uses far less Supabase egress: a save is skipped when the synced progress is exactly what the cloud already holds, and a save no longer asks for the whole progress blob back. With migration `0018_save_progress.sql`, `public.save_progress` answers only with the keys the server's clock checks changed (usually `{}`); until it is run, the app falls back to the older upsert.

## [0.19.0] - 2026-12-25

### Added
- **تب «محتوا» در پنل ادمین**: همهٔ دوره‌ها را بدون گذراندن بخوان؛ انتخاب دوره و زبان (دری/پشتو)، زیردوره ← فصل ← درس، متن کامل هر درس با جواب درست مشخص، مرور و امتحان و جمله‌ها و متن خواندنی هر فصل، جست‌وجو و قبلی/بعدی. پیشرفت ادمین تغییر نمی‌کند.
- Admin Content tab: read every course without taking it (course and language picker, sub-course, chapter and lesson tree, full lessons with right answers marked, chapter review, exam and extras, search, previous/next).
- **دورهٔ SEO** (۶ فصل، ۱۸ درس، بعد از وب باز می‌شود): کار موتور جست‌وجو، کلمهٔ کلیدی و قصد جست‌وجو، title و meta description، سرخط و محتوای مفید، پیوند و تصویر، robots.txt و sitemap، نشانی تمیز و canonical و ریدایرکت، Core Web Vitals، اول موبایل، hreflang برای دری و پشتو، HTTPS و noindex، JSON-LD و نتیجه‌های پیشرفته، Open Graph، بک‌لینک، جست‌وجوی محلی و Search Console.
- **دورهٔ هوش مصنوعی برای همه** (۱۲ فصل، ۳۶ درس، بدون برنامه‌نویسی و از اول باز): AI و یادگیری ماشین، AI در زندگی روزمره، چت‌بات و LLM، عکس و صدا و ترجمه، نوشتن prompt، AI در درس و کار، توهم و سوگیری و دیپ‌فیک، حریم خصوصی، استفادهٔ درست و آیندهٔ کار، بینایی ماشین و دستیار صوتی و AI چندحالته، رزومه و مصاحبه و اکسل و جلسه، سلامت و کشاورزی و آموزش، نوشتن و طراحی و ویدیو، دستیار شخصی و agent و خودکارسازی، کلاهبرداری و خانواده و انرژی و قانون.
- **دورهٔ SQL و پایگاه داده** (۶ فصل، ۱۸ درس، بعد از مقدمه باز می‌شود): جدول و SELECT و WHERE، ORDER BY و تابع‌های جمعی و GROUP BY، CREATE TABLE و INSERT و UPDATE و DELETE، NULL و قیدها، کلید خارجی و JOIN و LEFT JOIN، پرسش درون پرسش و WITH، ایندکس، تراکنش، طراحی جدول، sqlite3 در پایتون و پرهیز از SQL injection.
- **دورهٔ Git و GitHub** (۶ فصل، ۱۸ درس، بعد از مقدمه باز می‌شود): کنترل نسخه، سه جای Git، commit و پیام خوب، git log و diff، .gitignore، شاخه و merge و حل تداخل، GitHub و README و Issues، push و clone و pull، Pull Request، بازبینی کد و محافظت main، fork و متن‌باز، restore و revert و reset، stash و tag و SemVer، و GitHub Actions.
- SEO sub-course (6 chapters, 18 lessons, opens after Web): how search works, keywords and intent, title and meta description, headings and helpful content, links and images, robots.txt and sitemaps, clean URLs, canonical and redirects, Core Web Vitals, mobile-first, hreflang for Dari and Pashto, HTTPS and noindex, JSON-LD and rich results, Open Graph, backlinks, local search and Search Console.
- AI for Everybody sub-course (12 chapters, 36 lessons, no coding, open from the start): what AI and machine learning are, AI in daily life, chatbots and LLMs, images, voice and translation, prompting, AI for study and work, hallucinations, bias and deepfakes, privacy, fair use and the future of work, computer vision, voice and multimodal AI, CVs, spreadsheets and meetings, health, farming and learning, writing, design and video, assistants, agents and automation, scams, family and AI energy and law.
- SQL and Databases sub-course (6 chapters, 18 lessons, opens after the Introduction): tables, SELECT and WHERE, ORDER BY, aggregates and GROUP BY, CREATE TABLE, INSERT, UPDATE and DELETE, NULL and constraints, foreign keys, JOIN and LEFT JOIN, subqueries and WITH, indexes, transactions, table design, sqlite3 from Python and avoiding SQL injection.
- Git and GitHub sub-course (6 chapters, 18 lessons, opens after the Introduction): version control, Git's three areas, commits and messages, log and diff, .gitignore, branches, merging and conflicts, GitHub, README and issues, push, clone and pull, pull requests, code review and branch protection, forks and open source, restore/revert/reset, stash, tags and SemVer, GitHub Actions.

### Fixed
- صفحهٔ دوستان: کارت‌های آمار حالا بدون خانهٔ خالی در یک ردیف جا می‌شوند و عکس پیش‌فرض (پنجه) دایره را پر می‌کند.
- پروفایل: چهرهٔ دوستان برفی در کارت «دوستان برفی» حالا وسط دایره و پر است، بدون فضای خالی کنارش.
- Profile: the Barfi friends faces now fill and centre in their circles, with no empty crescent beside them.
- Learner page: the stat boxes now fit one row with no empty cell, and the default paw fills the avatar circle.

### Changed
- مهندسی نرم‌افزار: برگهٔ دوره به‌جای مباحث، دوره‌های فرعی را با تصویر نشان می‌دهد (زدن بازش می‌کند، نگه‌داشتن جزئیاتش را نشان می‌دهد: چه یاد می‌دهد، چه پیش‌نیازی دارد و فصل‌هایش با پیشرفت)؛ کارت دورهٔ فرعی بالای مسیر برداشته شد.
- Software engineering: the course sheet lists the sub-courses as picture cards in place of topics (a tap opens one, a long press shows its details: what it teaches, what it needs, its chapters with progress); the sub-course card above the path is gone.

## [0.18.0] - 2026-12-24

نسخهٔ اندروید ۰.۱۸.۰: مهندسی نرم‌افزار در شش دورهٔ فرعی، محیط برنامه‌نویسی پایتون، ۳۰ درس تازهٔ پایتون، دورهٔ دسترس‌پذیری، و برگشت علم داده.

### Added
- **مهندسی نرم‌افزار (پیش‌تر «برنامه‌نویسی») در شش دورهٔ فرعی جدا** با تصویر خودشان: مقدمه، وب، پایتون، ساختمان داده، الگوریتم و علم داده. وب، پایتون و ساختمان داده بعد از مقدمه باز می‌شوند، الگوریتم بعد از ساختمان داده و علم داده بعد از پایتون؛ دوره‌های باز را می‌شود هم‌زمان پیش برد.
- **۳۰ درس تازهٔ پایتون** در ۱۰ فصل تازه (رشته‌ها، لیست‌ها، تاپل و مجموعه و دیکشنری، حلقه‌ها، تابع‌ها، خطاها، فایل و JSON، کتابخانهٔ استاندارد، کلاس‌ها، جنریتورها و یک پروژه)؛ روی‌هم ۳۹ درس.
- **محیط برنامه‌نویسی پایتون**: نوشتن، دادن ورودی و اجرای برنامه با پایتون ۳ واقعی (Pyodide، همراه خود برنامه و بدون CDN)، با رنگ‌بندی کد، شمارهٔ خط، ردیف کلیدهای نشانه، فایل‌های ذخیره‌شده روی دستگاه و مثال‌های آماده. در WebView های قدیمی مفسر کوچک خود برفی کار می‌کند.
- **دورهٔ دسترس‌پذیری** (۶ فصل، ۱۸ درس، بعد از وب باز می‌شود): WCAG و POUR، فناوری‌های کمکی، HTML معنایی، lang/dir، متن جایگزین و زیرنویس، کنتراست و رنگ، صفحه‌کلید و فوکوس، ARIA، فرم‌ها، حرکت، موبایل و شبکهٔ کند، و آزمایش.
- **علم داده دوباره آمد**، این بار به شکل دورهٔ فرعی (۱۳ فصل، ۳۹ درس)؛ پیشرفت قبلی علم داده دوباره حساب می‌شود.
- Software Engineering (was Programming) is made of six independent sub-courses, each with its own picture: Introduction, Web, Python, Data Structures, Algorithms and Data Science. Web, Python and Data Structures open after the Introduction, Algorithms after Data Structures, Data Science after Python; open sub-courses run side by side.
- Python sub-course: 30 new lessons in 10 new chapters (strings, lists, tuples/sets/dicts, loops, functions, errors, files and JSON, the standard library, classes, generators and a project): 39 lessons in all.
- Python IDE: write, give input to and run programs in real Python 3 (Pyodide, shipped with the app, no CDN), with syntax colours, line numbers, a symbol key row, files kept on the device and starter examples. Old WebViews fall back to Barfi's small interpreter.
- Accessibility sub-course (6 chapters, 18 lessons, opens after Web): WCAG and POUR, assistive tech, semantic HTML and landmarks, lang/dir, alt text and captions, contrast and colour, keyboard and focus, ARIA, live regions, forms, motion, mobile and slow networks, testing.
- Data Science is back, as a sub-course (13 chapters, 39 lessons); old data science progress counts again.

### Changed
- **شبکهٔ ضعیف** (صرفه‌جویی داده، 2G/3G، اتصال کند یا دانلود کند سه‌بعدی): کاراکترهای سه‌بعدی فوراً تصویرشان را نشان می‌دهند، صفحهٔ شروع و ورود بدون سه‌بعدی باز می‌شوند و بستهٔ آفلاین صبر می‌کند؛ در هر شبکه اگر مدل سه‌بعدی تا ۱.۲ ثانیه نرسد تصویرش دیده می‌شود. فونت‌های صفحهٔ شروع دیگر جلوی متن را نمی‌گیرند.
- نشان‌های تیک و قفل دوره‌های فرعی وسط‌چین شدند.
- تغییر زبانه‌ها از سمتی که لمس شده می‌لغزد؛ کد همهٔ زبانه‌ها در وقت بیکاری از پیش بار می‌شود.
- پروفایل: فاصله میان کارت نام و قفسهٔ جایزه‌ها.
- Weak network (data saver, 2G/3G, a slow link, or a slow 3D download this session): 3D characters show their picture at once instead of an empty box, the splash and sign-in gate skip the 3D, and the offline pack waits; on any network a 3D moment shows its picture after 1.2 s if its model is still loading. Splash fonts no longer block text.
- The sub-course tick and lock badges are centred.
- Tab changes slide in from the tapped side; every tab's code preloads while idle.
- Profile: space between the name card and the trophy shelf.

## [0.17.9] - 2026-12-23

نسخهٔ اندروید ۰.۱۷.۹: دورهٔ ترکی از صفر تا C1، پرچم کشورها برای دوره‌های زبان، و اصلاح‌های پښتو.

### Added
- **دورهٔ زبان ترکی از صفر تا C1** به دری و پښتو: الفبا و حرف‌های ç ğ ı İ ö ş ü و کلمه‌های اول (A0)، بعد A1 تا C1 با همان درس‌ها، مرورها، امتحان‌ها، جمله‌ها و متن‌های خواندنی دوره‌های انگلیسی و آلمانی؛ تلفظ با صدای ترکی دستگاه (tr-TR)، تمرین شنیدن و گفتن، کلمه‌های یادگرفته، ماموریت‌ها، امتیاز، گواهی‌نامه‌ها، و تعیین سطح و «چرا ترکی؟» در شروع (تحصیل یا کار در ترکیه، خانواده، سفر، تجارت). صفحه‌کلید کوچک ç ğ ı İ ö ş ü بالای جواب‌های نوشتنی، جواب‌ها با c g i o s u هم قبول می‌شوند و İ/I درست کوچک می‌شوند. اگر صدای ترکی نصب نباشد، مثل آلمانی یک بار با دکمهٔ «نصب» پرسیده می‌شود. امتحان‌های آزمایشی به شکل TYS (Okuma، Dinleme، Yazma) با وقت معین؛ فقط تمرین، نه امتحان رسمی.
- **Turkish course from zero to C1** in Dari and Pashto (`content/courses/tr`, built by `scripts/build_tr.py` from
  `scripts/tr_data_*.py`): the alphabet with ç ğ ı İ ö ş ü and first words (A0), then A1 to C1 with the same lessons,
  reviews, exams, sentence and reading material as English and German. Read aloud and heard in Turkish (`tr-TR`).
  Typed and heard answers are Turkish-case-aware (İ → i, I → ı) and accept c g i o s u for ç ğ ı ö ş ü; Turkish
  words stay left-to-right inside Dari and Pashto text; a ç ğ ı İ ö ş ü key row (capitals with shift) sits above
  typed answers. XP, streak, words learned, the words quest, certificates ("Turkish B1"), share cards, onboarding
  placement and Turkish "why" reasons (study or work in Türkiye, family, travel, business) work as in German. The
  voice prompt now serves every course that needs its voice (`lib/courseVoice.ts`): Turkish asks only when no Turkish
  voice is installed (Install opens `TextToSpeech.openInstall()`) and never once one is found. TYS-style practice
  exams per level (Okuma, Dinleme, Yazma; ids `tys-a1` …), labelled practice for the Türkçe Yeterlik Sınavı (TYS),
  not official. German-only parts (der/die/das colours, article drill, plurals) stay German-only. Course order:
  programming, English, German, Turkish. German and Turkish now share one builder, `scripts/lang_course.py`
  (German's output is unchanged).
- **پرچم کشورها برای دوره‌های زبان**: انگلیسی با پرچم بریتانیا، آلمانی با پرچم آلمان و ترکی با پرچم ترکیه، در همان نشان گرد و براق؛ برنامه‌نویسی همان نشان </> را دارد.
- **Flags for the language courses**: English shows the UK flag, German the German flag and Turkish the Turkish flag,
  drawn as inline SVG on the same rounded glossy badge (not emoji, which many phones can't show), everywhere a course
  badge appears (course picker and sheet, onboarding, profile). Programming keeps its </> badge.

### Fixed
- صفحهٔ دوره دیگر برای دوره‌هایی که بخش بزرگ ندارند تعداد «بخش» را برابر با تعداد «فصل» نشان نمی‌دهد (مثلاً «۶۲ بخش» و «۶۲ فصل» در آلمانی)؛ تعداد بخش‌ها فقط وقتی دوره واقعاً بخش داشته باشد دیده می‌شود.
- The course sheet no longer shows a big-units count equal to the chapters count for courses without big units
  (e.g. "62 units" and "62 chapters" for German); the units count shows only when the course really has groups.
- پښتو: ۲۶ اصلاح د اصلي ویونکي له خوا د الماني کورس په متنونو کې (لکه «سهار مو په خیر»، «تفریح»).
- Pashto: 26 native-speaker corrections in the German course (e.g. «سهار مو په خیر», «تفریح»).

## [0.17.8] - 2026-12-23

### Added
- **دورهٔ زبان آلمانی از صفر تا C1** به دری و پښتو: الفبا، اوملاوت‌ها و ß و کلمه‌های اول (A0)، بعد A1 تا C1 با همان درس‌ها، مرورها، امتحان‌ها، جمله‌ها و متن‌های خواندنی دورهٔ انگلیسی؛ تلفظ با صدای آلمانی دستگاه (de-DE)، تمرین شنیدن و گفتن، کلمه‌های یادگرفته، ماموریت‌ها، گواهی‌نامه‌ها و تعیین سطح در شروع (از صفر، یا از A1 برای کسی که کمی آلمانی بلد است).
- **German course from zero to C1** in Dari and Pashto (`content/courses/de`, built by `scripts/build_de.py` from
  `scripts/de_data_*.py`): the alphabet, umlauts and ß and first words (A0), then A1 to C1 with the same lessons,
  reviews, exams, sentence and reading material as English. Read aloud and heard in German (`de-DE`): the device
  voice, speech recognition and the voice picker follow the current course. Typed answers accept ä ö ü ß and also
  ae oe ue ss; German words with umlauts stay left-to-right inside Dari and Pashto text. XP, streak, levels, words
  learned, the words quest (now English and German), certificates ("German A1"), share cards and onboarding
  placement (from zero, or straight to A1) work as in English; the interface says «به آلمانی» / «په الماني» where
  English says «به انگلیسی» / «په انګلیسي».
- **صدای آلمانی**: اگر روی دستگاه صدای آلمانی نصب نباشد، در اولین درس آلمانی برفی با مهربانی می‌گوید چرا لازم است؛ در اندروید دکمهٔ «نصب» صفحهٔ دانلود صدای خود گوشی را باز می‌کند و در وب راهنمای نصب را نشان می‌دهد. با «بعداً» حداکثر روزی یک بار دوباره می‌پرسد و وقتی صدا نصب شد دیگر هرگز نمی‌پرسد.
- **German voice prompt**: on a German lesson, if the device has no German voice (Android: the text-to-speech engine
  must support `de-DE` and list a German voice; web: `speechSynthesis.getVoices()`), a friendly prompt with Barfi in
  3D explains why. On Android, Install calls `TextToSpeech.openInstall()` (the phone downloads its own voice pack);
  the website shows where to add one. It re-checks on resume and focus and closes itself once the voice is there;
  found once, it never shows again; after Later, at most once a day (`lib/germanVoice.ts`,
  `components/GermanVoicePrompt.tsx`). Voice packs are part of the system: none is bundled in the APK, and Barfi
  ships no speech engine.
- **رنگ der/die/das**: در درس‌های آلمانی اسم‌ها به رنگ حرف تعریفشان دیده می‌شوند (der آبی، die سرخ، das سبز، جمع مثل die)، در کارت کلمه‌ها، جمله‌ها، مرورها و فلش‌کارت‌ها؛ برای کسانی که رنگ‌ها را از هم تشخیص نمی‌دهند کنار هر اسم یک حرف کوچک (r، e، s) هم هست. تمرین تازهٔ «کدام حرف تعریف؟» (der، die یا das) با اسم‌های هر درس در تمرین‌های درس آلمانی آمده است.
- **der/die/das colours**: German nouns are coloured by their article (der blue, die red, das green, plurals like
  die) in concept cards, lesson phrases, review match boards, questions and flashcards, with a small marker letter
  (deR, diE, daS) so colour is never the only sign, and a colour key above a lesson's words. Sentences colour only
  nouns the course teaches, by their gender, never by a case form of the article. A new "Which article?" drill
  (der/die/das, built at runtime from each lesson's nouns: two per lesson at A0–A1, one later) is mixed into German
  lesson practice and comes back in reviews and practice when missed (`lib/german.ts`, `components/DeText.tsx`).
- **دکمه‌های ä ö ü ß**: بالای هر جواب تایپی در دورهٔ آلمانی یک ردیف دکمه برای ä ö ü ß (و Ä Ö Ü با دکمهٔ ⇧) هست که حرف را همان‌جا که مکان‌نما است می‌نویسد.
- **Umlaut keys**: a row of ä ö ü ß (and Ä Ö Ü with ⇧) above typed answers and the listening answer in the German
  course; a key types at the cursor (replacing a selection) without closing the keyboard (`components/UmlautKeys.tsx`).
- **اسم با جمعش**: کارت کلمه‌ها و فلش‌کارت‌های آلمانی اسم را با جمعش نشان می‌دهند («der Tisch, die Tische»)؛ اگر جمع معلوم نباشد فقط مفرد.
- **Nouns with their plural**: German concept cards and flashcards show «der Tisch, die Tische» from
  `scripts/de_plurals.py` (singular only when no plural is listed). `scripts/build_de.py` writes `plural`,
  `pluralOnly` and the article of bare nouns (`article`, from its `ARTICLES`) into each concept, and now also reads
  `scripts/de_data_extra.py` (chapters join an existing section, or a new section is placed by CEFR level).
- **امتحان آزمایشی گوته**: برای هر سطح A1، A2، B1، B2 و C1 یک امتحان آزمایشی با وقت معین و سه بخش Lesen، Hören و Schreiben، از امتحان‌ها، جمله‌ها و متن‌های همان سطح؛ برای قبولی ۶۰٪ لازم است، مثل گوته، و XP می‌دهد. امتحان رسمی نیست؛ فقط تمرین برای Goethe-Zertifikat است.
- **Goethe practice exams**: in the German practice hub, one timed mock exam per level (A1, A2, B1, B2, C1; 15 to
  30 minutes) with Lesen (a reading text, correct sentence, meaning), Hören (choose what the voice said, type what you
  hear; left out where the device cannot speak) and Schreiben (write the sentence, type the word, build a sentence),
  drawn fresh each attempt from the level's unit exams, lessons and more.json. Pass mark 60% like the
  Goethe-Zertifikat; unanswered items count as wrong when time runs out. Pays exam XP (replay XP after the first
  pass, no unit bonus), spends no energy, counts for quests and stats, and never touches the path, placement or
  certificates. Labelled as practice for the Goethe-Zertifikat, never as the official exam (`lib/goethe.ts`).

### Removed
- **دورهٔ علم داده حذف شد**؛ یادگیرنده‌های آن به دورهٔ برنامه‌نویسی منتقل می‌شوند و پیشرفت و تنظیماتشان بدون خطا باز می‌شود.
- **Data science course removed** (`content/courses/ds`, its packs, `scripts/build_ds.py`, `scripts/ds_data_*.py` and
  its daily quests). Saved progress, settings and backups that point at it (`"ds"`) open the programming course;
  a removed quest left in today's list is swapped for one that exists.

## [0.17.7] - 2026-12-23

نسخهٔ اندروید 1707. همهٔ شخصیت‌های سه‌بعدی داخل برنامه هستند و از اولین باز شدن بدون اینترنت کار می‌کنند.
Android versionCode 1707. Every character's 3D ships inside the APK again (#94); nothing downloads after install.

### Changed
- **همهٔ شخصیت‌های سه‌بعدی داخل برنامه** (تصمیم مالک): مدل‌ها و چهره‌های سه‌بعدی هر پنج شخصیت دوباره داخل APK هستند؛ دیگر چیزی پس از نصب دانلود نمی‌شود.
- **Every character's 3D ships inside the APK** (owner decision): the 3D models and faces of all five characters are
  bundled again (about 14 MB), so every character is 3D from the first open, offline. The background download after
  install (`lib/assetStore.ts`) is removed, and the copy older versions downloaded is deleted once to free space.
  `scripts/check-offline-assets.ts` now fails the APK build if any character's 3D is missing.

## [0.17.6] - 2026-12-23

نسخهٔ اندروید 1706. نمای تازهٔ برفی به برنامه می‌آید: حالت تاریک سرمه‌ای، بازخورد نرم‌تر پاسخ‌ها، دوستان سه‌بعدی در صفحه‌های خالی و قفسهٔ جایزه‌ها در پروفایل.
Android versionCode 1706. Brings the visual refresh (#92) to the app.

### Changed
- **نمای تازه** (#92): نشانه‌های طراحی یکسان، حالت تاریک سرمه‌ای، بازخورد آرام‌تر پاسخ با سر تکان دادنِ سه‌بعدی، دوستان سه‌بعدی در صفحه‌های بارگذاری، خالی و خطا، قفسهٔ جایزه‌ها در پروفایل و بودجهٔ حرکت.
- **Visual refresh** (#92): shared design tokens, a navy night dark mode, gentler answer feedback with a 3D nod, 3D
  friends on loading, empty and error screens, a trophy shelf on Profile, and a motion budget.

## [0.17.5] - 2026-12-22

نسخهٔ اندروید 1705. برنامهٔ کوچک‌تر که سه‌بعدیِ شخصیت‌ها را پس از نصب دانلود می‌کند، صفحهٔ ورود تازه با کوه‌های برفی، اصلاح متن‌های پشتو، زمانِ مطمئن از سرور و هفته‌ای که از شنبه آغاز می‌شود به برنامه می‌آید.
Android versionCode 1705. Brings the smaller APK with the characters' 3D downloaded in the background after install
(#86), the snowy mountain sign-in screen (#88), the owner's Pashto review (#89), server-trusted time and the Saturday
week (#90) to the app.

### Security
- **Server-trusted time** (`lib/clock.ts`, `lib/nativeClock.ts`, `BarfiClockPlugin.java`,
  `supabase/migrations/0016_server_time.sql`): changing the phone's date or time no longer grants a streak day, refills
  energy, opens a new day's quests or keeps Barfi Super running. The app's clock is pinned to the server and counts on a
  monotonic counter (Android: `SystemClock.elapsedRealtime()`); runs finished offline are placed in time by the server
  on reconnect; every save is checked (`progress_time_guard`) and anything a changed clock granted is quietly not kept.
  Run 0016 in the Supabase SQL editor. See `docs/SERVER_TIME.md`.

### Added
- **Mountain sign-in screen** (#88, `WelcomeGate` in `src/components/Account.tsx`): a snowy mountain background
  (`public/img/signin/mountains.webp`, 106 KB) with the live 3D Barfi from the splash above the logo and wordmark, a
  white *Continue with Google* pill and a dark *Continue with email* pill, then the legal links; the email form sits on a
  dark glass card. Google and email only, as before. Reuses the bundled splash model, so no new download. New string
  `continueEmail`.

### Changed
- **Smaller APK; characters' 3D downloads after install** (#86, `src/build/heavyAssets.ts`, `src/lib/assetStore.ts`):
  only the splash Barfi, its faces and fonts, 2D pictures and sounds ship in the APK; the other characters' 3D files
  (about 14 MB) download in the background on every open, before or without sign-in, in resumable 512 KB pieces checked
  against `asset-manifest.json` hashes, and are kept in the app's private storage. Until a character has arrived, its
  still 2D picture shows; the next screen draws it in 3D. `scripts/check-offline-assets.ts` fails the APK build if a
  splash file is missing, a character's 3D is bundled, or anything loads from a remote URL or CDN.
- **Pashto review** (#89): the owner's reviewed Pashto sheet applied, 64 corrections across app text and lessons.
- **هفته از شنبه آغاز می‌شود** (شنبه تا جمعه): چالش‌های هفته، نوار هفتهٔ رشته، نمودار هفته، لیگ و گزارش هفته.
- **The week starts on Saturday** (Saturday to Friday, the Afghan week) everywhere: weekly challenges and weekly XP, the
  streak week strip and the daily streak screen, the week chart, the league week, the weekly recap and the admin charts
  (Kabul days). One shared helper, `lib/week.ts`. Run `supabase/migrations/0017_saturday_week.sql` (additive).

## [0.17.4] - 2026-12-22

نسخهٔ اندروید 1704. صفحهٔ آغاز تازه با برفیِ سه‌بعدی، نوار پایین تازه با برف، و اصلاح‌های صفحهٔ مدیریت به برنامه می‌آید.
Android versionCode 1704. Brings the launch splash with 3D Barfi and the liquid tab bar with snow (#81), the admin page
fixes (#82), the splash timing and preload changes (#83, #85) and the protected first admin (#84) to the app.

### Security
- **The first admin can't be removed** (`supabase/migrations/0015_protect_first_admin.sql`, `lib/adminConfig.ts`):
  `admin_remove` refuses minanakwali@gmail.com and triggers on `public.admins` block deleting, renaming or truncating
  that row. The Admins tab lists it first with no remove button. Run 0015 in the Supabase SQL editor.

### Added
- **صفحهٔ آغاز، نسخهٔ ۲:** نوشته‌ها با فونت‌های تمیز و واضح (وزیرمتن برای «برفی» و شعار، Inter برای نوشته‌های لاتین)،
  برفی کمی کوچک‌تر و با فضای بیشتر، و دست تکان دادنش حالا کنار صورت و جلوتر است و دیگر پشت سرش نمی‌رود. صفحهٔ آغاز
  هر بار پخش می‌شود و در برنامهٔ اندروید، اگر بیش از یک دقیقه بیرون بوده باشی، دوباره پخش می‌شود و تو همان‌جا می‌مانی.
- **Splash v2:** typography rebuilt: the wordmark, tagline, "BARFI" and footer use self-hosted, subset, preloaded fonts
  (Vazirmatn 800/400, Inter 600/500; `public/fonts/splash/`, about 10 KB, `font-display: block`), so there is no
  fallback flash; crisp text with one shine sweep, no blur, glow or text-shadow. Barfi is about 65% of his old size on
  screen. The wave in `splash_notice_1` now stays beside and in front of the head (it used to pass behind it), checked
  per frame by `art3d/splash/wave_probe.py`, which `build.sh` runs. The splash never skips (no storage flag) and, in the
  Android app, plays again over the current screen after more than 60 s in the background.
- **صفحهٔ آغاز تازه:** هر بار که برنامه یا سایت باز می‌شود، حدود ۳ ثانیه برفیِ سه‌بعدی با گوشی‌اش دیده می‌شود: به گوشی
  نگاه می‌کند، سرش را بالا می‌آورد و تو را می‌بیند، تعجب می‌کند، پلک می‌زند، لبخند می‌زند و دست تکان می‌دهد؛ با برف،
  نور نرم و درخشش. پایین صفحه نشان لعل کامیونیتی و «Made with ❤️ by Laal Community» است.
- **Launch splash with a live 3D Barfi** (web and Android): plays on every open for at least 3.2 s (`SPLASH_MIN_MS`)
  and stays while the app is still loading, never longer. Barfi (the owner-approved rig) holds a phone with the logo
  on its back; clip `splash_notice_1`: looks at the phone, looks up at you (surprised → blink → grin), ear twitch,
  a wave, then `splash_idle_1` loops. Drifting snow, a soft glow and sparkles in the same WebGL scene; the name
  animates in with a shine. Low-end phones: capped pixel ratio, no antialiasing, fewer flakes, one face texture.
  Without WebGL, with reduced motion or data saver, or when the model is slow, a still render of the same 3D model.
  Footer: Laal Community logo and "Made with ❤️ by Laal Community" (owner's text), above the safe area.
  Model, Blender source and scripts: `art3d/splash/` (`build.sh`); GLB `public/3d/splash/barfi-splash.glb` (670 KB,
  meshopt, runtime-cached by the service worker).
- **Bottom tab bar restyled:** a white, rounded, floating bar; the selected tab rises into a filled Barfi-blue circle
  in a curved notch carved into the bar, and both slide to the new tab. Follows the measured tab centre, so RTL and
  LTR line up; keeps the safe-area insets; winter's snow cap opens around the notch.

### Changed
- **Launch splash timing** (#83, #85): Barfi stays on screen at least 3.2 s counted from when he appears, not from
  navigation start; the splash waits up to 6 s after first paint for the 3D model, then shows the 3D still render. The
  splash 3D files start downloading at first paint, and the other characters' 3D waits until the splash Barfi is on
  screen.
- **Admin page on phones** (#82): recent sign-ups show name, email and sign-in provider (from `admin_users()`, no
  migration); wide tables can no longer widen the page; learners are always shown as cards on phones.
- Android: the native launch screen is now a plain background in the splash's colour (no icon or badge) and hands
  over to the web splash at once, so there is one splash and no white flash.

### Fixed
- Cheap phones (one shared face texture): a face swap no longer overwrites the first face's pixels, so "neutral"
  stops showing the last face (e.g. a blink) on the 3D characters.

## [0.17.3] - 2026-12-21

نسخهٔ اندروید 1703. جشن روزهای پیاپی دیگر گم نمی‌شود، و ترتیب سؤال‌ها در هر درس تازه چیده می‌شود تا پاسخ درست/نادرست قابل حدس نباشد.
Android versionCode 1703. Brings the streak-celebration fix (#78) and the per-session question order (#79) to the app.

### Fixed
- **جشن روزهای پیاپی دیگر گم نمی‌شود:** اگر پایان درس پیش از رسیدن به صفحهٔ شعلهٔ روزهای پیاپی بسته یا دوباره باز می‌شد،
  جشن آن روز از دست می‌رفت و درس بعدی هم آن را نشان نمی‌داد. حالا روز فقط وقتی «دیده‌شده» حساب می‌شود که صفحهٔ روزهای
  پیاپی واقعاً دیده شود، و اگر دیده نشده باشد، درس موفق بعدی همان روز آن را نشان می‌دهد (مثلاً از ۵ به ۶). در هر روز
  پیاپی کاغذ رنگی هم می‌ریزد.
- **The daily streak celebration is no longer lost** (owner report, 2026-12-21: day 6, no streak animation). The day
  was marked as celebrated in `finishRun` when the lesson ended, before the streak step was on screen, and only a run
  that itself grew the streak could show it. A lesson end that never reached the streak step (the app closed,
  reloaded or killed first) used up the day, and later lessons that day could not show it. Now the streak screen
  marks the day itself (`markStreakShown`, from the end sequence's streak step or the daily/milestone card), and a
  passed lesson on a day whose streak was already extended but not yet celebrated plays it, rolling from yesterday's
  count (`streakFrom`). Daily streak days also get confetti on the stamp. Tests: `lib/streakMoment.test.ts`
  (shield-covered day 6 regression), `celebrate/EndSequence.test.tsx`.
- **پاسخ سؤال‌های درست/نادرست دیگر قابل حدس نیست:** در محتوا، جملهٔ نادرست معمولاً پیش از اصلاح درستش آمده بود، برای همین
  «اولی همیشه نادرست و دومی همیشه درست» بود. حالا هر بار که درس یا امتحان باز می‌شود، ترتیب سؤال‌ها تازه چیده می‌شود و
  دو سؤال درست/نادرست تا جای ممکن پشت سر هم نمی‌آیند. خود سؤال‌ها و پیشرفت تو همان است.
- **True/false answers are no longer predictable by position** (owner report, 2026-12-21: "the first one is always
  false and the second one is always true"). Content puts the false statement before its true correction (346 lesson
  files read F then T), and sessions asked questions in authored order. Every session (lessons, reviews, exams,
  practice) now orders its questions with a per-session seed (`lib/questionOrder.ts`): only question steps move and
  only into question slots; word work stays before sentence work (true/false counts as word work); reading questions
  stay after their text; two true/false items are kept apart when possible, so a correction never directly follows
  its statement. Same questions, same ids (mistakes and spaced repetition unchanged). The True/False buttons keep
  their places. Across the real courses the first true/false item asked in a mixed lesson was false 62% of the time
  and the second true 72%; now each position is about half and half over seeded sessions
  (`lib/questionOrder.test.ts`).

### Changed
- **راهنمای انتشار و ابزار امضا در مخزن:** مراحل ساختن، امضا، بررسی و انتشار نسخهٔ اندروید (GitHub و AppKhana) حالا در
  `docs/RELEASING.md` نوشته شده و ابزارهایش در `scripts/release/` است. کلید امضا و رمزهایش هرگز در مخزن نمی‌آید.
- **Release tooling and docs in the repo** (`docs/RELEASING.md`, `scripts/release/`): `sign-apk.sh` signs the unsigned
  CI APK with apksigner (keystore, alias and passwords from env vars only) and checks signer and alignment;
  `zipalign_check.py`, `verify-apk.py` (androguard: package, versionName/versionCode, not debuggable, signer) and the
  pre-merge `check.sh`. The release workflow no longer attaches a debug-signed APK when the `ANDROID_KEYSTORE_*`
  secrets are missing, so `releases/latest/download/barfi.apk` stays release-signed. `.gitignore` keeps keystores,
  `keystore.properties` and `.idsig` files out.

## [0.17.2] - 2026-12-21

نسخهٔ اندروید 1702. دکمه‌ها و نوارهای پایین دیگر زیر نوار ناوبری اندروید نمی‌روند، به‌همراه گزارش فروش و خطاها در صفحهٔ مدیریت و پشتیبان‌گیری شبانه.
Android versionCode 1702. Brings the navigation-bar fix (#76) to the app, plus admin sales and error reports, nightly backups and SEO files.

### Added
- **گزارش فروش در صفحهٔ مدیریت:** زبانهٔ تازهٔ «فروش» با درآمد پرداخت‌شده، تعداد خریدها و خریداران، خریدهای در انتظار،
  ناموفق و نیازمند بررسی، نمودار درآمد روزانه، هفتگی و ماهانه، پرفروش‌ترین‌ها، و ۵۰ خرید تازه با ایمیل خریدار و دریافت CSV.
  اگر هنوز فروشی نبوده، یک پیام دوستانه نشان می‌دهد.
- **Sales reports on the admin page** (`supabase/migrations/0013_admin_sales.sql`, `lib/adminSales.ts`,
  `screens/admin/SalesPanel.tsx`): `admin_sales(p_days)`, SECURITY DEFINER and `is_admin()`-gated, reads
  `public.purchases` only (the HesabPay flow is untouched) and returns all-time and in-range totals, counts by status,
  paid revenue per day (every day), week and month, top products, and the 50 newest purchases with the buyer's email. A
  "Sales" tab shows summary cards, revenue and purchase charts (the admin `Chart`), top products, the latest purchases
  (table when wide, cards on a phone) and a CSV download (BOM, formula-safe). With no purchase ever it shows an empty
  state; before the migration is run it says to run 0013.
- **ثبت خطاهای برنامه، بی‌سرویس پولی:** وقتی برنامه (سایت یا اندروید) به خطا می‌خورد، خطا بی‌نام و بی‌ایمیل در Supabase
  ثبت می‌شود و مدیرها در زبانهٔ «خطاها» آن را گروه‌بندی‌شده می‌بینند (تعداد، آخرین بار، صفحه، نسخه). اگر صفحه‌ای خراب شود،
  به جای صفحهٔ سفید یک پیام کوتاه با دکمهٔ «دوباره باز کن» دیده می‌شود.
- **Error monitoring** (`supabase/migrations/0014_client_errors.sql`, `lib/errorReport.ts`,
  `components/ErrorBoundary.tsx`, `api/_lib/errlog.ts`, `screens/admin/ErrorsPanel.tsx`): `public.client_errors`
  (RLS on, no policies, no grants to anon/authenticated) is written only by `log_client_error(...)`, SECURITY DEFINER,
  callable by anon and authenticated: user id from the session, message/stack/route/version/user agent cut to fixed
  lengths, one row per error fingerprint per UTC day with a count, at most 30 counted reports of one error a minute and
  120 new errors a minute overall; rows older than 90 days are cleared. `admin_errors(p_days)` (admin only) groups them.
  The app reports `window` errors, unhandled rejections and React render crashes (new error boundary with a reload
  card), debounced (2 s batch), deduplicated (once a minute per error, 20 a session), scrubbed (emails, tokens, ids,
  query strings; the route is the path and `?view=` only), off without Supabase and off for the session if the RPC is
  missing. `api/teacher.ts` logs Gemini failures to the same table when `SUPABASE_SERVICE_ROLE_KEY` is set. Admin
  "Errors" tab: count, last seen, message, page, version, platform, stack on demand.
- **پیدا شدن در گوگل:** سایت حالا فایل‌های `robots.txt` و `sitemap.xml` واقعی دارد (پیش از این، صفحهٔ برنامه به جای
  آن‌ها باز می‌شد)، و صفحهٔ اصلی نشانی اصلی (canonical) و اطلاعات ساخت‌یافته برای نتیجه‌های جستجو دارد.
- **robots.txt and sitemap.xml** (`src/build/seo.ts`, `vite.config.ts`, `vercel.json`): written at build time, so the
  sitemap lists this build's public pages (home, `/privacy`, `/terms`; the noindex `/i/` invite links are left out) with
  the build date. robots.txt allows the site, disallows `/api/`, `/auth/`, `?code=` and `?view=admin`, and names the
  sitemap. Vercel's catch-all rewrite and the service worker's navigation fallback no longer answer them with the app
  shell, and Vercel sends `text/plain` and `application/xml`. `index.html` gains a canonical link and JSON-LD (WebSite,
  MobileApplication, EducationalOrganization). No hreflang: the app has no per-language URLs.
- **بخش تلفظ انگلیسی در تمرین:** ۱۱ صدای سخت برای فارسی‌زبان‌ها و پشتوزبان‌ها (v و w، دو نوع th، ship و sheep، bad و bed،
  cup و cop، p و b، شروع با sp/st/sk، پایان ‑ed، تکیهٔ کلمه، حرف‌های بی‌صدا): راهنمای «چطور بگویی»، پخش عادی و آهسته،
  آزمونک «کدام را شنیدی؟» و «بگو» با میکروفون.
- **English pronunciation lab** (`screens/Pronunciation.tsx`, `lib/pronunciation.ts`): a "Pronunciation" card on the
  Practice hub of the English course opens 11 sound topics chosen for Dari and Pashto speakers. Each has a how-to (mouth,
  lips, tongue) in Persian and Pashto, minimal pairs or practice words (stress and silent letters marked), normal and
  slow playback, a five-question "which did you hear?" quiz, and "say it" with speech recognition (tells you when it
  heard the other word of the pair). No XP or hearts; its styles load only with it.
- **پیش‌نمایش گواهی‌نامه:** اگر هنوز گواهی‌نامه‌ای نداری، صفحهٔ گواهی‌نامه‌ها یک نمونه با نام خودت و سطح بعدی‌ات نشان می‌دهد،
  همراه با پیشرفتت تا گواهی‌نامهٔ بعدی و سه قدم برای گرفتنش.
- **Certificate preview** (`share/ShareMoments.tsx` → `CertPreview`, `share/milestones.ts` → `trackProgress`): with no
  certificate yet, the certificates page draws a sample certificate (the learner's name, their next level, a "Sample"
  ribbon), their progress toward it (units finished of the level's units, or "only the final exam is left") and three
  steps to earn it. Persian, Pashto and English text.
- **پشتیبان‌گیری خودکار پایگاه داده:** هر شب ساعت ۲ بامداد به وقت کابل، یک نسخهٔ رمزگذاری‌شده از حساب‌ها و پیشرفت
  یادگیرنده‌ها در GitHub Actions ذخیره می‌شود و ۹۰ روز می‌ماند. راهنما در `docs/BACKUPS.md`.
- **Nightly database backups** (`.github/workflows/db-backup.yml`, `scripts/db-backup.sh`, `scripts/db-restore.sh`,
  `docs/BACKUPS.md`): at 21:30 UTC (02:00 Kabul) and on demand, `pg_dump -Fc` of the `public` schema and the `public`
  and `auth` data (plus pg_cron jobs), encrypted with `gpg --symmetric` AES256 and kept as a 90-day artifact. Needs the
  `SUPABASE_DB_URL` and `BACKUP_PASSPHRASE` repository secrets; fails clearly without them. The restore script loads a
  backup into a new Supabase project.
- **CI runs the tests** (`.github/workflows/ci.yml`): `npm ci`, `npm run typecheck` and `npm test` on every push and
  pull request to `main`.

### Fixed
- **دکمه‌ها دیگر زیر نوار ناوبری اندروید نمی‌روند:** در گوشی‌هایی با سه دکمهٔ ناوبری (مثل Galaxy A15)، دکمهٔ «رفتن به این دوره»
  و بخش پایین فهرست‌ها زیر دکمه‌های |||، ○ و < می‌رفت. حالا همهٔ نوارهای پایین (نوار زبانه‌ها، دکمهٔ بررسی و ادامهٔ درس،
  برگه‌ها، پیام‌ها و پنجره‌ها) بالای نوار سیستم می‌مانند و آخرین مورد هر فهرست پنهان نمی‌شود.
- **Android: nothing under the navigation bar or status bar.** The course sheet's sticky "go to this course" footer
  stuck at `bottom: calc(-1rem - env(safe-area-inset-bottom))` with only `.2rem` of its own padding, so its button sat
  inside the bottom inset (under the 3-button navigation bar); the footer now sticks at `bottom: 0` and carries the
  safe area itself. App-wide, every safe-area padding now uses `--safe-top/bottom/left/right` (src/styles.css): the
  larger of `env(safe-area-inset-*)`, the overlap the app measures natively (`--sat/--sab/--sal/--sar`, set by the new
  `SafeAreaInsets.java` from the window's system-bar and cutout insets, kept current on rotation, keyboard, resize and
  navigation-mode changes) and Capacitor's `--safe-area-inset-*`, since the Android WebView often reports `env()` as 0
  edge to edge. The lesson body, end screen, chat box, celebration and reveal overlays, install popup and admin tabs
  also clear the bars. On the web and iOS the new variables are unset, so `env()` alone decides as before.
  `src/lib/safeArea.test.ts` keeps bare `env(safe-area-inset-*)` out of the stylesheets; `SafeAreaMathTest` covers the
  overlap arithmetic.

### Changed
- **انگلیسی یک دوره شد:** A0 (الفبا و کلمه‌های اول) حالا بخش اولِ دورهٔ «زبان انگلیسی» است، نه دورهٔ جدا. کسی که از صفر
  شروع می‌کند از الفبا شروع می‌کند و بی‌وقفه به A1 می‌رسد؛ کسی که کمی انگلیسی بلد است مستقیم از A1. پیشرفت، گواهی‌نامه و
  کارت‌های قبلی A0 سر جایشان می‌مانند.
- **English is one course** (`content/index.ts` `PARTS`): the A0 part (alphabet and first words, still in
  `content/courses/abc` so its build script is unchanged) is shown and taken as the first two sections of English, its
  lessons and unit files loaded with English. `CourseId` is now `code | en | ds` (`ContentId` keeps `abc` for the
  folder); saves pointing at `abc` open English (`store` `withCourse`, `progress` schema), and an earned A0 certificate
  and its share keys move from `abc:` to `en:` (`share/milestones` `readShare`). Onboarding: "from zero" starts at A0,
  any other level marks the A0 section finals done so the path opens at A1; the A0 certificate needs at least one A0
  lesson really taken. The English/A0 switch in the course sheet and the "go on to English" button are gone; the
  course's description now reads A0 to C1.
- **صفحهٔ مدیریت برای موبایل (روی #70):** سه زبانه (نمای کلی، کاربران، مدیران). در زبانهٔ کاربران مثل قبل اول ۱۰ کاربر تازه
  دیده می‌شوند و «نمایش همه» فهرست کامل را باز می‌کند؛ حالا با کارت روی گوشی، جدول روی صفحهٔ بزرگ، و فیلترها پشت یک دکمه.
- **Admin page, mobile-first on top of #70** (`src/screens/Admin.tsx`, `src/screens/admin/`). Keeps #70's behaviour
  (newest 10 learners as cards until "Show all", 25 a page, `chartSize`, its tests) and adds: three tabs (overview,
  learners, admins) with a sticky switch; the full list as cards in a narrow column and the sortable table from 720px
  (measured before paint); search with a Filters button (count badge) opening a two-column grid with sort and
  direction; range and step as one-tap switches; charts that show the value under a finger; whole-number gridlines;
  16px inputs and 42px+ touch targets; a refresh button. Styles moved from `game.css` to `admin/admin.css`, loaded only
  with the page; deferred search; memoised charts and cards.

## [0.17.1] - 2026-12-21

Android versionCode 1701. First APK with 0.17.0 (Barfi wears his shop outfit in 3D) plus the fixes below.

### Fixed
- **جملهٔ تایپ‌شده بدون نقطه دیگر «غلط» حساب نمی‌شود:** در تمرینِ «این را به انگلیسی بنویس» (که به‌جای تمرین شنیداری
  می‌آید) نبودنِ نقطهٔ آخر، حرف بزرگ، فاصلهٔ اضافه، فاصلهٔ نشکن، نویسه‌های نامرئی و آپاستروف خمیدهٔ آیفون دیگر جواب
  درست را غلط نمی‌کند، و جواب از خودِ خانهٔ متن خوانده می‌شود تا کلمهٔ آخری که کیبورد هنوز ثبت نکرده گم نشود.
- **Typed translations marked wrong for a missing full stop** (e.g. "Proponents argue that the tax is fair"): the
  "I can't listen now" write step (`src/exercises/alternatives.ts`) built its question without `sentence: true`, so it
  was graded as an exact single answer where the final "." counted and no typo was allowed. It is now a sentence
  question, any multi-word prose answer is graded as a sentence (`isProse` in `src/lib/grading.ts`), `norm` also
  applies NFKC, drops zero-width characters and unifies smart quotes, and the check reads the input element's value
  so an iOS keyboard that is still composing the last word can't leave a stale answer.
- **صفحهٔ مدیریت روی موبایل از صفحه بیرون نمی‌زند:** کارت‌های آمار، فیلترها، نمودارها و فهرست کاربران حالا در عرض
  ۳۲۰ تا ۴۳۰ پیکسل جا می‌شوند (بی‌اسکرول افقی). در صفحه فقط ۱۰ کاربرِ تازه دیده می‌شوند و دکمهٔ «نمایش همه» فهرست
  کامل را با جستجو و فیلتر در جعبه‌ای با اسکرولِ خودش باز می‌کند.
- **Admin page overflowed the screen on phones** (RTL, ~390px): the 760px-wide learners table set the width of the
  whole column, pushing stat cards, filters and charts off the left edge. The page now sizes from the column
  (`contain: inline-size`), grids use `minmax(0, 1fr)`, filters stack two per row, charts draw at their card's width,
  and the learners list shows only the 10 newest sign-ups as cards until "Show all" opens the full list (cards with a
  sort menu on phones, the sortable table on wider screens) in its own scroll box. Totals and charts still use every
  learner from `admin_users()`; no database change.
- **راهنمای کنار مسیر یادگیری حالا بزرگ و تمام‌قد است:** شخصیتِ سه‌بعدیِ هر فصل در صفحهٔ «یادگیری» دیگر یک آدمکِ ریز در
  گوشهٔ صفحه نیست؛ در فضای خالیِ کنار گره‌ها، از سر تا پا و با پاهای روی زمین، حدود ۲۶۰ تا ۳۰۰ پیکسل بلند می‌ایستد (روی
  آیفون)، با اندازهٔ صفحه بزرگ و کوچک می‌شود، روی هیچ گره یا «شروع» نمی‌افتد و جلوی لمس را نمی‌گیرد.
- **Path guide was tiny on phones** (~16 x 62 px on a 390 px iPhone): the guide's box was capped at 84 px wide by a
  phone media query and its canvas was square (`.live3d .char-stage { aspect-ratio: 1 }`), so the tightly framed
  full body filled only the middle third of an 84 px square, and a bust-style bottom fade cut its feet. The box is now
  the free half of the path minus the node's half and a margin (`min(50% - 46px, 176px)`, about 133 x 296 px at
  390 px), 9:20 tall, centred on the furthest-out node row, with the canvas filling it (no horizontal overflow,
  `pointer-events: none`). The guide plays its idle loop instead of the once-only wave, whose outstretched arms do not
  fit a tight full-body frame. In `characterScene.ts` a whole body that is wider than its box (Barfi with his tail)
  now stands on the box's bottom edge instead of floating in the middle. Reduced motion / no WebGL still shows the
  still artwork (faded at the bottom).

## [0.17.0] - 2026-12-20

Android versionCode 1700.

### Added
- **لباس‌های برفی روی برفیِ سه‌بعدی:** هر چه از فروشگاه برای برفی خریده و پوشانده شود، حالا روی خودِ مدل سه‌بعدی دیده
  می‌شود، در همهٔ صفحه‌ها و با همهٔ حرکت‌ها: پکول و کلاه قره‌قل و عینک گرد روی سرش، دستمال گردن سرخ یا اطلس به‌جای دستمال
  سبزش، واسکت سرخ با لبهٔ طلایی یا چپن راه‌راه روی تنش، و گُدی‌پران در دستش. جایی که سه‌بعدی اجرا نمی‌شود، برفیِ کشیده‌شده
  همان لباس‌ها را می‌پوشد.
- **Barfi wears his shop outfit in 3D** (`src/three/outfit3d.ts`), everywhere he appears and through every clip: the
  pakol, the karakul and the round glasses are built from simple shapes and fixed to his head bone, the kite to his
  right paw; the red or atlas scarf replaces his teal one and the waistcoat or chapan is painted onto his torso (and
  arms and legs for the chapan) in his own texture, so the cloth bends with him at no extra cost. The same paint goes
  on every face texture (`faceController` takes a painter), so it stays on through grins and laughs. Barfi wears what
  the learner put on him by default (`ArtBarfi` reads the outfit from the store); the shop's try-on passes its own.
  Where 3D can't run, the drawn Barfi wears the outfit instead of the plain picture.

### Changed
- `BarfiPreview` uses the 3D Barfi again (he wears outfits now); 0.16.0 had switched it to the drawn Barfi.

## [0.16.0] - 2026-12-20

Android versionCode 1600. First APK since 0.15.3: it carries everything from 0.15.4 to 0.15.6 (real 3D characters
everywhere, refreshed Zaid, Gulnaz and Aida art, ethnicity removed from bios) plus the changes below.

### Fixed
- **لباس‌های برفی:** لباسی که با جم خریده می‌شد خریده و پوشیده می‌شد، ولی پیش‌نمایش فروشگاه و برگه‌های روزهای پیاپی برفیِ
  سه‌بعدی را نشان می‌دادند که هنوز لباس نمی‌پوشد، پس چیزی دیده نمی‌شد. حالا آن‌جا برفیِ کشیده‌شده نشان داده می‌شود که لباس‌ها را می‌پوشد.
- **Barfi's outfits** bought with gems were owned and worn, but the shop's try-on preview and the streak sheets showed
  the 3D Barfi, which does not wear outfits yet, so nothing changed on screen. `BarfiPreview` now uses the drawn Barfi
  (`SvgBarfi`), which wears every slot.

### Added
- **جدول کاربران در صفحهٔ مدیریت:** همهٔ کاربران با نامی که در اپ گذاشته‌اند، نام کاربری، ایمیل و پلن (فعلاً همه رایگان)،
  سطح، XP، روزهای پیاپی، درس‌های ۳۰ روز گذشته، تاریخ ثبت‌نام و آخرین ورود. جستجو در نام، نام کاربری و ایمیل؛ فیلتر پلن،
  زمان ثبت‌نام، فعالیت و روش ورود؛ مرتب‌سازی با هر ستون، صفحه‌بندی ۲۵تایی و دریافت CSV.
- **نمودارهای رشد کاربران:** همهٔ کاربران، ثبت‌نام تازه، ثبت‌نام بر پایهٔ پلن و یادگیرندهٔ فعال، با فیلتر بازه (۳۰ و ۹۰ روز،
  یک سال، همه)، گام (روزانه، هفتگی، ماهانه)، پلن و روش ورود. بدون کتابخانهٔ تازه (SVG).
- **Admin learners table and growth charts** (`src/screens/admin/`, `src/lib/adminUsers.ts`). New migration
  `supabase/migrations/0012_admin_users.sql` adds `admin_users()` and `admin_activity(p_days)`, both SECURITY DEFINER
  and admin-only like `0005_admin.sql`. Run it after `0005_admin.sql`.
- **بدون انترنت هم بدون حساب:** اگر برفی بدون انترنت باز شود (حتی بار اول، وقتی سایت یک بار قبلاً باز شده باشد)، دیگر
  صفحهٔ ورود جلوی آن را نمی‌گیرد: یادگیرنده به‌عنوان مهمان وارد برنامه می‌شود و درس‌ها، امتیاز، روزهای پیاپی و انرژی
  روی همین دستگاه ذخیره می‌شود. وقتی دوباره به انترنت وصل شد، پنجرهٔ ورود/ساختن حساب باز می‌شود (با دکمهٔ «بعداً»)، و پس
  از ورود هر چه بدون انترنت یاد گرفته به حسابش اضافه می‌شود.
- **Offline guest mode.** With no saved session and no connection (navigator offline, or the sign-in server not
  answering), the app now opens straight away as a local guest instead of the sign-in gate. Onboarding, lessons, XP,
  streak, energy, gems and quests work and save on the device as before; league, feed, friends and invites show their
  existing "sign in" / "offline" states. Online, a learner with no session still sees the sign-in gate first.
  (`src/lib/guest.ts`, `src/App.tsx`)
- **Sign-in sheet when a guest is back online** (`src/components/GuestPrompt.tsx`): shown when the app opens online,
  on each reconnect and after a finished lesson, only after a real check that the sign-in server answers
  (`/auth/v1/health`); dismissable ("Later") and offered again at most every 15 minutes. Dari, Pashto and English text
  in `src/i18n/guest.ts`; the profile's account card says the learner is a guest.
- **Guest progress merges into the account on sign-in** (`src/lib/guestMerge.ts`, used by `src/lib/sync.ts`). What the
  guest earned since guest mode began (XP and XP per day, gems earned/spent, perfect lessons, words, quests) is added to
  the account's totals; what the device already held before (e.g. an older copy of the same account) is only taken
  as the larger value, never added twice. Lessons, achievements and items are united; the account's streak continues
  through the guest's study days; the account keeps its name and avatar, while the app language and open course follow
  the device. A new account simply takes the guest's progress. The offline run queue is still applied afterwards.

### Changed
- **برفی سه‌بعدی:** سه ژست برفی (دست تکان دادن، فکر کردن، جشن) به همان سبک سه‌بعدی تصویر بچه‌ها دوباره کشیده شد. لوگو و
  آیکون اپ تغییری نکرد.
- **مُهر گواهی‌نامه:** وسط مُهر گرد حالا فقط سر برفی است، روی همان قرمز لوگوی لعل. لوگوی لعل و نوشته‌ها از مُهر برداشته شد.
- **Certificate seal:** the round seal now holds only Barfi's head on the Laal logo's red (`#8f000e`); the Laal logo,
  the app icon and the words were taken out of it.
- **Redrew Barfi's wave, think and celebrate poses** (`public/img/barfi-*.webp`) in the 3D portrait style. Same file
  names and sizes; the logo and app icon are unchanged.

## [0.15.6] - 2026-12-20

### Changed
- **تصویر گلناز و آیدا:** تصویرهای گلناز و آیدا در «دوستان برفی» به همان سبک سه‌بعدی سعد و زید دوباره کشیده شد.
  لباس، روسری و رنگ‌هایشان همان است.
- **Redrew Gulnaz and Aida** (`public/img/char-gulnaz.webp`, `public/img/char-aida.webp`) in the same soft 3D
  portrait style as Saad and Zaid. Their outfits, headscarves and colours are unchanged; size stays 242x320.

## [0.15.5] - 2026-12-19

### Changed
- **زید سه‌بعدی:** مدل سه‌بعدی زید با تصویر تازه‌اش هماهنگ شد: موی سیاه، چشم‌های کمی بادامی (مردمک‌ها گرد می‌مانند و
  پلک بالا کمی رویشان می‌آید) و گونه‌های کمی پُرتر. انیمیشن‌ها، اسکلت، ده حالت چهره و نام فایل‌ها همان است.
- **Refreshed Zaid's 3D model** to match his new portrait: black hair, gently almond-shaped eyes (the irises stay
  round, the upper lids rest a little over them) and slightly fuller cheeks (`public/3d/zaid.glb` and its 10 face
  textures in `public/3d/faces/`). The clips, skeleton, skin weights, UVs, all 10 expressions and the file names are
  unchanged.

## [0.15.4] - 2026-12-19

### Changed
- **شخصیت‌ها:** برچسب‌های قومیت از شخصیت‌ها برداشته شد؛ نام، شهر، نقش و خوی هر شخصیت همان است. تصویر زید تازه شد
  (همان سبک، لباس، رنگ‌ها، اندازه و نام فایل).
- **Characters:** removed ethnicity labels from characters; each guide keeps their name, home town, role and
  personality. Refreshed Zaid's portrait (`public/img/char-zaid.webp`: same style, outfit, colours, size and file name).

### Fixed
- **Hands stay outside the body when the guides clap.** Zaid's hands and forearms went into his vest and kameez when he
  clapped (the clap was tuned on Barfi's small body, so on the kids the arms crossed through the chest). Now the palms
  meet in front of the chest, a few centimetres clear of the clothes, in every clap, cheer and celebrate clip of Zaid,
  Saad, Gulnaz, Aida and Barfi, and in Zaid's other arms-across clips (hug, chin hand, crossed arms, hand on chest).
  Only the arm animation changed; faces, clothes and textures are the same.
- **Guides stay in 3D on a slow phone network.** On an iPhone over 3G/LTE a guide (Zaid, the first units' guide)
  could turn into the flat portrait for the rest of the visit: one dropped download of his model was remembered as
  "no model" for the whole page, and a lost WebGL context or a busy moment (too many 3D stages at once) also switched
  to the picture for good. Now a failed download is retried (inside `loadGlb`, then again later) and never remembered;
  a failed parse, a lost context or a busy moment waits and tries again with a fresh stage (1 s, 3 s, 8 s, ... at most
  every 30 s, and at once when the phone comes back online or to the app). While the model is on its way the box
  keeps its place with a soft shadow, never the picture. The still picture is now only for reduced motion, no WebGL,
  no model file, or a browser that keeps taking WebGL away (4 losses in a row). The models were checked too: all five
  GLBs have the same structure (22 bones, one skinned mesh, three 1024 px textures), so no file was at fault.
- **Fewer lost WebGL contexts on iPhone.** iPhone Safari now keeps one GPU face texture per character (re-uploaded on a
  face swap) instead of ten, and a stage only holds a WebGL context while its box is on or near the screen (a long
  home path has a guide per chapter). A late face render no longer draws on a disposed renderer.
- **The question sits centred beside the guide.** On every lesson screen with a guide (intro, teaching and example
  screens, questions, listen, speak, order, code) the bubble is vertically centred against the guide's box instead of
  stuck at the top, and the guide's box is at least a third of the row so a wave never runs off its edge.

### Changed
- **Zaid's arms come free of his vest.** When Zaid raises his arms, the red vest no longer stretches up with them like
  flaps; it stays on his body and only the white kameez under the arm stretches (rig weights only, `public/3d/zaid.glb`
  recompressed from the art3d/handoff rig fix 6550e48).
- **A bigger guide beside the question.** In lessons the 3D guide next to the question bubble now fills the screen's
  free height and width beside the bubble (from the top of the bubble down to the answers), instead of a small
  head-and-shoulders box: with room it stands full body, in a short row it shows head and shoulders (new `"auto"`
  framing in `characterScene.ts`, picked from the box's shape and re-picked on resize). The question text and bubble
  keep their size; the answers sit just above the bottom bar. Reduced motion shows the still picture in the same box.
- **A much bigger character on the loading screen.** The whole-screen loader (app start, the main screen, a lesson
  opening) now shows the 3D character full body at about half the screen's height, centred, with its line below
  (`<Loading screen />`). Small inline loaders in lists are unchanged.

### Fixed
- **Characters are real 3D everywhere, never a flat picture swinging.** Inside lessons the guide in every speech bubble
  was still the old picture moved with CSS (breathing, jumps, a sad wobble, a dance); the in-lesson "correct" Barfi,
  the end-of-lesson Barfi, the path guides after the first unit, empty states, page heroes and the loader did the same.
  All of them now go through `Live3D`: the right character playing the right mood (lesson start wave, idle in a bubble,
  hint think, a cheer on a right answer, a gentle sad on a wrong one, celebrate at the end), or the artwork standing
  completely still where 3D can't run (reduced motion, no WebGL). Every CSS character motion (swing, bob, wiggle, hop,
  fake eyelid blinks, entrance pops) is gone. Tiny faces (chat avatars, rows of faces) are still pictures.
- **Framing.** The camera is fitted to each model's posed bounds (first frame of idle, skinned vertices) instead of the
  bind pose: full body where full body is meant, and a centred head-and-shoulders bust in speech bubbles.
- **Reactions don't freeze.** A one-shot reaction (wave, cheer, sad, celebrate) settles into the idle loop when it ends.
- **iPhone safety.** At most 6 character canvases at once (Safari drops older WebGL contexts and leaves blank boxes);
  past that, or if the browser takes a context away, the still picture shows instead of an empty box.
- **Service worker.** The 3D and sound caching rules were functions copied into `sw.js` that referenced `base`, which
  does not exist there, so they threw on every fetch and nothing was cached. They are RegExps now.

### Added
- **The 3D characters are in the app.** Barfi, Saad, Zaid, Gulnaz and Aida are real 3D models (`public/3d/<who>.glb`,
  meshopt-compressed, 1024 px JPEG textures, about 1.3 MB each) with 30 animation clips each: 3 variations of every mood
  (idle, cheer, celebrate, wave, dance, sad, think, surprised, clap, encourage), picked at random and never the same clip
  twice in a row. Reactions are longer: cheer, wave and sad about 3 s, the celebration about 4 s; idle, dance and think loop.
- **Expressive faces and confetti.** Each clip has a face timeline (open-mouth grins and laughs, smiles, blinks, a sad
  face, surprise), swapped as face textures on the model, and the celebrations fire 3D confetti around the character.
  All five characters have their own 10 face textures (`scripts/sync-3d-faces.sh` copies them from the art branch).
  A flattened face normal map (Aida, Gulnaz, Saad) keeps the old eyes and lips from showing under new expressions.
- Rig fixes from the art branch: Gulnaz has no skin strings between arms and dress with her arms raised, and Zaid's
  vest no longer stretches into flaps when his arms rise.
- **Each mood in its own place:** combo 5 cheer, 10 and 15 dance, 20+ celebrate; lesson complete celebrates with
  confetti; the streak milestone dialog cheers (30+ days: the full celebration); a wrong answer gets a short, gentle sad
  Barfi that never blocks; the lesson start (the guide) and the home path (Barfi) wave; the arrange-step hints show the
  guide thinking.
- **دوستان برفی (Barfi's Friends):** a new row at the top of the page with every character full body, standing and
  animated in 3D, blinking while idle; a tap makes them cheer.

### Changed
- **Guides are assigned by code, Zaid first.** In every course the first two units are hosted by Zaid (guide id
  `aryan`); from the third unit on, the four guides take turns round-robin in a fixed order (Saad, Gulnaz, Zaid, Aida),
  so each gets an equal share. The hand-picked `units` lists were removed from `content/characters.json`;
  `src/guides.ts` works it out from the unit's position in its course. New tests in `src/guides.test.ts`.
- Ali is now **Saad** and Aryan is now **Zaid** (names, new portraits from their 3D look; Saad has a new bio). Their ids
  stay `ali` and `aryan`, so saved progress is untouched. *Pashto strings need a native-speaker check.*
- Where 3D can't run (no WebGL, reduced motion, model not loaded) these moments show the picture standing still, or
  nothing for the wrong-answer reaction, never a flat picture moved with CSS. Cheap phones draw fewer pixels, keep one
  face texture on the GPU and fewer confetti pieces.
- The 3D models and faces are cached by the service worker the first time they are used (cache `barfi-3d`), not
  precached, so installs stay small.

## [0.15.3] - 2026-12-19

### Added
- **Referral links that install the app and bring the invite with them.** Sharing an invite now sends one download
  link (`https://barfiaf.vercel.app/i/CODE`) with a download invite in Dari or Pashto and in English. The invite page
  leads with a big *Download the Barfi app* button (the latest APK) and the AppKhana listing, then *Have the app? Open it*
  and *Open in the browser*. A friend who installs from the link and opens Barfi gets the invite applied by itself:
  the app reads the line the page copied on *Download*, or matches the page's short-lived pending claim (same network,
  same phone, within 72 hours). With the app already installed the link opens it directly; on the website the code
  is kept through sign-in as before. The invite is accepted straight after sign-in, no typing or tapping Accept.
- **Prize toasts for both sides.** When the invited friend finishes their first lesson, both get 200 gems (as before,
  granted only by the server, once per invited account) and now both see a small "+200 gems" toast; the inviter's
  names the friend.
- Supabase migration `0011_referral_links.sql` (pending invite claims, the inviter's prize toast) and SQL tests that run
  the referral rules in an in-memory Postgres (PGlite): no self-referral, new accounts only, one referral per account,
  the prize once and only after the first lesson.
- **Combo celebration: Barfi drops in.** Every 5 right answers in a row, a big Barfi falls from the top of the lesson,
  lands with a spring, celebrates (a cheer at 5, a dance at 10 and 15, the full celebration from 20) with the count, the
  combo word, the confetti and the energy bolt, then rises back out, in about 2.2 seconds. He stays above the answers
  and takes no taps, so answering is never blocked; with reduced motion he simply fades in and out.
- **Live 3D streak flame.** The streak moments (the streak step at the end of a lesson, the daily streak and the streak
  milestone dialogs) show a real-time 3D flame: a white-hot core through orange to red, licking tongues, a soft glow and
  rising embers. It grows with the streak and burns bigger and hotter on milestone days. It loads only when shown,
  pauses when off screen or in a background tab, draws fewer pixels on low-end phones, is calm with reduced motion,
  and falls back to the drawn flame without WebGL.
- **3D characters, ready for their models.** `CharacterStage` (src/three) plays a character's rigged model from
  `public/3d/<who>.glb` when the file exists: it asks for a mood (cheer, dance, sad, wave, think, ...) and plays a random
  variation of it (clips named `<mood>_<n>`), never the same clip twice in a row, falling back to a related mood or
  idle. Until a model lands it shows the current character. three.js loads in its own chunk, never in the main bundle.

### Changed
- **The combo drop shows Barfi only in real 3D.** Barfi drops in only when his rigged 3D model is there and WebGL
  works; without the model, without WebGL, or with reduced motion there is no Barfi at all (no flat artwork moved
  around), and the count, combo word, bonus, confetti and energy bolt show on their own.
- **Sign-up asks "why" in each course's own words.** English, data science and the alphabet get their own reasons and
  replies (travel, exams, films and books for English; reports and AI for data science; a child, school or starting
  from zero for the alphabet) instead of the programming ones. The profile shows the reason in the course's words.
- **The alphabet is part of English.** It is no longer a separate course in the picker; the English sheet shows its two
  parts, the alphabet and A1 to B2. Choosing English and "starting from zero" at sign-up starts with the alphabet, and
  finishing the alphabet offers to continue with English.
- **Friends page portraits** are round 3D portraits with a white ring, centred beside the text and still alive (breathe,
  blink, hop on tap), instead of squeezed ovals.

### Fixed
- The unit numbers in the course sheet are readable again (white on the coloured square); the combo counter's style was
  leaking onto them.

## [0.15.2] - 2026-12-19

### Changed
- The "next lesson" bar docked at the bottom of the home screen is gone; the path's own Start button opens the next lesson.
- **Share cards advertise the app.** The bottom of every share card is now an app ad: the Barfi app icon, "Get the Barfi
  app", the tagline and a green free-download Android button, instead of the website address. The certificate names the
  app under its ID instead of the website.
- **New certificate design.** Cream paper with red silk ribbons and gold edges, a gold double frame, the Laal Community
  and Barfi logos side by side (unchanged), a red and gold title, the name in deep red, and a gold rosette seal with red
  ribbons. The certificate tiles in the app use the same red and gold.
- **Certificates have their own page.** A Certificates card right under the name card on the profile (with how many you
  have) opens a page with all your certificates and share cards; they are no longer on the badges page.

[0.15.3]: https://github.com/Laal-Community/barfi/compare/v0.15.2...v0.15.3
[0.15.2]: https://github.com/Laal-Community/barfi/compare/v0.15.1...v0.15.2

## [0.15.1] - 2026-12-19

### Fixed
- **Barfi and the guides look like themselves again.** 0.15.0 replaced the 3D artwork with flat drawn characters on
  most screens. Every screen now shows the original 3D Barfi, Ali, Gulnaz, Aryan and Aida again, alive with CSS:
  breathing, real blinks, a happy jump on a right answer, a droop on a wrong one, a dance at the end of a lesson,
  talking while the voice reads, and a hop when tapped. The drawn characters stay in the code (`SvgBarfi`, `SvgKid`)
  but are not shown.
- **Certificates are easy to find.** A Certificates card on the profile opens the badges page at the certificates and
  share cards (before, they were only under Badges).
- The shop's outfit preview shows the chosen items as chips again.

[0.15.1]: https://github.com/Laal-Community/barfi/compare/v0.15.0...v0.15.1


## [0.15.0] - 2026-12-19

### Added
- **"Get the latest version" on the website.** A small button under the version number on the profile clears the
  site's offline copy and reloads, so new changes show at once. Progress is kept. (Not shown in the Android app,
  which updates through a new APK.)
- **Invite friends on the profile.** A card under the follow counts opens the invite sheet (code, link, share and the
  200-gem prize) at any time, so the invite can be found again after the level-2 popup is closed.
- **Haptics that match the moment.** Vibration now has six strengths, used across the app: a faint selection tick
  (choosing an answer, switching tabs, settings switches), light (a correct answer, Continue), a soft double pulse
  (a wrong answer), medium (a combo, a finished lesson, a purchase, a new badge, a shield that saved the streak), a
  heavy success (streak extended, level up, unit complete, certificate; strongest at 7, 30, 100 and 365 days) and an
  error buzz (out of energy, a failed exam). Android uses the native haptics, the web `navigator.vibrate`; the
  existing vibration switch in Settings (لرزش گوشی) and reduced motion turn all of it off.
- **Live Barfi and friends.** Barfi and the unit guides (Ali, Gulnaz, Aryan, Aida) are now rigged, animated SVG
  characters (`src/mascot`) that share one small engine: idle breathing and blinks, plus
  reaction states (correct, wrong, combo, streak, complete, wave, think, talk and more). They replace the still
  pictures across the app; with reduced motion they only breathe and blink.
- **Mascot outfits.** Accessory slots (head, eyes, neck, body, held) with Afghan pieces: pakol, karakul hat, chapan,
  waistcoat, atlas scarf and a kite (گدی‌پران), named in Dari and Pashto.
- In-lesson reactions (correct, combo, streak) now play the live mascot; `MascotReaction` re-exports it from `src/mascot`.
- **Study buddies.** Invite friends with a link (`https://barfiaf.vercel.app/i/CODE`, which opens the Android app
  through its App Link when installed) or a 6-character code typed in the app. The invited learner sees who invited
  them and accepts; both then follow each other and appear in a new Study buddies list on the friends screen.
- **Nudges (تشویق).** One tap cheers on a buddy who has not practiced today; at most one per buddy per day (enforced
  on the server). Nudges received are shown in the app on its next open. A push function for Firebase Cloud
  Messaging is included for later (`supabase/functions/nudge-push`).
- **League cohorts.** Each week learners of a league compete in a small group of 10-15 with a similar level; the top 3
  move up. Groups are made on the server (pg_cron), and the league table shows the learner's group.
- **Invite prize.** When an invited friend signs up and finishes a first lesson, both get 200 gems, granted only by
  the server, once per invitee, with self-invites and reused devices blocked. At level 2 a one-time popup shows the
  learner's invite link, a share button and the prize.
- **Invite page on the web.** Opening an invite link without the app shows a small page (`public/i/index.html`) with the
  code, "Open in the Barfi app" (Android), "Get the Android app" and "Continue on the website", which keeps the invite
  through sign-in. Vercel rewrites `/i/CODE` to it and the website's service worker leaves it to the network.
- All new texts in Dari, Pashto and English. Without the new backend the features stay hidden.
- Migrations `0008_study_buddies.sql`, `0009_league_cohorts.sql`, `0010_push_tokens.sql`, and
  `supabase/rollback/0008-0010_rollback.sql`.
- **Gem shop: more to spend gems on.** Prices are set against what learners earn now (about 15–25 gems a day from
  daily quests, about 60 a week from the two weekly challenges, plus badges and streak milestones):
  - Streak shields: one for 50 gems, or three together for 120 (20% off). A learner can now hold up to 5 shields.
  - Barfi's outfits with Afghan clothes: red scarf (60), atlas scarf (90), round glasses (60), pakol (100), karakul
    hat (150), embroidered waistcoat (150), chapan (250) and a gudiparan kite to hold (200). One item per slot; tap an
    outfit to try it on Barfi before buying, then wear or take it off. The ids match the mascot's accessory registry,
    so the animated Barfi wears them as soon as it is part of the app (a static picture with item chips until then).
  - Profile avatar frames and badges: Kabul skyline frame (120), Afghan rug frame (150), Buzkashi badge (100), tulip
    badge (80) and lapis badge (80).
- **Achievements grid with goals.** Locked badges are greyed with a lock, say what to do and how far along you are
  ("6 of 14" and a bar); unlocked ones show the gems they paid. New badges from progress the app already keeps:
  a 14-day streak, 50 lessons, 10 perfect lessons, and the "Python in action" section.
- **"Your shield saved your N-day streak!"** When a streak shield covers a missed day, a sheet with Barfi says so once
  on the next open, instead of the shield being used silently.
- **Streak Repair.** When a streak of 2+ days breaks with no shield left, Barfi offers once to repair it: answer two
  quick review questions (true/false or multiple choice from finished lessons, sometimes a past mistake) on the day
  it broke or the day after, and the old streak comes back exactly. One repair per break and at most one every
  14 days; it pays no XP and does not count as a streak day. Works offline and syncs.
- Texts for all of the above in Dari, Pashto and English.
- **Learning calendar heatmap on Profile.** The learning calendar is now a month heatmap: days turn greener with the
  minutes actually learned that day (5 levels: under 5, 5–15, 15–30, 30–60 and 60+ minutes; days from before time
  was tracked, with XP or a finished lesson, get the lightest green), shield days are blue, missed days light gray,
  future days empty and today outlined. Swipe or use the arrows for earlier months (up to 12), plus a compact strip
  of the last 12 weeks. Weeks start on Saturday. Tap a day to see its minutes, XP and lessons.
- **Learning-time tracking.** Time counts only while a lesson, practice, exam or review is open, the app is visible
  and the learner did something in the last minute; it is split at local midnight and synced with the rest of the
  progress (new optional `studyLog` field in the progress JSON, merged per day by the larger value; no database change).
- **Weekly recap card on the home screen** from Friday 17:00 until the end of Saturday: lessons, minutes learned,
  accuracy, the topic learned best and a goal for next week worked out from this week's XP-per-minute and the XP to
  the next level. Dismissable, and shareable as a 1080×1920 story image (uses the share-cards `renderWeeklyRecap`
  template when present, a simple built-in card otherwise). Dari, Pashto and English text.
- **Share cards and certificates.** 7-, 14-, 30-, 50-, 100- and 365-day streaks and every finished unit offer a
  ready-to-share Stories card (1080×1920) with Barfi, your name and the milestone, in Dari, Pashto or English, drawn
  on the phone and working offline; a weekly recap card is included. Finishing a whole level (such as English A1 or
  Python Basics) earns a bilingual certificate (A4, PDF and PNG) with the solar and Gregorian date, a Barfi seal and its
  own ID. Each is offered once and stays under Badges. The Android app needs a rebuild (new @capacitor/filesystem).
- **Interactive coding exercises, no typing needed.** Coding lessons now mix in four new exercise types, made from
  each lesson's own code examples (plus a few small runnable Python snippets per lesson):
  - **Tap the output:** read a short snippet and pick what it prints.
  - **Fill the missing token:** tap token chips (`print`, `(`, `+`, `"Salam"`, `3`…) into the blanks of a line.
    Another piece that makes the code print exactly the same counts as right too.
  - **Build the line:** put a statement together from code blocks, by tapping them in order or by dragging and
    dropping them (tapping alone always works).
  - **Run it:** a mini runner. Swap a value with chips, press Run and see the output, or a friendly error.
- The first units of each section ask only "tap the output" and one-token fills; two-token fills come next and
  "build the line" later.
- Code always reads left to right (`dir="ltr"`, isolated) inside the Dari and Pashto screens, with big chips that fit
  a 360 px wide phone.
- A small, safe Python runner for the beginner subset (print, numbers, strings and f-strings, arithmetic,
  comparisons, variables, lists, if/elif/else, for/while, def/return). It is written by hand, never uses `eval`, works
  offline in the Android app, and stops runaway programs with limits on steps, output and size.

### Changed
- Release APKs from GitHub Actions are signed with the team's release key once the repository has it as secrets
  (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`); until then
  they stay debug-signed. The debug workflow can also build an unsigned release APK on demand.
- **UI polish.** The phone bottom bar is solid, full width, with five even tabs; League and the feed now share one
  "Community" tab with a switch at its top (the last half you chose is remembered, and `?view=league` / `?view=feed`
  still open the right half). Home leads with the path: the greeting and today's missions share one compact row
  (a missions pill), the streak card moves below the path, and a "next lesson" bar sits above the tab bar. Pull down
  on home to sync progress and refresh missions.
- Lesson text that mixes Dari or Pashto with English or code keeps each English/code piece in its own isolated
  left-to-right box, so brackets and punctuation stay in place; code examples show as a code card.
- Combo celebration is inline in the lesson; answer chips and buttons give a light tap; flashcards can be swiped
  (toward the reading direction = good, back = again); number keys pick answers on a keyboard.
- Every scrolling screen ends above the bottom bar.
- **Gem purchases are kept as a ledger in the saved progress** (one entry per purchase id), so a purchase made
  offline syncs safely: a retried purchase is charged once, different purchases on two devices are both charged, and
  the same one-off item bought on two devices is charged once. A shield bought on one device is never lost when the
  streak is taken from the other device. If two devices spent the same gems offline, the balance shows 0 and the
  shortfall is paid from the next gems earned; no item is taken away. No server or database change.

### Fixed
- **The "Try it yourself" card no longer shows "undefined undefined".** The first lesson of the Python, web and DSA
  units opened a chapter diagram card with no title or text; units without a diagram now skip that card.

[0.15.0]: https://github.com/Laal-Community/barfi/compare/v0.14.0...v0.15.0

## [0.14.0] - 2026-12-19

**به دری:**
- **الفبای انگلیسی برای کودکان، این بار خیلی ساده‌تر، برای کودکان زیر ۶ سال.** هر درس فقط یک حرف دارد (۲۶ درس)،
  در شش بخش کوچک (A تا D، E تا H، I تا L، M تا P، Q تا U، V تا Z) و یک بخش آخر برای همهٔ الفبا. هر درس با دیدن
  حرف بزرگ و کوچک و یک تصویر شروع می‌شود (مثل A — apple 🍎) و نام حرف و کلمه بلند خوانده می‌شود. بعد فقط
  بازی‌های ساده: بشنو و حرف را بزن (دو گزینه)، تصویرِ حرف را بزن، حرف کوچکش را بزن. دیگر هیچ تمرینی خواندن کلمه،
  نوشتن با کیبورد، درست و نادرست یا معنی دری و پشتو نمی‌خواهد. حرف‌هایی که شبیه هم‌اند (مثل b و d) تا بخش آخر کنار
  هم نمی‌آیند.
- **تمرین تازه: نوشتن حرف با انگشت.** کودک حرف را روی صفحه با انگشت می‌کشد: اول با کمک زیاد (حرف خاکستری، نقطهٔ
  شروع با شماره، تیرهای جهت، خط‌چین و نمایشی که می‌شود دوباره دید)، بعد با کمک کم (سایهٔ کم‌رنگ و نقطهٔ شروع) و
  در آخر بدون کمک. هر حرف بزرگ و کوچک دست‌کم سه بار نوشته می‌شود. اشتباه در نوشتن هیچ انرژی‌ای کم نمی‌کند؛ فقط
  نمایش دوباره پخش می‌شود.

### Changed
- **English alphabet for children, rebuilt for children under 6.** One letter per lesson (26 letter lessons) in six
  small units (A–D, E–H, I–L, M–P, Q–U, V–Z), each closed by a short play lesson that writes the unit's big letters
  without help, then a final unit over the whole alphabet (small letters written without help, a few easy taps):
  7 units, 38 lessons.
  - Every letter lesson opens on meeting the letter: the big and small letter with ONE picture word (A — apple 🍎),
    read aloud (tap the card to hear it again). Then about seven short steps: tap the letter you hear (2 choices,
    3 from unit 4), trace the big letter with full help, tap the letter's picture (2 pictures), trace it with some
    help, tap its small letter (2 choices), trace the small letter with full and then some help.
  - Removed everything a small child cannot do: matching English words with Dari or Pashto meanings, typing, true or
    false sentences, reading words, letter sounds written in Dari or Pashto. Instructions are a few words with an
    icon, and every question has something to hear.
  - Letters that look alike (b d p q, m n w, E F, …) or whose names rhyme (bee, dee, …) are never offered together
    until the final unit. Big letters always come before small ones. Choices that are one letter or one picture are
    shown as big tiles.
  - Reviews and exams are short and gentle: letters matched to their pictures, four neighbouring letters in order,
    and five or six two-choice taps.
  - The course stays at letter level on the difficulty curve (Pre-A1, tier 0, nothing generated).

### Added
- **Letter tracing**, a new exercise type (`"type": "trace"`): the child draws the letter with a finger (touch, pen or
  mouse, the page does not scroll while drawing), stroke by stroke. Three help levels: 1 full help (grey letter,
  numbered start dot, direction arrows, a dotted guide for the current stroke and an animated demo to replay),
  2 some help (faint outline and the start dot), 3 no help (an empty box with its handwriting lines). Each letter is
  traced at least three times, going down the levels across its lesson, its unit's play lesson and the final unit.
  - Stroke data for all 26 big and 26 small letters in a kid-friendly order (`src/lib/strokes.ts`), and a forgiving
    checker (`src/lib/trace.ts`): checkpoints along each stroke must be passed in order and in the right direction,
    with a wider tolerance at level 1; without help, the next stroke also counts.
  - A miss never costs energy and is never a wrong answer: the stroke is cleared and the demo plays again (after two
    misses the start dot and guide come back). Success uses the usual feedback, sound and combo. Respects reduced
    motion. New text in Dari and Pashto.
  - Tests for the stroke data, the checker (accepts a wobbly correct trace, rejects backwards strokes, other letters
    and scribbles), the tracing step on screen, and the course (levels go down for every letter, final unit without
    help, no look-alike letters together).
- Version 0.14.0 (Android versionCode 1400 follows package.json).

[0.14.0]: https://github.com/Laal-Community/barfi/compare/v0.13.0...v0.14.0

## [0.13.0] - 2026-12-18

**به دری:**
- **دورهٔ تازه: آموزش الفبای انگلیسی برای کودکان.** ۲۶ حرف از A تا Z در پنج بخش (A تا E، F تا J، K تا O، P تا T،
  U تا Z) و یک آزمون آخر برای همهٔ الفبا؛ ۶ بخش و ۱۸ درس کوتاه. هر حرف بزرگ و کوچک، با صدایش و سه کلمهٔ تصویری
  (مثل apple، ant، alligator) و معنی دری و پشتو. تمرین‌ها: شناختن حرف، حرف و تصویر، حرف بزرگ و کوچک، صدای حرف،
  ترتیب الفبا و گوش دادن و انتخاب کردن. فقط کلمه و حرف، بدون دستور زبان و جمله. روی کارت بزن تا تلفظ را بشنوی.
- **پیام نصب در وب‌سایت** (فقط در مرورگر گوشی): برنامهٔ اندروید یا افزودن به صفحهٔ اصلی در آیفون.

### Added
- **New course: English alphabet for children** (آموزش الفبای انگلیسی برای کودکان / د ماشومانو لپاره د انګلیسي
  الفبا زده کړه), in Dari and Pashto. Five letter units (A–E, F–J, K–O, P–T, U–Z), each with three short lessons, a
  review (match each letter to its picture, put the letters in alphabet order) and an exam, then a final unit over
  the whole alphabet: 6 units, 18 lessons.
  - Every letter big and small, its common sound written in Dari or Pashto, and three picture words with emoji and
    their Dari and Pashto meaning (apple, ant, alligator; ball, bear, banana; … fox, box, xylophone; zebra, zoo, zero).
  - Exercises the app already has: recognise the letter, letter to picture word, big and small letters, letter to
    sound, the next or previous letter, listen and pick (the letter or the picture is read aloud; tap the card to
    listen again), true or false, and typing one first letter. Words and letters only, no grammar or sentences.
  - Within a unit the lessons move from seeing a letter to its pictures, big and small letters, sounds, listening and
    the order of the alphabet. The course is marked Pre-A1, so the difficulty curve keeps every unit at word level.
  - Its own course icon (three toy blocks) and an onboarding question about how many letters the learner knows.
  - Content built by `scripts/build_abc.py`; `src/content/abc.test.ts` checks every letter has its big and small form
    and three picture words, that nothing is longer than three words, and that the final unit covers all 26 letters.
- **Install popup on the website** (phone browsers only, a few seconds after the home screen opens, never during a
  lesson): Android browsers are offered the Android app from MyAppKhana, with a direct APK download from the latest
  GitHub release as a second option; iPhones and iPads get illustrated Add to Home Screen steps, adjusted for Safari,
  other iOS browsers (Share icon elsewhere; Safari only before iOS 16.4) and in-app browsers such as Instagram and
  Facebook (open in Safari first). Not shown on computers, inside the Android app or the TWA, or when Barfi already
  runs as the installed web app. "Not now" hides it for 14 days. In Dari, Pashto and English.

[0.13.0]: https://github.com/Laal-Community/barfi/compare/v0.12.0...v0.13.0

## [0.12.0] - 2026-12-18

### Added
- **Difficulty that rises gently through each course.** Units move from words to phrases, short sentences, harder
  sentences and short texts. In English the step follows the level: A1 and the first A2 section stay exactly as
  before; short sentences start in later A2 and B1, short texts at B2, and the hardest exercises (typing a whole
  sentence, putting a text in order) only at C1. The Python, algorithms and data-science courses rise the same way
  by where a unit sits in the course.
  - Sentence and text material for harder units lives in a new `more.json` per unit (English A2–C1, plus the
    Python, algorithms and data-science units), one file for both Dari and Pashto.
  - New exercises: choose the correct sentence, fill the missing word in a sentence, choose the meaning of an
    English sentence, build a sentence from word tiles that include wrong words (B2+), read a short text and answer
    questions about it (B2+), type a whole English sentence from its Dari or Pashto meaning (C1) and put a text's
    sentences in order (C1).
  - A typed whole sentence ignores case and punctuation and accepts a small slip.
  - Unit exams in harder units are mostly sentence and text questions (about 80% at C1); section finals and jump
    exams keep the share their level asks for. Beginner exams are unchanged.
  - Generated questions have stable ids, so mistakes on them come back in reviews, and the saved offline copy
    includes the new material.

### Changed
- **Tap the card to listen.** Exercises that play English (listening, questions with sound, speaking, flashcards,
  building a sentence, and the new-words and example cards) no longer have a separate speaker button: tapping
  anywhere on the card, or Enter / Space when it has focus, plays the sound again. It is announced as a button in
  Dari or Pashto with the English label. Sound still plays by itself where it did before.

[0.12.0]: https://github.com/Laal-Community/barfi/compare/v0.11.3...v0.12.0
- **A new lesson-end celebration.** Finishing a lesson now plays a short full-screen sequence instead of one summary
  screen, in light and dark mode:
  - **Results:** Barfi cheers, "You earned N XP", and three stat tiles land one after another (total XP in gold,
    accuracy in green, time in blue), with a share button and "Claim XP". Goal reached, shield used, new badges and
    bonus energy show as small chips under the tiles.
  - **Level progress:** an XP coin flies from Barfi into the level counter on a glowing trail; the counter ticks up
    (for example 13.7 → 13.8) while the bar fills to its glowing head, and a level-up shows "Level N!". A line says
    how you are doing in the course with your average accuracy over recent lessons (kept on this device).
  - **Daily streak (first lesson of the day):** the grey flame squashes, then lights up in orange, pink and purple
    with rising embers; the day count rolls up, "day streak" fades in, and today's circle in the week row (Saturday to
    Friday) is stamped with a check. The button greets the learner by first name. 7, 30, 100 and 365 days get extra
    bursts, the milestone line and its gems.
  - Each beat takes about 0.3–0.8 s; tapping skips the beat that is playing, and with reduced motion everything
    simply fades in. Sounds and vibration follow the beats (light for tiles, medium when the bar fills, strong when
    the flame lights, strongest at milestones). Failed runs keep the "try again" screen.
- **Winter on the home path (1 December – end of February).** Gentle falling snow (a few dots and small flakes,
  paused when the app is in the background, still with reduced motion) and soft snowy caps on the unit and section
  banners, the cards on the path and the top of the tab bar. Can be turned off in Settings → "Winter decorations".
- Texts for both in Dari, Pashto and English.

## [0.11.3] - 2026-12-18

### Fixed
- **Android: the app no longer hangs on its loading screen.** Since 0.11.2 the app could stay on the loading screen
  forever, also on the very first start. Reading the saved session waited on a promise that was resolved with the
  Capacitor Preferences plugin itself; the plugin answers `then`, and `Preferences.then()` never settles on Android.
  - The session storage now hands Supabase a plain wrapper around the plugin, so no promise resolves with it.
  - Each call to the app's storage falls back to the WebView's localStorage after 1.5 seconds.
  - The app opens after at most 5 seconds even if the saved session was not read by then; a session found later
    still signs in.
- **Recent achievements on a learner's page have space between them.** The cards under "Recent achievements" (opened
  from the Feed tab) touched each other; they now use the same gap as the Feed list.

[0.11.3]: https://github.com/Laal-Community/barfi/compare/v0.11.2...v0.11.3

## [0.11.2] - 2026-12-17

### Fixed
- **Android: Google sign-in goes back to the app.** On some phones (Xiaomi / MIUI especially) the sign-in finished on
  the Barfi website in a browser, and the app stayed signed out and asked again after every restart.
  - The sign-in page is now a verified Android App Link (`/auth/app/` with `/.well-known/assetlinks.json`), so the
    phone opens the app directly.
  - The website's service worker no longer answers `/auth/app?code=…` with the website itself (its exclusion did
    not match addresses with a query), and `/.well-known` is never answered with the app shell.
  - A sign-in result that still lands on the website is sent on to the bridge page (through `/auth/app/`, which
    older service workers leave alone, so it cannot loop).
  - The bridge page's Open Barfi button works where browsers block opening an app by themselves, falls back to the
    page (offering the app) when the app is missing, and has a plain app link for browsers without `intent://`.
  - The app opens Google sign-in in a Custom Tab of a browser that supports them (Chrome on most phones), not in a
    full default browser without Custom Tabs.
  - The app keeps its session in its own storage as well as the WebView's, so it is not lost when web data is cleared.

[0.11.2]: https://github.com/Laal-Community/barfi/compare/v0.11.0...v0.11.2

## [0.11.0] - 2026-12-17

### Added
- **Profile sharing**: share your profile from the phone's own share sheet (Android app or supported browsers), or
  Barfi's own sheet with copy link and messenger buttons; profile links (`?u=`) and a share card image.
- **Flashcards graded Again / Hard / Good / Easy** with adaptive spaced repetition and a new design.
- League pull-to-refresh.
- Special course badges and a shinier Super badge.
- The Android APK is now attached to every GitHub release (`android-release.yml`).

### Changed
- Profile: followers, following and courses side by side in one row on every phone, then Find friends (¾) beside
  Share (¼).
- New Persian launch screen with the Laal logo, and more room above the Barfi wordmark so its top is not clipped.
- Lesson new words in a two-column grid; "I can't listen now" asks the phrase another way each time.
- Erasing progress asks in an app dialog with a few seconds to undo.
- English voice picker is saved on the device.

### Fixed
- Level-unlocked accent themes now actually apply.
- Desktop sideways scroll from the rail stats; centred sheet close button; equal appearance tiles; custom scrollbars.
- The Learn path card opens upward at a unit's last node so it never hides under the next unit.
- Header install icon hides once Barfi is installed; league zone line sits on its own row.

[0.11.0]: https://github.com/Laal-Community/barfi/compare/v0.10.0...v0.11.0

## [0.10.0] - 2026-12-17

### Added
- **Home-screen widget** (Android): your streak, big with its flame, and your best combo with its tier word. The flame
  lights up once today's lesson is done, the streak drops to 0 by itself after missed days that no shield covers,
  and tapping the widget opens Barfi. Follows light and dark mode, in Dari, Pashto and English.
- **Streak reminders** (Android): when your streak is at risk, Barfi sends a playful reminder at 19:00 and a last call
  at 21:30 (local time); finishing a lesson moves them to tomorrow. A gentle "come back" note follows 1 day and
  3 days after a missed day. Barfi asks for notification permission after your first lesson, and you can turn
  reminders on or off in Profile → Settings.
- **Friend streaks**: invite a friend you follow to a shared streak; once they accept, it grows by one for every day
  you both finish a lesson (each in your own local day) and breaks when a day passes without both. The friends
  screen shows each friend streak with the friend, the count and who has done today's lesson; Profile mentions
  them; and the evening reminders add "<friend> is waiting for you". Up to 5 per learner. Server side:
  `supabase/migrations/0006_friend_streaks.sql` (only the two friends can read their streak).
- **Update prompt** (Android): when a newer Barfi is out, the app offers to open its MyAppKhana page ("Update" or
  "Later"); a version below the minimum supported one must update. Checked on start and resume, at most every
  6 hours, silently skipped offline (`supabase/migrations/0007_app_release.sql`).
- **Admin page** for Barfi admins: total accounts, new accounts and sign-ins in the last 24 hours and 7 days, the
  most recent sign-ups, and adding or removing admins (the last admin can never be removed). Only admins see it;
  every action is checked on the server (`supabase/migrations/0005_admin.sql`).

### Changed
- Energy refills more slowly: from empty to full now takes 6 hours (+1 every 12 minutes) instead of 2 hours.
- Starting a lesson, review or unit test now costs 1 energy, on top of the energy its answers cost. Practice stays free.
- Accent themes now unlock by level instead of being bought with gems: Kabul Sunset at level 3, Pamir Night at
  level 6 and Babur Garden at level 10. Locked themes show the level they open at, and a level-up that opens one
  says so. Themes you already bought stay yours.

### Removed
- The three accent themes are no longer sold in the gem shop.

[0.10.0]: https://github.com/Laal-Community/barfi/compare/v0.9.2...v0.10.0

## [0.9.2] - 2026-12-17

### Fixed
- Privacy Policy and Terms of Service links now open in the Android app. Tapping them did nothing; they now open
  https://barfiaf.vercel.app/privacy and /terms in the in-app browser.
- Locked-lesson popup no longer floats over the top bar while scrolling. The lesson and unit-test popups on the
  Learn path now close when the path scrolls and always stay below the top bar and bottom navigation.

[0.9.2]: https://github.com/Laal-Community/barfi/compare/v0.9.1...v0.9.2

## [0.9.1] - 2026-12-17

### Fixed
- Google sign-in now returns to the app on Android. The browser tab used to stop at "This site can't be reached";
  sign-in now comes back through https://barfiaf.vercel.app/auth/app, which opens the app and closes the tab.

[0.9.1]: https://github.com/Laal-Community/barfi/compare/v0.9.0...v0.9.1

## [0.9.0] - 2026-12-16

### Added
- **Android app** (Android 8.0 and newer, phones and tablets): a native shell around Barfi with the hardware back
  button, haptics, native text-to-speech, a themed status bar and rotation support. It works on devices without
  Google services. See [docs/ANDROID.md](docs/ANDROID.md).
- **Offline lessons**: courses are downloaded ahead of time so lessons keep working without a connection.
- **Offline streak sync**: lessons finished offline are queued and merged into cloud save when the connection
  returns, without losing streak days.
- **Daily streak screen**: a celebration moment after the first lesson of the day.
- **Splash screen** with the Laal Community badge and "made with ❤️ by Laal Community", on the web and in the app.
- Google sign-in in the Android app through a browser tab that returns to the app.
- The app version is shown at the bottom of the Profile screen.

### Changed
- The premium plan is now called **سوپر** (Barfi Super) everywhere in the app.
- Refreshed the names of the characters in lessons.
- Older browsers and WebViews get plain CSS colour fallbacks; the Android build also ships transpiled legacy chunks.

[0.9.0]: https://github.com/Laal-Community/barfi/compare/v0.8.1...v0.9.0

## [0.8.1] - 2026-12-16

### Fixed
- Lessons: the top bar (close button, progress, combo and energy) now stays pinned while a long lesson scrolls,
  instead of scrolling out of view.

[0.8.1]: https://github.com/Laal-Community/barfi/compare/v0.8.0...v0.8.1

## [0.8.0] - 2026-12-16

> **Database migration required** for the new social features: run
> `supabase/migrations/0004_social.sql` in the Supabase SQL editor (after `0001`–`0003`). Without it the app keeps
> working and the Feed shows a friendly "not ready yet" message. Builds without Supabase are unaffected.

### Added
- **Feed** tab: achievements of the people you follow, and your own, so friends can congratulate you.
- **Community highlights**: the week's most notable achievements across all learners (big streaks, course and
  section completions, league top-3 finishes and promotions, level and XP milestones), ranked by significance,
  recency and congratulations, at most two per learner.
- **Follow system**: follow and unfollow learners, followers/following counts, friends (mutual follows), search by
  name or optional `@username`, suggestions (people who follow you, friends of friends, your league, top learners),
  and public learner profiles with a Follow button.
- **Congratulate** reactions: 🎉 🔥 💪 👏 ❤️, one per learner per post (change it or take it back), a list of who
  reacted, and a badge on the Feed tab for new congratulations.
- Feed posts generated automatically and deduplicated from existing gamification moments: streak milestones,
  every fifth level, total-XP records, section and course completion, achievements, league top-3 and promotion.
- `supabase/migrations/0004_social.sql`: `follows`, `feed_events`, `feed_reactions`, new public profile fields
  (`username`, `streak`, `created_at`), row level security, indexes, the `feed_events_public` view and RPCs for the
  following feed, highlights, reactions, profiles, follower lists, search and suggestions.
- Unit tests for post generation and dedupe, highlight ranking and reaction toggling (`src/lib/feed.test.ts`).

### Changed
- Profile: followers/following counts and a Find friends button (signed-in learners with cloud save).
- Leaderboard: names open the learner's public profile.
- Navigation: a sixth tab (Feed); bottom-bar tabs share the width evenly on phones.
- The public profile now also saves the current streak.

[0.8.0]: https://github.com/Laal-Community/barfi/compare/v0.7.0...v0.8.0

## [0.7.0] - 2026-12-16

### Added
- Public **Privacy Policy** at `/privacy` and **Terms of Service** at `/terms`, in English, Dari and Pashto, for
  Google's OAuth branding verification. Both are static HTML generated at build time (`src/legal/`), so they open
  without signing in and without JavaScript. The privacy policy describes Barfi's real data practices: Supabase
  accounts (email and Google sign-in), learner profile, progress, leagues, the upcoming social feed (follows,
  posts and reactions), HesabPay purchases, on-device storage, Google user data under the Limited Use requirements,
  retention, deletion on request, children, security and contact.
- Privacy and Terms links on the sign-in screen (the home page), the welcome screen and the account card, plus a
  static copy of the links in `index.html` for crawlers that do not run JavaScript.
- Google Search Console verification tag hardcoded in the home page's `<head>`, and optional extra tokens from
  `VITE_GOOGLE_SITE_VERIFICATION` (or `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`) at build time.
- Tests for the legal pages and the verification tag (`src/legal/legal.test.ts`).

### Changed
- `vercel.json`: `/privacy` and `/terms` are served from their static pages before the app's catch-all rewrite.
- Service worker: never answers `/privacy` or `/terms` with the app shell.

[0.7.0]: https://github.com/Laal-Community/barfi/compare/v0.5.1...v0.7.0

## [0.5.1] - 2026-12-16

### Fixed
- Button and interface sounds are silent on iPhone in Chrome (and other iOS browsers built on WKWebView) even when
  the phone is not on silent. Audio now unlocks on every touch, click or key press, a silent media element opens the
  app's audio session inside the gesture (what WKWebView needs before Web Audio reaches the speaker), the audio
  context is resumed when it is suspended or interrupted (returning from the background or the lock screen) and
  recreated if it was closed, and sounds asked for before audio was unlocked are played instead of lost.
- Clicks, pops and crackling when sounds overlap: every sound now goes through a master gain and a limiter, and the
  stand-in tones fade in and out smoothly.

### Changed
- Sound set v3: every sound rebuilt from the Barfi motif (D5-G5-B5, G major pentatonic) in one warm chime voice with
  a soft low body, low-passed, gentle stereo, loudness-normalised, 48 kHz. Taps are fuller and easier to hear;
  "wrong" is a gentle falling minor third instead of a bonk. See `docs/CREDITS.md`.
- The audio session type is now `ambient` (the same iOS category the old `transient` setting used): sounds mix with
  the learner's music and follow the ring/silent switch.

[0.5.1]: https://github.com/Laal-Community/barfi/compare/v0.5.0...v0.5.1

## [0.5.0] - 2026-12-16

### Added
- English C1: two new sections, 18 lessons (#22).
- Programming: web development section (HTML, CSS, JavaScript), 12 lessons (#21), and Python in practice, 9 lessons (#17).
- Data science course in Persian and Pashto (#15), one more chapter per section, DS daily quest and onboarding question (#20).
- English A2, B1 and B2: 39 new lessons in 13 chapters (#16).
- Sections by level with locked sections, section final exams and Jump here (#13).
- HesabPay Buy section (#14); illustrated game-style icons (#18).

### Changed
- Energy replaces hearts: 30 max, full in 2 hours (#14).
- Path characters with a soft bottom fade (#19); course icons with a details sheet, badges and settings pages, floating bottom bar, streak widget.
- Rebrand to Laal Community; license renamed to LCRUL (terms unchanged).
- DSA merged into programming; English course gained CEFR A1.

## [0.4.0] - 2026-12-15

Earlier history is not available in this repository's (shallow) git log; these are the changes visible before the tag.

### Added
- Gamification (combos, levels, quests, gems and shop, achievements, leagues) and Supabase cloud save.
- Combo celebration every 5, synthesized sounds, living characters (#9); combos give an extra heart (#8).
- Pashto README translation (#6) and a Dari/Pashto language correction issue template (#5).

### Changed
- Sign-in required before using Barfi when cloud save is configured (#7).

### Fixed
- Unclear match-the-pairs and irrelevant answer options; every exercise is tested to be answerable (#10).

[0.5.0]: https://github.com/Laal-Community/barfi/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/Laal-Community/barfi/releases/tag/v0.4.0
