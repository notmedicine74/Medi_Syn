# Instructions for Claude Opus: place the Medi mascot in the Medi Syn app

You are adding a mascot, **Medi**, to an existing medicine-study web app (Vite + React PWA, mobile-first, relative asset paths `./assets/...`). Use this pack as-is. Do **not** regenerate, recolor, redraw or restyle the art.

## Ground rules
1. **Do not open or read `packs/` (study content).** Only touch UI code, styles, and assets. This keeps the task cheap and the content untouched.
2. Work in the real source project if you have it. If you only have the built `dist/`, tell the user the changes need to be applied in source and stop at a plan plus the asset component.
3. Match the existing design tokens, do not invent new ones: rose `#B54B69`, plum `#673147`, blush `#F2C6C2`, soft `#F7DDE1`, ivory `#FAF7F3`, amber `#E5B96B`, ink `#30252D`, white `#FFFCFA`. Fonts: Anton (display), Oswald (UI), PT Serif (reading).
4. Where a screen below does not exist, **skip it**. Do not build new features just to show the mascot.
5. Show **at most one mascot per screen**, and never on dense reading screens (notes, marking points, answers). She belongs to emotional or empty moments.
6. Never stretch, rotate, crop, or flip her. Keep aspect ratio. Do not flip horizontally (the Rx patch would mirror).
7. Winks are deliberate. Only splash, daily reminder, and hero banners wink. Don't swap winking images into other places.
8. The tagline **"Prescribe yourself a MediSyn"** and all other text must be live text in Anton/Oswald (plum on ivory), never baked into images.

## What is in this zip
| Folder | Contents | Use |
|---|---|---|
| `originals/` | 30 files exactly as generated (JPG, byte-identical), named by purpose | archive, print, future edits. Do **not** ship these in the app |
| `split/` | single poses cut from the multi-pose sheets (PNG, white background) | stickers live here (`05_*`) |
| `web/` | transparent, tightly-cropped WebP (q95) of every single pose | **use these in the UI** |
| `web/scenes/` | the 12 full illustrated scenes, resized WebP (max 1600px wide, q90) | **use these as headers and banners** |
| `mascot-manifest.json` | pose id, file, where to use, suggested size | drive the component from this |

## Where each pose goes
Use `web/` files. Sizes are max heights on mobile (scale up on desktop but keep her modest).

| Pose id | File (in `web/`) | Where | Size |
|---|---|---|---|
| splash | 07_pose_welcome-splash_wave-rx-wink | Splash or first-launch welcome | 280px |
| onboarding_plan | 06_pose_onboarding-plan_pointing-clipboard | Onboarding step 1, she points toward the text or next button | 240px |
| onboarding_goals | 08_pose_onboarding-goals_checklist-pencil | Onboarding step 2: exam or year or goal selection | 240px |
| home_greeting | 09_home-greeting-coffee | Home header beside the greeting line | 120px |
| study_focus | 09_study-focus-glasses | Start of a study session, "ready to study" card | 160px |
| quiz_correct | 10_quiz-correct | Right answer, flashcard "got it", viva step cleared | 180px |
| quiz_wrong | 10_quiz-wrong | Wrong answer, flashcard "missed", weak-topic nudge. Encouraging, **never red** | 180px |
| achievement | 11_pose_achievement_trophy | Milestone, streak, topic mastered, readiness goal hit. Use rarely | 260px |
| loading | 12_loading-listening | Loading or syncing states | 140px |
| empty | 12_empty-state-shrug | Empty lists: no bookmarks, notes, results, history | 160px |
| error | 12_error-oops | Error, offline, 404, failed load. Pair with a calm retry button | 180px |
| reminder | 13_daily-reminder-wink | Daily reminder or study nudge card | 200px |
| break | 13_break-nap-on-books | Break reminder after a long session, good-night card | 180px |
| premium | 14_pose_premium_treasure-chest | Upgrade / unlock screen (the app already has upgrade strings) | 240px |
| tip | 16_pose_study-tip_lightbulb_wide | Study tip, "did you know", mnemonic cards | 200px |
| exam | 17_pose_exam-countdown_calendar | Exam countdown or exam-date setting | 200px |
| thanks | 18_pose_thank-you_half-body | Feedback sent, about footer, sign-out | 160px |
| master | 01_master_leaning-on-hammer_full-body | About or brand page, login header | 340px |

The app is about: topics by priority, past written questions with marking points, viva chains, long-case examiner questions, flashcards and readiness tracking. Map the feedback poses onto those flows (viva chain cleared = `quiz_correct`, flashcard missed = `quiz_wrong`, readiness reached = `achievement`).

**Other assets**
- **Hero banners** (`originals/15_hero-banner_v2_wink_ivory.jpg` preferred, `02_..._v1_...` as an alternate): landing or login hero. The right ~two-thirds is intentionally empty, so put live headline and tagline text there. On narrow screens use `object-fit: cover; object-position: 12% center;` with a fixed height of about 220px so Medi stays visible. Convert a web copy (WebP, q90, max 1600px wide) and keep the original out of the bundle.
- **Social poster** (`originals/04_social-poster_square_rose-bg_thumbs-up.jpg`): share card, Open Graph image (`og:image`), marketing. Its rose background matches the existing `theme-color #B54B69`.
- **Stickers** (`split/05_*.png`, white die-cut border): small reaction chips at 48 to 64px. Suggested: `rx-approved-stamp` for mastered topics, `heart-eyes` for bookmarks, `coffee-sleepy` for late-night sessions, `celebrate` for completion toasts, `oops` for soft errors, `study-glasses` for focus chips, `nap-on-book` for rest. They have white borders, so show them on ivory, white, or blush, not on rose.
- **Expression sheet** (`originals/03_...`) and its cutouts (`web/03_*`): spare poses for future screens.

