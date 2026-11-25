import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InstallPrompt } from './InstallPrompt';

const fireInstallPrompt = (outcome: 'accepted' | 'dismissed') => {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: vi.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome }),
  });
  act(() => {
    window.dispatchEvent(event);
  });
  return event;
};

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('InstallPrompt', () => {
  it('stays hidden until the browser offers installation', () => {
    const { container } = render(<InstallPrompt />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the native install dialog on "Yükle"', async () => {
    render(<InstallPrompt />);
    const event = fireInstallPrompt('accepted');

    expect(event.defaultPrevented).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Yükle' }));

    expect(event.prompt).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('remembers a dismissal', async () => {
    const { unmount } = render(<InstallPrompt />);
    fireInstallPrompt('accepted');

    await userEvent.click(screen.getByRole('button', { name: 'Şimdi değil' }));
    expect(localStorage.getItem('install_prompt_dismissed_v1')).toBe('true');
    unmount();

    render(<InstallPrompt />);
    fireInstallPrompt('accepted');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('stays hidden when already running as an installed app', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }));
    render(<InstallPrompt />);
    fireInstallPrompt('accepted');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
