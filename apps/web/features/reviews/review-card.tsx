import { useTranslations } from 'next-intl'
import type { Review } from '@/lib/api/endpoints/community'
import { Link } from '@/i18n/navigation'
import { Avatar } from '@/components/ui/display'

export function Stars({
  value,
  label,
  className = 'text-[#f59e0b]',
}: {
  value: number
  label: string
  className?: string
}) {
  const n = Math.round(value)
  return (
    <span role="img" aria-label={label} className={`inline-flex gap-px ${className}`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} width={13} height={13} viewBox="0 0 24 24" aria-hidden>
          <path
            d="M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 17.8 5.7 21.5l1.6-7.2L2 9.6 9 9z"
            fill={i < n ? 'currentColor' : 'var(--color-field)'}
          />
        </svg>
      ))}
    </span>
  )
}

export function ReviewCard({ review, showCourse }: { review: Review; showCourse?: boolean }) {
  const t = useTranslations('reviews')
  return (
    <figure className="flex flex-col gap-2.5 glass p-[22px] lift">
      <Stars value={review.rating} label={t('stars', { n: review.rating })} />
      {review.body && <blockquote className="text-sm text-body">{review.body}</blockquote>}
      <figcaption className="flex items-center gap-2.5">
        <Avatar name={review.author.fullName} size={34} />
        <span className="text-[12px]">
          <b className="font-semibold">{review.author.fullName}</b>
          {showCourse && (
            <>
              {' · '}
              <Link href={`/courses/${review.course.slug}`} className="text-muted underline">
                {review.course.title}
              </Link>
            </>
          )}
        </span>
      </figcaption>
    </figure>
  )
}
