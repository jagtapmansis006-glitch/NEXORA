const severityStyles = {
  critical: 'bg-danger/15 text-danger border-danger/25',
  high: 'bg-orange/15 text-orange border-orange/25',
  medium: 'bg-warning/15 text-warning border-warning/25',
  low: 'bg-info/15 text-info border-info/25',
  info: 'bg-surface-3 text-text-muted border-border',
};

const statusStyles = {
  investigating: 'bg-accent/10 text-accent border-accent/20',
  mitigated: 'bg-warning/10 text-warning border-warning/20',
  resolved: 'bg-accent/10 text-accent border-accent/20',
  open: 'bg-danger/10 text-danger border-danger/20',
  completed: 'bg-accent/10 text-accent border-accent/20',
  processing: 'bg-warning/10 text-warning border-warning/20',
  failed: 'bg-danger/10 text-danger border-danger/20',
  pending_approval: 'bg-warning/10 text-warning border-warning/20',
  approved: 'bg-accent/10 text-accent border-accent/20',
  rejected: 'bg-danger/10 text-danger border-danger/20',
};

export default function StatusBadge({ status, severity, size = 'sm' }) {
  let label = status || severity || 'Unknown';
  let style = statusStyles[status] || severityStyles[severity] || statusStyles.info;

  if (severity && !status) {
    label = severity.charAt(0).toUpperCase() + severity.slice(1);
    style = severityStyles[severity] || style;
  } else if (status) {
    label = status
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  const sizeClass = size === 'xs' ? 'text-[10px] px-1.5 py-0.5' : 'text-[10px] px-2 py-0.5';

  return (
    <span
      className={`inline-flex items-center rounded border font-medium capitalize ${sizeClass} ${style}`}
    >
      {label}
    </span>
  );
}
