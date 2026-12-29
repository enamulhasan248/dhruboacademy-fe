import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import {
  adminSubjects,
  createSubject,
  orderSubjects,
  updateSubject,
} from '@/lib/api/endpoints/admin'
import { ApiError } from '@/lib/api/errors'
import type { SubjectRow } from '@/lib/api/types'
import messages from '@/messages/en.json'
import SubjectsPage from './page'

let allowed: string[] = []
jest.mock('@/lib/api/endpoints/admin')
jest.mock('@/lib/auth/use-can', () => ({
  useCan: () => ({ can: (k: string) => allowed.includes(k) }),
}))
jest.mock('@/i18n/navigation', () => ({
  Link: () => null,
  useRouter: () => ({ push: jest.fn() }),
}))

const row = (id: string, name: string, over: Partial<SubjectRow> = {}): SubjectRow => ({
  id,
  slug: id,
  name,
  colour: 'amber',
  art: 'physics',
  sortOrder: 1,
  isActive: true,
  courseCount: 2,
  ...over,
})
const rows = [row('p', 'Physics'), row('c', 'Chemistry'), row('b', 'Botany', { isActive: false })]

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
  jest.resetAllMocks()
  allowed = ['admin.subjects.view', 'admin.subjects.update']
  jest.mocked(adminSubjects).mockResolvedValue(rows)
})

/** The page's table (phones get the same rows as cards). */
async function open() {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={new QueryClient()}>
        <SubjectsPage />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
  return { table: within(await screen.findByRole('table')), user: userEvent.setup() }
}
const names = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((r) => /Physics|Chemistry|Botany/.exec(r.textContent!)![0])

it('someone who may only view gets the list without controls', async () => {
  allowed = ['admin.subjects.view']
  const { table } = await open()
  expect(names()).toEqual(['Physics', 'Chemistry', 'Botany'])
  expect(table.getByText('Hidden')).toBeInTheDocument()
  expect(screen.queryByRole('button')).toBeNull()
})

it.each([
  ['TAKEN', 409, 'DUPLICATE', /already has this name/],
  ['RESERVED', 400, 'VALIDATION_FAILED', /can’t be used/],
])('a name that is %s says so at the name', async (field, status, code, text) => {
  jest
    .mocked(createSubject)
    .mockRejectedValue(
      new ApiError(status, { code, message: '', details: { fields: { name: field } } }),
    )
  const { user } = await open()
  await user.click(screen.getByRole('button', { name: 'Add subject' }))
  const name = screen.getByLabelText('Name')
  await user.type(name, ' Other ')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(name).toHaveAccessibleDescription(text))
  expect(createSubject).toHaveBeenCalledWith({ name: 'Other', colour: 'amber', art: 'physics' })
  expect(name).toHaveValue(' Other ')
})

it('hides a subject from its dialog', async () => {
  jest.mocked(updateSubject).mockResolvedValue([row('p', 'Physics', { isActive: false })])
  const { table, user } = await open()
  await user.click(table.getByRole('button', { name: 'Edit Physics' }))
  await user.click(screen.getByRole('switch', { name: 'Shown on the site' }))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(updateSubject).toHaveBeenCalledWith('p', {
    name: 'Physics',
    colour: 'amber',
    art: 'physics',
    isActive: false,
  })
  expect(names()).toEqual(['Physics'])
})

it('sends every subject in the new order, and a second click waits for the first', async () => {
  let answer: (list: SubjectRow[]) => void = () => {}
  jest.mocked(orderSubjects).mockImplementation(() => new Promise((r) => (answer = r)))
  const { table, user } = await open()
  expect(table.getByRole('button', { name: 'Move Physics up' })).toBeDisabled()
  expect(table.getByRole('button', { name: 'Move Botany down' })).toBeDisabled()
  const up = table.getByRole('button', { name: 'Move Botany up' })
  await user.dblClick(up)
  expect(orderSubjects).toHaveBeenCalledTimes(1)
  expect(orderSubjects).toHaveBeenCalledWith(['p', 'b', 'c'])
  answer([rows[0], rows[2], rows[1]])
  await waitFor(() => expect(names()).toEqual(['Physics', 'Botany', 'Chemistry']))
  await user.click(table.getByRole('button', { name: 'Move Botany up' }))
  expect(orderSubjects).toHaveBeenLastCalledWith(['b', 'p', 'c'])
})
