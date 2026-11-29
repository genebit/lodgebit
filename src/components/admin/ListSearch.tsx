"use client";

// Responsive contract: one search field, full width on phones and at most 384px from sm. It
// sits under the PageHero of each searchable admin list.
// Behaviour: typing updates `?q=` (debounced) with router.replace, which drops `?page=` so
// results start on page 1 and keeps every other param (such as the bookings `?status=`). The
// page's <Suspense> is keyed by the query, so the results show a skeleton while the server
// searches. When `?q=` changes from outside (a "Clear search" link, back/forward), the field
// follows it.

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { TextInput } from "@astryxdesign/core/TextInput";
import { SEARCH_PARAM } from "@/lib/search";

const DEBOUNCE_MS = 300;

interface ListSearchProps {
  /** Accessible label, e.g. "Search bookings". */
  label: string;
  placeholder: string;
}

export default function ListSearch({ label, placeholder }: ListSearchProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get(SEARCH_PARAM) ?? "";

  const [value, setValue] = useState(urlQuery);
  // The last query this field put in the URL, and the URL query last seen while rendering.
  const [pushed, setPushed] = useState(urlQuery);
  const [seen, setSeen] = useState(urlQuery);

  // The URL changed. If this field did not cause it, show the new query (adjusted during
  // render, not in an effect). Our own pushes are skipped so typing is never overwritten.
  if (urlQuery !== seen) {
    setSeen(urlQuery);
    if (urlQuery !== pushed) {
      setValue(urlQuery);
      setPushed(urlQuery);
    }
  }

  useEffect(() => {
    const next = value.trim();
    if (next === urlQuery.trim()) return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (next) params.set(SEARCH_PARAM, next);
      else params.delete(SEARCH_PARAM);
      params.delete("page");
      const qs = params.toString();
      setPushed(next);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value, urlQuery, pathname, router, searchParams]);

  return (
    <div role="search" className="w-full sm:max-w-sm">
      <TextInput
        type="search"
        label={label}
        isLabelHidden
        placeholder={placeholder}
        startIcon="search"
        hasClear
        width="100%"
        autoComplete="off"
        value={value}
        onChange={(v) => setValue(v)}
      />
    </div>
  );
}
