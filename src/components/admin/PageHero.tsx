import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";

interface PageHeroProps {
  heading: string;
  leadingText?: string;
  /** Primary page action(s), e.g. a "New booking" Button. Wraps under the title on phones. */
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Page header for every admin screen: the page's h1, one line of context, and its
 * primary action. Responsive: title and action share a row from `sm` up; on phones the
 * action wraps below the text so the title never truncates.
 */
export default function PageHero({ heading, leadingText, actions, className }: PageHeroProps) {
  return (
    <header
      className={`flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-2 ${className ?? ""}`}
    >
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
    </header>
  );
}
