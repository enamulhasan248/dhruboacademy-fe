'use client'

import { useTranslations } from 'next-intl'
import {
  COURSE_ADMIN_MENUS,
  PERMISSION_AREAS,
  type PermissionArea,
  type PermissionKey,
} from '@shikhi/shared'
import { Button } from '@/components/ui/button'
import { Icon, type IconName } from '@/components/ui/icon'

/** Menus grouped as in the admin and studio side navs (W3-33 / W3-34). */
export const PERMISSION_GROUPS: Record<
  PermissionArea,
  [group: string, icon: IconName, menus: string[]][]
> = {
  admin: [
    ['overview', 'home', ['dashboard']],
    ['people', 'users', ['users', 'teachers']],
    ['courses', 'book', ['courses', 'deleted', 'enrollments', 'reviews']],
    ['money', 'coin', ['orders', 'payments', 'refunds', 'coupons', 'shares', 'payouts', 'ledger']],
    ['analytics', 'chart', ['analytics', 'acquisition', 'coursePerf', 'sales', 'engagement']],
    ['content', 'layers', ['sitePages', 'carousel', 'homePage', 'contact']],
    ['system', 'cog', ['settings', 'audit', 'jobs', 'monitoring']],
  ],
  studio: [
    ['studio', 'home', ['courses', 'earnings']],
    ['courseContent', 'layers', ['content', 'media', 'quizzes', 'deleted']],
    ['courseAdmin', 'shield', ['team', 'pricing', 'history']],
    ['insight', 'chart', ['students']],
  ],
}
const CORE = ['view', 'create', 'update', 'delete'] as const

const actionsOf = (area: PermissionArea, menu: string) =>
  (PERMISSION_AREAS[area] as Record<string, readonly string[]>)[menu] ?? []
const key = (area: PermissionArea, menu: string, action: string) =>
  `${area}.${menu}.${action}` as PermissionKey

/**
 * Giving any action also gives View; removing View removes the menu's actions (same rule as the API's
 * normalizePermissions). A dot marks menus that differ from `base` (the role template).
 */
export function PermissionMatrix({
  area,
  keys,
  onChange,
  base,
  filter,
  readOnly,
}: {
  area: PermissionArea
  keys: PermissionKey[]
  onChange: (keys: PermissionKey[]) => void
  base?: PermissionKey[]
  filter?: string
  readOnly?: boolean
}) {
  const t = useTranslations('admin.perm')
  const has = (k: PermissionKey) => keys.includes(k)
  const toggle = (menu: string, action: string, on: boolean) => {
    const pre = `${area}.${menu}.`
    let next = keys.filter((k) => k !== key(area, menu, action))
    if (on) next.push(key(area, menu, action))
    if (on && action !== 'view' && actionsOf(area, menu).includes('view'))
      next.push(key(area, menu, 'view'))
    if (!on && action === 'view') next = next.filter((k) => !k.startsWith(pre))
    onChange([...new Set(next)])
  }
  const setMany = (ks: PermissionKey[], on: boolean) =>
    onChange(on ? [...new Set([...keys, ...ks])] : keys.filter((k) => !ks.includes(k)))
  const q = (filter ?? '').trim().toLowerCase()
  const label = (menu: string) => t(`menus.${area}.${menu}` as 'menus.admin.users')
  const act = (a: string) => t(`actions.${a}` as 'actions.view')

  return (
    <div className="flex flex-col gap-3.5">
      {PERMISSION_GROUPS[area].map(([group, icon, menus]) => {
        const shown = menus.filter(
          (m) =>
            !q ||
            `${t(`groups.${group}` as 'groups.people')} ${label(m)} ${actionsOf(area, m).map(act).join(' ')}`
              .toLowerCase()
              .includes(q),
        )
        if (!shown.length) return null
        const all = menus.flatMap((m) => actionsOf(area, m).map((a) => key(area, m, a)))
        const n = all.filter(has).length
        return (
          <section key={group} className="animate-fade-in overflow-hidden glass p-0!">
            <div className="flex items-center gap-2.5 border-b border-line bg-surface/50 px-4 py-3">
              <Icon name={icon} size={18} className="text-accent" />
              <h3 className="flex-1 text-sm font-semibold">
                {t(`groups.${group}` as 'groups.people')}
              </h3>
              <span className="text-xs text-muted">
                {n} / {all.length}
              </span>
              {!readOnly && (
                <Button size="sm" variant="ghost" onClick={() => setMany(all, n !== all.length)}>
                  {n === all.length ? t('removeAll') : t('allowAll')}
                </Button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[12.5px]">
                <thead>
                  <tr className="text-[11px] font-semibold tracking-[.06em] text-muted uppercase">
                    <th scope="col" className="px-4 py-2 text-left">
                      {t('menu')}
                    </th>
                    {CORE.map((a) => (
                      <th key={a} scope="col" className="w-[62px] py-2">
                        {act(a)}
                      </th>
                    ))}
                    <th scope="col" className="px-3 py-2 text-left">
                      {t('otherActions')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((m) => {
                    const acts = actionsOf(area, m)
                    const differs =
                      base &&
                      acts.some((a) => has(key(area, m, a)) !== base.includes(key(area, m, a)))
                    const caOnly =
                      area === 'studio' && (COURSE_ADMIN_MENUS as readonly string[]).includes(m)
                    return (
                      <tr key={m} className="border-t border-line hover:bg-hover/40">
                        <td className="min-w-[180px] px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            {differs && (
                              <span
                                title={t('differs')}
                                className="size-[7px] shrink-0 rounded-full bg-[#f59e0b]"
                              />
                            )}
                            <span className="flex flex-col gap-0.5">
                              <span className="font-medium">{label(m)}</span>
                              {caOnly && (
                                <span className="text-[11px] text-muted">
                                  {t('courseAdminOnly')}
                                </span>
                              )}
                            </span>
                          </div>
                        </td>
                        {CORE.map((a) => (
                          <td key={a} className="text-center">
                            {acts.includes(a) ? (
                              <input
                                type="checkbox"
                                aria-label={`${label(m)}: ${act(a)}`}
                                checked={has(key(area, m, a))}
                                disabled={readOnly}
                                onChange={(e) => toggle(m, a, e.target.checked)}
                                className="size-[17px] cursor-pointer accent-cta"
                              />
                            ) : (
                              <span aria-hidden className="text-muted">
                                —
                              </span>
                            )}
                          </td>
                        ))}
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap gap-1.5">
                            {acts
                              .filter((a) => !(CORE as readonly string[]).includes(a))
                              .map((a) => {
                                const on = has(key(area, m, a))
                                return (
                                  <button
                                    key={a}
                                    type="button"
                                    aria-pressed={on}
                                    disabled={readOnly}
                                    onClick={() => toggle(m, a, !on)}
                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${on ? 'border-transparent bg-cta text-white' : 'border-line bg-chip text-body'}`}
                                  >
                                    {on && <Icon name="check" size={12} />}
                                    {act(a)}
                                  </button>
                                )
                              })}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )
      })}
    </div>
  )
}

/** "+3 / −2" against the template. */
export const diffAgainst = (keys: PermissionKey[], base: PermissionKey[]) => ({
  added: keys.filter((k) => !base.includes(k)),
  removed: base.filter((k) => !keys.includes(k)),
})
