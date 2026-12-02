import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';

import { listApplications } from '../../api/applications';
import { listApprovals } from '../../api/approvals';
import { getErrorMessage } from '../../api/client';
import { listDeployments } from '../../api/deployments';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { LoadingBlock } from '../../components/ui/LoadingBlock';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../auth/useAuth';
import { formatDate, shortSha } from '../../lib/format';

export function DashboardPage() {
  const { user } = useAuth();
  const canApprove = user?.role === 'ADMIN' || user?.role === 'APPROVER';

  const applications = useQuery({ queryKey: ['applications'], queryFn: listApplications });
  const deployments = useQuery({
    queryKey: ['deployments', {}],
    queryFn: () => listDeployments(),
  });
  const approvals = useQuery({
    queryKey: ['approvals', 'PENDING'],
    queryFn: () => listApprovals('PENDING'),
    enabled: canApprove,
  });

  if (applications.isLoading || deployments.isLoading) {
    return <LoadingBlock label="Loading dashboard..." />;
  }

  if (applications.isError || deployments.isError) {
    return <ErrorBanner message={getErrorMessage(applications.error ?? deployments.error)} />;
  }

  const deploymentList = deployments.data ?? [];
  const applicationList = applications.data ?? [];
  const successful = deploymentList.filter((item) => item.status === 'SUCCEEDED').length;
  const successRate = deploymentList.length
    ? Math.round((successful / deploymentList.length) * 100)
    : 0;
  const recent = deploymentList.slice(0, 6);
  const applicationNames = new Map(applicationList.map((app) => [app.id, app.name]));

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Overview"
        title={`Good to see you, ${user?.name.split(' ')[0] ?? 'there'}.`}
        description="A live view of your applications, releases, and approval queue."
        actions={
          <Link className="btn btn-primary" to="/deployments">
            New deployment
          </Link>
        }
      />

      <section className="stat-grid">
        <article className="card stat-card">
          <span className="stat-label">Applications</span>
          <strong className="stat-value">{applicationList.length}</strong>
          <span className="stat-note">Registered in the workspace</span>
        </article>
        <article className="card stat-card">
          <span className="stat-label">Deployments</span>
          <strong className="stat-value">{deploymentList.length}</strong>
          <span className="stat-note">All environments</span>
        </article>
        <article className="card stat-card">
          <span className="stat-label">Success rate</span>
          <strong className="stat-value">{successRate}%</strong>
          <span className="stat-note">{successful} successful releases</span>
        </article>
        <article className="card stat-card stat-card-accent">
          <span className="stat-label">Awaiting approval</span>
          <strong className="stat-value">{canApprove ? (approvals.data?.length ?? 0) : '—'}</strong>
          <span className="stat-note">
            {canApprove ? 'Production releases in the queue' : 'Approver workspace'}
          </span>
        </article>
      </section>

      <section className="split-grid">
        <article className="card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Recent activity</p>
              <h2>Latest deployments</h2>
            </div>
            <Link className="text-link" to="/deployments">
              View all
            </Link>
          </div>

          {recent.length === 0 ? (
            <div className="empty-inline">
              No deployments yet. Register an application, add an environment, and create the first
              release.
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Application</th>
                    <th>Commit</th>
                    <th>Status</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((deployment) => (
                    <tr key={deployment.id}>
                      <td>
                        <Link
                          className="table-link"
                          to={`/applications/${deployment.application_id}`}
                        >
                          {applicationNames.get(deployment.application_id) ?? 'Unknown application'}
                        </Link>
                      </td>
                      <td>
                        <code>{shortSha(deployment.commit_sha)}</code>
                      </td>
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

        <article className="card quick-card">
          <p className="eyebrow">Quick start</p>
          <h2>Keep releases moving</h2>
          <ol className="quick-list">
            <li>
              <span>01</span>
              <div>
                <strong>Register an application</strong>
                <p>Connect the repository that GitHub Actions builds.</p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <strong>Configure environments</strong>
                <p>Keep development, staging, and production distinct.</p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <strong>Request a production release</strong>
                <p>An approver reviews before GitHub Actions deploys.</p>
              </div>
            </li>
          </ol>
          <Link className="btn btn-secondary btn-block" to="/applications">
            Go to applications
          </Link>
        </article>
      </section>
    </div>
  );
}
