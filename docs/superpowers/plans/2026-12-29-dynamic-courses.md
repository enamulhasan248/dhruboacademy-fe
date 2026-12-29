# Dynamic Courses (Stage 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nothing about a course is hard-coded or guessed from its title; admins manage subjects and each course's public details.

**Architecture:** A `subjects` table replaces the title guessing, and three new `courses` columns hold the subject, the offline
student figure and the extra lines and questions. The public course API carries them, so existing pages and caches keep working. A
small public `facts` endpoint gives the web the refund period and the payment methods that are switched on.

**Tech Stack:** NestJS 11, Prisma 7 / MySQL 8.4, Next.js 16 (Cache Components), next-intl, TanStack Query, Jest.

**Spec:** `docs/superpowers/specs/2026-12-29-dynamic-student-site-design.md` (Stage 1)

## Global Constraints
- Repos: `be` (dhruboacademy-be) and `fe` (dhruboacademy-fe). Work on branch `feat/dynamic-courses` in both, from `staging`.
- `packages/shared/src` is the same in both repos: copy every change to the other.
- `be` deploys before `fe`. The new API fields are additions, so the present web keeps working in between.
- Colours, sizes and corners come from `globals.css` variables. No new dependency. English only.
- The home page and footer layouts stay as they are.
- New permissions go to nobody by migration: the Super Admin has every permission and grants them.
- Offline students are never added to `studentCount`, sorting or automatic popular courses.
- Limits: subject name 40; offline students 0 to 100000; 6 includes of 80; 10 questions of 120 with answers of 400.
- Never commit `dist`, the generated Prisma client or `.env`. Push only when the user asks.

## Review Focus
- **A course renamed from "HSC Physics" to "HSC Chemistry":** keeps its subject, colour and filter. (Tasks 2, 5)
- **A subject named "Other" or "All":** refused, because the filters use those words. (Task 2)
- **An old or shared link to a subject with no course now, `?subject=ict`:** shows all courses, not an empty page. (Task 5)
- **The refund period set to 0, or the API not answering:** no page promises a refund or a period. (Tasks 4, 6)
- **An admin saves public details while a teacher saves the course:** the second save is refused, nothing is overwritten. (Task 3)

---

### Task 1: Database

**Files (`be/`):**
- Modify: `packages/db/prisma/schema.prisma`, `packages/db/tools/gen_audit_triggers.py`, `packages/db/tools/test-db.sh`,
  `apps/api/test/global-setup.ts` (add the 012 file to both lists)
- Create: `packages/db/prisma/sql/012_subjects.sql`, `packages/db/prisma/migrations/20261229000000_subjects/migration.sql`
- Regenerate: `packages/db/prisma/sql/002_audit_triggers.sql`
- Test: `packages/db/test/edge-cases.test.mjs`

**Interfaces — Produces:**

```prisma
/// Course subjects (admin page Subjects). Hidden, never deleted; the slug is in filter links and never changes.
model Subject {
  id        String   @id @default(uuid(7)) @db.Char(36)
  slug      String   @unique @db.VarChar(60)
  name      String   @db.VarChar(40)
  /// 'amber' | 'coral' | 'azure' | 'leaf' | 'cream' (CHECK in 012)
  colour    String   @db.VarChar(16)
  /// 'physics' | 'chemistry' | 'math' | 'biology' | 'ict' | 'other' (CHECK in 012)
  art       String   @db.VarChar(16)
  sortOrder Int      @default(0) @map("sort_order")
  isActive  Boolean  @default(true) @map("is_active")
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")
  courses   Course[]
  @@map("subjects")
}
// Course gains (plus @@index([subjectId]); relation onDelete/onUpdate Restrict):
subjectId       String? @map("subject_id") @db.Char(36)
/// Taught in the academy's offline batches; entered by an admin, shown apart from online students.
offlineStudents Int     @default(0) @map("offline_students") @db.UnsignedInt
/// { includes: string[], faq: { q, a }[] }; NULL = never edited.
extras          Json?
```

