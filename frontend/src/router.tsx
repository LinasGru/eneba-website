import { createBrowserRouter } from 'react-router'
import { Layout } from './components/Layout'
import { AuthPage } from './pages/AuthPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ProductPage } from './pages/ProductPage'
import { RouteErrorPage } from './pages/RouteErrorPage'
import { StorePage } from './pages/StorePage'

// Routes are added feature by feature (search, cart, checkout, orders, auth still to come).
export const router = createBrowserRouter([
  {
    element: <Layout />,
    // Fallback if the layout itself fails.
    errorElement: <RouteErrorPage />,
    children: [
      {
        // Pathless wrapper: a page error renders inside the layout, so the header stays usable.
        errorElement: <RouteErrorPage />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/store', element: <StorePage /> },
          { path: '/search', element: <StorePage mode="search" /> },
          { path: '/product/:slug', element: <ProductPage /> },
          { path: '/login', element: <AuthPage mode="login" /> },
          { path: '/register', element: <AuthPage mode="register" /> },
          // Protected pages (/checkout, /orders, /orders/:id) go under <RequireAuth /> in F8.
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
