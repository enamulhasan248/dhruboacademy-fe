'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'

/** Search page query box. */
export function HeroSearch({ initial = '' }: { initial?: string }) {
  const t = useTranslations('nav')
  const router = useRouter()
  return (
    <form
      role="search"
      className="flex w-full max-w-[620px] items-center gap-2 rounded-full bg-glass py-2 pr-2 pl-6 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-ring"
      onSubmit={(e) => {
        e.preventDefault()
        const q = new FormData(e.currentTarget).get('q')?.toString().trim()
        if (q) router.push({ pathname: '/search', query: { q } })
      }}
    >
      <Icon name="search" size={20} className="text-muted" />
      <label className="sr-only" htmlFor="hero-q">
        {t('search')}
      </label>
      <input
        id="hero-q"
        name="q"
        type="search"
        defaultValue={initial}
        placeholder={t('heroPlaceholder')}
        className="min-w-0 flex-1 bg-transparent px-1 py-2.5 text-[17px] outline-none placeholder:text-muted focus-visible:shadow-none!"
      />
      <Button type="submit" variant="primary">
        {t('search')}
      </Button>
    </form>
  )
}