- [ ] **Step 1: Failing database tests** in `edge-cases.test.mjs`, in the file's own style: a subject with colour `red` is refused;
      one with art `poem` is refused; `offline_students = 100001` is refused; `extras = '[]'` is refused; deleting a subject a
      course uses is refused; updating a subject writes one `audit_logs` row.
- [ ] **Step 2:** `pnpm --filter @shikhi/db test:db`. Expected: the new tests fail (unknown table `subjects`).
- [ ] **Step 3: Schema and audit.** Add the model and columns. In `AUDITED` add `"subjects": dict(course="NULL", target="NULL")`,
      then run `pnpm --filter @shikhi/db gen:audit` (LF line endings).
- [ ] **Step 4: `012_subjects.sql`.** CHECKs `chk_subjects_colour`, `chk_subjects_art`, `chk_courses_offline_students`
      (≤ 100000) and `chk_courses_extras` (NULL or JSON object). Then, between `SET @app_source = 'migration',
      @app_action = 'SUBJECTS_ADDED'` and the closing reset to NULL, seed and assign:

| id ends in | slug | name | colour | art | sort_order |
|---|---|---|---|---|---|
| 01 | physics | Physics | amber | physics | 1 |
| 02 | chemistry | Chemistry | coral | chemistry | 2 |
| 03 | math | Higher Math | azure | math | 3 |
| 04 | biology | Biology | leaf | biology | 4 |
| 05 | ict | ICT | cream | ict | 5 |

      Ids are `01940000-0000-7000-8000-0000000000NN`. Courses get the first match, in this order, by today's rule
      (`fe/apps/web/lib/subjects.ts`): Latin words start a word, Bangla words match anywhere, and য় has two encodings.

```sql
UPDATE courses c JOIN subjects s ON s.slug = CASE
  WHEN REGEXP_LIKE(c.title, '\\bphysics', 'i') OR c.title LIKE '%পদার্থ%' THEN 'physics'
  WHEN REGEXP_LIKE(c.title, '\\bchemistry', 'i') OR c.title LIKE CONCAT('%রসা', _utf8mb4 x'E0A79F', 'ন%')
    OR c.title LIKE CONCAT('%রসা', _utf8mb4 x'E0A6AFE0A6BC', 'ন%') THEN 'chemistry'
  WHEN REGEXP_LIKE(c.title, '\\bmath', 'i') OR c.title LIKE '%গণিত%' THEN 'math'
  WHEN REGEXP_LIKE(c.title, '\\bbiology', 'i') OR c.title LIKE '%জীব%' THEN 'biology'
  WHEN REGEXP_LIKE(c.title, '\\b(ict|programming|python)', 'i') OR c.title LIKE '%আইসিটি%' OR c.title LIKE '%তথ্য%' THEN 'ict'
END SET c.subject_id = s.id;
```

- [ ] **Step 5: Migration** in the layout of `20261219010000_menu_permissions`: 1. the DDL from `prisma migrate diff` against the
      previous schema, 2. the 012 rules, 3. the regenerated 002.
- [ ] **Step 6:** `pnpm --filter @shikhi/db test:db`. Expected: all pass, and 002 is not reported stale.
- [ ] **Step 7: Prove it on existing data.** In a throwaway database, apply the migrations before this one, insert courses titled
      "HSC Physics 1st Paper", "এইচএসসি রসায়ন ১ম পত্র" (both encodings), "Predicting exam questions" and "HSC ICT", then deploy
      this migration with `db:setup`. Expected subjects: physics, chemistry, chemistry, none, ict.
- [ ] **Step 8: Commit** `feat(db): subjects and public course details`.

### Task 2: Subjects API

**Files (`be/`):**
- Create: `apps/api/src/modules/courses/subjects.service.ts`, `subjects.controller.ts`; `apps/api/test/subjects.api.ts`
- Modify: `apps/api/src/modules/courses/{courses.module,courses.dto,courses.service}.ts`,
  `apps/api/src/modules/content/catalog.service.ts`, `packages/shared/src/{types,permissions}.ts` (and the `fe` copy)

