# Site content controls after the redesign

Approved by the user on 2026-12-26. Repos: `dhruboacademy-be`, `dhruboacademy-fe`, branch `feat/home-content-controls`.

## Why
Admins edit the home page, carousel, About, Contact and footer from the admin console. The redesign disconnected some
of those controls. The user likes the home page as it is laid out (carousel, popular courses, about, mentors, reviews,
FAQ) and the footer; both layouts stay. Only their content is edited, and admins can add sections.

## What changes
1. **One picture, one colour.** The site is dark only, so each light / dark pair becomes one control. Saved pairs stay
   as they are. A pair shows its uploaded picture if it has one, else the dark one, else the light one. A light colour
   no longer blocks publishing.
2. **About page picture.** An upload shows. Removing it brings the globe back.
3. **Feature cards.** The background picture and the icons show at every number of cards per row.
4. **Numbers.** One to four numbers are centred.
5. **Headline and closing block** are edited in the home page builder and shown in its preview. The two hero buttons
   and the closing button stay fixed. The closing block still gives way to a call to action placed last.
6. **About us and FAQ are required**, like popular courses, mentors and reviews: edited and moved, never hidden or
   removed. A page without one gets the first section of that type, else the built-in one.
7. **Access.** Admins who can publish About and Contact get the home page permissions.

## Not in scope
A free-form page builder, footer layout changes, new section types, the page's meta description.

## Approaches
- **Extend the present builder (chosen):** smallest change, keeps the layout the user likes.
- Free-form page builder: more freedom, but lets an admin break that layout.
- Drop the light values from stored pages: cleaner data, but loses what is saved and needs a data migration.
