import type { ContactContent, Localized } from '@/lib/api/endpoints/site'
import { Icon, type IconName } from '@/components/ui/icon'
import { Kicker, Watermark } from '@/components/kit/sections'
import { ContactForm } from '@/features/static/contact-form'
import { pick } from './content'

const FIXED = {
  watermark: { en: 'CONTACT', bn: 'যোগাযোগ' },
  email: { en: 'Email us', bn: 'ইমেইল করুন' },
  callWhatsapp: { en: 'Call / WhatsApp', bn: 'কল / হোয়াটসঅ্যাপ' },
  call: { en: 'Call us', bn: 'কল করুন' },
  location: { en: 'Our location', bn: 'আমাদের ঠিকানা' },
}

/** W1-28 Contact (fixed layout): header text, three detail cards, the message form. */
export function ContactBody({
  c,
  locale,
  preview,
}: {
  c: ContactContent
  locale: string
  /** Admin preview: the form is drawn but cannot be used. */
  preview?: boolean
}) {
  const L = (x: Localized) => pick(x, locale)
  const cards: [IconName, string, string, string][] = [
    ['mail', L(FIXED.email), c.email, `mailto:${c.email}`],
    [
      'phone',
      L(c.whatsapp ? FIXED.callWhatsapp : FIXED.call),
      c.phone,
      `tel:${c.phone.replace(/[^+\d]/g, '')}`,
    ],
    ['pin', L(FIXED.location), L(c.location), c.mapUrl],
  ]
  return (
    <section className="relative px-4 pt-9 pb-16 sm:px-8 sm:pt-[72px]">
      <div className="relative mx-auto max-w-[1120px]">
        <Watermark className="top-5 text-center sm:top-1.5">{L(FIXED.watermark)}</Watermark>
        <div className="relative grid grid-cols-1 items-start gap-7 lg:grid-cols-2 lg:gap-10">
          <div className="flex flex-col gap-[18px]">
            <Kicker upper={false} className="animate-fade-in dark:uppercase">
              {L(c.kicker)}
            </Kicker>
            <h1
              className="animate-fade-in text-[38px] sm:text-[54px]"
              style={{ animationDelay: '60ms' }}
            >
              {L(c.title)}
            </h1>
            <p
              className="max-w-[470px] animate-fade-in text-[15px] text-body sm:text-[17px]"
              style={{ animationDelay: '120ms' }}
            >
              {L(c.intro)}
            </p>
            <div className="h-1" />
            {cards.map(([icon, label, value, href], i) => {
              const inner = (
                <>
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full border border-ink/6 bg-white text-ink shadow-[0_4px_12px_rgb(15_23_42/0.06)] dark:border-[rgb(52_211_153/0.35)] dark:bg-[rgb(16_185_129/0.1)] dark:text-[#34d399] dark:shadow-[0_0_14px_rgb(16_185_129/0.25)]">
                    <Icon name={icon} size={20} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                    <span className="text-[13px] text-body dark:text-[15px] dark:font-semibold dark:text-ink">
                      {label}
                    </span>
                    <span className="text-lg font-semibold break-words text-ink dark:text-sm dark:font-normal dark:text-body">
                      {value}
                    </span>
                  </span>
                  {href && (
                    <span className="hidden text-[#34d399] dark:inline-flex">
                      <Icon name="arrow" size={18} />
                    </span>
                  )}
                </>
              )
              const cls =
                'flex animate-fade-in items-center gap-4 glass bg-white/70! px-5 py-[18px] lift dark:border-[rgb(52_211_153/0.35)]! dark:bg-[linear-gradient(90deg,rgb(14_22_20/.8),rgb(16_185_129/.10))]!'
              const style = { animationDelay: `${180 + i * 80}ms` }
              return href && !preview ? (
                <a
                  key={icon}
                  href={href}
                  {...(href.startsWith('http')
                    ? { target: '_blank', rel: 'noopener noreferrer' }
                    : {})}
                  className={cls}
                  style={style}
                >
                  {inner}
                </a>
              ) : (
                <div key={icon} className={cls} style={style}>
                  {inner}
                </div>
              )
            })}
            {L(c.strip) && (
              <div className="hidden items-center gap-2 self-start rounded-full border border-line bg-chip px-3.5 py-[7px] text-xs text-body dark:inline-flex">
                <Icon name="bolt" size={13} className="text-[#fbbf24]" />
                {L(c.strip)}
              </div>
            )}
          </div>
          <div className="animate-fade-in" style={{ animationDelay: '140ms' }}>
            <ContactForm locale={locale} note={L(c.note)} preview={preview} />
          </div>
        </div>
      </div>
    </section>
  )
}
