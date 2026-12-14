import { useEffect } from 'react'

/** Sets the browser tab title ("Elden Ring … | KeyBay"); restores the default when the page unmounts. */
export function useDocumentTitle(title: string | null | undefined) {
  useEffect(() => {
    if (!title) return
    const previous = document.title
    document.title = `${title} | KeyBay`
    return () => {
      document.title = previous
    }
  }, [title])
}
