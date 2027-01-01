import { headers } from 'next/headers'

/** Teachers and admins have their own address (D-066). The port is ignored: only the dev server has one. */
export const isStaffHost = (host: string | null) =>
  !!host && host.split(':')[0] === process.env.STAFF_HOST

/** For server components inside <Suspense>: it reads the request. */
export const onStaffSite = async () => isStaffHost((await headers()).get('host'))
