# Site Content Controls Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every content control in the admin console does what it says on the redesigned site.

**Architecture:** The stored page keeps its shape and gains `hero` and `close`. The web normalises any loaded page
(`withRequired`), so older published pages need no data migration. The API holds the same rules.

**Tech Stack:** NestJS, Prisma/MySQL, Next.js 16, next-intl, Jest, Playwright (checks only).

**Spec:** `docs/superpowers/specs/2026-12-26-home-content-controls-design.md`

## Global Constraints
- Home page and footer layouts stay as they are.
- Colours, sizes and corners come from `globals.css` variables; no literals in components.
- No new dependency. `be` and `fe` copies of the home page rules stay in step. Deploy `be` before `fe`.
- Required ids: `why` (type `features`), `faq` (type `faq`).

## Review Focus
- A page published before this change (no `hero`, `close`, FAQ): shows the built-in text, and publishes without edits.
- An old version loaded from history: gets the required sections too.
- A picture uploaded earlier to the light slot while the dark slot held built-in art: now shows.
- A hidden FAQ: becomes visible, since FAQ is required.
- An admin without any site page permission: gains nothing from the migration.

### Task 1: API rules and access
**Files:** `be/apps/api/src/modules/site/home-page.ts`, `home-page.spec.ts`; `be/packages/db/prisma/sql/011_home_page_access.sql`
and its migration; `be/apps/api/test/{global-setup,menu-permissions.api,site.api}.ts`

**Produces:** content `{ page, hero: { line1, line2, body }, close: { title, body }, sections }`; errors
`required.about`, `required.faq`; limits line1/line2 60, hero body 160, close title 80, close body 240.

- [x] Failing tests: missing `why` / `faq` ids are `REQUIRED`; both are never hidden; missing `hero` / `close` get the
      built-in text; empty `hero.line1` and `close.title` block publishing; an unreadable light colour does not block.
- [x] Implement; migration adds `admin.homePage.view|update|publish` where `admin.sitePages.publish` is held.
- [x] Unit and API tests pass; commit.

### Task 2: Web rules
**Files:** `fe/apps/web/features/site/{home-page,carousel,content}.ts` and tests

**Produces:** `pictureOf(p: Pair): string`, `setPicture(p: Pair, url: string): Pair` (carousel.ts);
`withRequired(c: HomePageContent): HomePageContent`, `isRequired(s: HomeSection): boolean` (home-page.ts)

- [x] Failing tests for each Review Focus line above that concerns the web, then implement; commit.

### Task 3: Public pages
**Files:** `home-sections.tsx`, `about-body.tsx`, `sky.css`, `app/[locale]/(public)/page.tsx`; create `home-text.tsx`
(`Headline`, `Closing`)

- [x] Picture and icons at every column count, centred numbers, headline and closing from content.

### Task 4: Admin editors
**Files:** `home-editor.tsx`, `home-preview.tsx`, `carousel-editor.tsx`, `site-editor.tsx`, `messages/en.json`

- [x] One picture and one colour control; headline and closing rows; preview shows both; unused messages removed.

### Task 5: Verify
- [x] Lint, types, unit tests and build in both repos; the marker and click-through checks against a throwaway database.
