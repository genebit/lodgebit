// Responsive contract: a centered EmptyState in a Card, same at every width. Shown by a
// searchable admin list when `?q=` matches nothing; "Clear search" goes back to the list.
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { SearchX } from "lucide-react";

export default function NoSearchResults({
  query,
  noun,
  clearHref,
}: {
  query: string;
  /** Plural, e.g. "bookings". */
  noun: string;
  clearHref: string;
}) {
  return (
    <Card className="ui-fade">
      <EmptyState
        icon={<SearchX className="h-8 w-8" />}
        title={`No ${noun} match "${query}"`}
        description="Check the spelling, or search by fewer words."
        actions={<Button label="Clear search" variant="secondary" href={clearHref} />}
      />
    </Card>
  );
}
