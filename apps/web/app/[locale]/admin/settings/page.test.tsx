import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { setSetting, settings } from '@/lib/api/endpoints/admin'
import messages from '@/messages/en.json'
import SettingsPage from './page'

jest.mock('@/lib/api/endpoints/admin')
jest.mock('@/components/auth/can', () => ({
  Can: ({ children }: { children: React.ReactNode }) => children,
}))
jest.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }))

beforeAll(() => {
  // jsdom has no modal dialogs
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})
beforeEach(() => {
  jest.mocked(setSetting).mockReset()
  jest.mocked(settings).mockResolvedValue([
    {
      key: 'refund_window_days',
      value: 7,
      description: null,
      editable: true,
      bounds: { min: 0, max: 60 },
      updatedAt: '2026-12-29T00:00:00Z',
    },
  ])
})

/** The dialog of the refund period with its field emptied and a reason given. */
async function emptied() {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={new QueryClient()}>
        <SettingsPage />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
  const user = userEvent.setup()
  await user.click((await screen.findAllByRole('button', { name: 'Change' }))[0])
  const value = screen.getByLabelText('New value')
  await user.clear(value)
  await user.type(screen.getByLabelText(/Reason/), 'Holiday')
  return { user, value, confirm: () => user.click(screen.getByRole('button', { name: 'Confirm' })) }
}

it('an empty field is refused with a message at the field, never sent as 0', async () => {
  const { value, confirm } = await emptied()
  await confirm()
  expect(value).toHaveAccessibleDescription(/Enter a number/)
  expect(value).toBeInvalid()
  expect(await screen.findByRole('alert')).toHaveTextContent(messages.errors.VALIDATION_FAILED)
  expect(setSetting).not.toHaveBeenCalled()
})

it.each([
  ['0', 0],
  ['14', 14],
])('%s typed on purpose is sent', async (typed, sent) => {
  const { user, value, confirm } = await emptied()
  await user.type(value, typed)
  expect(value).toBeValid()
  await confirm()
  await waitFor(() =>
    expect(setSetting).toHaveBeenCalledWith('refund_window_days', sent, 'Holiday'),
  )
})
