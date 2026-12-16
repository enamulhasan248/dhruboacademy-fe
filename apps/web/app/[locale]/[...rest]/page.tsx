import { notFound } from 'next/navigation'

/** Unknown addresses get the localized 404 inside the app shell. */
export default function CatchAll() {
  notFound()
}
