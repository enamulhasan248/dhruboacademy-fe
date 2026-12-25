import { useTranslations } from 'next-intl'
import type { TeacherProfile } from '@/lib/api/types'
import { Link } from '@/i18n/navigation'
import { Face } from '@/features/site/mentors'

/** A mentor in the directory: a tall portrait, then name, headline and course count. The name is the link. */
export function MentorCard({ teacher: x, tint }: { teacher: TeacherProfile; tint: number }) {
  const t = useTranslations('teachers')
  return (
    <article className="mentor relative flex h-full flex-col gap-4">
      <div className="aspect-[4/5]">
        <Face teacher={x} tint={tint} />
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="text-[24px] leading-[1.15] text-balance">
          <Link href={`/teachers/${x.id}`} className="after:absolute after:inset-0">
            {x.fullName}
          </Link>
        </h3>
        {x.headline && <p className="line-clamp-2 text-[16px] text-body">{x.headline}</p>}
        <p className="text-[16px] text-muted">{t('courseCount', { n: x.publishedCourseCount })}</p>
      </div>
    </article>
  )
}
