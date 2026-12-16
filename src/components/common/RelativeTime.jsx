import { useNow } from '../../hooks/useNow';
import { formatRelative } from '../../utils/time';


export default function RelativeTime({ utc, prefix = '', suffix = '', intervalMs = 1000, className }) {
  const now = useNow(intervalMs);
  if (typeof utc !== 'number') return null;
  return (
    <time dateTime={new Date(utc).toISOString()} className={className}>
      {prefix}
      {formatRelative(utc, now)}
      {suffix}
    </time>
  );
}