## Scene illustrations (use `web/scenes/`)
These are complete 4:3 pictures (the footer is 16:9) that already contain Medi. Do not add another mascot pose on the same screen.

| Scene file | Where | Notes |
|---|---|---|
| scene_mbbs-final-prof_exam-ward | Default Final Prof (MBBS) track header or home exam-prep banner | calm exam-ward mood |
| scene_bsmmu-bangladesh_postgraduate | Postgraduate lens header (FCPS / MD), optional landing hero on mobile | top 20% is empty for a live headline |
| scene_mrcp_uk-map | MRCP lens header | tiny illustrative lettering on the passport, do not enlarge past 100% |
| scene_usmle_usa-map | USMLE lens header | |
| scene_progress-tracker_journey-path | Readiness / progress screen header | badges are drawn unlit on purpose, see below |
| scene_footer-banner_evening-signoff | Footer background | left ~60% is empty for footer text |

**Rendering:** use a fixed `aspect-ratio: 4/3` container (16/9 for the footer), `border-radius` 16px (the site's `--r`), `object-fit: cover`, and put live headline text in the empty top area, in Anton, plum on ivory. Lens headers should switch with the user's selected lens (Final Prof, FCPS/MD, MRCP, USMLE). If the app has no lens switcher yet, use them only on the matching lens or filter screens.

**Footer:** `object-fit: cover; object-position: right bottom;` on desktop. On mobile (under 600px) show only the right ~45% so Medi stays visible, with footer text on a solid ivory block above or beside it.

**Progress tracker overlay:** the five badges are intentionally unlit. Keep the image as a static background and overlay progress in code, positioned in percentages so it scales: badge centers (x%, y%) are book 46,74, clipboard 79,58, flashcards 54,43, stethoscope 69,32 and graduation cap 85,23, in that order of progress. For each reached milestone, place an absolutely positioned ring or glow in rose `#B54B69` with an amber `#E5B96B` highlight over that badge; leave unreached ones as they are. Show the live percentage and labels as text (Anton for the number, Oswald for labels). Do not bake progress into the image. Add an accessible text summary (for example "3 of 5 milestones reached") outside the picture.

## Exam-format scenes (use `web/scenes/`)
Same rules as the other scenes: one picture per screen, no extra mascot pose beside it, live headline text in Anton (plum on ivory) in the empty top ~15%, 4:3 container, `object-fit: cover`, radius `var(--r)` (16px).

| Scene file | Section it belongs to |
|---|---|
| scene_long-case_patient-in-bed | Long Case (long-case examiner questions) |
| scene_short-case_sitting-patient | Short Case |
| scene_viva_examiner-board | Viva (viva chains) |
| scene_written_exam-hall | Written (past written questions with marking points) |
| scene_osce_stations | OSCE |
| scene_ospe_lab-stations-crowd | OSPE |

Use them as the header image of each section's landing page and as the card image in any section picker or home grid (crop with `object-position: left center` on small cards so Medi stays visible). Only wire up the sections that already exist in the app, and skip the rest. Do not change the study content of these sections.

## Not generated yet (do not fake these)
App icon / PWA icon, a "holding a phone" pose for store screenshots, and a "flexing" motivation pose. **Keep the existing `favicon.svg` and manifest icons.** Do not crop the mascot into an icon.

## Implementation
1. Put the `web/` files in the public folder (for example `public/mascot/`, referenced as `./mascot/<file>.webp` to match the app's relative base). Put `originals/` outside the app bundle (repo `design/` folder or skip).
2. Create one small component driven by `mascot-manifest.json` (or a typed map), for example `<Mascot pose="quiz_correct" size="md" />`, that renders an `<img>` with `width`/`height` attributes (read from the files to prevent layout shift), `loading="lazy"` except on the splash, `decoding="async"`, and `alt=""` when decorative or short descriptive alt text when it carries meaning ("Medi celebrating a correct answer").
3. **Contrast:** her scrubs are rose-pink, so on a deep-rose `#B54B69` background she gets lost. Place her on ivory, white, blush `#F2C6C2`, or inside a circular ivory badge.
4. **Motion:** optional tiny animations only (pop-in 200ms, 2px bob for loading). Wrap them in `@media (prefers-reduced-motion: no-preference)`.
5. **PWA caching:** do not precache every image. If `vite-plugin-pwa` is used, precache only the splash, error, and offline poses (so they work offline) and let the rest use runtime `CacheFirst`. Keep total shipped mascot weight under about 2 MB (the `web/` folder is about 1.5 MB).
6. Avoid adding the mascot to the notification/OG meta beyond `og:image`; leave the manifest icons unchanged.

## Done when
- Each existing screen in the table shows the right pose at the right size with no layout shift.
- Nothing in `packs/` was read or modified.
- Contrast is fine on every background, and no flipped, stretched, or recolored art.
- You reply with a short list of which screens got which pose and which were skipped because they do not exist.
