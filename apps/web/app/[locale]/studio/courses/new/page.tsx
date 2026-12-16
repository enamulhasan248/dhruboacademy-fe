'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { createCourse } from '@/lib/api/endpoints/studio'
import { fieldErrors, isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import type { Locale, RichText } from '@/lib/api/types'
import { Link, useRouter } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { Banner, PageHeader } from '@/components/ui/display'
import { Segmented, TextField } from '@/components/ui/form'
import { RichEditor } from '@/components/kit/rich-editor'
import { PageBody } from '@/components/kit/sections'

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160)

/** W2-04: short form; the creator becomes course admin; the course stays a private draft. */
export default function NewCoursePage() {
  const t = useTranslations('studio.new')
  const errorMessage = useErrorMessage()
  const router = useRouter()
  const qc = useQueryClient()
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState<string | null>(null)
  const [subtitle, setSubtitle] = useState('')
  const [language, setLanguage] = useState<Locale>('en')
  const [overview, setOverview] = useState<RichText | null>(null)
  const autoSlug = slugify(title)
  const m = useMutation({
    mutationFn: () =>
      createCourse({
        title: title.trim(),
        language,
        subtitle: subtitle.trim() || undefined,
        overview: overview ?? undefined,
        slug: (slug ?? autoSlug) || undefined,
      }),
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ['studio', 'courses'] })
      router.push(`/studio/courses/${c.id}/content`)
    },
  })
  const f = fieldErrors(m.error)
  return (
    <PageBody narrow>
      <nav className="flex gap-1.5 text-xs text-muted">
        <Link href="/studio/courses" className="hover:underline">
          {t('crumb')}
        </Link>
        <span aria-hidden>/</span>
        <span className="font-bold text-ink">{t('title')}</span>
      </nav>
      <PageHeader title={t('title')} />
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          m.mutate()
        }}
      >
        <TextField
          label={t('courseTitle')}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          maxLength={255}
        />
        <TextField
          label={t('slug')}
          value={slug ?? autoSlug}
          onChange={(e) => setSlug(e.target.value)}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          maxLength={160}
          hint={t('slugHint')}
          error={
            isApiError(m.error) && m.error.code === 'SLUG_TAKEN'
              ? errorMessage(m.error)
              : f.slug && t('slugInvalid')
          }
        />
        <TextField
          label={t('subtitle')}
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          maxLength={500}
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold">{t('language')}</span>
          <Segmented
            label={t('language')}
            value={language}
            onChange={setLanguage}
            options={[
              ['en', 'English'],
              ['bn', 'বাংলা'],
            ]}
          />
          <span className="text-xs text-muted">{t('languageHint')}</span>
        </div>
        <RichEditor label={t('overview')} value={overview} onChange={setOverview} />
        <Banner tone="info">{t('youAreAdmin')}</Banner>
        {m.isError && !f.slug && !(isApiError(m.error) && m.error.code === 'SLUG_TAKEN') && (
          <Banner tone="error">{errorMessage(m.error)}</Banner>
        )}
        <div>
          <Button type="submit" variant="primary" pending={m.isPending} disabled={!title.trim()}>
            {t('save')}
          </Button>
        </div>
      </form>
    </PageBody>
  )
}
