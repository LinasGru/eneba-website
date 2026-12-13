import type { FC } from 'react'
import type { HomeBlock } from '../../lib/home'
import { useI18n } from '../../lib/useI18n'
import { BlockErrorBoundary } from './BlockErrorBoundary'

export type BlockComponents = Record<string, FC<{ block: HomeBlock }>>

/**
 * Renders the server's block list through a type -> component map.
 * - order and content come from the API only;
 * - unknown types are skipped (an old frontend survives a new block type);
 * - each block has its own error boundary, so one crash does not take down the page.
 */
export function HomeBlocks({ blocks, components }: { blocks: HomeBlock[]; components: BlockComponents }) {
  const { t } = useI18n()

  return (
    <div className="space-y-14">
      {blocks.map((block) => {
        const Block = components[block.type]
        if (!Block) {
          if (import.meta.env.DEV) console.warn(`Unknown homepage block type "${block.type}" skipped`)
          return null
        }
        return (
          <BlockErrorBoundary
            key={block.id}
            fallback={(reset) => (
              <div role="alert" className="border-l-4 border-danger bg-surface p-5">
                <p className="font-semibold">{block.title}</p>
                <p className="mt-1 text-sm text-muted">{t('home.blockError')}</p>
                <button type="button" onClick={reset} className="btn-primary mt-4 px-5 py-2 text-sm">
                  {t('error.retry')}
                </button>
              </div>
            )}
          >
            <Block block={block} />
          </BlockErrorBoundary>
        )
      })}
    </div>
  )
}
