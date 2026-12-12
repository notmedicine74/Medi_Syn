# Medi Syn

Medicine study app for Bangladesh **MBBS Final Professional**, then **FCPS Part-I**, **MD Part-1 (residency admission)**, **MRCP** and **USMLE**.
Web app first (installable, works offline), Android app later from the same code.

## What is in this repo

| Folder | What it holds |
|---|---|
| `app/` | The web app (React + TypeScript + Vite, installable PWA, offline) |
| `content/sources/studymap.json` | Final Prof backbone: 230 topics, 1,441 written past questions (2005–2025), 25 long cases, 587 viva/case questions |
| `content/topics/` | Authored topic files (notes, exam lenses, SAQ marking points, MCQs, viva chains, cards, image slots). Schema: `docs/CONTENT_SCHEMA.md` |
| `content/teachers/` | Teacher notes as Markdown (from Gemini transcripts). Put `topics: <topic-id>` in the front matter |
| `scripts/build-content.mjs` | Turns `content/` into the app's packs |
| `private/` | Ignored by git. For books and anything that must never be shared |

## Run it on your laptop

```bash
cd app
npm install
npm run dev        # opens http://localhost:5173
npm run build      # production build in app/dist
```

## Put it online for free (Cloudflare Pages)

1. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → pick `Medi_Syn`.
2. Build command: `cd app && npm ci && npm run build` · Output directory: `app/dist`.
3. Optional login gate: Zero Trust → Access → add an application for your pages.dev address, allow only your and friends' emails.

Or build locally and drag the `app/dist` folder into Cloudflare Pages → Upload assets.

## Install on Android

Open the site in Chrome → menu → **Add to Home screen**. It then works offline.

## Adding teacher notes

Create `content/teachers/<anything>.md`:

```markdown
---
title: Heart failure lecture
teacher: Dr X
date: 2026-12-20
topics: P1-left-heart-failure, P1-right-heart-failure
---
...your Gemini transcript in Markdown...
```

Topic ids are in `content/sources/studymap.json` (or the URL of the topic page in the app).
