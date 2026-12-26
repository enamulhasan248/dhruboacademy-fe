import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { updateMe } from '@/lib/api/endpoints/auth'
import messages from '@/messages/en.json'
import { ProfileForm } from './profile-form'

let role = 'STUDENT'
jest.mock('@/lib/auth/session', () => ({
  useSession: () => ({
    user: { role, fullName: 'Rahim', email: 'rahim@test.bd' },
    reload: jest.fn(),
    signIn: jest.fn(),
  }),
}))
jest.mock('@/lib/api/endpoints/auth', () => ({ updateMe: jest.fn(async () => ({})) }))

test.each([
  ['STUDENT', undefined],
  ['TEACHER', 'rahim@test.bd'],
])('%s: a student sees the email read-only and never sends it', async (r, email) => {
  role = r
  jest.mocked(updateMe).mockClear()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="en" messages={messages}>
        <ProfileForm />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  )
  expect((screen.getByLabelText('Email') as HTMLInputElement).disabled).toBe(r === 'STUDENT')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(updateMe).toHaveBeenCalledWith({ fullName: 'Rahim', email }))
})
