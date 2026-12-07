import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

import { AppLayout } from '../../components/layout/AppLayout';
import { AuthProvider } from './AuthContext';
import { ProfilePage } from './ProfilePage';
import { ProtectedRoute } from './ProtectedRoute';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('loads the signed-in profile, saves its name, and updates the header', async () => {
  const user = { name: 'Original Name', email: 'dev@example.com', role: 'DEVELOPER' };
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(user)))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...user, name: 'New Name' })));
  vi.stubGlobal('localStorage', { getItem: () => 'test-token' });
  vi.stubGlobal('fetch', fetchMock);

  render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/profile']}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );

  const nameInput = await screen.findByLabelText('Display name');
  expect(nameInput).toHaveValue('Original Name');
  expect(screen.getByLabelText('Email')).toHaveAttribute('readonly');
  expect(screen.getByLabelText('Role')).toHaveAttribute('readonly');
  fireEvent.change(nameInput, { target: { value: '  New Name  ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Profile saved.');
  expect(screen.getByText('New Name')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    expect.stringContaining('/auth/me'),
    expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ name: 'New Name' }) }),
  );
});
