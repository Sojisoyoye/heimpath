# Go-live checklist

Everything still to do before HeimPath goes live on heimpath.com. Production
has not been deployed since July 2026: every deploy stops at the legal
check until step 1 is done. Work through the steps in order and tick them
off here.

## 1. Register the business (founder)

From the founder action plan (Google Doc "HeimPath_Founder_Action_Plan",
step 11), using the trading name chosen on 11 Dec 2026.

- [ ] Register on bafa.de for the consulting subsidy **before** booking any
      advisor.
- [ ] Book a Steuerberater or lawyer. Have them confirm the trading name
      "Soji Soyoye – Bridge Synergy" and the activity description. Show
      them the Hamburg register extract for "Synergy Bridge Consulting GmbH"
      (HRB 196432, recruitment): a similar name in a different field.
- [ ] Gewerbeamt Wolfsburg (Rathaus, Porschestraße 2): register as
      **"Soji Soyoye – Bridge Synergy"**, with the activity "Entwicklung und
      Betrieb von Softwareanwendungen und Online-Plattformen".
- [ ] Within 4 weeks, send the Fragebogen zur steuerlichen Erfassung to the
      Finanzamt and tick the **Kleinunternehmerregelung** box. Since 2025
      the limit is €25,000 revenue in the previous year and €100,000 in the
      current year.
- [ ] Open a business bank account in the business name.

## 2. Fill in the legal details (Claude, the very last step)

