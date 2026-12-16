import { API_ERROR_CODES, isErrorCode } from '@shikhi/shared'
import bn from '@/messages/bn.json'
import en from '@/messages/en.json'

const NON_CODE_KEYS = new Set(['generic', 'reference'])

it.each([
  ['en', en.errors],
  ['bn', bn.errors],
] as const)('%s error copy uses only known codes and covers every API-level code', (_, errors) => {
  const keys = Object.keys(errors).filter((k) => !NON_CODE_KEYS.has(k))
  expect(keys.filter((k) => !isErrorCode(k))).toEqual([])
  expect(API_ERROR_CODES.filter((c) => !(c in errors))).toEqual([])
})
