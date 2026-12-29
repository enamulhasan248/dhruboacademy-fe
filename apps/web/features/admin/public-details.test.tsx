import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { useState } from 'react'
import { adminSubjects, savePublicDetails, type AdminCourse } from '@/lib/api/endpoints/admin'
import { studioSubjects } from '@/lib/api/endpoints/studio'
import { ApiError } from '@/lib/api/errors'
import type { SubjectRow } from '@/lib/api/types'
import messages from '@/messages/en.json'
import { PublicDetails, type PublicDetailsDraft } from './public-details'

let allowed: string[] = []
jest.mock('@/lib/api/endpoints/admin')
jest.mock('@/lib/api/endpoints/studio')
jest.mock('@/lib/auth/use-can', () => ({
  useCan: () => ({ can: (k: string) => allowed.includes(k) }),
}))

const row = (id: string, name: string, isActive = true): SubjectRow => ({
  id,
  slug: id,
  name,
  colour: 'amber',
  art: 'physics',
  sortOrder: 1,
  isActive,
  courseCount: 1,
})
const course = {
  id: 'c1',
  lockVersion: 3,
  subjectId: null,
  offlineStudents: 0,
  includes: ['Lifetime access'],
  faq: [],
} as unknown as AdminCourse
const onSaved = jest.fn()
/** As the course page holds it. */
function Details({ course }: { course: AdminCourse }) {
  const draft = useState<PublicDetailsDraft>(null)
  return <PublicDetails course={course} draft={draft} onSaved={onSaved} />
}

/** The form with its subjects loaded. */
async function show(over: Partial<AdminCourse> = {}) {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={new QueryClient()}>
        <Details course={{ ...course, ...over }} />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
  await screen.findByRole('option', { name: 'Physics' })
  return userEvent.setup()
}
const button = (name: string) => screen.getByRole('button', { name })
const save = () => button('Save public details')

beforeEach(() => {
  jest.clearAllMocks()
  allowed = ['admin.subjects.view']
  jest.mocked(studioSubjects).mockResolvedValue([row('phy', 'Physics')])
  jest.mocked(adminSubjects).mockResolvedValue([row('phy', 'Physics'), row('bot', 'Botany', false)])
  jest.mocked(savePublicDetails).mockImplementation(async (_, d) => ({ ...course, ...d }))
})

it('sends everything with the version it was loaded with; empty lines are left out', async () => {
  const user = await show()
  await user.selectOptions(screen.getByLabelText('Subject'), 'Physics')
  const offline = screen.getByLabelText('Offline students')
  await user.clear(offline)
  await user.type(offline, '320')
  await user.click(button('Add line'))
  await user.type(screen.getByLabelText('Line 2'), '  Printed notes ')
  await user.click(button('Add line'))
  await user.type(screen.getByLabelText('Line 3'), '   ')
  await user.click(button('Add question'))
  await user.type(screen.getByLabelText('Question 1'), 'Is there an exam?')
  await user.type(screen.getByLabelText('Answer 1'), 'Yes, every week.')
  await user.click(button('Add question'))
  await user.click(save())
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  expect(savePublicDetails).toHaveBeenCalledWith('c1', {
    lockVersion: 3,
    subjectId: 'phy',
    offlineStudents: 320,
    includes: ['Lifetime access', 'Printed notes'],
    faq: [{ q: 'Is there an exam?', a: 'Yes, every week.' }],
  })
})

it('a question without an answer shows an error at the answer and sends nothing', async () => {
  const user = await show()
  await user.click(button('Add question'))
  await user.type(screen.getByLabelText('Question 1'), 'Is there an exam?')
  await user.click(save())
  expect(screen.getByLabelText('Answer 1')).toHaveAccessibleDescription(/Write the answer/)
  expect(screen.getByLabelText('Question 1')).toBeValid()
  expect(savePublicDetails).not.toHaveBeenCalled()
})

it.each(['', '-1', '2.5', '100001'])(
  'offline students "%s" is refused, never sent as 0',
  async (v) => {
    const user = await show()
    const offline = screen.getByLabelText('Offline students')
    await user.clear(offline)
    if (v) await user.type(offline, v)
    await user.click(save())
    expect(offline).toHaveAccessibleDescription(/whole number from 0 to 100000/)
    expect(savePublicDetails).not.toHaveBeenCalled()
  },
)

