import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { ArrowLeft } from "lucide-react";

interface PageHeroProps {
  heading: string;
  leadingText?: string;
  /** Where "back" goes, shown top left above the heading, e.g. `{ href: "/admin/units", label: "Units" }`. */
  back?: { href: string; label: string };
  /** Primary page action(s), e.g. a "New booking" Button. Wraps under the title on phones. */
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Page header for every admin screen: an optional back link top left, the page's h1, one line
 * of context, and its primary action. Responsive: title and action share a row from `sm` up;
 * on phones the action wraps below the text so the title never truncates. The back link sits
 * on its own line above the heading at every width, its arrow aligned with the heading's edge.
 */
export default function PageHero({ heading, leadingText, back, actions, className }: PageHeroProps) {
  return (
    <header className={`flex flex-col gap-2 pb-2 ${className ?? ""}`}>
      {back && (
        <div className="-ml-3">
          <Button
            href={back.href}
            variant="ghost"
            size="sm"
            label={back.label}
            icon={<ArrowLeft className="h-4 w-4" />}
          />
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <Heading level={1} textWrap="balance" className="font-display text-[2rem] sm:text-[2.5rem]">
            {heading}
          </Heading>
          {leadingText && (
            <Text as="p" color="secondary" display="block" textWrap="pretty">
              {leadingText}
            </Text>
          )}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
