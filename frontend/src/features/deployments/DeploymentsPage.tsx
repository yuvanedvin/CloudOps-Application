import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { listApplications } from '../../api/applications';
import { getErrorMessage } from '../../api/client';
import { cancelDeployment, createDeployment, listDeployments } from '../../api/deployments';
import { listEnvironments } from '../../api/environments';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { LoadingBlock } from '../../components/ui/LoadingBlock';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../auth/useAuth';
import { formatDate, shortSha } from '../../lib/format';
import type { DeploymentStatus } from '../../types';

const STATUSES: DeploymentStatus[] = ['PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED'];

export function DeploymentsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const canManage = user?.role === 'ADMIN' || user?.role === 'DEVELOPER';

  const [filterApplication, setFilterApplication] = useState(
    searchParams.get('application_id') ?? '',
  );
  const [filterStatus, setFilterStatus] = useState<DeploymentStatus | ''>('');
  const [formApplication, setFormApplication] = useState(searchParams.get('application_id') ?? '');
  const [formEnvironment, setFormEnvironment] = useState(searchParams.get('environment_id') ?? '');
  const [commitSha, setCommitSha] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const applications = useQuery({ queryKey: ['applications'], queryFn: listApplications });
  const deployments = useQuery({
    queryKey: [
      'deployments',
      { application_id: filterApplication || undefined, status: filterStatus || undefined },
    ],
    queryFn: () =>
      listDeployments({
        application_id: filterApplication || undefined,
        status: filterStatus || undefined,
      }),
  });
  const formEnvironments = useQuery({
    queryKey: ['environments', formApplication],
    queryFn: () => listEnvironments(formApplication),
    enabled: Boolean(formApplication),
  });
  const environmentQueries = useQueries({
    queries: (applications.data ?? []).map((application) => ({
      queryKey: ['environments', application.id],
      queryFn: () => listEnvironments(application.id),
    })),
  });

  const createMutation = useMutation({
    mutationFn: createDeployment,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['deployments'] });
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
      setCommitSha('');
      setError(null);
      setNotice('Deployment record created. GitHub Actions can now report its status.');
    },
    onError: (caught) => setError(getErrorMessage(caught)),
  });

  const cancelMutation = useMutation({
    mutationFn: cancelDeployment,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['deployments'] });
      setError(null);
    },
    onError: (caught) => setError(getErrorMessage(caught)),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    createMutation.mutate({
      application_id: formApplication,
      environment_id: formEnvironment,
      commit_sha: commitSha,
    });
  }

  const applicationNames = new Map(
    (applications.data ?? []).map((application) => [application.id, application.name]),
  );
  const environmentNames = new Map<string, string>();
  for (const query of environmentQueries) {
    for (const environment of query.data ?? []) {
      environmentNames.set(environment.id, environment.name);
    }
  }
  for (const environment of formEnvironments.data ?? []) {
    environmentNames.set(environment.id, environment.name);
  }

  const selectedEnvironment = (formEnvironments.data ?? []).find(
    (environment) => environment.id === formEnvironment,
  );
  const deploymentList = deployments.data ?? [];

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Release history"
        title="Deployments"
        description="Create deployment records and follow their status from GitHub Actions events."
      />

      {error && <ErrorBanner message={error} />}
      {notice && <div className="alert alert-success">{notice}</div>}

      {canManage && (
        <form className="card form-card" onSubmit={handleSubmit}>
          <div className="card-heading">
            <div>
              <p className="eyebrow">New record</p>
              <h2>Request a deployment</h2>
            </div>
            <span className="muted small">Production requests enter the approval queue.</span>
          </div>

          <div className="form-grid form-grid-three">
            <label className="field">
              <span>Application</span>
              <select
                value={formApplication}
                onChange={(event) => {
                  setFormApplication(event.target.value);
                  setFormEnvironment('');
                }}
                required
              >
                <option value="">Select an application</option>
                {(applications.data ?? []).map((application) => (
                  <option key={application.id} value={application.id}>
                    {application.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Environment</span>
              <select
                value={formEnvironment}
                onChange={(event) => setFormEnvironment(event.target.value)}
                disabled={!formApplication || formEnvironments.isLoading}
                required
              >
                <option value="">Select an environment</option>
                {(formEnvironments.data ?? []).map((environment) => (
                  <option key={environment.id} value={environment.id}>
                    {environment.name} ({environment.type})
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Commit SHA</span>
              <input
                value={commitSha}
                onChange={(event) => setCommitSha(event.target.value.trim())}
                placeholder="abcdef1"
                minLength={7}
                maxLength={64}
                required
              />
            </label>
          </div>

          {selectedEnvironment?.type === 'PRODUCTION' && (
            <div className="alert alert-info">
              This is a production environment. The deployment stays pending until an authorized
              approver accepts it.
            </div>
          )}

          <div className="form-actions">
            <button
              className="btn btn-primary"
              type="submit"
              disabled={
                createMutation.isPending || !formApplication || !formEnvironment || !commitSha
              }
            >
              {createMutation.isPending ? 'Creating...' : 'Create deployment'}
            </button>
            {formApplication && (formEnvironments.data ?? []).length === 0 && (
              <span className="muted small">
                No environments yet.{' '}
                <Link className="text-link" to={`/applications/${formApplication}`}>
                  Add one first
                </Link>
                .
              </span>
            )}
          </div>
        </form>
      )}

      <section className="card">
        <div className="card-heading card-heading-wrap">
          <div>
            <p className="eyebrow">History</p>
            <h2>All deployments</h2>
          </div>
          <div className="filter-row">
            <label className="field field-inline">
              <span>Application</span>
              <select
                value={filterApplication}
                onChange={(event) => setFilterApplication(event.target.value)}
              >
                <option value="">All applications</option>
                {(applications.data ?? []).map((application) => (
                  <option key={application.id} value={application.id}>
                    {application.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field field-inline">
              <span>Status</span>
              <select
                value={filterStatus}
                onChange={(event) => setFilterStatus(event.target.value as DeploymentStatus | '')}
              >
                <option value="">All statuses</option>
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {deployments.isLoading ? (
          <LoadingBlock label="Loading deployments..." />
        ) : deployments.isError ? (
          <ErrorBanner message={getErrorMessage(deployments.error)} />
        ) : deploymentList.length === 0 ? (
          <EmptyState
            title="No deployments found"
            description="Create a deployment record or adjust the filters to see release history."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Application</th>
                  <th>Environment</th>
                  <th>Commit</th>
                  <th>Status</th>
                  <th>Created</th>
                  {canManage && <th aria-label="Actions" />}
                </tr>
              </thead>
              <tbody>
                {deploymentList.map((deployment) => (
                  <tr key={deployment.id}>
                    <td>
                      <Link
                        className="table-link"
                        to={`/applications/${deployment.application_id}`}
                      >
                        {applicationNames.get(deployment.application_id) ?? 'Unknown'}
                      </Link>
                    </td>
                    <td>{environmentNames.get(deployment.environment_id) ?? '—'}</td>
                    <td>
                      <code>{shortSha(deployment.commit_sha)}</code>
                    </td>
                    <td>
                      <StatusBadge status={deployment.status} />
                    </td>
                    <td className="muted">{formatDate(deployment.created_at)}</td>
                    {canManage && (
                      <td className="table-actions">
                        {(deployment.status === 'PENDING' || deployment.status === 'RUNNING') && (
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => cancelMutation.mutate(deployment.id)}
                            disabled={cancelMutation.isPending}
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
