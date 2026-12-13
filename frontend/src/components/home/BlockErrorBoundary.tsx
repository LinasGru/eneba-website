import { Component, type ReactNode } from 'react'

type Props = {
  /** Shown when a child throws while rendering. Receives a reset() that re-renders the children. */
  fallback: (reset: () => void) => ReactNode
  children: ReactNode
}

type State = { failed: boolean }

/**
 * Isolates one homepage block: if it throws while rendering, only this block shows the fallback,
 * the rest of the page keeps working. (Error boundaries must be class components in React.)
 * Failed *requests* are handled inside each block with ErrorState; this catches *render* crashes.
 */
export class BlockErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error('Homepage block crashed:', error)
  }

  reset = () => this.setState({ failed: false })

  render() {
    return this.state.failed ? this.props.fallback(this.reset) : this.props.children
  }
}
