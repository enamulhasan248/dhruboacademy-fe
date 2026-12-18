import { checkTag } from './hashtag-input'

test('normalises and checks a hashtag like the API', () => {
  expect(checkTag(' #Physics ', [])).toEqual({ tag: 'physics' })
  expect(checkTag('hsc_2027', [])).toEqual({ tag: 'hsc_2027' })
  expect(checkTag('a', [])).toEqual({ error: 'TOO_SHORT' })
  expect(checkTag('x'.repeat(31), [])).toEqual({ error: 'TOO_LONG' })
  expect(checkTag('জীব', [])).toEqual({ error: 'CHARS' })
  expect(checkTag('physics', ['physics'])).toEqual({ error: 'DUPLICATE' })
  expect(
    checkTag(
      'new',
      Array.from({ length: 10 }, (_, i) => `t${i}`),
    ),
  ).toEqual({ error: 'TOO_MANY' })
})