**Interfaces — Produces (`@shikhi/shared`):**

```ts
export const SUBJECT_COLOURS = ['amber', 'coral', 'azure', 'leaf', 'cream'] as const
export const SUBJECT_ARTS = ['physics', 'chemistry', 'math', 'biology', 'ict', 'other'] as const
export type SubjectColour = (typeof SUBJECT_COLOURS)[number]
export type SubjectArtId = (typeof SUBJECT_ARTS)[number]
export interface SubjectRef { id: Id; slug: string; name: string; colour: SubjectColour; art: SubjectArtId; sortOrder: number }
export interface SubjectRow extends SubjectRef { isActive: boolean; courseCount: number } // courseCount: courses not deleted
// CourseSummary gains  subject: SubjectRef | null    (null when unset or hidden)
// TeacherProfile gains subjects: SubjectRef[]        (shown subjects of published courses, distinct, by sortOrder)
// permissions: admin.subjects ['view', 'update'];  admin.courses gains 'editPublic'
```

| Route | Permission | Body → result |
|---|---|---|
| `GET /studio/subjects` | any of `studio.courses.view`, `admin.courses.view` | → `SubjectRef[]`, shown ones |
| `GET /admin/subjects` | `admin.subjects.view` | → `SubjectRow[]`, all, by `sortOrder` |
| `POST /admin/subjects` | `admin.subjects.update` | `{ name, colour, art }` → `SubjectRow[]`; placed last |
| `PATCH /admin/subjects/:id` | `admin.subjects.update` | `{ name?, colour?, art?, isActive? }` → `SubjectRow[]` |
| `PUT /admin/subjects/order` | `admin.subjects.update` | `{ ids }`, every id exactly once → `SubjectRow[]` |

`UpdateCourseDto` and the studio course view gain `subjectId: string | null` (null clears it).

- [ ] **Step 1: Failing API tests** in `subjects.api.ts`:
  - `POST { name: 'Statistics', colour: 'leaf', art: 'math' }` gives slug `statistics` and the last place. A second
    "statistics" is `DUPLICATE` with `fields.name = 'TAKEN'`. "Other" and "All" are `VALIDATION_FAILED` with
    `fields.name = 'RESERVED'`.
  - Renaming a subject keeps its slug.
  - `PUT order` with an id missing or repeated is `VALIDATION_FAILED`.
  - Students, teachers and an admin without the permission are refused with the statuses other admin routes give them.
  - A teacher sets `subjectId` through `PATCH /courses/:id`; an unknown id, or a hidden subject the course does not already have,
    is `VALIDATION_FAILED` with `fields.subjectId = 'INVALID'`.
  - `GET /courses` returns `subject.slug = 'physics'`, and the same after the title becomes "HSC Chemistry". Once the subject is
    hidden it returns `subject: null`, and the teacher's `subjects` no longer has it.
- [ ] **Step 2:** `pnpm --filter @shikhi/api test:api -- subjects`. Expected: FAIL (404).
- [ ] **Step 3: Implement.** Slug from the existing `slugify`. Every write goes through `withAudit` (`SUBJECT_CREATED`,
      `SUBJECT_CHANGED`, `SUBJECTS_REORDERED`) and enqueues `SITE_PAGE_PUBLISHED` with aggregate id `subjects`, as
      `marketing.service.ts` does, so the web drops the tag `site:subjects`.
