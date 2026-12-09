/** Decorative backdrop: a field of chevrons rising from the bottom and a warm
 *  glow beneath them. `page` (the auth screens) also draws a hairline along
 *  the top edge. `rail` is the same field, cropped to the bottom of a narrow
 *  column and masked so it dissolves upward into the sidebar ink.
 *  Pure CSS (see `.auth-glow*` in globals.css); animation is transform/opacity
 *  only and collapses to a static frame under prefers-reduced-motion. Renders
 *  behind the layout via `z-index: -1`, so the parent must establish a
 *  stacking context (`isolate`). */
export function AuthGlow({ variant = "page" }: { variant?: "page" | "rail" }) {
  return (
    <div aria-hidden className={variant === "rail" ? "auth-glow auth-glow--rail" : "auth-glow"}>
      {variant === "page" && <div className="auth-glow__top" />}
      <div className="auth-glow__field">
        <div className="auth-glow__pattern" />
        <div className="auth-glow__glow" />
      </div>
    </div>
  );
}
