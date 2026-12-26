import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { updateCourse, type StudioCourse } from '@/lib/api/endpoints/studio'
import messages from '@/messages/en.json'
import { PriceForm } from './price-form'

jest.mock('@/lib/api/endpoints/studio')

const course = { id: 'c1', price: '1000.00', lockVersion: 3 } as StudioCourse
const onSaved = jest.fn()
const show = (canEdit: boolean) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={new QueryClient()}>
        <PriceForm course={course} canEdit={canEdit} onSaved={onSaved} />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )

it('sends only the price; BDT 1–9 is refused before sending', async () => {
  const saved = { ...course, price: '750.00' }
  jest.mocked(updateCourse).mockResolvedValue(saved)
  const user = userEvent.setup()
  show(true)
  const price = screen.getByLabelText(/Price \(BDT\)/)
  const save = screen.getByRole('button', { name: 'Save price' })
  await user.clear(price)
  await user.type(price, '5')
  await user.click(save)
  expect(updateCourse).not.toHaveBeenCalled()
  await user.clear(price)
  await user.type(price, '750')
  await user.click(save)
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
  expect(updateCourse).toHaveBeenCalledWith('c1', { lockVersion: 3, price: 750 })
})

it('is read-only without the permission', () => {
  show(false)
  expect(screen.getByLabelText(/Price \(BDT\)/)).toBeDisabled()
  expect(screen.queryByRole('button')).toBeNull()
})
