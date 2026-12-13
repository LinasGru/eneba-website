import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section className="py-16 text-center">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="mt-2 text-muted">This page does not exist.</p>
      <Link to="/" className="mt-6 inline-block rounded-md bg-accent px-4 py-2 font-semibold text-accent-ink">
        Back to home
      </Link>
    </section>
  )
}
