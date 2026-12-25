import type { AboutContent } from '@/lib/api/endpoints/site'
import { ButtonLink, buttonClass } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { pick } from './content'
import { Earth } from './earth'

// Fixed labels (not editable) carry both languages here, so the admin preview can show either one.
const FIXED = {
  explore: { en: 'Explore Courses', bn: 'কোর্স দেখুন' },
  story: { en: 'Watch Story', bn: 'গল্পটি দেখুন' },
}
const TINTS = ['text-amber', 'text-coral', 'text-azure', 'text-leaf']

/** W1-27 About (fixed layout): text beside the turning Earth (or the image an admin put there), then
 * four facts. Every text and image comes from `c`. */
export function AboutBody({ c, locale }: { c: AboutContent; locale: string }) {
  const L = (x: Parameters<typeof pick>[0]) => pick(x, locale)
  const src = c.image.dark || c.image.light
  const chips = c.chips.map(L).filter(Boolean)
  return (
    <section className="overflow-x-clip px-5 pt-6 pb-16 sm:pt-12 sm:pb-24">
      <div className="mx-auto flex max-w-page flex-col gap-16 sm:gap-24">
        <div className="page-head grid items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)] lg:gap-16">
          <div className="relative z-1 flex flex-col items-start gap-6">
            {L(c.kicker) && <p className="text-[18px] font-medium text-accent">{L(c.kicker)}</p>}
            <h1 className="page-title">
              {L(c.title)} {L(c.highlight)}
            </h1>
            {[c.p1, c.p2].map(
              (p, i) =>
                L(p) && (
                  <p
                    key={i}
                    className="max-w-[58ch] text-[17px] leading-relaxed text-body sm:text-[19px]"
                  >
                    {L(p)}
                  </p>
                ),
            )}
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/courses" variant="primary">
                {L(FIXED.explore)}
              </ButtonLink>
              {c.storyUrl && (
                <a
                  href={c.storyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClass()}
                >
                  <Icon name="play" size={16} />
                  {L(FIXED.story)}
                </a>
              )}
            </div>
          </div>
          <figure className="flex flex-col gap-5">
            {src.startsWith('/art/') ? (
              <Earth alt={L(c.image.alt)} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- admin-uploaded image
              <img
                src={src}
                alt={L(c.image.alt)}
                className="max-h-[620px] w-full rounded-[20px] object-contain"
              />
            )}
            {(L(c.caption) || chips.length > 0) && (
              <figcaption className="relative z-1 flex flex-col gap-1 text-center text-[16px] text-body">
                {L(c.caption) && <b className="text-[20px] text-ink">{L(c.caption)}</b>}
                {chips.length > 0 && <span className="text-balance">{chips.join(', ')}</span>}
              </figcaption>
            )}
          </figure>
        </div>
        <ul className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {c.stats.map((s, i) => (
            <li key={i} className="flex flex-col gap-2">
              <h2
                className={`text-[28px] leading-[1.05] text-balance sm:text-[34px] ${TINTS[i % 4]}`}
              >
                {L(s.title)}
              </h2>
              <p className="max-w-[30ch] text-[17px] text-body">{L(s.text)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
