import { timingSafeEqual } from 'node:crypto'
import { revalidateTag } from 'next/cache'

// Called by the API after publish, price change, unpublish or outline edits (Arch §8 Caching):
// POST /api/revalidate  x-revalidate-secret: <REVALIDATE_SECRET>  { "tags": ["course:<id>", "catalog"] }
// Site pages: "site:about" / "site:contact" / "site:home" (home carousel) / "site:homepage"
// (home page builder) after an admin publishes; "site:marketing" after Meta & Google is saved;
// "site:subjects" after a subject changes; "site:facts" after the refund period or payment methods change.
const TAG =
  /^(catalog|course:[0-9a-f-]{36}|site:(about|contact|home|homepage|marketing|subjects|facts))$/

function authorized(header: string | null) {
  const secret = process.env.REVALIDATE_SECRET
  if (!secret || !header) return false
  const a = Buffer.from(header)
  const b = Buffer.from(secret)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function POST(req: Request) {
  if (!authorized(req.headers.get('x-revalidate-secret'))) {
    return Response.json({ code: 'NOT_FOUND', message: 'Not found' }, { status: 404 })
  }
  const body = (await req.json().catch(() => null)) as { tags?: unknown } | null
  const tags = Array.isArray(body?.tags) ? body.tags : []
  if (
    !tags.length ||
    tags.length > 20 ||
    !tags.every((t) => typeof t === 'string' && TAG.test(t))
  ) {
    return Response.json({ code: 'VALIDATION_FAILED', message: 'tags' }, { status: 422 })
  }
  // expire: 0 = next request renders fresh (prices must not lag).
  for (const tag of tags as string[]) revalidateTag(tag, { expire: 0 })
  return Response.json({ revalidated: tags })
}
