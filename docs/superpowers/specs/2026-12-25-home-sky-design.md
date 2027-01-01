# Home page: the sky turns, Dhrubo stays

Replaces the page-turning book, which the client rejected on 2026-12-25 and asked to have redesigned freely.

## Idea

Dhrubo (ধ্রুব) is the Pole Star. The logo in the header is that star and never moves. Behind the page is a night sky in
long exposure that turns round it: on scroll, with the hero carousel, and with the mentors. The trails lengthen down the
page until they close into circles.

## Fixed points

- Dark only. Colours: night `#0b1638`, raised `#16244f`, starlight `#f6f3ea`, brand mint `#14f2bd`, and star colours
  for the subjects (amber, coral, blue, mint, cream).
- Type: Gabarito, with Anek Bangla for Bangla.
- The sliding hero carousel stays. The admin's sections, order and settings (W3-36) all still apply.
- Native scroll with Lenis smoothing; nothing captures the wheel. Reduced motion: still sky, no pinning, no autoplay.

## Parts (`apps/web/features/site`)

| File                                 | Does                                                                                                                              |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `sky.tsx`, `sky.css`                 | Star trails on a canvas, Lenis, colours. On every public page; off the home page it fades below the top.                          |
| `hero-carousel.tsx`                  | Looping coverflow of course cards (2026-12-26); each step turns the sky. Pause button.                                            |
| `goo.tsx`                            | “Browse Courses” as liquid that reaches for the pointer (Venom Button, Originkit), in the button colour.                          |
| `mentors.tsx`                        | Mentors in a looping fan of cards you drag (Coverflow Drag, Originkit).                                                           |
| `constellation.tsx`                  | Feature sections with 2 columns: a line joins the points as you scroll.                                                           |
| `quotes.tsx`                         | One large review at a time, chosen by name.                                                                                       |
| `turn.ts`                            | The angle maths (tested).                                                                                                         |
| `components/shells/scribble-nav.tsx` | The menu: a hand-drawn loop round the open page, which runs along one line to the word pointed at (Scribble Loop Nav, Originkit). |
| `components/kit/subject-art.tsx`     | Drawings for courses without a photo, one per subject.                                                                            |

## Compared with

landonorris.com, lusion.co, osmo.supply, gsap.com, lenis.dev, brilliant.org, Apple AirPods Pro, shikho.com (2026-12-25).
Taken from them: one subject everything hangs on, type several times larger, flat strong colour, motion that answers the
visitor. Added after the comparison: trails stretch with speed (Lusion, Lando Norris), a pause button (Apple). Not taken:
loading screens, custom cursors, sound. Still behind them: real photographs of people.

## The other pages: one design, three colour themes

Set by `data-theme` on the area's layout; the values are in `apps/web/app/globals.css`, and every component colour is
worked out from them.

| Area               | Ground                     | Accent             | Buttons      | Frame                                   |
| ------------------ | -------------------------- | ------------------ | ------------ | --------------------------------------- |
| Visitors, students | night navy `#0b1638`       | mint `#14f2bd`     | round        | the sky, logo in the middle             |
| Teacher panel      | chalkboard green `#0f2a23` | amber `#ffb84a`    | 12px corners | floating rail with a sliding amber pill |
| Admin panel        | graphite `#1a1b1f`         | ice blue `#8fbcff` | 8px corners  | menu fixed to the edge, denser          |

- `paper` (dark ink on a star colour) is for the one panel that should stand out: the buy box, continue learning, a quiz
  result.
- Going to another public page turns the sky; the panels have no sky, they are for work.
- The lesson player keeps the site colours without the sky: progress runs along the top edge, the outline down the left.
- Previews of public pages in the admin panel are drawn in the site theme.
