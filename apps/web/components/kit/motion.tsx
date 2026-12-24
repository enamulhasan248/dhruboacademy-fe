import { ViewTransition, type ReactNode } from 'react'

/**
 * Page content boundary: on router navigation the old page fades out and the new one lifts in
 * (router navigations run in a React transition; CSS `::view-transition-*(.page)` is in globals.css).
 * Shells wrap their content in it, so headers and sidebars stay still.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return <ViewTransition default="page">{children}</ViewTransition>
}
