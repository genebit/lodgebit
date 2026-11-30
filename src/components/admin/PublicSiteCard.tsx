"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { cn } from "@/lib/utils";

/** The public page renders at this desktop size, then scales down to the card's width. */
const FRAME_WIDTH = 1280;
const FRAME_HEIGHT = 800;

/**
 * Side nav footer card: a live, scaled-down preview of the public site with its address.
 * The whole card is one link that opens the site in a new tab; the preview is inert
 * (no pointer events, no focus, hidden from assistive tech) so it never steals a click.
 */
export function PublicSiteCard({ url }: { url: string }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const host = url.replace(/^https?:\/\//, "").replace(/\/$/, "");

  // Fit the 1280px-wide page into whatever width the side nav (or phone drawer) gives the card.
  // On short windows (<= 720px tall) the preview is hidden so it never covers the nav items; its
  // width is then 0, so the iframe is not mounted and the public page is not loaded at all.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      setScale(width / FRAME_WIDTH);
      // Hidden: the iframe unmounts, so show the skeleton again until a remounted one loads.
      if (width === 0) setIsLoaded(false);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open public site, ${host} (opens in new tab)`}
      className={cn(
        "group flex flex-col gap-2 rounded-lg border border-border bg-card p-2 transition-colors",
        "hover:bg-[var(--color-background-card-hover,var(--color-background-muted))]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]",
      )}
    >
      <div
        ref={viewportRef}
        className="relative aspect-[16/10] w-full overflow-hidden rounded-md border border-border bg-muted short:hidden"
      >
        {!isLoaded && (
          <div className="absolute inset-0">
            <Skeleton radius="none" />
          </div>
        )}
        {scale > 0 && (
          <iframe
            src={url}
            title="Public site preview"
            aria-hidden
            tabIndex={-1}
            inert
            loading="lazy"
            onLoad={() => setIsLoaded(true)}
            className={cn(
              "pointer-events-none absolute left-0 top-0 origin-top-left border-0",
              isLoaded ? "ui-fade" : "opacity-0",
            )}
            style={{ width: FRAME_WIDTH, height: FRAME_HEIGHT, transform: `scale(${scale})` }}
          />
        )}
      </div>
      <div className="flex min-w-0 items-center gap-2 px-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <Text weight="semibold" display="block" maxLines={1}>
            Public site
          </Text>
          <Text type="supporting" color="secondary" display="block" maxLines={1}>
            {host}
          </Text>
        </div>
        <ExternalLink
          aria-hidden
          className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-[var(--color-text-accent)]"
        />
      </div>
    </a>
  );
}
