import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

import { AuthContext } from './auth-context';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function submitRegistration() {
  vi.stubGlobal('localStorage', { getItem: () => null });
  render(
    <AuthContext.Provider
      value={{
        user: null,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
        updateProfile: vi.fn(),
      }}
    >
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'New Developer' } });
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'developer@example.com' },
  });
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'a long test passphrase' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
}

it('posts registration and sends the user to sign in with their email', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(
      new Response(JSON.stringify({ email: 'developer@example.com' }), { status: 201 }),
    );
  vi.stubGlobal('fetch', fetchMock);

  submitRegistration();

  expect(await screen.findByRole('status')).toHaveTextContent('Account created');
  expect(screen.getByLabelText('Email')).toHaveValue('developer@example.com');
  expect(screen.getByLabelText('Password')).toHaveValue('');
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringContaining('/auth/register'),
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        name: 'New Developer',
        email: 'developer@example.com',
        password: 'a long test passphrase',
      }),
    }),
  );
});

it('shows the backend message when registration is disabled', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ detail: 'Self-registration is disabled' }), { status: 403 }),
      ),
  );

  submitRegistration();

  expect(await screen.findByRole('alert')).toHaveTextContent('Self-registration is disabled');
});
