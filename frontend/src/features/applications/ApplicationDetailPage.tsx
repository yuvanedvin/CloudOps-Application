import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';

import { getApplication } from '../../api/applications';
import { getErrorMessage } from '../../api/client';
import { listDeployments } from '../../api/deployments';
import { createEnvironment, listEnvironments } from '../../api/environments';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { LoadingBlock } from '../../components/ui/LoadingBlock';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../auth/useAuth';
import { formatDate, shortSha } from '../../lib/format';
import type { EnvironmentType } from '../../types';

const ENVIRONMENT_TYPES: EnvironmentType[] = ['DEVELOPMENT', 'STAGING', 'PRODUCTION'];

export function ApplicationDetailPage() {
  const { applicationId } = useParams<{ applicationId: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canManage = user?.role === 'ADMIN' || user?.role === 'DEVELOPER';
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<EnvironmentType>('DEVELOPMENT');
  const [error, setError] = useState<string | null>(null);

  const application = useQuery({
    queryKey: ['application', applicationId],
    queryFn: () => getApplication(applicationId as string),
    enabled: Boolean(applicationId),
  });
  const environments = useQuery({
    queryKey: ['environments', applicationId],
    queryFn: () => listEnvironments(applicationId as string),
    enabled: Boolean(applicationId),
  });
  const deployments = useQuery({
    queryKey: ['deployments', { application_id: applicationId }],
    queryFn: () => listDeployments({ application_id: applicationId }),
    enabled: Boolean(applicationId),
  });

  const createEnvironmentMutation = useMutation({
    mutationFn: (input: { name: string; type: EnvironmentType }) =>
      createEnvironment(applicationId as string, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['environments', applicationId] });
      setName('');
      setType('DEVELOPMENT');
      setShowForm(false);
      setError(null);
    },
    onError: (caught) => setError(getErrorMessage(caught)),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createEnvironmentMutation.mutate({ name, type });
  }

  if (!applicationId) {
    return <ErrorBanner message="Application not found" />;
  }

  if (application.isLoading) {
    return <LoadingBlock label="Loading application..." />;
  }

  if (application.isError || !application.data) {
    return (
      <div className="page-stack">
        <Link className="text-link" to="/applications">
          Back to applications
        </Link>
        <ErrorBanner message={getErrorMessage(application.error ?? 'Application not found')} />
      </div>
    );
  }

  const app = application.data;
  const environmentList = environments.data ?? [];
  const environmentNames = new Map(environmentList.map((env) => [env.id, env.name]));
  const deploymentList = deployments.data ?? [];

  return (
    <div className="page-stack">
      <Link className="text-link" to="/applications">
        Back to applications
      </Link>

      <PageHeader
        eyebrow="Application"
        title={app.name}
        description={app.description ?? 'No description yet.'}
        actions={
          <div className="button-row">
            <Link className="btn btn-secondary" to={`/deployments?application_id=${app.id}`}>
              Create deployment
            </Link>
            {canManage && (
              <button className="btn btn-primary" onClick={() => setShowForm((value) => !value)}>
                {showForm ? 'Close form' : 'Add environment'}
              </button>
            )}
          </div>
        }
      />

      <section className="detail-grid">
        <article className="card detail-card">
          <span className="stat-label">Repository</span>
          {app.repo_url ? (
            <a className="text-link" href={app.repo_url} target="_blank" rel="noreferrer">
              {app.repo_url}
            </a>
          ) : (
            <span className="muted">Not configured</span>
          )}
        </article>
        <article className="card detail-card">
          <span className="stat-label">Environments</span>
          <strong>{environmentList.length}</strong>
        </article>
        <article className="card detail-card">
          <span className="stat-label">Deployments</span>
          <strong>{deploymentList.length}</strong>
        </article>
        <article className="card detail-card">
          <span className="stat-label">Registered</span>
          <strong>{formatDate(app.created_at)}</strong>
        </article>
      </section>

      {error && <ErrorBanner message={error} />}

      {showForm && canManage && (
        <form className="card form-card" onSubmit={handleSubmit}>
          <div className="card-heading">
            <div>
              <p className="eyebrow">New environment</p>
              <h2>Add an environment</h2>
            </div>
          </div>
          <div className="form-grid">
            <label className="field">
              <span>Name</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="production"
                maxLength={50}
                required
              />
            </label>
            <label className="field">
              <span>Type</span>
              <select
                value={type}
                onChange={(event) => setType(event.target.value as EnvironmentType)}
              >
                {ENVIRONMENT_TYPES.map((environmentType) => (
                  <option key={environmentType} value={environmentType}>
                    {environmentType}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="form-actions">
            <button
              className="btn btn-primary"
              type="submit"
              disabled={createEnvironmentMutation.isPending}
            >
              {createEnvironmentMutation.isPending ? 'Adding...' : 'Add environment'}
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <section className="split-grid">
        <article className="card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Configuration</p>
              <h2>Environments</h2>
            </div>
          </div>

          {environments.isLoading ? (
            <LoadingBlock label="Loading environments..." />
          ) : environmentList.length === 0 ? (
            <div className="empty-inline">No environments configured yet.</div>
          ) : (
            <div className="environment-grid">
              {environmentList.map((environment) => (
                <div className="environment-card" key={environment.id}>
                  <div className="environment-heading">
                    <strong>{environment.name}</strong>
                    <StatusBadge status={environment.type} />
                  </div>
                  <p className="muted">
                    {environment.config
                      ? `${Object.keys(environment.config).length} config keys`
                      : 'No configuration values'}
                  </p>
                  <Link
                    className="text-link"
                    to={`/deployments?application_id=${app.id}&environment_id=${environment.id}`}
                  >
                    View deployments
                  </Link>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">History</p>
              <h2>Recent deployments</h2>
            </div>
          </div>

          {deployments.isLoading ? (
            <LoadingBlock label="Loading deployments..." />
          ) : deploymentList.length === 0 ? (
            <div className="empty-inline">No deployments recorded for this application.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Commit</th>
                    <th>Environment</th>
                    <th>Status</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {deploymentList.slice(0, 8).map((deployment) => (
                    <tr key={deployment.id}>
                      <td>
                        <code>{shortSha(deployment.commit_sha)}</code>
                      </td>
                      <td>{environmentNames.get(deployment.environment_id) ?? '—'}</td>
                      <td>
                        <StatusBadge status={deployment.status} />
                      </td>
                      <td className="muted">{formatDate(deployment.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </section>

      {environmentList.length === 0 && canManage && (
        <EmptyState
          title="Add the first environment"
          description="Create development, staging, and production targets so deployments have a destination."
          action={
            <button className="btn btn-primary" onClick={() => setShowForm(true)}>
              Add environment
            </button>
          }
        />
      )}
    </div>
  );
}
