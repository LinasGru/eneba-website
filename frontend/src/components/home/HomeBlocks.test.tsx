import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { HomeBlock } from '../../lib/home'
import { HomeBlocks, type BlockComponents } from './HomeBlocks'

const block = (id: number, type: string, title: string): HomeBlock => ({
  id,
  type,
  title,
  source_url: `/api/blocks/${type}`,
})

const Working = ({ block }: { block: HomeBlock }) => <p>{block.title} content</p>

let shouldCrash = true
const Crashing = () => {
  if (shouldCrash) throw new Error('boom')
  return <p>recovered</p>
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  shouldCrash = true
})

describe('HomeBlocks', () => {
  it('renders blocks in API order through the type -> component map', () => {
    const components: BlockComponents = { deals: Working, bestsellers: Working }
    render(<HomeBlocks blocks={[block(2, 'deals', 'Deals'), block(1, 'bestsellers', 'Top')]} components={components} />)

    const texts = screen.getAllByText(/content$/).map((el) => el.textContent)
    expect(texts).toEqual(['Deals content', 'Top content'])
  })

  it('skips unknown block types', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(<HomeBlocks blocks={[block(1, 'video', 'Video'), block(2, 'deals', 'Deals')]} components={{ deals: Working }} />)

    expect(screen.queryByText('Video content')).toBeNull()
    expect(screen.getByText('Deals content')).toBeTruthy()
  })

  it('a crashing block shows its own fallback and the other blocks keep rendering', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {}) // React logs caught errors
    const components: BlockComponents = { banner: Crashing, deals: Working }
    render(<HomeBlocks blocks={[block(1, 'banner', 'Featured'), block(2, 'deals', 'Deals')]} components={components} />)

    expect(screen.getByRole('alert').textContent).toContain('Featured')
    expect(screen.getByText('Deals content')).toBeTruthy()

    // Retry re-renders the block; this time it works.
    shouldCrash = false
    fireEvent.click(screen.getByRole('button'))
    expect(screen.getByText('recovered')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
