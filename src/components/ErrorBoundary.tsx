import { Component, type ReactNode } from 'react';

type Props = { children: ReactNode };
type State = { hasError: boolean; message: string };

/** Catches render errors and shows a reload screen instead of a blank page. */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): State {
    return { hasError: true, message: error instanceof Error ? error.message : String(error) };
  }

  componentDidCatch(error: unknown) {
    // Keep one line in the console for support. No data leaves the device.
    console.error('Sayad app error:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="crash-screen" role="alert">
        <img src="/logo.png" alt="" width={64} height={64} />
        <h1>Something went wrong · Une erreur est survenue · حدث خطأ ما</h1>
        <p>The app hit an unexpected error. Reload to try again.</p>
        <p dir="rtl">حدث خطأ غير متوقع. أعد تحميل الصفحة للمحاولة مرة أخرى.</p>
        {this.state.message && <code>{this.state.message}</code>}
        <button type="button" className="ghost-btn accent" onClick={() => window.location.reload()}>
          Reload · Recharger · إعادة التحميل
        </button>
      </div>
    );
  }
}
