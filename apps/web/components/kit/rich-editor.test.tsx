import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import type { RichText } from '@/lib/api/types'
import messages from '@/messages/en.json'
import { RichEditor } from './rich-editor'

test('table rows and columns can be added and removed; removing the last one removes the table', async () => {
  let doc: RichText | undefined
  const { container } = render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <RichEditor label="Overview" value={null} onChange={(d) => (doc = d)} />
    </NextIntlClientProvider>,
  )
  const user = userEvent.setup()
  const click = async (name: string) => user.click(await screen.findByRole('button', { name }))
  const size = () => [
    container.querySelectorAll('tr').length,
    container.querySelectorAll('tr:first-child > *').length,
  ]

  await screen.findByRole('button', { name: 'Table' })
  expect(screen.queryByRole('button', { name: 'Add row' })).toBeNull()

  await click('Table')
  expect(size()).toEqual([3, 2])
  await click('Add row')
  await click('Add column')
  expect(size()).toEqual([4, 3])
  expect(JSON.stringify(doc).match(/"tableRow"/g)).toHaveLength(4)

  await click('Remove column')
  await click('Remove row')
  expect(size()).toEqual([3, 2])

  await click('Remove column')
  await click('Remove column')
  expect(container.querySelector('table')).toBeNull()
})
