"use client";

// Responsive contract: one tab strip at every width; on phones it scrolls horizontally
// (Astryx TabList keeps the selected tab in view). Each tab is a real link (?status=), so the
// server re-queries and the page's keyed <Suspense> shows a skeleton while it loads. A search
// (?q=) carries over to the other tabs.
import { usePathname, useSearchParams } from "next/navigation";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { BOOKING_STATUS_TABS, type BookingStatusFilter } from "@/lib/booking-status";
import { SEARCH_PARAM, listHref } from "@/lib/search";

export default function BookingStatusTabs({ value }: { value: BookingStatusFilter }) {
  const pathname = usePathname();
  const q = useSearchParams().get(SEARCH_PARAM) ?? undefined;
  return (
    <TabList value={value} onChange={() => {}} hasDivider>
      {BOOKING_STATUS_TABS.map((tab) => (
        <Tab
          key={tab.value}
          value={tab.value}
          label={tab.label}
          // Changing the filter always starts from page 1 and keeps the search.
          href={listHref(pathname, { status: tab.value === "all" ? undefined : tab.value, q })}
        />
      ))}
    </TabList>
  );
}