- [ ] **Step 4:** Run the new tests, then `pnpm --filter @shikhi/api test:api -- learning courses menu-permissions`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(api): subjects managed by admins`.

### Task 3: Public details API

**Files (`be/`):**
- Create: `apps/api/src/modules/courses/course-extras.ts`, `course-extras.spec.ts`
- Modify: `apps/api/src/modules/courses/{courses.dto,courses.service}.ts`, `apps/api/src/modules/admin/admin-courses.controller.ts`,
  `apps/api/src/modules/content/catalog.service.ts`, `packages/shared/src/types.ts` (and the `fe` copy)
- Test: `apps/api/test/courses.api.ts`

**Interfaces — Produces:**

```ts
export interface CourseFaq { q: string; a: string }
export interface CourseExtras { includes: string[]; faq: CourseFaq[] }
export function extrasOf(stored: unknown): CourseExtras // null → { includes: ['Lifetime access'], faq: [] }
// CourseDetail gains offlineStudents: number; includes: string[]; faq: CourseFaq[]
// The studio / admin course view gains the same three.
// PUT /admin/courses/:id/public-details (admin.courses.editPublic) → the admin course detail
interface PublicDetailsBody { lockVersion: number; subjectId: string | null; offlineStudents: number; includes: string[]; faq: CourseFaq[] }
```

- [ ] **Step 1: Failing unit test** for `extrasOf`: `null` gives the default; `{ includes: [], faq: [] }` stays empty, so an admin can
      remove "Lifetime access"; a broken value gives empty lists and never throws.
- [ ] **Step 2: Failing API tests:**
  - A save with 320 offline students, one include and one question shows in `GET /courses/:slug`, while `studentCount` is unchanged.
  - An old `lockVersion` is `STALE_WRITE` (409) and changes nothing.
  - 7 includes, 11 questions, an empty question, an answer of 401 characters, `-1` and `100001` students are each
    `VALIDATION_FAILED`. Text is trimmed.
  - An admin without `admin.courses.editPublic` is refused. A teacher sending `offlineStudents` to `PATCH /courses/:id` cannot
    change it.
- [ ] **Step 3:** `pnpm --filter @shikhi/api test -- course-extras` and `test:api -- courses`. Expected: FAIL.
- [ ] **Step 4: Implement** `setPublicDetails(ctx, courseId, dto)` in `CoursesService` with the lock and cache handling of `update`,
      the `subjectId` rule of Task 2 and the audit action `COURSE_PUBLIC_DETAILS`.
- [ ] **Step 5:** Run both again. Expected: PASS. **Commit** `feat(api): public course details`.

### Task 4: Facts API

**Files (`be/`):**
- Modify: `apps/api/src/modules/payments/payment-methods.{service,controller}.ts`, `apps/api/src/modules/ops/ops.service.ts`,
  `packages/shared/src/types.ts` (and the `fe` copy)
- Test: `apps/api/test/bkash.api.ts`, `apps/api/test/admin.api.ts`

**Interfaces — Produces:**

```ts
export interface SiteFacts { refundDays: number; methods: ('bkash' | 'sslcommerz')[] }
// GET /facts, public. Never carries the bKash number or any other setting.
```

- [ ] **Step 1: Failing tests:** with every method off, `GET /facts` without a token is exactly `{ refundDays: 7, methods: [] }`;
      with bKash on, `methods` is `['bkash']` and the body does not contain the bKash number; after `refund_window_days` becomes 0,
      `refundDays` is 0. Saving either setting adds an outbox event `SITE_PAGE_PUBLISHED` with aggregate id `facts`; saving
      `lockout_minutes` does not.
- [ ] **Step 2:** `pnpm --filter @shikhi/api test:api -- bkash admin`. Expected: FAIL (404).
- [ ] **Step 3: Implement** `forWeb(): Promise<SiteFacts>` in `PaymentMethodsService` with `SettingsService.number('refund_window_days', 7)`.
      Enqueue the event inside the same `withAudit` transaction as the change.
- [ ] **Step 4:** Run again, then `pnpm --filter @shikhi/api check`. Expected: PASS. **Commit** `feat(api): public site facts`.

### Task 5: Subjects on the web

**Files (`fe/apps/web/`):**
- Rewrite: `lib/subjects.ts`, `lib/subjects.test.ts`, `components/kit/subject-art.tsx`
- Modify: `components/kit/course-bits.tsx`; `features/catalog/{course-filters.ts,filter-panel,subjects,popular-courses,teacher-grid,catalog,course-view}.tsx`;
  `features/site/{carousel.ts,hero-carousel.tsx,home-sections.tsx,mentors.tsx}`; `lib/api/public.ts`; `app/api/revalidate/route.ts`;
  `app/[locale]/(public)/account/page.tsx`; `app/[locale]/(public)/learn/[slug]/page.tsx`; `messages/en.json`
- Test: `features/catalog/{course-filters.test.ts,catalog.test.tsx}`, `features/site/carousel.test.ts`

**Interfaces:**
- Consumes: `SubjectRef`, `CourseSummary.subject`, `TeacherProfile.subjects` (Task 2).
- Produces:

```ts
// lib/subjects.ts — subjectOf(), SUBJECTS and SubjectId are deleted
export const subjectsIn = (list: (SubjectRef | null)[]): SubjectRef[]       // distinct by id, by sortOrder
export const artFor = (subject: SubjectRef | null): { light: string; dark: string }
export const drawingOf = (path: string): SubjectArtId                       // '/art/course-3-light.jpg' → 'chemistry'
// components/kit/subject-art.tsx
type Drawn = { id: string; subject: Pick<SubjectRef, 'colour' | 'art'> | null }
export const COLOUR: Record<SubjectColour, string>                          // 'amber' → 'var(--color-amber)'
export function groundOf(x: Drawn): string                                  // no subject: always the same colour for one id
export function SubjectArt(props: Drawn & { className?: string }): ReactNode
// features/catalog/course-filters.ts — Subject becomes string (a slug, or 'other')
export function knownFilters(f: Filters, courses: CourseSummary[]): Filters // drops subjects no course has
```

- [ ] **Step 1: Failing tests:**
  - `groundOf` gives the same colour for the same id under two titles, and the subject's colour when there is one.
  - `subjectsIn` removes repeats and nulls and orders by `sortOrder`.
  - `drawingOf` maps 1 physics, 2 math, 3 chemistry, 4 biology, 5 ict, 6 other.
  - Filters: give the test courses a `subject`. The present `subject=` cases still pass. "HSC Physics 1st Paper" with the chemistry
    subject is found under `subject=chemistry` only. `knownFilters` with `subject=ict` and no ICT course returns every course; with
    `subject=ict,physics` it returns the physics ones.
  - The filter shows the subject's name, "Higher Math", from the course data.
- [ ] **Step 2:** `pnpm --filter @shikhi/web test -- subjects course-filters catalog carousel`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The home row, the mentors page and the course filters list `subjectsIn(...)` of what they show. This replaces the fixed
    `omit={['ict']}`, and the message `home.noSubject` and the `subjects` messages go.
  - `homeCarousel()` copies `subject` from the catalogue as it does `hashtags`. Built-in art on promo slides and home cards uses
    `drawingOf(path)`, since the admin picked that picture.
  - `catalog`, `teachers`, `course`, `teacher` and `homeCarousel` in `lib/api/public.ts` add `cacheTag('site:subjects')`; the
    revalidate route accepts `site:subjects` and `site:facts`.
- [ ] **Step 4:** Run again, and `rg "subjectOf|SubjectId" apps/web`. Expected: PASS, and no match.
- [ ] **Step 5: Commit** `feat(web): subjects come from the course, not its title`.

### Task 6: Course page and settings facts on the web

**Files (`fe/apps/web/`):**
- Create: `lib/facts.tsx`, `features/catalog/buy-box.test.tsx`
- Modify: `lib/api/{public.ts,endpoints/site.ts}`; `app/[locale]/layout.tsx`; `features/catalog/{buy-box,course-view,owner-course}.tsx`;
  `app/[locale]/(public)/courses/[slug]/page.tsx`; `app/[locale]/(learning)/courses/[slug]/preview/[nodeId]/page.tsx`;
  `app/[locale]/(public)/account/orders/[id]/page.tsx`; `features/static/static-page.tsx`; `components/shells/public-header.tsx`;
  `features/site/home-page.ts`; `app/[locale]/(public)/checkout/[slug]/page.tsx`; `messages/en.json`

**Interfaces:**
- Consumes: `SiteFacts` (Task 4), `includes`, `faq`, `offlineStudents` (Task 3).
- Produces: `facts(): Promise<SiteFacts | null>` (server, cached, tag `site:facts`, null on any failure, retried after a minute like
  `marketing()`); `<FactsProvider value={SiteFacts | null}>` in the locale layout; `useFacts(): SiteFacts | null`, null without a
  provider. `CourseView` and `OwnerCourse` gain `faq: CourseFaq[]`, the home page's FAQ.

**Copy:**

| Where | Shown when | Text |
|---|---|---|
| Course page, beside the language | `offlineStudents > 0` | `{n, plural, one {# student} other {# students}} taught in offline batches` |
| Buy box, after the live counts | always | each line of `course.includes` |
| Buy box, paid course | `refundDays > 0` | `{days}-day refund` |
| Buy box, paid course | a method is on | `Pay in BDT with {methods}` (`bKash`, `SSLCommerz`, joined with "and") |
| Locked lesson | always | `Unlock all {n, plural, one {# lesson} other {# lessons}} for {price}.` |
| Locked lesson and order page, added sentence | `refundDays > 0` | `Refunds are possible within {days, plural, one {# day} other {# days}} of purchase.` |
| Checkout consent | always | `I agree to the <terms>Terms</terms> and the <refund>refund policy</refund>` |
| Refund policy introduction | days > 0 / 0 / unknown | the refund sentence above / `We do not offer refunds at the moment.` with no sections / `Refunds are possible for a limited time after purchase.` |
| Refund policy, "How to ask" | days not 0 | `Write to support with your order number (for example ORD-2026-000123) within the refund period.` |
| Terms, "Refunds" | always | `Refunds follow our refund policy.` |
| Built-in home FAQ, refund answer | until an admin publishes | `Our refund policy explains when and how you can ask for one.` |
| Admin refund form | always | `Override the refund window` |
| Result page, payment being checked | `review` outcome | title `Payment received. Waiting for review`; body `{course} · {amount} · {no}. Your course will be available after an admin reviews and approves your payment. We will email you when it opens. You don’t need to pay again.` |
| bKash page, under the form; checkout, bKash chosen | always | `Your course will be available after an admin reviews and approves your payment. We will email you when it opens.` (checkout first says how to pay) |
| Checkout of a course whose payment is being checked; order page | last payment `ON_HOLD` | `We received your payment ({no}). Your course will be available after an admin reviews and approves it. You don’t need to pay again.` |

The review wording (user, 2026-12-29) is only for payments an admin checks. A free course or a payment confirmed by SSLCommerz opens at
once and keeps its present "successful" page.

- [ ] **Step 1: Failing tests** in `buy-box.test.tsx`, for a visitor on a course of BDT 1000 with `includes: ['Printed notes']`:
  - facts `{ refundDays: 5, methods: ['bkash'] }`: shows "Printed notes", "5-day refund" and "Pay in BDT with bKash", and not
    "Lifetime access";
  - facts `{ refundDays: 0, methods: [] }` and `null`: no text matching `/refund|pay in/i`;
  - a free course: no refund or payment line.
  - in `app/[locale]/(public)/checkout/result/result.test.tsx`: an order whose last payment is `ON_HOLD` shows "after an admin reviews and
    approves your payment"; a `PAID` order does not.
- [ ] **Step 2:** `pnpm --filter @shikhi/web test -- buy-box`. Expected: FAIL.
- [ ] **Step 3: Implement** the table.
  - Course page questions: `course.faq`, then the shown home FAQ items whose question is not already there (letter case ignored).
    With neither, the section is not drawn. Delete the messages `home.faq1` to `home.faq4Body` and `home.trust1Body`.
  - Footer: badges for `facts.methods` only; with none, the badges and `payNote` are not drawn. Delete `PAYMENT_PARTNERS`. The home
    editor's switch reads `Show the payment methods that are switched on`.
- [ ] **Step 4:** Run the test, then `rg -n "7[- ]day|within 7|within seconds" apps/web/messages apps/web/features/site/home-page.ts`.
      Expected: PASS, and matches only in admin texts unrelated to refunds.
- [ ] **Step 5: Commit** `feat(web): course facts from the course and the settings`.

### Task 7: Admin and studio screens

**Files (`fe/apps/web/`):**
- Create: `app/[locale]/admin/subjects/page.tsx`, `features/admin/public-details.tsx`, `features/admin/public-details.test.tsx`
- Modify: `app/[locale]/admin/courses/[id]/page.tsx`, `app/[locale]/studio/courses/[id]/details/page.tsx`,
  `components/shells/admin-shell.tsx`, `lib/auth/permissions.ts`, `lib/api/endpoints/{admin,studio}.ts`, `messages/en.json`

**Interfaces:**
- Consumes: the routes of Tasks 2 and 3.
- Produces: `studioSubjects()`, `adminSubjects()`, `createSubject(body)`, `updateSubject(id, body)`, `orderSubjects(ids)`,
  `savePublicDetails(courseId, body)`; `<PublicDetails course={AdminCourse} onSaved={(c: AdminCourse) => unknown} />`.

- [ ] **Step 1: Failing tests** in `public-details.test.tsx`, in the style of `price-form.test.tsx`:
  - saving sends `lockVersion`, `subjectId`, `offlineStudents: 320`, `includes` and `faq`; empty lines are left out;
  - a question without an answer shows an error and sends nothing;
  - "Add line" is disabled at 6 and "Add question" at 10;
  - a course whose subject is hidden shows it as "(hidden)", and saving keeps it;
  - `STALE_WRITE` shows the error message and keeps what was typed.
- [ ] **Step 2:** `pnpm --filter @shikhi/web test -- public-details`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - *Public details* is a tab on the admin course page, first in the list, shown with `admin.courses.editPublic` on a course that is
    not deleted. Under the offline field: "Shown apart from online students. Enter only students you taught."
  - *Subjects* is in the "courses" menu group: a table with colour and drawing preview, name, number of courses, shown or hidden, up
    and down buttons, and one dialog to add or edit. Add the page to `PAGES` with `admin.subjects.view`.
  - The studio details page gets a Subject select above the hashtags, with "No subject".
  - Add labels for the new permissions, audit actions and the `subjects` table.
- [ ] **Step 4:** Run again. Expected: PASS. **Commit** `feat(web): subjects and public course details in the admin console`.

### Task 8: Verify and document

- [ ] **Step 1:** `pnpm --filter @shikhi/api check` in `be` and `pnpm --filter @shikhi/web check` in `fe`. Expected: both pass.
- [ ] **Step 2: Click through** both apps against a throwaway database with the demo seed, at 390 px and 1440 px wide:
  1. Rename a physics course to a chemistry title: subject, colour and filter stay.
  2. Add "Statistics", give it to a course: the home row and course filter offer it without a rebuild.
  3. Enter public details: the course page shows them, and the student count and sorting do not change.
  4. Set the refund period to 5, then 0: check the course page, a locked lesson, checkout, an order and the refund policy.
  5. Switch bKash off and on: footer and buy box follow.
  6. Open `?subject=ict` with no ICT course: all courses show.
  7. Sign in as an Admin without the new permissions: neither screen is there, and their addresses answer 404.
- [ ] **Step 3: Document.** Update `Agentic_AI_Docs/api-contract.md` and `db-summary.md`, and add decision D-062 to `decision.md` in the
      workspace repo. That file already has uncommitted changes: leave them alone and stage only the new line.
- [ ] **Step 4: Hand over.** Report the results and ask the user before pushing or merging to `staging`.

## Deploy notes
- Back up the staging database first. Order: `be`, then `fe`.
- After the migration, an admin checks each course's subject: a title that names no subject leaves the course under "Other".
- A home page already published keeps its own FAQ text. If its refund answer says "7 days", an admin edits it.
- Rolling back the web alone is safe: the old web ignores the new fields.
