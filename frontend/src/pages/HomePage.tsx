import { useQuery } from '@tanstack/react-query'
import { ErrorState } from '../components/ErrorState'
import { BannerCarousel } from '../components/home/BannerCarousel'
import { HomeBlocks, type BlockComponents } from '../components/home/HomeBlocks'
import { ProductRail } from '../components/home/ProductRail'
import { homeQuery } from '../lib/home'

/** Block type (from the API) -> React component. The only homepage knowledge the frontend has. */
const blockComponents: BlockComponents = {
  banner: BannerCarousel,
  bestsellers: ProductRail,
  deals: ProductRail,
}

/** / — renders whatever GET /api/home returns. No hardcoded homepage content. */
export function HomePage() {
  const home = useQuery(homeQuery())

  if (home.isPending) {
    return (
      <div className="space-y-14">
        <div className="aspect-[3/1] animate-pulse bg-surface" />
        <div className="h-80 animate-pulse bg-surface" />
      </div>
    )
  }
  if (home.isError) {
    return <ErrorState error={home.error} onRetry={() => void home.refetch()} retrying={home.isFetching} />
  }

  return <HomeBlocks blocks={home.data} components={blockComponents} />
}
