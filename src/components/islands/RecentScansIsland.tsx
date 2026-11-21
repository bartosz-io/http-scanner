import { ScanGroups } from '@/components/ScanGroups';
import { Button } from '@/components/ui/button';
export const RecentScansIsland = () => (
  <section aria-labelledby="recent-scans-heading" className="py-12">
    <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <h2 id="recent-scans-heading" className="text-2xl font-semibold tracking-tight">Recently scanned projects</h2>
      <Button asChild size="sm"><a href="/reports">See all reports</a></Button>
    </div>
    <ScanGroups />
  </section>
);
