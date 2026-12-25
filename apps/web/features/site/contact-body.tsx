import type { ContactContent, Localized } from '@/lib/api/endpoints/site'
import { Icon, type IconName } from '@/components/ui/icon'
import { ContactForm } from '@/features/static/contact-form'
import { pick } from './content'

const FIXED = {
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
    <section className="px-5 pt-6 pb-16 sm:pt-12 sm:pb-24">
      <div className="page-head mx-auto grid max-w-page items-start gap-12 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col gap-6">
          {L(c.kicker) && <p className="text-[18px] font-medium text-accent">{L(c.kicker)}</p>}
          <h1 className="page-title">{L(c.title)}</h1>
          <p className="max-w-[44ch] text-[17px] text-body sm:text-[20px]">{L(c.intro)}</p>
          <ul className="mt-4 flex flex-col gap-7">
            {cards.map(([icon, label, value, href]) => (
              <li key={icon} className="flex items-start gap-4">
                <Icon name={icon} size={24} className="mt-1 text-accent" />
                <span className="flex min-w-0 flex-col">
                  <span className="text-[16px] text-muted">{label}</span>
                  {href && !preview ? (
                    <a
                      href={href}
                      {...(href.startsWith('http')
                        ? { target: '_blank', rel: 'noopener noreferrer' }
                        : {})}
                      className="text-[20px] font-semibold break-words underline-offset-4 hover:underline sm:text-[26px]"
                    >
                      {value}
                    </a>
                  ) : (
                    <span className="text-[20px] font-semibold break-words sm:text-[26px]">
                      {value}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {L(c.strip) && <p className="text-[16px] text-body">{L(c.strip)}</p>}
        </div>
        <ContactForm locale={locale} note={L(c.note)} preview={preview} />
      </div>
    </section>
  )
}
