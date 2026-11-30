import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";

/**
 * Shown by a server-paginated list when `?page=` is past the last page. PostgREST answers an
 * out-of-range `.range()` with an error (no rows, no count), so callers check `page > 1` and an
 * empty result rather than the count. Offers the way back to page 1.
 */
export default function PageOutOfRange({ href, noun }: { href: string; noun: string }) {
  return (
    <Card className="ui-fade">
      <EmptyState
        title="Nothing on this page"
        description={`This page is past the end of the ${noun} list.`}
        actions={<Button label="Go to first page" variant="secondary" href={href} />}
      />
    </Card>
  );
}