Soji gives the full name and the rented business address only once every
other item in this checklist is done, so the address subscription starts
at launch. The phone number is not needed: the imprint links to the
contact form at `/contact` instead (approved by the lawyer, PR #565).
The privacy policy has been checked by the lawyer.

- [ ] `frontend/src/common/constants/legalEntity.ts`:
  - legal name "Bridge Synergy – Inhaber: Soji Soyoye";
  - representative and address (leave `phone` empty);
  - editorially responsible person.

  Leave `registerCourt`, `registerNumber` and `vatId` empty: a sole trader
  is not in the Handelsregister, and the imprint hides those lines when
  empty. `node frontend/scripts/check-legal-placeholders.mjs` with
  `ENFORCE_LEGAL_PLACEHOLDERS=true` must pass.
- [ ] Set `LEGAL_ENTITY_NAME` and `LEGAL_ENTITY_ADDRESS` for the backend.
      They appear in every email footer and the order confirmation. Today
      they only live in the server `.env` files: either set them in
      `/opt/heimpath/.env` (prod) and `.env.staging`, or have the deploy
      workflow sync them from GitHub variables.
- [ ] Check `/imprint`, `/terms` (seller details and withdrawal notice) and
      `/privacy` on staging.

## 3. Production settings that differ from staging (check before deploying)

- [x] **VAT mode.** The prod deploy fixes `VAT_MODE=kleinunternehmer` and
      `STRIPE_AUTOMATIC_TAX=false` on the backend and builds the frontend
      with `VITE_VAT_MODE=kleinunternehmer`. Nothing to set. If you ever
      leave the Kleinunternehmer scheme, change these three in
      `.github/workflows/deploy.yml`.
- [ ] **Stripe live mode.** Staging uses a Stripe sandbox; prod reads its
      own names, never the staging ones. In Stripe live mode create the
      €59 Pass price (one-time, EUR) and a webhook to
      `https://api.heimpath.com/api/v1/subscriptions/webhook` (same events as
      the staging webhook). Then
      add, under GitHub → Settings → Secrets and variables → Actions, as
      **repository** entries (not in the "staging" or "production"
      environment, which the prod jobs do not read):
      - secret `PROD_STRIPE_SECRET_KEY` (starts `sk_live_` or `rk_live_`)
      - secret `PROD_STRIPE_WEBHOOK_SECRET` (starts `whsec_`)
      - variable `PROD_STRIPE_PASS_PRICE_ID` (starts `price_`)

      The `legal-preflight` job checks all three before the approval
      prompt and stops the deploy if one is missing or is a test key.
- [ ] **One price: €59.** The Pass has a single price, €59 (one-time,
      EUR); the backend default `PASS_PRICE_EUR` is 59. Make sure the Stripe
      price behind `PROD_STRIPE_PASS_PRICE_ID` (and the staging sandbox
      price behind `STRIPE_PASS_PRICE_ID`) is €59: a different amount marks
      the pass unavailable. The deploy removes any leftover `PASS_PRICE_EUR`,
      `STRIPE_LAUNCH_PRICE_ID` and `LAUNCH_OFFER_*` lines from the server env
      files. Delete the GitHub variables `STRIPE_LAUNCH_PRICE_ID` and
      `PROD_STRIPE_LAUNCH_PRICE_ID` if they exist. Check the pricing page shows "€59" and nothing else.
- [ ] **Turnstile.** `TURNSTILE_SITE_KEY` (variable) and
      `TURNSTILE_SECRET_KEY` (secret) are in GitHub, and the prod deploy
      already passes both. The Cloudflare widget must list `heimpath.com`
      as a hostname.
- [ ] **Email.** Resend sends from the verified domain. Check that prod
      links point to heimpath.com, not staging.

- [x] **German.** The prod frontend builds with German on. To turn it off,
      set the repository variable `PROD_FEATURE_GERMAN_ENABLED=false`.
- [x] **Server size.** The Hetzner box (2 vCPU, 4 GB RAM) is shared with
      modishlog, n8n and pee-to-pee staging. Every HeimPath container has
      a memory and CPU cap in `docker-compose.prod.yml` and
      `docker-compose.staging.yml`. The prod API runs 2 workers
      (`WEB_CONCURRENCY`), staging 1.
- [ ] **Postgres connections.** Run `SHOW max_connections;` on the host
      Postgres. HeimPath alone can open about 50 (prod and staging APIs,
      workers and beat); modishlog uses the same server.

## 4. Backups (issue #417, H1)

The workflow exists but only runs by hand. Details are in
[backups.md](backups.md).

- [ ] Create a Cloudflare R2 bucket (e.g. `heimpath-backups`) and an API
      token limited to it, with Object Read & Write.
- [ ] Add these in GitHub → Settings → Secrets and variables → Actions:
  - variables `BACKUP_S3_ENDPOINT` and `BACKUP_S3_BUCKET`;
  - secrets `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY` and
    `BACKUP_ENCRYPTION_PASSPHRASE`. Keep a copy of the passphrase in a
    password manager.
- [ ] Run "Production database backup" by hand once. Check the restore
      test and that the upload landed in R2.
- [ ] Turn on the nightly run: add the `schedule` block from the comment at
      the top of `.github/workflows/backup-production.yml`.

## 5. Remaining server follow-ups (issue #417)

- [ ] H3: check whether staging's background worker touched real prod
      users between 15 Aug and 27 Oct 2026 (duplicate emails, documents
      marked FAILED, duplicate recurring transactions).
- [x] H4: the prod deploy now backs up `/opt/heimpath/.env` and removes
      the `GROWTHOS_*` lines on its first run.
- [ ] H5: re-enable the "Security Scan" workflow (Actions → Security Scan →
      Enable workflow).

## 6. Deploy

If the release or the live site goes wrong, follow
[rollback.md](rollback.md): backend image, Vercel frontend, migrations, and
when to restore from backup.

- [ ] Merge to `main`, or re-run the Deploy workflow. The legal check now
      passes.
- [ ] Approve the production step: Actions → the Deploy run → Review
      deployments → production → Approve.
- [ ] Smoke-test heimpath.com:
  - home, /pricing, /tools, /imprint, /terms, /privacy;
  - sign-up (Turnstile);
  - one real €59 purchase (refund it afterwards) and its confirmation
    email.
- [ ] Afterwards, push the step-2 migration that drops the unused
      onboarding columns (`f1a2b3c4d5e6`, branch
      `chore/drop-onboarding-columns-step2`), rebased onto main's current
      Alembic head. It must wait until production runs the code that no
      longer reads those columns (#493).

- [ ] Analytics (Umami Cloud, one website on the free plan, shared by
      staging and production; PR #524):
  - add the GitHub variable `STAGING_UMAMI_DOMAINS=none` to the `staging`
    environment and redeploy staging, so test visits stop counting;
  - in Umami, Settings → Websites → Heimpath → **Reset**, to delete the
    staging test data (settings and the "Visit to purchase" funnel stay);
  - open Realtime and check that a visit to heimpath.com shows up;
  - add `pass_purchased` as funnel step 6 after the first real purchase
    (Umami lists an event only after it has received one).

## 7. Before the public launch (content and trust)

The launch plan (timeline, beta, social media, founder video) is the
Claude Doc "HeimPath launch plan":
https://claude.ai/artifact/2aNSxeCF63Rkk8tYUi95Ys

- [x] Correct `GegRetrofitCalculator.tsx` (abolished 65% heating rule).
- [ ] Founder video (75 s, plus 30 s and 15 s cuts): Soji records it,
      Claude makes the screen recordings, captions and cut list.
- [ ] 3 to 5 real beta testimonials, each with written consent. Never
      invent one.
- [ ] Social profiles (LinkedIn, YouTube, Instagram, TikTok, X) claimed,
      each linking to heimpath.com/imprint.
- [x] Affiliate and partner links labelled "Anzeige" (`PartnerCta`,
      `rel="sponsored"`).

### Filling in the launch content

The landing page has three slots that show nothing until they have real
content, so nothing placeholder-like ever appears. The video and the social
links are set in `frontend/src/common/constants/marketing.json`. A change
there goes live on staging when it is merged to `main`, and on heimpath.com
at the next production deploy (the approval in section 6). Check it on
staging first.

- [ ] **Founder video** ("Why I built HeimPath", below the hero):
  1. Upload the MP4 (H.264/AAC), a poster image (JPG or WebP, 16:9) and
     the captions as WebVTT (`.vtt`, one per language; the section stays
     hidden without at least one captions file) to the R2 bucket
     served at `https://media.heimpath.com`, e.g. `founder/why-heimpath.mp4`,
     `founder/poster.jpg`, `founder/captions-en.vtt`,
     `founder/captions-de.vtt`. (Small files can also go under
     `frontend/public/media/` and be referenced as `/media/...`.)
  2. In R2, add a CORS rule allowing `GET` from `https://heimpath.com` and
     `https://staging.heimpath.com`: with captions on another origin the
     player loads the video and the captions with CORS.
  3. Set `founderVideo` in marketing.json:
     `"src": "https://media.heimpath.com/founder/why-heimpath.mp4"`,
     `"poster": ".../poster.jpg"`,
     `"captions": { "en": ".../captions-en.vtt", "de": ".../captions-de.vtt" }`.
     An empty caption URL means no captions in that language; add them,
     the section is otherwise inaccessible to deaf viewers.
  The video loads only when someone presses play and never plays on its
  own. The CSP (`frontend/vercel.json`) allows media and images from
  `https://media.heimpath.com`; another host would need a CSP change.
- [ ] **Social links**: set the profile URLs in `social` (`linkedin`,
      `youtube`, `instagram`, `tiktok`, `x`) in marketing.json. Each
      non-empty URL appears as an icon in the public footer and in the
      Organization JSON-LD (`sameAs`); empty ones are left out.
- [ ] **Testimonials** come only from beta users: they submit a quote with
      their consent in Settings → Plan (after redeeming a beta code), and
      it shows on the landing page once approved in Admin → Testimonials.
      Beta codes are created in Admin → Beta codes. No release is needed:
      approved quotes are loaded from the API (up to three are shown), and
      the section stays hidden while there are none. Never add quotes
      to `frontend/src/data/testimonials.ts` without written consent.

## 8. After launch

- [ ] Google Search Console: add heimpath.com, submit `sitemap.xml`,
      request indexing.
- [ ] Ask the Steuerberater or a lawyer to read the live imprint and
      terms.
- [ ] Optional: register "Bridge Synergy" as an EU trademark (EUIPO, class
      42 and possibly 9) once the name has proven itself.
