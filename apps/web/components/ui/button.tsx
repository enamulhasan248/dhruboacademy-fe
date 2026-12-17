import type { ComponentProps, ReactNode } from 'react'
import { Link } from '@/i18n/navigation'
import { Icon, type IconName } from './icon'

// Prototype `btn` (glass system): navy CTA, frosted secondary, centred label; lifts on hover.
type Variant = 'primary' | 'dark' | 'outline' | 'danger' | 'ghost'
interface Look {
  variant?: Variant
  size?: 'sm' | 'md'
  full?: boolean
  icon?: IconName
  /** Trailing icon (prototype `t`: arrow). */
  trailing?: IconName
}

const LIFT = 'hover:-translate-y-px active:translate-y-0 disabled:hover:translate-y-0'
const VARIANTS: Record<Variant, string> = {
  primary: `border-transparent bg-cta text-white hover:bg-cta-hover hover:shadow-[0_8px_20px_rgb(30_27_75/0.22)] dark:shadow-[0_0_22px_rgb(25_201_143/0.28)] ${LIFT}`,
  dark: `border-transparent bg-cta text-white hover:bg-cta-hover hover:shadow-[0_8px_20px_rgb(30_27_75/0.22)] ${LIFT}`,
  outline: `border-line bg-chip text-ink backdrop-blur-md hover:bg-glass-hover hover:shadow-[0_6px_18px_rgb(15_23_42/0.08)] ${LIFT}`,
  danger: `border-transparent bg-error text-white hover:brightness-110 ${LIFT}`,
  ghost: 'border-transparent bg-transparent px-0.5! text-accent hover:text-cta-hover',
}

export function buttonClass({ variant = 'outline', size = 'md', full }: Look = {}) {
  return [
    'inline-flex items-center justify-center gap-2 border text-center font-semibold duration-150 disabled:hover:shadow-none',
    size === 'sm' ? 'rounded-[9px] px-3.5 py-2 text-[13px]' : 'rounded-[10px] px-5 py-3 text-sm',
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
