# Launch checklist

The owner's 20-point launch checklist (December 2026), what Barfi had already, what branch `feat/launch-compliance`
added, and what only the owner can supply. Keep this file current when one of these changes.

Status: **done** (in this branch), **existed** (already in `main`), **needs owner** (code can't settle it honestly).

| # | Item | Status | Where / what |
| --- | --- | --- | --- |
| 1 | Privacy policy | existed, updated | `/privacy` (`src/legal/content.ts`). Now also covers the Barfi tutor's AI and voice services, server speech-to-text on devices without their own, error reports, invite device codes, mobile-credit Super via WhatsApp, the age question, in-app deletion, consent-only analytics, and who runs Barfi. |
| 2 | Terms of service | existed, updated | `/terms`. Purchases (HesabPay + mobile credit), no hidden fees, link to the refund policy, age gate, in-app deletion, operator. |
| 3 | Refund policy | done | `/refund`, en/fa/ps. Learning is free; Super is one-off for 30 days and never renews; when we refund (failed/double charge, not received, unmatched mobile credit, where the law requires); how to ask. |
| 4 | Cookie policy | done | `/cookies`, en/fa/ps. Lists the real storage (`barfi-progress`, `barfi-auth`, `barfi-consent`, `barfi-*` markers, session storage, service worker cache) and Google Analytics' `_ga` cookies (only with consent). |
| 5 | Cookie consent banner | done | `src/compliance/ConsentBanner.tsx`, `src/lib/consent.ts`. Shown only where GA is on (production). "Allow" and "No, essential only" look the same; nothing non-essential loads before an answer; a "no" removes `_ga` cookies; change it any time in Profile → Usage statistics. Essential storage is explained, not toggled. |
| 6 | Check form consents | done | Email sign-up: required, unticked "I agree to the Terms and Privacy Policy; I am 13+ or my parent/guardian agrees" box. Sign-in screens: "By continuing you agree…" notice. No pre-ticked boxes anywhere; the tutor's "keep transcript" stays off by default. |
| 7 | Collect only needed data | existed | Onboarding asks only an age group (never a birthday). GA gets screen names only (`src/lib/analytics.ts`). Tutor stores counts, not conversations. No change needed. |
| 8 | Audit third-party SDKs | done | Browser: Supabase JS, Google Identity Services (website Google sign-in), Google Analytics (consent only), Pyodide (bundled). Server: HesabPay, Groq, Cloudflare Workers AI, Gonka (Gonka.gg / GonkaBroker), Google Gemini, ElevenLabs, Google Cloud TTS, Azure Speech, Supabase. Capacitor plugins are on-device. All named in the privacy policy. No ad or tracking SDKs. |
| 9 | Remove dark patterns | done | The "Special offer" ribbon on Barfi Super (no offer behind it) now reads "No auto-renewal". Cookie notice has equal-weight choices. Delete-account needs a tick, "keep" is the default focus. Streak repair's "today and tomorrow" window is real and free. |
| 10 | No hidden fees | done | Terms + refund policy: the price shown is the whole price, nothing renews, Barfi adds no fees. |
| 11 | No fake reviews | existed | No ratings, review counts or testimonials anywhere (JSON-LD has no `aggregateRating`). |
| 12 | No unsupported claims | done | Super messages were "unlimited" while the server caps them (30 / 12 h): now "many more messages" (fa/ps/en). Test guards it. |
| 13 | Add alt text | existed | Every `<img>` has `alt`; decorative ones `alt=""` with `aria-hidden` containers. |
| 14 | Fix color contrast | done | `src/compliance.css`: `--muted` 3.8→5.2:1, `--faint` 2.3→4.9:1 (dark 4.4→5.9:1), plain/ghost button text 3.2→5.2:1 via `--btn-text`, red text/red buttons 3.7→5.3:1, sign-in legal links 62%→90% white. (Draft PR #120 touches the same buttons; whichever merges second keeps one of the two tokens.) |
| 15 | Keyboard navigation | done | Visible `:focus-visible` ring on every control; Escape closes the top dialog/sheet (`src/lib/escape.ts`) in the reset, delete, install, share, invite and account dialogs (others already had it); install help is now a labelled dialog. |
| 16 | Business details | done (partly needs owner) | Legal pages name the operator (Wali Mohammad Minanak, for the Laal Community) and `barfi.support@gmail.com`. No street address or registration is published because none is known. |
| 17 | Age consent for kids | done | Onboarding asks the age group first (under 13 / 13–15 / 16+). Under 13 cannot continue until a parent/guardian ticks consent; 13–15 get a nickname reminder. Stored as `profile.age` / `profile.parentConsent`. Existing accounts are not re-asked. |
| 18 | Unsubscribe link | not applicable | Barfi sends no marketing email or newsletter. The only emails are Supabase's sign-up confirmation and password reset (transactional). Reminders are on-device and turn off in Profile. If a newsletter is ever added, it needs an unsubscribe link. |
| 19 | License stock images | needs owner | See the image table below. |
| 20 | Data deletion option | done (migration not applied) | Profile → Account → "Delete my account and data" (`src/compliance/DeleteAccount.tsx`, `deleteMyAccount` in `src/lib/sync.ts`) calls `public.delete_my_account()` from `supabase/migrations/0022_delete_my_account.sql` (tested in PGlite). Until 0022 is run in the Supabase SQL Editor the button says deletion isn't switched on yet and points to the support email. |

## Images and other assets

| Asset | Source known? | Notes |
| --- | --- | --- |
| `public/sfx/*.mp3` | yes | Synthesised by `scripts/sfx/gen.py` (docs/CREDITS.md). |
| Fonts (Vazirmatn, Inter) | yes | SIL OFL 1.1, licences in `public/fonts/splash/`. |
| Icons in `src/components/art.ts` | yes | Original, CC0 (docs/CREDITS.md). |
| `public/img/char-*.webp`, `public/3d/*.glb`, `barfi-*.webp`, `splash-barfi.webp`, `shelf-still.webp`, `og-card.png` | partly | CREDITS says the character art "belongs to the Barfi project", but not how it was made. Saad's and Zaid's faces were made from photos of real boys: the owner should keep written permission from those boys' parents/guardians, and the licence terms of any tool used to generate the art/3D. |
| `public/img/signin/mountains.webp` | **no** | Snowy mountain photo/illustration added in #86/#88; source and licence not recorded. |
| `public/img/aurora.webp` | **no** | Source and licence not recorded. |
| `public/img/appkhana.png` | **no** | AppKhana's logo on the download page: a third-party mark; check AppKhana's badge/brand rules. |
| Google "G" mark (inline SVG in `Account.tsx`) | yes | Allowed in "Continue with Google" buttons under Google's sign-in branding guidelines. |
| `public/screens/*.webp` | yes | Screenshots of Barfi itself. |

## Facts only the owner can supply

- A postal/business address and any company or NGO registration, if Barfi should publish them (none is published now).
- Whether her personal name should stay on the public legal pages as the operator (the pages now say "run by Wali Mohammad Minanak for the Laal Community").
- Which support email is official: the repo and legal pages use `barfi.support@gmail.com`; the AppKhana listing shows `itsminanak@gmail.com`.
- A refund time limit or refund method for mobile credit, if she wants one stated (the policy only promises a reply by email and the same payment route where possible).
- Source and licence of `mountains.webp`, `aurora.webp`, the AppKhana logo, and how the character art/3D were made; written consent for the real children's faces used for Saad and Zaid.
- Run `supabase/migrations/0022_delete_my_account.sql` in the Supabase SQL Editor (project nrtferunhimpklnshqtk), then test deletion once with a throwaway account.
- Native-speaker review of every new Pashto string (`src/i18n/compliance.ts`, the new legal text).
- The tutor screen says "your voice is not recorded or stored" (`src/i18n/tutor.ts` `privacy`): true except on devices without on-device speech recognition, where each phrase is sent once to Groq and not stored. She may want that line to mention it.
