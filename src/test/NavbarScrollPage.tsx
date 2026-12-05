import { Navbar, type NavbarProps } from "../components/organisms/Navbar/Navbar";
import { countLogOut } from "./navbar-scroll";

/* A sticky Navbar over a page long enough to scroll, signed in, for the
   checks in Navbar.scroll.checks and Navbar.touch.checks. Test-only. */

const LOGO = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";

/** `css` is a stylesheet's text, drawn in a <style> beside the bar. */
export function NavbarScrollPage({ items, userItems, css }: { items: NavbarProps["items"]; userItems: NavbarProps["userMenuItems"]; css?: string }) {
  return (
    <div style={{ minHeight: 3000 }}>
      {css && <style>{css}</style>}
      <Navbar
        logoSrc={LOGO}
        brandName="Tidewater"
        position="sticky"
        items={items}
        user={{ initials: "MS" }}
        userMenuItems={userItems}
        onThemeToggle={() => {}}
        onLogout={countLogOut}
      />
      <p style={{ padding: 16 }}>The page under the bar.</p>
    </div>
  );
}
