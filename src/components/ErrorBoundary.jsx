import { Component } from 'react'

// Shows `fallback` if a child throws (e.g. a phone without WebGL).
export default class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
