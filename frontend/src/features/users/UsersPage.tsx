import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { getErrorMessage } from '../../api/client';
import { createUser, listUsers } from '../../api/users';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { LoadingBlock } from '../../components/ui/LoadingBlock';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatDate, roleLabel } from '../../lib/format';
import type { Role } from '../../types';

const ROLES: Role[] = ['ADMIN', 'DEVELOPER', 'APPROVER'];

export function UsersPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('DEVELOPER');
  const [error, setError] = useState<string | null>(null);

  const users = useQuery({ queryKey: ['users'], queryFn: listUsers });
  const createMutation = useMutation({
    mutationFn: createUser,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      setName('');
      setEmail('');
      setPassword('');
      setRole('DEVELOPER');
      setShowForm(false);
      setError(null);
    },
    onError: (caught) => setError(getErrorMessage(caught)),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createMutation.mutate({ name, email, password, role });
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Access control"
        title="Users"
        description="Manage workspace accounts and their roles."
        actions={
          <button className="btn btn-primary" onClick={() => setShowForm((value) => !value)}>
            {showForm ? 'Close form' : 'Add user'}
          </button>
        }
      />

      {error && <ErrorBanner message={error} />}

      {showForm && (
        <form className="card form-card" onSubmit={handleSubmit}>
          <div className="card-heading">
            <div>
              <p className="eyebrow">New account</p>
              <h2>Add a workspace user</h2>
            </div>
          </div>
          <div className="form-grid">
            <label className="field">
              <span>Name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} required />
            </label>
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Temporary password</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                required
              />
            </label>
            <label className="field">
              <span>Role</span>
              <select value={role} onChange={(event) => setRole(event.target.value as Role)}>
                {ROLES.map((item) => (
                  <option key={item} value={item}>
                    {roleLabel(item)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="form-actions">
            <button className="btn btn-primary" type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Creating...' : 'Create user'}
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {users.isLoading ? (
        <LoadingBlock label="Loading users..." />
      ) : users.isError ? (
        <ErrorBanner message={getErrorMessage(users.error)} />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {(users.data ?? []).map((user) => (
                  <tr key={user.id}>
                    <td>{user.name}</td>
                    <td className="muted">{user.email}</td>
                    <td>
                      <span className="badge badge-blue">{roleLabel(user.role)}</span>
                    </td>
                    <td>{user.is_active ? 'Active' : 'Inactive'}</td>
                    <td className="muted">{formatDate(user.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
