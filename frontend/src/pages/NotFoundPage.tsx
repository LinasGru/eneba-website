import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section className="py-16 text-center">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="mt-2 text-muted">This page does not exist.</p>
      <Link to="/" className="btn-outline mt-6">
        Back to home
      </Link>
    </section>
  )
}
