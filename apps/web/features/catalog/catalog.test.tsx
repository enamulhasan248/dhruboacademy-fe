import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { listCourses } from '@/lib/api/endpoints/catalog'
import type { CourseSummary, SubjectRef } from '@/lib/api/types'
import messages from '@/messages/en.json'
import { Catalog } from './catalog'

jest.mock('@/lib/api/endpoints/catalog')
jest.mock('./use-owned', () => ({ useOwned: () => new Map(), ownedProps: () => ({}) }))
jest.mock('@/features/site/sky', () => ({ useStill: () => true }))
jest.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#course">{children}</a>,
}))
// Next feeds history.replaceState back into useSearchParams; so does this.
jest.mock('next/navigation', () => {
  const { useSyncExternalStore } = jest.requireActual<typeof import('react')>('react')
  const watch = (on: () => void) => {
    addEventListener('address', on)
    return () => removeEventListener('address', on)
  }
  return {
    ...jest.requireActual('next/navigation'),
    useSearchParams: () =>
      new URLSearchParams(useSyncExternalStore(watch, () => window.location.search)),
  }
})
const replaceState = history.replaceState.bind(history)
const routerCatchesUp = () => dispatchEvent(new Event('address'))
let routerIsSlow = false
history.replaceState = (...args) => {
  replaceState(...args)
  if (!routerIsSlow) routerCatchesUp()
}

const none = { chapters: 0, lessons: 0, videos: 0, pdfs: 0, images: 0, files: 0, quizzes: 0 }
const subject = (slug: string, name: string, sortOrder: number): SubjectRef => ({
  id: slug,
  slug,
  name,
  colour: 'azure',
  art: 'other',
  sortOrder,
})
const physics = subject('physics', 'Physics', 1)
const math = subject('math', 'Higher Math', 2)
const course = (
  id: string,
  title: string,
  price: string,
  mentor: string,
  hashtags: string[],
  subject: SubjectRef | null = null,
) =>
  ({
    id,
    slug: id,
    title,
    subject,
    subtitle: null,
    price,
    studentCount: 0,
    hashtags,
    counts: none,
    thumbnailUrl: null,
    teachers: [{ id: mentor.toLowerCase(), fullName: mentor, avatarUrl: null }],
  }) as unknown as CourseSummary
const four = [
  course('p1', 'HSC Physics 1st Paper', '1500.00', 'Nusrat', ['hsc27', 'waves'], physics),
  course('p2', 'HSC Physics 2nd Paper', '0.00', 'Rafiq', ['hsc27'], physics),
  course('c1', 'HSC Chemistry', '900.00', 'Nusrat', ['organic'], math),
  course('e1', 'Spoken English', '0.00', 'Tania', []),
]
const reply = (items: CourseSummary[], total = items.length) => ({
  items,
  total,
  page: 1,
  pageSize: 100,
})

const open = async (search = '') => {
  replaceState(null, '', `/en/courses${search}`)
  const view = render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={new QueryClient()}>
        <Catalog />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
  await screen.findAllByRole('heading', { level: 3 })
  return view
}
const address = () => Object.fromEntries(new URLSearchParams(location.search))
const shows = (...titles: string[]) =>
  waitFor(() => {
    const cards = screen.queryAllByRole('article').map((x) => x.querySelector('h3')!.textContent)
    expect(cards).toEqual(titles)
  })
const tick = (name: RegExp) => userEvent.click(screen.getByRole('checkbox', { name }))
// One search box for the panel, one for phones; CSS shows one of them.
const box = () => screen.getAllByRole('searchbox', { name: 'Search courses' })[0]!

beforeEach(() => {
  routerIsSlow = false
  jest.mocked(listCourses).mockReset().mockResolvedValue(reply(four))
})

test('ticks in two groups combine and go into the address', async () => {
  await open()
  await tick(/^Physics/)
  await userEvent.click(screen.getByRole('radio', { name: /^Free/ }))
  await shows('HSC Physics 2nd Paper')
  expect(screen.getByRole('status')).toHaveTextContent('1 course')
  expect(address()).toEqual({ subject: 'physics', price: 'free' })
})

test('a tick straight after typing keeps both', async () => {
  await open()
  await userEvent.type(box(), 'nusrat')
  await tick(/^Physics/)
  await shows('HSC Physics 1st Paper')
  expect(address()).toEqual({ q: 'nusrat', subject: 'physics' })
  expect(box()).toHaveValue('nusrat')
})

