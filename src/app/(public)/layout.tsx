import LenisProvider from "@/components/LenisProvider";
import { PublicLightTheme } from "@/components/PublicLightTheme";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <LenisProvider>
      <PublicLightTheme>
        <div className="theme-light pub-site">{children}</div>
      </PublicLightTheme>
    </LenisProvider>
  );
}
