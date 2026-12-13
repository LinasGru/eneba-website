import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

/**
 * Route-level errorElement: replaces React Router's raw "Unexpected Application Error"
 * screen when a page throws while rendering or loading.
 */
export function RouteErrorPage() {
  const error = useRouteError()
  if (import.meta.env.DEV) console.error(error)

  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : 'This page crashed unexpectedly.'

  return (
    <section role="alert" className="py-16 text-center">
      <h1 className="text-3xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-muted">{message}</p>
      <div className="mt-6 flex justify-center gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="btn-primary py-2"
        >
          Reload
        </button>
        <Link to="/" className="btn-outline">
          Back to home
        </Link>
      </div>
    </section>
  )
}
