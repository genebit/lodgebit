"use client";

import Link from "next/link";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Theme } from "@astryxdesign/core/theme";
import { LinkProvider } from "@astryxdesign/core/Link";
import { LayerProvider } from "@astryxdesign/core/Layer";
import { themes, defaultThemeSlug } from "@/astryx-themes";
import { ThemeContextProvider, useTheme } from "@/lib/theme";
import RippleEffect from "@/components/RippleEffect";

/** Feeds the app's light/dark choice (src/lib/theme.tsx) into the Astryx root Theme. */
function AstryxTheme({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <Theme theme={themes[defaultThemeSlug]} mode={theme}>
      <LinkProvider component={Link}>
        <LayerProvider>{children}</LayerProvider>
      </LinkProvider>
    </Theme>
  );
}

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 60 * 1000, retry: 1 },
        },
      })
  );

  return (
    <ThemeContextProvider>
      <AstryxTheme>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        <RippleEffect />
      </AstryxTheme>
    </ThemeContextProvider>
  );
}
