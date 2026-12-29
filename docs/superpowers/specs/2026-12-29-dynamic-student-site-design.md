# Dynamic student site

Written 2026-12-29. Repos: `dhruboacademy-be`, `dhruboacademy-fe`.
The user set the scope on 2026-12-29: admins control the information on the **home, About and Contact pages and all the
policies**, and nothing about a course is hard-coded. Wording on every other page stays in the code.

## Why
At launch the platform has no online students or reviews, so an all-automatic site would look empty. The client already
teaches offline batches. Admins therefore enter true figures and quotes from those batches first, and switch each figure
to live data as the platform grows.

## Goals
1. Nothing about a course is fixed in code or guessed from its title.
2. Every number on the home, About, Contact and policy pages is defined once in the admin console, as manual, live, or
   both.
3. Real quotes from offline students show on course pages and the home page, labelled as such.
4. Admins edit all information on the home, About, Contact and policy pages, including the buttons on them.

## Rules that do not bend
- **No invented reviews or figures.** Only students write platform reviews. Admins can hide or show them, never write or
  edit them.
- A testimonial always shows its offline batch label. It never counts in star ratings or review counts.
- The home page and footer layouts stay as they are.
- Colours come from `globals.css` variables. No new dependency.

## What is dynamic today

| Part of a course | Today | After this work |
|---|---|---|
| Title, subtitle, overview, picture, hashtags, price, mentors, lessons, quizzes | Database | No change |
| Online student count, star rating, reviews | Live | No change |
| Subject, and with it the colour, drawing and filter | **Guessed from words in the title**, five fixed subjects | Chosen per course from a list admins manage |
| Mentor's subject filter | **Guessed from the mentor's headline** | From the subjects of the mentor's published courses |
| "This course includes" | Counts are live; "Lifetime access", "7-day refund" and the payment line are **fixed** | Live counts, lines written per course, refund and payment lines from the settings |
| Questions on the course page | **Three fixed ones, the same for every course** | The course's own questions, then the home page FAQ |
| Offline students | Not shown | Entered per course |

## Problems to fix before launch
- **Figures nobody has confirmed:** "15K+ Science Students", "2,400+ GPA-5 Achievers", "10,000+ practice questions",
  "64 districts", "Student Network: 100% Active", and a sample "4.9" rating in the numbers section. *(Stage 2)*
- **Payments:** Nagad is advertised in the footer *(Stage 1)*, and in home, About and Contact text *(Stage 2)*, but the
  platform has no Nagad payment.
- **Access time:** the course page says access opens "within seconds". A bKash payment waits for an admin. *(Stage 1)*
- **Refunds:** the refund period is an admin setting (0 to 60 days), but the "7 days" students read is fixed text.
  *(Stage 1)*
- **Policies:** they tell visitors "Draft text — the final wording will be supplied by Dhrubo Academy." *(Stage 3)*
- **To confirm with the client:** "live classes", "live mentorship" and "BUET & DMC Mentors".

## Design

### Stage 1: Courses
**Subjects.** New admin page *Subjects*: name, colour (one of the five theme colours), drawing (one of the existing six),
order, shown or hidden. Subjects are hidden, never deleted. The migration creates the five present subjects and gives each
existing course the subject its title suggests today; admins then check the list. Old filter links such as
`?subject=physics` keep working. A course without a subject, or with a hidden one, is listed under "Other". Subject filters
offer only subjects that have a course.

**Public details.** New card on the admin course page:

    Subject            [ Physics v ]
    Offline students   [ 320 ]        Shown as: "320 students taught in offline batches"
    Extra "includes"   [ Lifetime access ]                   up to 6 lines
    Questions          [ Question ] [ Answer ]               up to 10

- The offline figure is shown on its own, never added to the online count: nobody should think 320 people bought the online
  course. Zero shows nothing. "Most students" sorting and automatic popular courses use online students only.
- "Lifetime access" is the starting line of every course until an admin edits the list.
- Teachers keep ownership of the title, overview, lessons and quizzes (decision D-056). They can also choose the subject
  in the studio.

**Facts from settings.** The refund period and payment methods students read come from the settings, on every page. If the
refund period is 0, refund promises disappear. Footer payment badges show only the methods that are switched on.

**After a bKash payment** the student is told plainly that the course will be available after an admin reviews and approves the
payment: before paying, on the page after paying, and on the order.

### Stage 2: Numbers and testimonials
**Numbers.** New admin page *Numbers*. Each entry has a short code that admins insert into any text on the home, About,
Contact and policy pages, for example `[students] science students`.

