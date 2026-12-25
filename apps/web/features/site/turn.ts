// Places for the things that go round on the home page.

export const mod = (a: number, n: number) => ((a % n) + n) % n
/** How many places slide `k` is from the middle: negative = left. Slides wrap round, so there is always a next one. */
export const placeOf = (k: number, pos: number, n: number) => mod(k - pos + n / 2, n) - n / 2
