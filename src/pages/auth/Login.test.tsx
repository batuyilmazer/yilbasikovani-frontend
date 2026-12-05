import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Login from './Login';

const login = vi.fn();
vi.mock('../../contexts/useAuth', () => ({ useAuth: () => ({ login }) }));

function renderLogin(state?: unknown) {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/auth/login', state }]}>
      <Routes>
        <Route path="/auth/login" element={<Login />} />
        <Route path="/chat" element={<p>chat page</p>} />
        <Route path="/home" element={<p>home page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

async function signIn(email: string) {
  await userEvent.type(screen.getByLabelText("İTÜ Mail'in"), email);
  await userEvent.type(screen.getByLabelText('Şifren'), 'secret123');
  await userEvent.click(screen.getByRole('button', { name: 'Giriş Yap' }));
}

beforeEach(() => {
  login.mockReset().mockResolvedValue(undefined);
});

describe('Login', () => {
  it('goes back to the protected page the visitor came from', async () => {
    renderLogin({ from: { pathname: '/chat', search: '' } });
    await signIn('ad@itu.edu.tr');
    expect(await screen.findByText('chat page')).toBeInTheDocument();
  });

  it('goes home without a return page', async () => {
    renderLogin();
    await signIn('ad@itu.edu.tr');
    expect(await screen.findByText('home page')).toBeInTheDocument();
  });

  it('accepts an İTÜ address in capitals', async () => {
    renderLogin();
    await signIn('Ad@ITU.EDU.TR');
    expect(login).toHaveBeenCalledTimes(1);
  });

  it('refuses other domains before calling the server', async () => {
    renderLogin();
    await signIn('ad@gmail.com');
    expect(login).not.toHaveBeenCalled();
    expect(screen.getByText('E-posta adresi @itu.edu.tr ile bitmelidir.')).toBeInTheDocument();
  });

  it('ignores a return path that leaves the app', async () => {
    renderLogin({ from: { pathname: '//evil.example/x' } });
    await signIn('ad@itu.edu.tr');
    expect(await screen.findByText('home page')).toBeInTheDocument();
  });
});
