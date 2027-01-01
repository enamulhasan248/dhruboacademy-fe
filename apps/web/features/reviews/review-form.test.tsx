import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { ApiError } from '@/lib/api/errors'
import { myReview, saveReview, type Review } from '@/lib/api/endpoints/community'
import messages from '@/messages/en.json'
import { ReviewForm } from './review-form'

jest.mock('@/lib/api/endpoints/community')
jest.mock('@/i18n/navigation', () => ({ Link: () => null }))

const review = { id: 'r', rating: 4, body: 'Clear lessons' } as Review
const show = () =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={new QueryClient()}>
        <ReviewForm courseId="c" />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
const expectFinal = async () => {
  expect(await screen.findByText('Clear lessons')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: '4 out of 5 stars' })).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
}
const submit = async () => {
  await userEvent.click(await screen.findByRole('radio', { name: '4 out of 5 stars' }))
  await userEvent.type(screen.getByRole('textbox'), 'Clear lessons')
  await userEvent.click(screen.getByRole('button'))
}

it('shows a sent review without any way to change it', async () => {
  jest.mocked(myReview).mockResolvedValue(review)
  show()
  await expectFinal()
})

it('replaces the form with the review once it is sent', async () => {
  jest.mocked(myReview).mockResolvedValue(null)
  jest.mocked(saveReview).mockResolvedValue(review)
  show()
  await submit()
  await expectFinal()
})

it('shows the first review when a second tab tries to send another', async () => {
  jest.mocked(myReview).mockResolvedValueOnce(null).mockResolvedValue(review)
  jest.mocked(saveReview).mockRejectedValue(new ApiError(409, { code: 'DUPLICATE' } as never))
  show()
  await submit()
  await expectFinal()
})
