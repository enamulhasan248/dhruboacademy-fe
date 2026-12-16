import { useTranslations } from 'next-intl'
import type { TeacherProfile, TeacherSummary } from '@/lib/api/types'
import { ButtonLink } from '@/components/ui/button'
import { Avatar, Tag } from '@/components/ui/display'

/** Prototype `tcard`: centred portrait card. `large` = directory card (headline, course count, bio). */
export function TeacherCard({
  teacher: x,
  large,
}: {
  teacher: TeacherSummary & Partial<Pick<TeacherProfile, 'bio' | 'publishedCourseCount'>>
  large?: boolean
}) {
  const t = useTranslations('teachers')
  return (
    <div
      className={`flex h-full min-w-0 flex-col items-center glass text-center lift ${large ? 'gap-2.5 px-5 pt-[26px] pb-[22px]' : 'gap-1.5 px-4 pt-[22px] pb-[18px]'}`}
    >
      <Avatar name={x.fullName} url={x.avatarUrl} size={large ? 96 : 64} />
      <div className={`mt-1 font-semibold ${large ? 'text-lg' : 'text-base'}`}>{x.fullName}</div>
      {large ? (
        <>
          {x.headline && <Tag color="bg-glow/55">{x.headline}</Tag>}
          {x.publishedCourseCount != null && (
            <div className="text-[13px] text-muted">
              {t('courseCount', { n: x.publishedCourseCount })}
            </div>
          )}
          {x.bio && <p className="line-clamp-3 min-h-10 text-[13px] text-body">{x.bio}</p>}
        </>
      ) : (
        <div className="text-[13px] text-muted">{x.headline ?? t('instructor')}</div>
      )}
      <div className={`flex-1 ${large ? 'min-h-1' : 'min-h-1.5'}`} />
      <ButtonLink
        href={`/teachers/${x.id}`}
        variant="primary"
        size={large ? 'md' : 'sm'}
        full={large}
        trailing="arrow"
      >
        {t('viewProfile')}
      </ButtonLink>
    </div>
  )
}