test('a hashtag link while searching replaces the search', async () => {
  await open('?q=nusrat')
  expect(box()).toHaveValue('nusrat')
  act(() => history.replaceState(null, '', '?tag=hsc27'))
  await shows('HSC Physics 1st Paper', 'HSC Physics 2nd Paper')
  expect(box()).toHaveValue('')
})

test('going back while still in the search box empties it', async () => {
  await open()
  await userEvent.type(box(), 'nusrat')
  await shows('HSC Physics 1st Paper', 'HSC Chemistry')
  expect(box()).toHaveFocus()
  act(() => history.replaceState(null, '', '/en/courses'))
  await shows(...four.map((c) => c.title))
  expect(box()).toHaveValue('')
})

// Drawn with the router, a change would run the page fade of a navigation, on phones over the open sheet.
test('ticks show before the router catches up, and a later link still wins', async () => {
  await open()
  routerIsSlow = true
  await tick(/^Physics/)
  await userEvent.click(screen.getByRole('radio', { name: /^Free/ }))
  expect(screen.getByRole('checkbox', { name: /^Physics/ })).toBeChecked()
  await shows('HSC Physics 2nd Paper')
  act(() => void routerCatchesUp())
  await shows('HSC Physics 2nd Paper')
  await tick(/^Physics/)
  act(() => {
    replaceState(null, '', '?tag=organic')
    routerCatchesUp()
  })
  await shows('HSC Chemistry')
})

test('chips remove one filter, “Clear all” the rest, and focus goes to the count', async () => {
  await open('?subject=physics&price=free')
  await userEvent.click(screen.getByRole('button', { name: 'Remove filter: Free' }))
  await shows('HSC Physics 1st Paper', 'HSC Physics 2nd Paper')
  expect(screen.getByRole('status')).toHaveFocus()
  await userEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  await shows(...four.map((c) => c.title))
  expect(screen.getByRole('status')).toHaveFocus()
})

test('subjects are named as the admin named them', async () => {
  await open('?subject=math')
  await shows('HSC Chemistry')
  expect(screen.getByRole('checkbox', { name: /^Higher Math/ })).toBeChecked()
  expect(screen.getByRole('button', { name: 'Remove filter: Higher Math' })).toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: /^Other/ })).toBeInTheDocument()
  expect(screen.queryByRole('checkbox', { name: /ICT/ })).not.toBeInTheDocument()
})

test('an old link to a subject without courses shows them all, with no filter on', async () => {
  await open('?subject=ict')
  await shows(...four.map((c) => c.title))
  expect(screen.getByRole('status')).toHaveTextContent('4 courses')
  expect(screen.queryByRole('button', { name: /^Remove filter/ })).not.toBeInTheDocument()
  // The phone button counts the active filters.
  expect(screen.getByRole('button', { name: 'Filters' })).toBeInTheDocument()
  for (const box of screen.getAllByRole('checkbox')) expect(box).not.toBeChecked()
})

test('a link to a mentor without courses shows none, and the filter can be removed', async () => {
  await open('?teacher=gone')
  expect(screen.getByText('No courses match')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Remove filter: Mentor' }))
  await shows(...four.map((c) => c.title))
})

test('“Clear filters” keeps the sort and empties the search box', async () => {
  await open('?q=zzz&sort=price_asc')
  await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  await shows('HSC Physics 2nd Paper', 'Spoken English', 'HSC Chemistry', 'HSC Physics 1st Paper')
  expect(address()).toEqual({ sort: 'price_asc' })
  expect(box()).toHaveValue('')
})

test('leaving the page while typing does not touch the next address', async () => {
  const { unmount } = await open()
  await userEvent.type(box(), 'x')
  unmount()
  replaceState(null, '', '/en/about')
  await new Promise((r) => setTimeout(r, 400))
  expect(location.pathname + location.search).toBe('/en/about')
})

test('a catalogue over 100 courses is loaded whole', async () => {
  jest.mocked(listCourses).mockImplementation(async (q) =>
    q?.page === 2
      ? reply([course('z', 'HSC Biology', '0', 'Rafiq', [])], 101)
      : reply(
          Array.from({ length: 100 }, (_, i) => course(`m${i}`, `Math ${i}`, '0', 'Rafiq', [])),
          101,
        ),
  )
  await open()
  expect(screen.getByRole('status')).toHaveTextContent('101 courses')
  expect(screen.getByText('HSC Biology')).toBeInTheDocument()
})

test('without published courses there is nothing to filter', async () => {
  jest.mocked(listCourses).mockResolvedValue(reply([]))
  await open()
  expect(screen.getByText('Courses are coming soon')).toBeInTheDocument()
  expect(screen.queryByText('Filters')).not.toBeInTheDocument()
})
