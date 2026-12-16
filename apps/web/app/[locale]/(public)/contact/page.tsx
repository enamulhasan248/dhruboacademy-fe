import { getTranslations } from 'next-intl/server'
import { Section } from '@/components/kit/sections'
import { ContactForm } from '@/features/static/contact-form'

export async function generateMetadata() {
  const t = await getTranslations('static.contact')
  return { title: t('title') }
}

const SUPPORT_EMAIL = 'support@shikhi.example'

export default async function ContactPage() {
  const t = await getTranslations('static.contact')
  return (
    <Section>
      <h1 className="text-[32px] sm:text-[44px]">{t('title')}</h1>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-2.5">
          <p className="text-lg">
            {t('writeTo')}{' '}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold text-link underline">
              {SUPPORT_EMAIL}
            </a>
          </p>
          <p className="text-[13px] text-muted">{t('reply')}</p>
          <div className="flex gap-3">
            {(['Facebook', 'YouTube', 'Instagram'] as const).map((s) => (
              <a
                key={s}
                href={`https://www.${s.toLowerCase()}.com/`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-link underline"
              >
                {s}
              </a>
            ))}
          </div>
        </div>
        <ContactForm />
      </div>
    </Section>
  )
}
