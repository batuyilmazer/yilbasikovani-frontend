import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ErrorBoundary, isChunkLoadError } from './ErrorBoundary';

function Boom({ error }: { error: Error }): never {
  throw error;
}

describe('ErrorBoundary', () => {
  it('shows a way out instead of a blank page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Boom error={new Error('render failed')} />
      </ErrorBoundary>
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Bir şeyler ters gitti');
    expect(screen.getByRole('button', { name: 'Sayfayı yenile' })).toBeInTheDocument();
  });

  it('renders the given fallback', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = render(
      <ErrorBoundary fallback={null}>
        <Boom error={new Error('optional part failed')} />
      </ErrorBoundary>
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('clears the error when the reset key changes', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(
      <ErrorBoundary resetKey="/a">
        <Boom error={new Error('x')} />
      </ErrorBoundary>
    );
    rerender(
      <ErrorBoundary resetKey="/b">
        <p>next page</p>
      </ErrorBoundary>
    );
    expect(screen.getByText('next page')).toBeInTheDocument();
  });

  it('recognizes failed chunk loads', () => {
    expect(
      isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: /assets/Chat.js'))
    ).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false);
  });
});
