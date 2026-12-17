import {
  clone,
  DEFAULT_ABOUT,
  DEFAULT_CONTACT,
  diffCount,
  missingBangla,
  pick,
  setPath,
  validate,
} from './content'

test('the built-in content is publishable', () => {
  expect(validate('about', DEFAULT_ABOUT, true)).toEqual({})
  expect(validate('contact', DEFAULT_CONTACT, true)).toEqual({})
})

test('drafts need English, publishing also needs Bangla', () => {
  const d = setPath(setPath(DEFAULT_ABOUT, 'title.bn', ''), 'stats.1.title.en', '')
  expect(validate('about', d, false)).toEqual({ 'stats.1.title|en': 'required' })
  expect(validate('about', d, true)).toEqual({
    'title|bn': 'requiredBn',
    'stats.1.title|en': 'required',
  })
  expect(missingBangla('about', d)).toBe(1)
})

test('checks lengths, contact formats and the required image', () => {
  const long = setPath(DEFAULT_ABOUT, 'highlight.en', 'x'.repeat(25))
  expect(validate('about', setPath(long, 'image.light', ''), false)).toEqual({
    'highlight|en': 'tooLong',
    'image.light': 'image',
  })
  const c = setPath(
    setPath(setPath(DEFAULT_CONTACT, 'email', 'support@dhrubo'), 'phone', '01700'),
    'mapUrl',
    'maps.google.com',
  )
  expect(validate('contact', c, false)).toEqual({ email: 'email', phone: 'phone', mapUrl: 'url' })
  expect(validate('contact', setPath(DEFAULT_CONTACT, 'mapUrl', ''), false)).toEqual({})
})

test('setPath copies, diffCount counts changed leaves', () => {
  const d = setPath(DEFAULT_CONTACT, 'whatsapp', false)
  expect(DEFAULT_CONTACT.whatsapp).toBe(true)
  expect(diffCount(d, DEFAULT_CONTACT)).toBe(1)
  expect(diffCount(setPath(DEFAULT_ABOUT, 'chips.2.bn', 'x'), DEFAULT_ABOUT)).toBe(1)
  expect(diffCount(DEFAULT_ABOUT, clone(DEFAULT_ABOUT))).toBe(0)
})

test('pick falls back to English while Bangla is empty', () => {
  expect(pick({ en: 'Hi', bn: '' }, 'bn')).toBe('Hi')
  expect(pick({ en: 'Hi', bn: 'হাই' }, 'bn')).toBe('হাই')
  expect(pick(undefined, 'en')).toBe('')
})
