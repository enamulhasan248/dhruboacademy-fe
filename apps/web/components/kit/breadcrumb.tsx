import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'

/** Prototype `crumb`: muted trail, the current page last and bold. */
export function Breadcrumb({ items }: { items: { href?: string; label: string }[] }) {
  const t = useTranslations('course')
  return (
    <nav
      aria-label={t('breadcrumb')}
      className="flex flex-wrap items-center gap-2 text-[12px] text-muted"
    >
      {items.map((x, i) => [
        i > 0 && (
          <span key={`s${i}`} aria-hidden className="text-muted">
            /
          </span>
        ),
        x.href ? (
          <Link key={i} href={x.href} className="hover:text-cta">
            {x.label}
          </Link>
        ) : (
          <span key={i} aria-current="page" className="font-semibold text-ink">
            {x.label}
          </span>
        ),
      ])}
    </nav>
  )
}
