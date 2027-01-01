import { LoginForm } from '@/features/auth/login-form'
import { onStaffSite } from '@/lib/site'

/** W1-11: each site logs in its own accounts: students here, teachers and admins on the staff site (D-066). */
export default async function LoginPage() {
  return <LoginForm staff={await onStaffSite()} />
}
