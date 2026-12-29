import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { grantAccess, grantCourses, grantStudents } from '@/lib/api/endpoints/admin'
import { ApiError } from '@/lib/api/errors'
import messages from '@/messages/en.json'
import { GrantAccessDialog } from './grant-access'

jest.mock('@/lib/api/endpoints/admin')

beforeAll(() => {
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
})

beforeEach(() => {
  jest.resetAllMocks()
  jest
    .mocked(grantStudents)
    .mockResolvedValue([{ id: 's1', fullName: 'Mitu', email: 'mitu@example.com' }])
  jest.mocked(grantCourses).mockResolvedValue([
    { id: 'c1', title: 'Algebra', status: 'PUBLISHED' },
    { id: 'c2', title: 'Physics', status: 'DRAFT' },
  ])
})

function show(student?: { id: string; fullName: string }) {
  const onClose = jest.fn()
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <GrantAccessDialog open onClose={onClose} student={student} />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
  return onClose
}

const studentSearch = () => screen.getByRole('searchbox', { name: /find a student/i })
const courseSearch = () => screen.getByRole('searchbox', { name: 'Find a course' })
const studentSelect = () => screen.getByRole('combobox', { name: 'Student' })
const courseSelect = () => screen.getByRole('combobox', { name: 'Course' })
const confirm = () => screen.getByRole('button', { name: 'Confirm' })

async function fill() {
  await userEvent.type(studentSearch(), 'mi')
  await screen.findByRole('option', { name: 'Mitu · mitu@example.com' })
  await userEvent.selectOptions(studentSelect(), 's1')
  await screen.findByRole('option', { name: 'Algebra' })
  await userEvent.selectOptions(courseSelect(), 'c1')
  await userEvent.type(screen.getByRole('textbox', { name: /reason/i }), 'Scholarship')
}

it('grants the picked course to the picked student and closes', async () => {
  const onClose = show()
  await fill()
  await userEvent.click(confirm())
  expect(grantAccess).toHaveBeenCalledTimes(1)
  expect(grantAccess).toHaveBeenCalledWith('s1', 'c1', 'Scholarship')
  expect(onClose).toHaveBeenCalled()
})

it.each([
  ['student', studentSearch, studentSelect],
  ['course', courseSearch, courseSelect],
])('changing the %s search clears the choice', async (_, search, select) => {
  show()
  await fill()
  expect(confirm()).toBeEnabled()
  await userEvent.type(search(), 'x')
  expect(select()).toHaveValue('')
  expect(confirm()).toBeDisabled()
  expect(grantAccess).not.toHaveBeenCalled()
})

it('a given student is named and not searched for', () => {
  show({ id: 's9', fullName: 'Rafi' })
  expect(screen.getByText('Rafi')).toBeInTheDocument()
  expect(screen.queryByRole('searchbox', { name: /find a student/i })).toBeNull()
  expect(grantStudents).not.toHaveBeenCalled()
})

it('marks a draft course, not a published one', async () => {
  show()
  expect(await screen.findByRole('option', { name: 'Physics · Draft' })).toBeInTheDocument()
  expect(screen.getByRole('option', { name: 'Algebra' })).toBeInTheDocument()
})

it('stays open and says so when the course is already open', async () => {
  jest
    .mocked(grantAccess)
    .mockRejectedValue(new ApiError(409, { code: 'ALREADY_ENROLLED' } as never))
  const onClose = show()
  await fill()
  await userEvent.click(confirm())
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'This course is already open on this account.',
  )
  expect(onClose).not.toHaveBeenCalled()
})

it('grants a picked course to a given student', async () => {
  show({ id: 's9', fullName: 'Rafi' })
  await screen.findByRole('option', { name: 'Algebra' })
  await userEvent.selectOptions(courseSelect(), 'c1')
  await userEvent.type(screen.getByRole('textbox', { name: /reason/i }), 'Scholarship')
  await userEvent.click(confirm())
  expect(grantAccess).toHaveBeenCalledTimes(1)
  expect(grantAccess).toHaveBeenCalledWith('s9', 'c1', 'Scholarship')
})

it('says when no student is found', async () => {
  jest.mocked(grantStudents).mockResolvedValue([])
  show()
  await userEvent.type(studentSearch(), 'm')
  expect(screen.queryByText('No active student found.')).toBeNull()
  await userEvent.type(studentSearch(), 'i')
  expect(await screen.findByText('No active student found.')).toBeInTheDocument()
})

it('shows a failed student search and keeps Confirm disabled', async () => {
  jest
    .mocked(grantStudents)
    .mockRejectedValue(new ApiError(500, { code: 'INTERNAL_ERROR' } as never))
  show()
  await userEvent.type(studentSearch(), 'mi')
  expect(await screen.findByText(messages.errors.INTERNAL_ERROR)).toBeInTheDocument()
  expect(confirm()).toBeDisabled()
})
