"use client";

// Responsive contract: an Astryx Dialog, 440px wide (full width less a margin on phones), at
// most 92dvh tall. Header: "Share performance" and the period. Body (scrolls whenever the
// window is too short): the story preview centred (9:16, at most 52dvh / 480px tall) and the
// "Include revenue" switch. Footer, always visible: Share and Download, full width and stacked
// on phones, side by side from sm.
// Opened from the share button in the dashboard toolbar. The story image (GET
// /api/share/performance, 1080x1920) is fetched while the dialog is open and whenever the
// period or the revenue switch changes, so Share can hand a ready file to the system share
// sheet inside the tap (iOS needs that): Facebook, Instagram, Messenger, Save Image. Where
// files cannot be shared (most desktops), Share downloads it. Loading: a Skeleton in the
// preview; failure: an error Banner with Try again.

import { useEffect, useState } from "react";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Banner } from "@astryxdesign/core/Banner";
import { useToast } from "@astryxdesign/core/Toast";
import { Download, Share2 } from "lucide-react";

interface SharePerformanceDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  period: "week" | "month" | "year" | "all";
  /** Period phrase for the subtitle, e.g. "This Month". */
  periodLabel: string;
}

type Loaded = { key: string; ok: true; blob: Blob; url: string } | { key: string; ok: false };

export default function SharePerformanceDialog({ isOpen, onOpenChange, period, periodLabel }: SharePerformanceDialogProps) {
  const showToast = useToast();
  const [withRevenue, setWithRevenue] = useState(false);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [retry, setRetry] = useState(0);

  const key = `period=${period}&revenue=${withRevenue ? 1 : 0}`;
  const current = loaded?.key === key ? loaded : null;

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    let url: string | null = null;
    fetch(`/api/share/performance?${key}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        url = URL.createObjectURL(blob);
        setLoaded({ key, ok: true, blob, url });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ key, ok: false });
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [isOpen, key, retry]);

  const fileName = `lodgebit-${period}.png`;

  function download() {
    if (!current?.ok) return;
    const a = document.createElement("a");
    a.href = current.url;
    a.download = fileName;
    a.click();
  }

  async function share() {
    if (!current?.ok) return;
    const file = new File([current.blob], fileName, { type: "image/png" });
    if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Lodgebit performance" });
      } catch (err) {
        // Closing the share sheet is not an error.
        if ((err as DOMException)?.name !== "AbortError") showToast({ body: "Could not open sharing", type: "error" });
      }
      return;
    }
    download();
    showToast({ body: "Image downloaded. Post it from your photos or files." });
  }

  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width="min(440px, calc(100vw - 32px))" maxHeight="92dvh" padding={0}>
      {/* A column capped at the dialog's height: header, a body that scrolls when the window is
          short (the preview and the switch), and the actions pinned at the bottom. */}
      <div className="flex max-h-[92dvh] flex-col">
      {/* The dialog has no padding (so the body can scroll edge to edge); the header gets it here. */}
      <div className="shrink-0 px-4 pt-4 sm:px-5 sm:pt-5">
        <DialogHeader title="Share performance" subtitle={periodLabel} onOpenChange={onOpenChange} hasDivider={false} />
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
        <div className="flex justify-center">
          <div className="relative aspect-[9/16] h-[min(52dvh,480px)] overflow-hidden rounded-xl border border-border bg-muted">
            {!current ? (
              <div className="absolute inset-0" role="status" aria-busy="true" aria-label="Loading preview">
                <Skeleton radius="none" />
              </div>
            ) : current.ok ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={current.url}
                src={current.url}
                alt={`Story image of ${periodLabel.toLowerCase()}${withRevenue ? ", with revenue" : ""}`}
                className="ui-fade h-full w-full object-cover"
              />
            ) : null}
          </div>
        </div>

        {current && !current.ok && (
          <Banner
            status="error"
            title="Could not make the image"
            description="Check your connection, then try again."
            endContent={<Button label="Try again" variant="secondary" size="sm" onClick={() => setRetry((n) => n + 1)} />}
          />
        )}

        <Switch
          label="Include revenue"
          description="Off by default: the image is meant to be posted publicly."
          value={withRevenue}
          onChange={(checked) => setWithRevenue(checked)}
        />
      </div>
        <div className="flex shrink-0 flex-col gap-2 border-t border-border p-4 sm:flex-row sm:p-5">
          <Button
            variant="primary"
            label="Share"
            icon={<Share2 className="h-4 w-4" />}
            onClick={share}
            isDisabled={!current?.ok}
            className="w-full sm:flex-1"
          />
          <Button
            variant="secondary"
            label="Download"
            icon={<Download className="h-4 w-4" />}
            onClick={download}
            isDisabled={!current?.ok}
            className="w-full sm:flex-1"
          />
        </div>
      </div>
    </Dialog>
  );
}
