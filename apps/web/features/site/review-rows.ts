/** Reviews that fill a row across the widest screens: each is at least 14rem wide with its space (sky.css). */
const FILL = 13

/**
 * Deals the reviews over up to three rows, at least two in each. A row's items are two equal halves, so moving it by
 * half its width loops without a jump; only the first `once` are not copies.
 */
export function rowsOf<T>(reviews: T[]) {
  const n = reviews.length
  if (n < 2) return n ? [{ items: reviews, once: 1 }] : []
  const count = Math.min(3, Math.floor(n / 2))
  return Array.from({ length: count }, (_, row) => {
    const own = reviews.filter((_, i) => i % count === row)
    const copies = 2 * Math.ceil(FILL / own.length)
    return { items: Array.from({ length: copies }, () => own).flat(), once: own.length }
  })
}
