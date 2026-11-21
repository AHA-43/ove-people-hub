# OVE People Hub

Build the complete OVE HR system described in the attached OVE-HR-Spec.md, using engine-reference-app.js as the reference implementation. Mobile-first, Arabic RTL, React + Supabase.

Build everything in the spec (sections 1–8):

- Supabase auth (single owner) + the full schema (section 2) with Row Level Security on every table, owner-only access, no public pages.

- Employees (CRUD, CSV export), health certificate (Hijri input → Gregorian) and iqama tracking with status tags and dashboard alerts.

- Duty schedule: weekly / monthly / daily views, editable cells (shift / off / leave / branch override), conflict checks, rotating-rest generator, publish snapshots.

- Attendance: Excel import wizard (branch device, column detection, employee matching with aliases, per-branch transliteration hints, preview of exceptions, commit), monthly summary, daily details, record editing with approvals and manual override, month close/reopen.

- Leave, contracts, org chart grouped by branch, audit log, settings, backup/export.

- A data import screen (owner-only) that loads a JSON file in the format of ove-hr-data.json, so I can upload my data after login is working.

Rules:

- Port the logic from engine-reference-app.js function by function (shiftOn, shiftTimes, assignPunches, analyze, monthRows, cellOf, weekConflicts, dstat, h2g). Do NOT rewrite or "improve" any calculation; results must match the reference exactly.

- Times shown in 12-hour format with Arabic markers (6 ص ← 2 م).

- No automatic penalties or deductions anywhere.

- Never log or expose ID/iqama/health-certificate numbers outside the authenticated app.

- If a rule in the spec is ambiguous, ask me instead of guessing.
Apply the OVE brand identity to the whole app:

- Colors: deep forest green (#2D4A2B) as primary, sage green (#7F8F63) for accents and the bar under the logo, warm cream (#F3F0E6) as page background, white text on green. Use soft orange/yellow only for warnings.

- Logo: lowercase "ove" in wide letter-spacing with a thick sage bar underneath (placeholder text logo for now; I will upload the real one).

- Style: calm, minimal, generous white space, rounded cards, Arabic RTL with a clean Arabic font (Tajawal or IBM Plex Sans Arabic).

- Status colors for documents stay: red expired, orange ≤30 days, yellow ≤60 days, green valid.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/e5b49dd7-9924-4127-8ef0-ce280fbc8491).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
