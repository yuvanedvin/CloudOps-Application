import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';

import { createApplication, listApplications } from '../../api/applications';
import { getErrorMessage } from '../../api/client';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { LoadingBlock } from '../../components/ui/LoadingBlock';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../auth/useAuth';
import { formatDate } from '../../lib/format';

export function ApplicationsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canManage = user?.role === 'ADMIN' || user?.role === 'DEVELOPER';
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  const applications = useQuery({ queryKey: ['applications'], queryFn: listApplications });
  const createMutation = useMutation({
    mutationFn: createApplication,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['applications'] });
      setName('');
      setDescription('');
      setRepoUrl('');
      setShowForm(false);
      setError(null);
    },
    onError: (caught) => setError(getErrorMessage(caught)),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createMutation.mutate({
      name,
      description: description || undefined,
      repo_url: repoUrl || undefined,
    });
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Registry"
        title="Applications"
        description="Every application CloudOps tracks, with the repository behind it."
        actions={
          canManage ? (
            <button className="btn btn-primary" onClick={() => setShowForm((value) => !value)}>
              {showForm ? 'Close form' : 'Register application'}
            </button>
          ) : undefined
        }
      />

      {error && <ErrorBanner message={error} />}

      {showForm && canManage && (
        <form className="card form-card" onSubmit={handleSubmit}>
          <div className="card-heading">
            <div>
              <p className="eyebrow">New application</p>
              <h2>Register a repository</h2>
            </div>
          </div>
          <div className="form-grid">
            <label className="field">
              <span>Name</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="payments-api"
                maxLength={100}
                required
              />
            </label>
            <label className="field">
              <span>Repository URL</span>
              <input
                value={repoUrl}
                onChange={(event) => setRepoUrl(event.target.value)}
                placeholder="https://github.com/org/repo"
                maxLength={255}
              />
            </label>
            <label className="field field-wide">
              <span>Description</span>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What does this application do?"
                rows={3}
                maxLength={2000}
              />
            </label>
          </div>
          <div className="form-actions">
            <button className="btn btn-primary" type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Registering...' : 'Register application'}
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {applications.isLoading ? (
        <LoadingBlock label="Loading applications..." />
      ) : applications.isError ? (
        <ErrorBanner message={getErrorMessage(applications.error)} />
      ) : (applications.data ?? []).length === 0 ? (
        <EmptyState
          title="No applications yet"
          description="Register the first application to start tracking environments and deployments."
          action={
            canManage ? (
              <button className="btn btn-primary" onClick={() => setShowForm(true)}>
                Register application
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Application</th>
                  <th>Repository</th>
                  <th>Description</th>
                  <th>Registered</th>
                </tr>
              </thead>
              <tbody>
                {(applications.data ?? []).map((application) => (
                  <tr key={application.id}>
                    <td>
                      <Link className="table-link" to={`/applications/${application.id}`}>
                        {application.name}
                      </Link>
                    </td>
                    <td>
                      {application.repo_url ? (
                        <a
                          className="text-link"
                          href={application.repo_url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {application.repo_url.replace('https://github.com/', '')}
                        </a>
                      ) : (
                        <span className="muted">Not set</span>
                      )}
                    </td>
                    <td className="muted">{application.description ?? '—'}</td>
                    <td className="muted">{formatDate(application.created_at)}</td>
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
