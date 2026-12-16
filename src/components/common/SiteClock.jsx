import { useNow } from '../../hooks/useNow';
import { formatDate, formatHour, formatUtcOffset } from '../../utils/time';


export default function SiteClock({ timeZone }) {
  const now = useNow(10_000);
  return (
    <span>
      Today, {formatDate(now, timeZone)} · {formatHour(now, timeZone)} {formatUtcOffset(now, timeZone)}
    </span>
  );
}