it('marks the line that is too long, not the others', async () => {
  const user = await show({ includes: ['Lifetime access', 'x'.repeat(81)] })
  await user.click(save())
  expect(screen.getByLabelText('Line 2')).toHaveAccessibleDescription(/at most 80 characters/)
  expect(screen.getByLabelText('Line 1')).toBeValid()
  expect(savePublicDetails).not.toHaveBeenCalled()
})

it('stops at 6 lines and 10 questions', async () => {
  const user = await show({
    includes: ['1', '2', '3', '4', '5'],
    faq: Array.from({ length: 9 }, (_, i) => ({ q: `q${i}`, a: 'a' })),
  })
  await user.click(button('Add line'))
  await user.click(button('Add question'))
  expect(button('Add line')).toBeDisabled()
  expect(button('Add question')).toBeDisabled()
  await user.click(button('Remove line 1'))
  expect(button('Add line')).toBeEnabled()
  expect(screen.getByLabelText('Line 1')).toHaveValue('2')
})

it('a hidden subject is shown as hidden, and saving keeps it', async () => {
  const user = await show({ subjectId: 'bot' })
  await screen.findByRole('option', { name: 'Botany (hidden)' })
  expect(screen.getByLabelText('Subject')).toHaveValue('bot')
  await user.click(save())
  await waitFor(() => expect(savePublicDetails).toHaveBeenCalled())
  expect(jest.mocked(savePublicDetails).mock.calls[0][1].subjectId).toBe('bot')
})

it('without the Subjects menu a hidden subject has no name to show, but stays', async () => {
  allowed = []
  await show({ subjectId: 'bot' })
  const subject = screen.getByLabelText('Subject')
  expect(within(subject).getByRole('option', { selected: true })).toHaveTextContent(
    'Current subject (hidden)',
  )
  expect(subject).toHaveValue('bot')
  expect(adminSubjects).not.toHaveBeenCalled()
})

it('a stale save says so and keeps what was typed', async () => {
  jest
    .mocked(savePublicDetails)
    .mockRejectedValue(new ApiError(409, { code: 'STALE_WRITE', message: '' }))
  const user = await show()
  const line = screen.getByLabelText('Line 1')
  await user.clear(line)
  await user.type(line, 'Printed notes')
  await user.click(save())
  expect(await screen.findByRole('alert')).toHaveTextContent(
    /Copy what you typed before you reload/,
  )
  expect(line).toHaveValue('Printed notes')
  expect(onSaved).not.toHaveBeenCalled()
})

it('text typed while a save is running stays, and the next save sends it with the new version', async () => {
  let answer: (c: AdminCourse) => void = () => {}
  jest.mocked(savePublicDetails).mockImplementationOnce(() => new Promise((r) => (answer = r)))
  const user = await show()
  const line = screen.getByLabelText('Line 1')
  await user.type(line, ' A')
  await user.click(save())
  await user.type(line, ' B')
  await act(async () => answer({ ...course, lockVersion: 4, includes: ['Lifetime access A'] }))
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  expect(line).toHaveValue('Lifetime access A B')
  await user.click(save())
  await waitFor(() => expect(savePublicDetails).toHaveBeenCalledTimes(2))
  expect(jest.mocked(savePublicDetails).mock.calls[1][1]).toMatchObject({
    lockVersion: 4,
    includes: ['Lifetime access A B'],
  })
})

it('typed text keeps the version it was typed on, so a change made meanwhile is not overwritten', async () => {
  const at = (lockVersion: number) => (
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={client}>
        <Details course={{ ...course, lockVersion }} />
      </QueryClientProvider>
    </NextIntlClientProvider>
  )
  const client = new QueryClient()
  const user = userEvent.setup()
  const { rerender } = render(at(3))
  rerender(at(4)) // nothing typed yet: takes the new version
  await user.type(screen.getByLabelText('Line 1'), '!')
  rerender(at(5))
  await user.click(save())
  await waitFor(() => expect(savePublicDetails).toHaveBeenCalled())
  expect(jest.mocked(savePublicDetails).mock.calls[0][1].lockVersion).toBe(4)
})
