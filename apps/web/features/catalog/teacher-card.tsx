import { useTranslations } from 'next-intl'
import type { TeacherProfile, TeacherSummary } from '@/lib/api/types'
import { subjectOf, SUBJECTS } from '@/lib/subjects'
import { Link } from '@/i18n/navigation'
import { Avatar } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'

/** Prototype `mentorCard` (home): centred portrait, name and headline. The whole card links to the profile. */
export function TeacherCard({ teacher: x }: { teacher: TeacherSummary }) {
  const t = useTranslations('teachers')
  return (
    <div className="relative flex h-full min-w-0 flex-col items-center gap-1.5 glass px-3.5 pt-[22px] pb-[18px] text-center lift">
      <Avatar name={x.fullName} url={x.avatarUrl} size={72} />
      <Link
        href={`/teachers/${x.id}`}
        className="mt-2 text-[15px] font-semibold text-ink after:absolute after:inset-0 after:rounded-[18px]"
      >
        {x.fullName}
      </Link>
      <p className="text-xs text-muted">{x.headline ?? t('instructor')}</p>
    </div>
  )
}

/** Prototype `MentorsC` card (directory): name, subject tag, course count, bio and a round arrow. */
export function MentorCard({ teacher: x }: { teacher: TeacherProfile }) {
  const t = useTranslations('teachers')
  const s = useTranslations('subjects')
  const subject = SUBJECTS.find((v) => v.id === subjectOf(x.headline))
  return (
    <div className="relative flex h-full flex-col gap-4 glass p-5 lift sm:p-[26px] dark:border-[rgb(52_211_153/0.35)]! dark:bg-[linear-gradient(160deg,rgb(16_185_129/.07),rgb(14_22_20/.78))]!">
      <div className="flex items-start gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          {subject && (
            <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-glass-edge bg-[#e0f2fe] px-3 py-1 text-[13px] font-semibold text-[#0c4a6e] dark:border-[rgb(52_211_153/0.3)] dark:bg-[rgb(16_185_129/0.1)] dark:text-[#34d399]">
              <Icon name={subject.icon} size={13} />
              {s(subject.id)}
            </span>
          )}
          <h3 className="text-[21px] sm:text-[26px]">
            <Link
              href={`/teachers/${x.id}`}
              className="after:absolute after:inset-0 after:rounded-[18px]"
            >
              {x.fullName}
            </Link>
          </h3>
          <p className="flex flex-wrap items-center gap-1.5 text-[13.5px] text-body">
            {x.headline && <span>{x.headline}</span>}
            {x.headline && <span aria-hidden>·</span>}
            <Icon name="book" size={14} />
            {t('courseCount', { n: x.publishedCourseCount })}
          </p>
        </div>
        <Avatar name={x.fullName} url={x.avatarUrl} size={100} />
      </div>
      <div className="mt-auto flex items-end gap-4">
        <p className="line-clamp-3 flex-1 text-[14.5px] text-ink/85 dark:text-body">
          {x.bio ?? ''}
        </p>
        <span
          aria-hidden
          className="flex size-[46px] shrink-0 items-center justify-center rounded-full bg-cta text-white shadow-[0_6px_16px_rgb(30_27_75/0.25)] dark:shadow-[0_0_18px_rgb(25_201_143/0.45)]"
        >
          <Icon name="ne" size={20} />
        </span>
      </div>
    </div>
  )
}
