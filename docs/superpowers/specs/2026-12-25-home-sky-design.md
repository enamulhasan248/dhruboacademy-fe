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

| File                             | Does                                                                                               |
| -------------------------------- | -------------------------------------------------------------------------------------------------- |
| `sky.tsx`, `sky.css`             | Star trails on a canvas, Lenis, colours. Scoped by `html:has(.sky)`, so other pages are untouched. |
| `hero-carousel.tsx`              | Looping slides; each step turns the sky. Pause button.                                             |
| `orbit.tsx`                      | Mentors hang from the star on a ring you drag.                                                     |
| `constellation.tsx`              | Feature sections with 2 columns: a line joins the points as you scroll.                            |
| `quotes.tsx`                     | One large review at a time, chosen by name.                                                        |
| `turn.ts`                        | The angle maths (tested).                                                                          |
| `components/kit/subject-art.tsx` | Drawings for courses without a photo, one per subject.                                             |

## Compared with

landonorris.com, lusion.co, osmo.supply, gsap.com, lenis.dev, brilliant.org, Apple AirPods Pro, shikho.com (2026-12-25).
Taken from them: one subject everything hangs on, type several times larger, flat strong colour, motion that answers the
visitor. Added after the comparison: trails stretch with speed (Lusion, Lando Norris), a pause button (Apple). Not taken:
loading screens, custom cursors, sound. Still behind them: real photographs of people.
