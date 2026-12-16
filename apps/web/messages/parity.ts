// Compile-time check (pnpm typecheck): bn.json must contain every key of en.json.
import type en from './en.json'
import type bn from './bn.json'

type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> }
export type BnHasAllEnKeys = typeof bn extends Shape<typeof en> ? true : never
export const bnHasAllEnKeys: BnHasAllEnKeys = true
