import { QueryClient } from '@tanstack/react-query'

/** One shared client, so non-React code (e.g. logout) can drop cached private data. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // catalog data changes rarely; avoid refetch on every focus
      retry: (failureCount, error) => {
        // Never retry auth/validation errors; retry other failures once.
        const status = (error as { status?: number }).status ?? 0
        return status >= 400 && status < 500 ? false : failureCount < 1
      },
    },
  },
})
