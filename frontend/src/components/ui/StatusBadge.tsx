const STATUS_CLASS: Record<string, string> = {
  PENDING: 'badge-amber',
  RUNNING: 'badge-blue',
  SUCCEEDED: 'badge-green',
  FAILED: 'badge-red',
  CANCELLED: 'badge-slate',
  APPROVED: 'badge-green',
  REJECTED: 'badge-red',
  DEVELOPMENT: 'badge-slate',
  STAGING: 'badge-amber',
  PRODUCTION: 'badge-red',
};

export function StatusBadge({ status }: { status: string }) {
  const className = STATUS_CLASS[status] ?? 'badge-slate';
  return <span className={`badge ${className}`}>{status.replaceAll('_', ' ')}</span>;
}
