import type { ComponentProps, ReactNode } from 'react'
import { Link } from '@/i18n/navigation'
import { Icon, type IconName } from './icon'

// One loud button in the theme's colour, one quiet one; round on the site, squarer in the panels (--btn).
type Variant = 'primary' | 'dark' | 'outline' | 'danger' | 'ghost'
interface Look {
  variant?: Variant
  size?: 'sm' | 'md'
  full?: boolean
  icon?: IconName
  /** Trailing icon (prototype `t`: arrow). */
  trailing?: IconName
}

const PRESS = 'active:scale-[.97] disabled:active:scale-100'
const VARIANTS: Record<Variant, string> = {
  primary: `border-transparent bg-cta text-white hover:bg-cta-hover ${PRESS}`,
  dark: `border-transparent bg-cta text-white hover:bg-cta-hover ${PRESS}`,
  outline: `border-transparent bg-chip text-ink hover:bg-glow ${PRESS}`,
  danger: `border-transparent bg-error text-white hover:brightness-110 ${PRESS}`,
  ghost: 'border-transparent bg-transparent px-0.5! text-accent hover:text-cta-hover',
}

export function buttonClass({ variant = 'outline', size = 'md', full }: Look = {}) {
  return [
    'inline-flex items-center justify-center gap-2 rounded-(--btn) border text-center font-semibold duration-150',
    size === 'sm' ? 'px-4 py-2 text-sm' : 'px-6 py-3 text-base',
    VARIANTS[variant],
    full ? 'w-full' : '',
  ].join(' ')
}

function Inner({ icon, trailing, children }: Look & { children?: ReactNode }) {
  return (
    <>
      {icon && <Icon name={icon} size={16} />}
      {children}
      {trailing && <Icon name={trailing} size={16} />}
    </>
  )
}

export function Button({
  variant,
  size,
  full,
  icon,
  trailing,
  pending,
  className,
  children,
  type = 'button',
  ...rest
}: Look & ComponentProps<'button'> & { pending?: boolean }) {
  return (
    <button
      type={type}
      className={`${buttonClass({ variant, size, full })} ${className ?? ''}`}
      aria-busy={pending || undefined}
      disabled={rest.disabled || pending}
      {...rest}
    >
      <Inner icon={icon} trailing={trailing}>
        {children}
      </Inner>
    </button>
  )
}

export function ButtonLink({
  variant,
  size,
  full,
  icon,
  trailing,
  className,
  children,
  ...rest
}: Look & ComponentProps<typeof Link>) {
  return (
    <Link className={`${buttonClass({ variant, size, full })} ${className ?? ''}`} {...rest}>
      <Inner icon={icon} trailing={trailing}>
        {children}
      </Inner>
    </Link>
  )
}

/** Inline text link (prototype `lk`). */
export function TextLink({ className, ...rest }: ComponentProps<typeof Link>) {
  return (
    <Link className={`font-semibold text-link hover:text-cta-hover ${className ?? ''}`} {...rest} />
  )
}
