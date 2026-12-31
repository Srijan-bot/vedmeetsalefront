import { Component } from 'react';
import Button from '@/components/Button';
import { t } from '@/i18n/language';

/** Last resort: shows a message instead of a blank page when rendering fails. */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Uncaught error:', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page-width py-20 text-center">
        <h1 className="text-4xl font-semibold">{t('Something went wrong')}</h1>
        <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-stone-600">
          {t('Check your internet connection and load the page again.')}
        </p>
        <Button type="button" onClick={() => window.location.reload()} className="mt-6">{t('Load the page again')}</Button>
        <p className="mt-8 break-words text-sm text-stone-500">{String(this.state.error)}</p>
      </div>
    );
  }
}
