// Responsive contract: no layout of its own; it wraps each admin page (and its loading
// skeleton) in a block that fades in. Next.js re-mounts a template on every navigation, so
// moving between pages eases in instead of snapping, while the AdminShell frame (side nav,
// top bar, tab bar) stays put. Opacity only, so fixed children (the booking form's action
// bar) are unaffected.
export default function AdminTemplate({ children }: { children: React.ReactNode }) {
  return <div className="ui-fade">{children}</div>;
}
