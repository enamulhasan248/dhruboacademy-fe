import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { courseNodes, publishNodes, type StudioNode } from '@/lib/api/endpoints/studio'
import messages from '@/messages/en.json'
import ContentPage from './page'

jest.mock('@/lib/api/endpoints/studio')
jest.mock('@/features/studio/use-workspace', () => ({ useWorkspace: () => ({ id: 'course' }) }))
jest.mock('@/lib/auth/use-can', () => ({
  useCan: () => ({ can: () => true, canOpen: () => true }),
}))
jest.mock('@/components/auth/can', () => ({
  Can: ({ children }: { children: React.ReactNode }) => children,
}))
jest.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#x">{children}</a>,
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => '/',
}))

const node = (id: string, nodeType: StudioNode['nodeType'], over: Partial<StudioNode> = {}) =>
  ({
    id,
    nodeType,
    title: id,
    sortKey: id,
    depth: 0,
    status: 'DRAFT',
    hasDraft: false,
    hasLive: false,
    children: [],
    ...over,
  }) as unknown as StudioNode

const tree = [
  node('ch', 'CHAPTER', {
    children: [
      node('l1', 'LESSON', { hasDraft: true }),
      node('l2', 'LESSON'),
      node('l3', 'LESSON', { status: 'PUBLISHED', hasLive: true, hasDraft: true }),
    ],
  }),
]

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
  jest.mocked(courseNodes).mockResolvedValue(tree)
  jest.mocked(publishNodes).mockReset()
})

function show() {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={new QueryClient()}>
        <ContentPage />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
  return userEvent.setup()
}
const button = (name: string) => screen.findByRole('button', { name })

test('publishes all pending items after a confirmation and lists what was skipped', async () => {
  jest
    .mocked(publishNodes)
    .mockResolvedValue({ published: 3, skipped: [{ id: 'l2', code: 'LESSON_NOT_PUBLISHABLE' }] })
  const user = show()
  await user.click(await button('Publish all (4)'))
  expect(publishNodes).not.toHaveBeenCalled()
  const confirm = screen.getByRole('dialog')
  expect(confirm).toHaveTextContent('3 new items')
  expect(confirm).toHaveTextContent('1 live lesson with newer edits')
  await user.click(within(confirm).getByRole('button', { name: 'Publish' }))
  expect(publishNodes).toHaveBeenCalledWith('course', ['ch', 'l1', 'l2', 'l3'])
  await waitFor(() =>
    expect(screen.getByRole('dialog')).toHaveTextContent('This lesson has no content yet.'),
  )
})

test('ticking a chapter ticks everything inside; an unticked lesson is not sent', async () => {
  jest.mocked(publishNodes).mockResolvedValue({ published: 3, skipped: [] })
  const user = show()
  await user.click(await button('Select'))
  expect(await button('Publish selected (0)')).toBeDisabled()
  const box = (title: string) =>
    screen.getByRole<HTMLInputElement>('checkbox', { name: `Select “${title}”` })
  await user.click(box('ch'))
  for (const id of ['ch', 'l1', 'l2', 'l3']) expect(box(id)).toBeChecked()
  await user.click(box('l2'))
  expect(box('ch').indeterminate).toBe(true)
  await user.click(await button('Publish selected (3)'))
  const confirm = screen.getByRole('dialog')
  expect(confirm).toHaveTextContent(
    'The chapter and sections above your selection are published too.',
  )
  await user.click(within(confirm).getByRole('button', { name: 'Publish' }))
  expect(publishNodes).toHaveBeenCalledWith('course', ['l1', 'l3'])
  expect(await button('Publish all (4)')).toBeInTheDocument() // selection mode ends
})