| Setting | Meaning |
|---|---|
| Source | **Manual**, **Live**, or **Manual + live** (offline figure plus online count) |
| Live data | Active students, published courses, lessons, quiz questions, mentors, or average rating |
| Display | Exact (`1,240`) or rounded down (`1,200+`, `15K+`); never rounded up |
| Minimum | Below it, the item containing the number is hidden |
| Basis | Private note on where a manual figure comes from, such as "Batch registers 2022 to 2026"; required for manual figures |

- Average rating is live only, and needs a minimum number of reviews (5 unless changed).
- Admins can add their own manual entries, such as GPA-5 results.
- Manual + live can count someone twice if an offline student also joins online. The page says so, and the admin can lower
  the manual part.
- If a number is hidden, its stat, card or chip is hidden too. An admin cannot publish a sentence or heading that uses a
  number with a minimum, because the text would be left with a gap.
- The built-in home, About and Contact text stops making unconfirmed claims.

**Testimonials.** New admin page *Testimonials*.

- Fields: name as shown, quote, offline batch (required), courses (none or more), photo (optional), shown or hidden, order.
- Admins confirm that the student agreed to be quoted, and for a student under 18 that a guardian agreed. The site stores
  who confirmed and when. The form suggests first name and initial.
- Shown as `Ayesha R. · Offline batch 2025`. The words "Offline batch" are added by the site and cannot be removed.
- No stars. Quotes may be shortened, not reworded.
- Course page: a separate "From our offline batches" block below the student reviews.
- Home page: the existing reviews section gains a choice of *Reviews and testimonials*, *Reviews only* or *Testimonials
  only*. Automatic order puts platform reviews first and fills up to 12 with testimonials. With neither, it stays hidden.

### Stage 3: Home, About, Contact and policies
- **Buttons on these pages:** wording, destination and visibility of the two home hero buttons, the home closing button, the
  About buttons and the footer button. Destinations: a site page, a course, an `https` link, WhatsApp, phone, or "first free
  lesson". A button whose course is unpublished is hidden.
- **Remaining fixed wording on these pages:** the home page title and search description, contact form labels, and footer
  headings.
- **Policies:** Terms, Privacy and Refund policy each get an editor with title, introduction and sections that can be added,
  removed and reordered. "Last updated" is the publish date and replaces the "Draft text" line. The client must approve the
  final wording.

## How it is built
- **Stage 1:** new table `subjects`; `courses` gains `subject_id`, `offline_students` and `extras`. See the plan
  `docs/superpowers/plans/2026-12-29-dynamic-courses.md`.
- **Stages 2 and 3:** numbers, buttons and the three policies become new documents in the existing site pages system
  (`site_pages`), so drafts, publishing, history, restore and audit already work. Testimonials get their own table.
- **Checks:** the API rebuilds every saved document from its own rules, as it does now.
- **Numbers:** the public site gets finished values only, never the private basis note. Live values can be about five
  minutes old.
- **Failure:** if the API cannot be reached, the site shows built-in text and leaves numbers out.

## Who can do what
New permissions: `admin.subjects`, `admin.courses.editPublic`, `admin.testimonials` and `admin.numbers`. Only the Super Admin
has them at first and can grant them to Admins. Policies and buttons use the present Site pages and Home page permissions.

## Release
Each stage goes to staging, is reviewed by the user, and can go live without the later ones. API before web. The user
approves every production release.

## Done when
- Renaming a course changes neither its subject, colour nor filter. A new subject appears on the site without a release.
- Changing the refund setting to 5 days leaves no fixed "7 days" in student-facing text that comes from the code.
- Switching `[students]` from manual to live changes it everywhere it is used.
- A testimonial never changes a course's rating or review count, and never appears without its label.
- A new site with nothing published shows no unconfirmed figure and no payment method that is switched off.

## Not included
Editing the wording of other pages (login, checkout, lessons, account, course list), the header menu, emails and SMS, Bangla,
a free-form page builder, admin-written platform reviews, a different action for the Buy button, and the TrevioIT credit.

## Approaches
- **Extend the present site pages system (chosen):** least new code, one login, keeps the layout.
- Free-form page builder: more freedom, but lets an admin break the layout the user likes.
- Outside content system: polished editor, but another cost, another login, and course data in two places.

## Needed from the client before launch
1. The confirmed offline figures and what each is based on: total students, GPA-5 results, districts, students per course.
2. Testimonials with the students' agreement, and a guardian's for anyone under 18.
3. Final policy wording, and a yes or no on "live classes", "live mentorship" and the BUET and DMC mentors.
