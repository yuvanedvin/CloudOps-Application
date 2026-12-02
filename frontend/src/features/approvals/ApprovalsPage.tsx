import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { listApplications } from '../../api/applications';
import { decideApproval, listApprovals } from '../../api/approvals';
import { getErrorMessage } from '../../api/client';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { LoadingBlock } from '../../components/ui/LoadingBlock';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatDate, shortSha } from '../../lib/format';

export function ApprovalsPage() {
  const queryClient = useQueryClient();
  const [comments, setComments] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const approvals = useQuery({
    queryKey: ['approvals', 'PENDING'],
    queryFn: () => listApprovals('PENDING'),
  });
  const applications = useQuery({ queryKey: ['applications'], queryFn: listApplications });

  const decisionMutation = useMutation({
    mutationFn: (input: { id: string; decision: 'approve' | 'reject'; comments?: string }) =>
      decideApproval(input.id, input.decision, input.comments),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
      void queryClient.invalidateQueries({ queryKey: ['deployments'] });
      setError(null);
    },
    onError: (caught) => setError(getErrorMessage(caught)),
  });

  const applicationNames = new Map(
    (applications.data ?? []).map((application) => [application.id, application.name]),
  );
  const pending = approvals.data ?? [];

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Release gate"
        title="Production approvals"
        description="Review pending production deployments. Approval is required before GitHub Actions may start the release."
      />

      {error && <ErrorBanner message={error} />}

      {approvals.isLoading ? (
        <LoadingBlock label="Loading approval queue..." />
      ) : approvals.isError ? (
        <ErrorBanner message={getErrorMessage(approvals.error)} />
      ) : pending.length === 0 ? (
        <EmptyState
          title="The queue is clear"
          description="There are no production deployment requests waiting for review."
        />
      ) : (
        <div className="approval-list">
          {pending.map((approval) => {
            const deployment = approval.deployment;
            return (
              <article className="card approval-card" key={approval.id}>
                <div className="approval-main">
                  <div className="approval-title">
                    <div>
                      <p className="eyebrow">Production request</p>
                      <h2>
                        {deployment
                          ? (applicationNames.get(deployment.application_id) ?? 'Application')
                          : 'Deployment'}
                      </h2>
                    </div>
                    <StatusBadge status={approval.status} />
                  </div>

                  <div className="approval-meta">
                    <div>
                      <span className="stat-label">Commit</span>
                      <code>{deployment ? shortSha(deployment.commit_sha) : '—'}</code>
                    </div>
                    <div>
                      <span className="stat-label">Requested</span>
                      <span>{formatDate(approval.requested_at)}</span>
                    </div>
                    <div>
                      <span className="stat-label">Deployment</span>
                      <span className="mono-small">{approval.deployment_id.slice(0, 8)}</span>
                    </div>
                  </div>

                  <label className="field">
                    <span>Review comment</span>
                    <textarea
                      rows={2}
                      value={comments[approval.id] ?? ''}
                      onChange={(event) =>
                        setComments((current) => ({
                          ...current,
                          [approval.id]: event.target.value,
                        }))
                      }
                      placeholder="Optional context for the decision"
                    />
                  </label>
                </div>

                <div className="approval-actions">
                  <button
                    className="btn btn-primary"
                    onClick={() =>
                      decisionMutation.mutate({
                        id: approval.id,
                        decision: 'approve',
                        comments: comments[approval.id],
                      })
                    }
                    disabled={decisionMutation.isPending}
                  >
                    Approve
                  </button>
                  <button
                    className="btn btn-danger"
                    onClick={() =>
                      decisionMutation.mutate({
                        id: approval.id,
                        decision: 'reject',
                        comments: comments[approval.id],
                      })
                    }
                    disabled={decisionMutation.isPending}
                  >
                    Reject
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
