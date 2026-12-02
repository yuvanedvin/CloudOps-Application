import { useQuery } from '@tanstack/react-query';

import { listAuditEvents } from '../../api/audit';
import { listUsers } from '../../api/users';
import { getErrorMessage } from '../../api/client';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { LoadingBlock } from '../../components/ui/LoadingBlock';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatDate } from '../../lib/format';

export function AuditPage() {
  const audit = useQuery({ queryKey: ['audit-events'], queryFn: listAuditEvents });
  const users = useQuery({ queryKey: ['users'], queryFn: listUsers });

  const userNames = new Map((users.data ?? []).map((user) => [user.id, user.name]));

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Accountability"
        title="Audit log"
        description="Append-only records of user and system actions across the workspace."
      />

      {audit.isLoading ? (
        <LoadingBlock label="Loading audit events..." />
      ) : audit.isError ? (
        <ErrorBanner message={getErrorMessage(audit.error)} />
      ) : (audit.data ?? []).length === 0 ? (
        <div className="card empty-inline">No audit events have been recorded yet.</div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {(audit.data ?? []).map((event) => (
                  <tr key={event.id}>
                    <td className="muted">{formatDate(event.occurred_at)}</td>
                    <td>
                      {event.user_id ? (userNames.get(event.user_id) ?? 'Unknown user') : 'System'}
                    </td>
                    <td>
                      <span className="audit-action">{event.action}</span>
                    </td>
                    <td>
                      <span>{event.entity_type}</span>
                      <span className="mono-small muted"> {event.entity_id.slice(0, 8)}</span>
                    </td>
                    <td>
                      {event.details ? (
                        <code className="details-code">{JSON.stringify(event.details)}</code>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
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
