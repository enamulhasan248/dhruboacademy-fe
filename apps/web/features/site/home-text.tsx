import { useTranslations } from 'next-intl'
import { ButtonLink } from '@/components/ui/button'
import type { HomePageContent } from './home-page'

// The home page's own first and last words, edited in the builder (W3-36). Server-safe: the page and the preview share them.

/** The headline over the carousel; each line rises into place (sky.css). */
export function Headline({ hero }: { hero: HomePageContent['hero'] }) {
  return (
    <h1>
      <span>
        <span>{hero.line1}</span>
      </span>{' '}
      {hero.line2 && (
        <span>
          <span>{hero.line2}</span>
        </span>
      )}
    </h1>
  )
}

/** The last thing on the page: the trails close into circles. An admin's own closing call to action takes its place. */
export function Closing({ content: c }: { content: HomePageContent }) {
  const t = useTranslations('home')
  const last = c.sections.filter((s) => s.on && s.type !== 'footer').at(-1)
  if (last?.type === 'cta') return null
  return (
    <section data-sec-id="close" className="open close">
      <h2 className="title">{c.close.title}</h2>
      {c.close.body && (
        <p className="clear max-w-[46ch] text-lg leading-snug text-balance text-body sm:text-xl">
          {c.close.body}
        </p>
      )}
      <ButtonLink href="/courses" variant="primary" className="text-lg!">
        {t('browse')}
      </ButtonLink>
    </section>
  )
}
