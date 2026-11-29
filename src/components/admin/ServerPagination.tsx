"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Pagination } from "@astryxdesign/core/Pagination";
import { Text } from "@astryxdesign/core/Text";

interface ServerPaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  /** Noun for the summary line, e.g. "bookings". */
  noun: string;
}

/**
 * Pagination for server-paginated lists. Pages are real URLs (`?page=N`, other params kept),
 * so the server component re-queries one page; the page's keyed <Suspense> shows a skeleton
 * while it loads. Responsive: summary + compact controls on phones, numbered pages from sm.
 */
export default function ServerPagination({ page, pageSize, totalItems, noun }: ServerPaginationProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  if (totalItems === 0) return null;

  const hrefFor = (target: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (target <= 1) params.delete("page");
    else params.set("page", String(target));
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  };

  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, totalItems);

  return (
    <div className="flex flex-col items-center gap-3 pt-2 sm:flex-row sm:justify-between">
      <Text type="supporting" color="secondary" hasTabularNumbers>
        {first} to {last} of {totalItems} {noun}
      </Text>
      {totalPages > 1 && (
        <>
          <div className="sm:hidden">
            <Pagination
              variant="compact"
              page={page}
              totalPages={totalPages}
              pageSize={pageSize}
              getPageHref={hrefFor}
              as={Link}
              onChange={(next) => router.push(hrefFor(next))}
              label={`${noun} pages`}
            />
          </div>
          <div className="hidden sm:block">
            <Pagination
              page={page}
              totalPages={totalPages}
              pageSize={pageSize}
              getPageHref={hrefFor}
              as={Link}
              onChange={(next) => router.push(hrefFor(next))}
              label={`${noun} pages`}
            />
          </div>
        </>
      )}
    </div>
  );
}
