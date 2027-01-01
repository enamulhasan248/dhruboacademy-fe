import { PERMISSION_AREAS } from '@shikhi/shared'
import en from '@/messages/en.json'
import { PERMISSION_GROUPS } from './permission-matrix'

test('every catalog menu is in a group and every menu and action has a label', () => {
  for (const area of ['admin', 'studio'] as const) {
    const menus = Object.keys(PERMISSION_AREAS[area])
    expect(PERMISSION_GROUPS[area].flatMap(([, , m]) => m).sort()).toEqual([...menus].sort())
    for (const m of menus) {
      expect(en.admin.perm.menus[area]).toHaveProperty(m)
      for (const a of (PERMISSION_AREAS[area] as Record<string, readonly string[]>)[m])
        expect(en.admin.perm.actions).toHaveProperty(a)
    }
  }
})
