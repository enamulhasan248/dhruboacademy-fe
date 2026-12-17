import type { AboutContent } from '@/lib/api/endpoints/site'
import { ButtonLink } from '@/components/ui/button'
import { Icon, type IconName } from '@/components/ui/icon'
import { Kicker, Watermark } from '@/components/kit/sections'
import { pick } from './content'

// Fixed labels (not editable) carry both languages here, so the admin preview can show either one.
const FIXED = {
  watermark: { en: 'ABOUT', bn: 'আমাদের' },
  explore: { en: 'Explore Courses', bn: 'কোর্স দেখুন' },
  story: { en: 'Watch Story', bn: 'গল্পটি দেখুন' },
}
const STAT_ICONS: IconName[] = ['users', 'trophy', 'file', 'card']
const STAT_TILES = [
  'bg-[#dbeafe] text-[#1d4ed8]',
  'bg-[#fef3c7] text-[#b45309]',
  'bg-[#e0e7ff] text-[#3730a3]',
  'bg-[#e0e7ff] text-[#3730a3]',
]
const CHIP_POS = ['-right-[2%] top-[10%]', '-right-[4%] top-[48%]', 'left-[2%] bottom-[14%]']

/** W1-27 About (fixed layout): hero text + image, 4 highlight cards. Every text and image comes from `c`. */
export function AboutBody({ c, locale }: { c: AboutContent; locale: string }) {
  const L = (x: Parameters<typeof pick>[0]) => pick(x, locale)
  const dark = c.image.dark || c.image.light
  return (
    <section className="relative px-4 pt-9 pb-14 sm:px-8 sm:pt-16">
      <div className="relative mx-auto flex max-w-[1120px] flex-col gap-2 sm:gap-7">
        <Watermark className="-top-1 left-[18%]!">{L(FIXED.watermark)}</Watermark>
        <div className="relative grid grid-cols-1 items-center gap-7 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)] lg:gap-11">
          <div className="relative z-10 flex flex-col gap-[18px]">
            <Kicker className="animate-fade-in">
              <Icon name="star" size={13} className="dark:hidden" />
              {L(c.kicker)}
            </Kicker>
            <h1
              className="max-w-[560px] animate-fade-in text-4xl leading-[1.06] sm:text-[58px]"
              style={{ animationDelay: '60ms' }}
            >
              {L(c.title)} <span className="text-highlight">{L(c.highlight)}</span>
            </h1>
            {[c.p1, c.p2].map(
              (p, i) =>
                L(p) && (
                  <p
                    key={i}
                    className="max-w-[600px] animate-fade-in text-[15px] text-ink/85 sm:text-[17px] dark:text-body"
                    style={{ animationDelay: `${120 + i * 40}ms` }}
                  >
                    {L(p)}
                  </p>
                ),
            )}
            <div
              className="mt-1.5 flex animate-fade-in flex-wrap gap-3"
              style={{ animationDelay: '220ms' }}
            >
              <ButtonLink
                href="/courses"
                variant="primary"
                className="rounded-full! px-6 py-[13px] dark:rounded-[10px]!"
              >
                {L(FIXED.explore)}
              </ButtonLink>
              {c.storyUrl && (
                <a
                  href={c.storyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-chip px-[22px] py-[13px] text-sm font-semibold text-ink backdrop-blur-md hover:bg-glass-hover dark:rounded-[10px]"
                >
                  <Icon name="play" size={16} />
                  {L(FIXED.story)}
                </a>
              )}
            </div>
          </div>
          <div className="animate-fade-in" style={{ animationDelay: '120ms' }}>
            {/* Light: framed card with a caption. Dark: the image floats, with three labels around it. */}
            <figure className="flex flex-col items-center gap-2.5 glass bg-white/70! p-[18px] sm:p-[26px] dark:hidden">
              {/* eslint-disable-next-line @next/next/no-img-element -- admin-uploaded image or static default */}
              <img
                src={c.image.light}
                alt={L(c.image.alt)}
                className="block max-h-[470px] w-full rounded-xl object-contain"
              />
              {L(c.caption) && (
                <figcaption className="text-center text-sm text-body">{L(c.caption)}</figcaption>
              )}
            </figure>
            <div className="relative hidden min-h-[300px] sm:min-h-[440px] dark:block">
              {/* eslint-disable-next-line @next/next/no-img-element -- admin-uploaded image or static default */}
              <img
                src={dark}
                alt={L(c.image.alt)}
                className="block max-h-[520px] w-full object-contain drop-shadow-[0_0_30px_rgb(16_185_129/0.25)] [mask-image:radial-gradient(ellipse_75%_70%_at_50%_50%,#000_60%,transparent_100%)]"
              />
              {c.chips.map(
                (x, i) =>
                  L(x) && (
                    <span
                      key={i}
                      className={`absolute animate-float rounded-full border border-[rgb(148_163_184/0.25)] bg-[rgb(10_16_14/0.82)] px-[13px] py-[7px] text-xs font-semibold whitespace-nowrap text-ink backdrop-blur-md ${CHIP_POS[i]} ${i < 2 ? 'tracking-[.06em] uppercase' : ''}`}
                      style={{ animationDuration: `${5 + i}s`, animationDelay: `${i * 0.6}s` }}
                    >
                      {L(x)}
                    </span>
                  ),
              )}
            </div>
          </div>
        </div>
        <ul className="relative mt-2 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {c.stats.map((s, i) => (
            <li
              key={i}
              className="flex h-full animate-fade-in flex-col items-start gap-3 glass p-[22px] text-left lift dark:items-center dark:border-[rgb(52_211_153/0.35)]! dark:bg-[linear-gradient(180deg,rgb(16_185_129/.10),rgb(14_22_20/.72))]! dark:text-center"
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <span
                className={`flex size-12 items-center justify-center rounded-xl dark:hidden ${STAT_TILES[i]}`}
              >
                <Icon name={STAT_ICONS[i]} size={24} />
              </span>
              <span className="hidden text-[#34d399] drop-shadow-[0_0_8px_rgb(52_211_153/0.5)] dark:inline-flex">
                <Icon name={STAT_ICONS[i]} size={38} />
              </span>
              <h3 className="text-[17px]">{L(s.title)}</h3>
              <p className="text-[13.5px] text-body">{L(s.text)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
