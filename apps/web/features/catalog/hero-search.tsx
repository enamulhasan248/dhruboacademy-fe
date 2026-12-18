'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'

/** Hero / search page query box: frosted pill with icon, input and a small Search button (prototype). */
export function HeroSearch({ initial = '', large }: { initial?: string; large?: boolean }) {
  const t = useTranslations('nav')
  const router = useRouter()
  return (
    <form
      role="search"
      className={`flex min-w-0 flex-[1_1_280px] items-center gap-1.5 rounded-xl border border-glass-edge bg-white/65 p-[5px] shadow-glass backdrop-blur-xl focus-within:border-[#7dd3fc] focus-within:shadow-[0_0_0_4px_rgb(186_230_253/0.7)] ${large ? 'max-w-[560px]' : 'max-w-[360px]'}`}
      onSubmit={(e) => {
        e.preventDefault()
        const q = new FormData(e.currentTarget).get('q')?.toString().trim()
        if (q) router.push({ pathname: '/search', query: { q } })
      }}
    >
      <Icon name="search" size={16} className="ml-2 text-muted" />
      <label className="sr-only" htmlFor="hero-q">
        {t('search')}
      </label>
      <input
        id="hero-q"
        name="q"
        type="search"
        defaultValue={initial}
        placeholder={large ? t('heroPlaceholder') : t('search')}
        className={`min-w-0 flex-1 bg-transparent px-1 py-2 outline-none focus-visible:shadow-none! ${large ? 'text-[14px]' : 'text-sm'}`}
      />
      <Button type="submit" variant="primary" size="sm">
        {t('search')}
      </Button>
    </form>
  )
}
