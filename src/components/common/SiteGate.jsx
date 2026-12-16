import { useSites } from '../../hooks/useSites';
import Card from './Card';
import Skeleton from './Skeleton';
import StatePanel from './StatePanel';

/** Renders children(site) only once GET /api/sites has produced a selected site. */
export default function SiteGate({ children }) {
  const { selectedSite, sites, isLoading, error, retry } = useSites();

  if (isLoading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[156px] rounded-card" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-card" />
      </div>
    );
  }
  if (error) {
    return (
      <Card>
        <StatePanel variant="error" title="Couldn’t load your sites" message={error.message} onRetry={retry} />
      </Card>
    );
  }
  if (!sites.length || !selectedSite) {
    return (
      <Card>
        <StatePanel title="No sites available" message="Your account doesn’t have access to any sites yet. Contact your administrator." />
      </Card>
    );
  }
  return children(selectedSite);
}
