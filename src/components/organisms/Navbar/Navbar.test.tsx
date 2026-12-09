import { cleanup, render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { act, type ReactElement } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import userEvent from "@testing-library/user-event";
import { Navbar, type NavbarProps, type NavbarSlotPlacement } from "./Navbar";

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;

// mock data
const defaultProps: NavbarProps = {
  brandName: "Tidewater",
  logoSrc: "/logo.png",
  items: [
    { label: "Home", path: "/" },
    { label: "Leagues", path: "/leagues" },
  ],
  activePath: "/",
  onLogout: vi.fn(),
  onInboxClick: vi.fn(),
};

const mockUser = {
  initials: "JD",
  notificationCount: 5,
};

const cleanupAndRender = (ui: ReactElement) => {
  cleanup();
  return render(ui);
};

describe("Navbar Component", () => {
  it("renders the brand name and logo", () => {
    render(<Navbar {...defaultProps} />);

    expect(screen.getByText("Tidewater")).toBeInTheDocument();

    /* The logo is decorative: the name beside it names the link, so it
       isn't read a second time. */
    expect(screen.queryByRole("img")).toBeNull();
    const logo = document.querySelector('img[src="/logo.png"]');
    expect(logo).toHaveAttribute("alt", "");
    expect(screen.getByRole("link", { name: defaultProps.brandName })).toContainElement(logo as HTMLElement);
  });

  it("keeps the logo square from logoSize when no side is given", () => {
    render(<Navbar {...defaultProps} />);
    const logo = document.querySelector<HTMLImageElement>('img[src="/logo.png"]')!;
    expect([logo.style.width, logo.style.height, logo.className]).toEqual(["2rem", "2rem", "rst:shrink-0 rst:rounded-md"]);
    cleanupAndRender(<Navbar {...defaultProps} logoSize={44} />);
    const sized = document.querySelector<HTMLImageElement>('img[src="/logo.png"]')!;
    expect([sized.style.width, sized.style.height]).toEqual(["44px", "44px"]);
  });

  it("lets a logo that isn't square keep its own proportions, in the bar and the menu panel", async () => {
    render(<Navbar {...defaultProps} logoSize="3rem" logoHeight={32} />);
    await userEvent.click(screen.getByRole("button", { name: "Open main menu" }));
    const logos = [...document.querySelectorAll<HTMLImageElement>('img[src="/logo.png"]')];
    expect(logos).toHaveLength(2);
    for (const logo of logos) {
      expect([logo.style.width, logo.style.height, logo.getAttribute("alt")]).toEqual(["auto", "32px", ""]);
      expect(logo).toHaveClass("rst:object-contain", "rst:object-left", "rst:rtl:object-right");
    }
    cleanupAndRender(<Navbar {...defaultProps} logoWidth="10rem" logoHeight="2rem" />);
    const boxed = document.querySelector<HTMLImageElement>('img[src="/logo.png"]')!;
    expect([boxed.style.width, boxed.style.height]).toEqual(["10rem", "2rem"]);
    expect(boxed).toHaveClass("rst:object-contain");
    cleanupAndRender(<Navbar {...defaultProps} logoWidth={120} />);
    const wide = document.querySelector<HTMLImageElement>('img[src="/logo.png"]')!;
    expect([wide.style.width, wide.style.height]).toEqual(["120px", "auto"]);
  });

  // The default variant is driven by --roster-nav-* rather than literal
  // colors, so a themed app can retint the bar without selector overrides.
  // The token defaults resolve to the previous white / gray-950 pair.
  describe("a brand that gives way", () => {
    /* Measured as rendered in Navbar.reflow.checks.stories.tsx; these pin what
       each part is given to do it with. */
    const bar = () => screen.getByRole("link", { name: /Harbor/ });
    const parts = () => [...bar().querySelector(":scope > span")!.children].slice(1);

    it("gives a fragment's children, a string and an element a box each", () => {
      render(<Navbar {...defaultProps} brandName="Harbor" brandElement={<><b>Harbor</b> Watch</>} />);
      expect(parts().map((p) => [p.lastElementChild!.tagName, p.textContent])).toEqual([
        ["B", "Harbor"],
        ["SPAN", " Watch"],
      ]);
      cleanupAndRender(<Navbar {...defaultProps} brandName="Harbor" brandElement="Harbor Watch" />);
      /* Its own box, not the part's: a bare string can't be made to break. */
      expect(parts().map((p) => p.lastElementChild!.textContent)).toEqual(["Harbor Watch"]);
      cleanupAndRender(<Navbar {...defaultProps} brandName="Harbor" brandElement={<em>Harbor</em>} />);
      expect(parts().map((p) => [p.lastElementChild!.tagName, p.textContent])).toEqual([["EM", "Harbor"]]);
    });

    it("keeps the link's name, the boxes that hold it adding nothing", () => {
      render(<Navbar {...defaultProps} brandName="Harbor Watch" />);
      expect(screen.getByRole("link", { name: "Harbor Watch" })).toBeInTheDocument();
    });

    it("lays out as if its boxes weren't there unless the bar is tight", () => {
      render(<Navbar {...defaultProps} brandName="Harbor" />);
      const slot = bar().querySelector(":scope > span")!;
      expect(slot).toHaveClass("rst:contents", "rst:nav-tight:flex");
      for (const part of parts()) expect(part).toHaveClass("rst:contents", "rst:nav-tight:flex");
      for (const edge of [slot.firstElementChild!, parts()[0]!.firstElementChild!]) expect(edge).toHaveClass("rst:hidden", "rst:nav-tight:block");
      expect(bar()).toHaveClass("rst:gap-3", "rst:nav-tight:gap-0", "rst:nav-tight:min-w-(--rst-logo-floor)");
    });

    it("never lets the menu button give way", () => {
      render(<Navbar {...defaultProps} />);
      expect(document.querySelector("[data-roster-hamburger]")).toHaveClass("rst:shrink-0");
    });

    it("gives way to the menu where the brand does: the row hidden, the menu button and the panel shown", async () => {
      render(<Navbar {...defaultProps} />);
      const row = screen.getByRole("link", { name: "Leagues" }).closest("nav > div > div")!;
      expect(row).toHaveClass("rst:hidden", "rst:md:flex", "rst:nav-tight:hidden");
      expect(row).not.toHaveClass("rst:nav-tight:shrink-999999");
      expect(document.querySelector("[data-roster-hamburger]")).toHaveClass("rst:flex", "rst:md:hidden", "rst:nav-tight:flex");
      await userEvent.click(screen.getByRole("button", { name: "Open main menu" }));
      expect(document.querySelector("[data-roster-mobile-panel]")!.parentElement).toHaveClass("rst:md:hidden", "rst:nav-tight:block");
    });

    it("lets a logo with its own width or height shrink, and a square one not", () => {
      const logo = () => document.querySelector<HTMLImageElement>('img[src="/logo.png"]')!;
      render(<Navbar {...defaultProps} logoWidth={241} logoHeight={32} />);
      expect(logo()).toHaveClass("rst:nav-tight:shrink");
      cleanupAndRender(<Navbar {...defaultProps} logoSize={44} />);
      expect(logo()).not.toHaveClass("rst:nav-tight:shrink");
    });

    it("gives every logo a floor, and the brand link the same one", async () => {
      /* The floors, as the spec gives them: a square logo's own size; 2rem, or
         the width if it's less; and 2rem in the tight bar for a height alone. */
      const floors = () => {
        const logos = [...document.querySelectorAll<HTMLImageElement>('img[src="/logo.png"]')];
        const link = logos[0]!.closest("a")!;
        return [link.style.getPropertyValue("--rst-logo-floor"), ...logos.map((l) => `${l.style.minWidth || "none"} ${l.classList.contains("rst:nav-tight:min-w-8") ? "min-w-8" : "-"}`)];
      };
      const open = () => userEvent.click(screen.getByRole("button", { name: "Open main menu" }));
      render(<Navbar {...defaultProps} />);
      await open();
      expect(floors()).toEqual(["2rem", "2rem -", "2rem -"]);
      cleanupAndRender(<Navbar {...defaultProps} logoSize={44} />);
      expect(floors()).toEqual(["44px", "44px -"]);
      /* jsdom drops a `min()` from an inline style, so only the link's copy is
         read here; the logo's is read as rendered in Navbar.reflow.checks. */
      cleanupAndRender(<Navbar {...defaultProps} logoWidth={120} logoHeight={32} />);
      expect(floors()[0]).toBe("min(2rem, 120px)");
      cleanupAndRender(<Navbar {...defaultProps} logoWidth={24} />);
      expect(floors()[0]).toBe("min(2rem, 24px)");
      cleanupAndRender(<Navbar {...defaultProps} logoSize="3rem" logoHeight={32} />);
      await open();
      expect(floors()).toEqual(["2rem", "none min-w-8", "none min-w-8"]);
    });

    it("says the close button after the brand in the menu", async () => {
      render(<Navbar {...defaultProps} brandName="Harbor" />);
      fireEvent.click(screen.getByRole("button", { name: "Open main menu" }));
      const close = await screen.findByRole("button", { name: "Close menu" });
      const name = within(document.querySelector<HTMLElement>("[data-roster-mobile-panel]")!).getByText("Harbor");
      expect(name.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  it("applies the token-driven 'default' variant classes by default", () => {
    render(<Navbar {...defaultProps} />);

    const navElement = screen.getByRole("navigation");
    expect(navElement).toHaveClass(
      "rst:bg-[var(--roster-nav-bg)]",
      "rst:border-[var(--roster-nav-border)]",
      "rst:text-[var(--roster-nav-text)]",
    );
  });

  // The default variant in light mode uses the darker primary-600 text
  it("highlights the active navigation item using light surface colors by default", () => {
    render(<Navbar {...defaultProps} activePath="/leagues" />);

    const activeLink = screen.getByText("Leagues");
    const linkElement = activeLink.closest("a");

    expect(linkElement).toHaveClass("rst:text-primary-600");
    expect(linkElement).toHaveClass("rst:dark:text-primary-600");
    expect(linkElement).toHaveClass("rst:font-semibold");
  });

  // Proves that the "slate" variant flips the links to light text (primary-400)
  it("highlights the active navigation item using dark surface colors when variant is slate", () => {
    render(<Navbar {...defaultProps} activePath="/leagues" variant="slate" />);

    const activeLink = screen.getByText("Leagues");
    const linkElement = activeLink.closest("a");

    expect(linkElement).toHaveClass("rst:text-primary-400");
    expect(linkElement).toHaveClass("rst:dark:text-primary-400");
    expect(linkElement).toHaveClass("rst:font-semibold");
  });

  it("displays the user initials and notification count when a user is provided", () => {
    render(<Navbar {...defaultProps} user={mockUser} />);

    expect(screen.getByText("JD")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
  });

  it("calls onLogout when the logout button is clicked", () => {
    const onLogout = vi.fn();
    render(<Navbar {...defaultProps} user={mockUser} onLogout={onLogout} />);

    const userButton = screen.getByRole("button", { name: /user menu/i });
    fireEvent.click(userButton);

    const logoutButton = screen.getByText(/log out/i);
    fireEvent.click(logoutButton);

    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it("toggles the mobile menu state when the hamburger icon is clicked", async () => {
    render(<Navbar {...defaultProps} />);

    const hamburger = screen.getByRole("button", { name: /open main menu/i });

    expect(
      screen.queryByRole("button", { name: /close menu/i }),
    ).not.toBeInTheDocument();

    fireEvent.click(hamburger);

    const closeButton = await screen.findByRole("button", {
      name: /close menu/i,
    });
    expect(closeButton).toBeInTheDocument();
  });

  it("does not render the theme toggle if onThemeToggle is undefined", () => {
    render(<Navbar {...defaultProps} user={mockUser} />);

    const userButton = screen.getByRole("button", { name: /user menu/i });
    fireEvent.click(userButton);

    expect(screen.queryByText(/dark mode/i)).not.toBeInTheDocument();
  });

  it("omits the Log Out button when onLogout is not provided", () => {
    render(<Navbar {...defaultProps} user={mockUser} onLogout={undefined} />);

    const userButton = screen.getByRole("button", { name: /user menu/i });
    fireEvent.click(userButton);

    expect(screen.queryByText(/log out/i)).not.toBeInTheDocument();
  });

  it("omits the inbox button when onInboxClick is not provided even with notifications", () => {
    const userWithNotifications = { initials: "JD", notificationCount: 3 };
    render(
      <Navbar
        {...defaultProps}
        user={userWithNotifications}
        onInboxClick={undefined}
      />,
    );

    const userButton = screen.getByRole("button", { name: /user menu/i });
    fireEvent.click(userButton);

    expect(screen.queryByText(/inbox/i)).not.toBeInTheDocument();
  });

  it("calls onLogin when the Log In button is clicked on desktop", () => {
    const onLogin = vi.fn();
    render(<Navbar {...defaultProps} onLogin={onLogin} />);

    const loginButton = screen.getByRole("button", { name: /log in/i });
    fireEvent.click(loginButton);

    expect(onLogin).toHaveBeenCalledTimes(1);
  });

  it("renders the Log In button in the mobile panel when onLogin is provided", async () => {
    const onLogin = vi.fn();
    render(<Navbar {...defaultProps} onLogin={onLogin} />);

    const hamburger = screen.getByRole("button", { name: /open main menu/i });
    fireEvent.click(hamburger);

    const loginButtons = await screen.findAllByRole("button", { name: /log in/i });
    expect(loginButtons.length).toBeGreaterThan(0);
  });

  it("renders custom actions slot instead of user menu on desktop", () => {
    render(
      <Navbar
        {...defaultProps}
        actions={<button>Custom Sign In</button>}
      />,
    );

    expect(screen.getByRole("button", { name: /custom sign in/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /user menu/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /log in/i })).not.toBeInTheDocument();
  });

  it("renders custom actions slot in the mobile panel when open", async () => {
    render(
      <Navbar
        {...defaultProps}
        actions={<button>Custom Auth</button>}
      />,
    );

    const hamburger = screen.getByRole("button", { name: /open main menu/i });
    fireEvent.click(hamburger);

    const customActions = await screen.findAllByRole("button", { name: /custom auth/i });
    expect(customActions.length).toBeGreaterThan(0);
  });

  it("renders custom brandElement instead of the default brand name span", () => {
    render(
      <Navbar
        {...defaultProps}
        brandElement={<span data-testid="custom-brand">CUSTOM BRAND</span>}
      />,
    );

    expect(screen.getByTestId("custom-brand")).toBeInTheDocument();
    expect(screen.getByTestId("custom-brand")).toHaveTextContent("CUSTOM BRAND");
    // The plain brandName string should not appear as visible text
    expect(screen.queryByText("Tidewater")).not.toBeInTheDocument();
  });

  it("renders userMenuItems in the desktop dropdown when user is present", () => {
    render(
      <Navbar
        {...defaultProps}
        user={mockUser}
        userMenuItems={[{ label: "Admin", path: "/admin" }]}
      />,
    );

    const userButton = screen.getByRole("button", { name: /user menu/i });
    fireEvent.click(userButton);

    expect(screen.getByText("Admin")).toBeInTheDocument();
  });

  it("does not render userMenuItems when no user is provided", () => {
    render(
      <Navbar
        {...defaultProps}
        userMenuItems={[{ label: "Admin", path: "/admin" }]}
      />,
    );

    expect(screen.queryByText("Admin")).not.toBeInTheDocument();
  });

  it("renders userMenuItems in the mobile panel nav section when user is present", async () => {
    render(
      <Navbar
        {...defaultProps}
        user={mockUser}
        userMenuItems={[{ label: "Admin", path: "/admin" }]}
      />,
    );

    const hamburger = screen.getByRole("button", { name: /open main menu/i });
    fireEvent.click(hamburger);

    const adminLinks = await screen.findAllByText("Admin");
    expect(adminLinks.length).toBeGreaterThan(0);
  });

  it("does not render userMenuItems in the mobile panel when no user is provided", async () => {
    render(
      <Navbar
        {...defaultProps}
        userMenuItems={[{ label: "Admin", path: "/admin" }]}
      />,
    );

    const hamburger = screen.getByRole("button", { name: /open main menu/i });
    fireEvent.click(hamburger);

    // Wait for panel to open then assert Admin is absent
    await screen.findByRole("button", { name: /close menu/i });
    expect(screen.queryByText("Admin")).not.toBeInTheDocument();
  });

  it("renders and triggers the theme toggle in the desktop menu", () => {
    const onThemeToggle = vi.fn();
    render(
      <Navbar
        {...defaultProps}
        user={mockUser}
        onThemeToggle={onThemeToggle}
      />,
    );

    const userButton = screen.getByRole("button", { name: /user menu/i });
    fireEvent.click(userButton);

    const themeToggleText = screen.getByText(/dark mode/i);
    expect(themeToggleText).toBeInTheDocument();

    fireEvent.click(themeToggleText);

    expect(onThemeToggle).toHaveBeenCalledTimes(1);
  });

  it("renders navActions between nav links and user menu on desktop", () => {
    render(
      <Navbar
        {...defaultProps}
        user={mockUser}
        navActions={<button>Search</button>}
      />,
    );

    // navActions is visible alongside the user menu (not replacing it)
    expect(screen.getByRole("button", { name: /search/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /user menu/i })).toBeInTheDocument();
  });

  it("renders navActions above nav links in the mobile panel", async () => {
    render(
      <Navbar
        {...defaultProps}
        navActions={<input placeholder="Search games…" />}
      />,
    );

    const hamburger = screen.getByRole("button", { name: /open main menu/i });
    fireEvent.click(hamburger);

    const searchInputs = await screen.findAllByPlaceholderText("Search games…");
    expect(searchInputs.length).toBeGreaterThan(0);
  });

  it("applies a custom avatarColor to the user avatar button", () => {
    render(
      <Navbar
        {...defaultProps}
        user={{ ...mockUser, avatarColor: "teal" }}
      />,
    );

    const userButton = screen.getByRole("button", { name: /user menu/i });
    // The avatar inside the button should carry the teal color class
    const avatar = userButton.querySelector("[class*='teal']");
    expect(avatar).toBeInTheDocument();
  });

  it("renders a badge next to a nav item label on desktop", () => {
    render(
      <Navbar
        {...defaultProps}
        items={[
          { label: "Home", path: "/" },
          { label: "Quick Vote", path: "/vote", badge: <span data-testid="new-badge">New</span> },
        ]}
      />,
    );

    expect(screen.getByTestId("new-badge")).toBeInTheDocument();
    expect(screen.getByTestId("new-badge")).toHaveTextContent("New");
  });

  it("renders a badge next to a nav item label in the mobile panel", async () => {
    render(
      <Navbar
        {...defaultProps}
        items={[
          { label: "Home", path: "/" },
          { label: "Quick Vote", path: "/vote", badge: <span data-testid="mobile-badge">New</span> },
        ]}
      />,
    );

    const hamburger = screen.getByRole("button", { name: /open main menu/i });
    fireEvent.click(hamburger);

    const badges = await screen.findAllByTestId("mobile-badge");
    expect(badges.length).toBeGreaterThan(0);
  });

  it("closes the mobile panel when tapping outside the panel", async () => {
    render(<Navbar {...defaultProps} />);

    const hamburger = screen.getByRole("button", { name: /open main menu/i });
    fireEvent.click(hamburger);

    await screen.findByRole("button", { name: /close menu/i });
    expect(document.querySelector("[data-roster-mobile-panel]")).toBeInTheDocument();

    fireEvent.pointerDown(document.body);

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /close menu/i })).not.toBeInTheDocument();
    });
  });

  it("renders and triggers the theme toggle in the mobile menu", async () => {
    const onThemeToggle = vi.fn();
    render(
      <Navbar
        {...defaultProps}
        user={mockUser}
        onThemeToggle={onThemeToggle}
      />,
    );

    const hamburger = screen.getByRole("button", { name: /open main menu/i });
    fireEvent.click(hamburger);

    const themeToggleText = await screen.findByText(/dark mode/i);
    expect(themeToggleText).toBeInTheDocument();

    fireEvent.click(themeToggleText);

    expect(onThemeToggle).toHaveBeenCalledTimes(1);
  });
});

// The nav is mounted once in an app-wide layout, so a client-side navigation
// does not unmount it. Anything that navigates from inside the open mobile
// panel has to close the panel itself, or the new page renders underneath it.
describe("Navbar mobile panel dismissal on navigation", () => {
  const openPanel = async () => {
    const hamburger = screen.getByRole("button", { name: /open main menu/i });
    fireEvent.click(hamburger);
    await waitFor(() => {
      expect(hamburger).toHaveAttribute("aria-expanded", "true");
    });
  };

  // aria-expanded on the hamburger is the authoritative open state. Node
  // presence is not: HeadlessUI unmounts the panel under jsdom but keeps it
  // mounted at opacity 0 in a real browser, so a querySelector check passes
  // for the wrong reason there.
  const expectPanelClosed = async () => {
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /open main menu/i }),
      ).toHaveAttribute("aria-expanded", "false");
    });
  };

  it("moves focus into the panel when it opens, and closes it when focus leaves", async () => {
    render(
      <>
        <Navbar {...defaultProps} />
        <button type="button">Elsewhere</button>
      </>,
    );
    await openPanel();
    const close = await screen.findByRole("button", { name: "Close menu" });
    await waitFor(() => expect(close).toHaveFocus());
    /* The twin: focus moving within the panel leaves it open. */
    within(document.querySelector("[data-roster-mobile-panel]") as HTMLElement).getByRole("link", { name: "Leagues" }).focus();
    expect(screen.getByRole("button", { name: /open main menu/i })).toHaveAttribute("aria-expanded", "true");
    screen.getByRole("button", { name: "Elsewhere" }).focus();
    await expectPanelClosed();
  });

  it("closes the panel when focus goes back to the hamburger it covers", async () => {
    render(<Navbar {...defaultProps} />);
    const hamburger = screen.getByRole("button", { name: /open main menu/i });
    await openPanel();
    await waitFor(() => expect(screen.getByRole("button", { name: "Close menu" })).toHaveFocus());
    /* Shift+Tab from the panel's first control lands on the hamburger, which
       the panel covers: the panel closes, as it did in 5.8.0. */
    await userEvent.tab({ shift: true });
    expect(hamburger).toHaveFocus();
    await expectPanelClosed();
    /* The twin: Shift+Tab within the panel leaves it open. */
    await openPanel();
    await waitFor(() => expect(screen.getByRole("button", { name: "Close menu" })).toHaveFocus());
    const panel = document.querySelector("[data-roster-mobile-panel]") as HTMLElement;
    within(panel).getByRole("link", { name: "Leagues" }).focus();
    await userEvent.tab({ shift: true });
    expect([panel.contains(document.activeElement), hamburger.getAttribute("aria-expanded")]).toEqual([true, "true"]);
    /* WebKit doesn't focus a button on click: it focuses the Popover's own
       panel element around the card. That's still inside, and leaves it open. */
    (panel.parentElement as HTMLElement).focus();
    expect([document.activeElement === panel.parentElement, hamburger.getAttribute("aria-expanded")]).toEqual([true, "true"]);
  });

  // Control: the built-in slots already wire close() themselves.
  it("closes the panel when a built-in nav item is clicked", async () => {
    render(<Navbar {...defaultProps} />);
    await openPanel();

    const panel = document.querySelector("[data-roster-mobile-panel]")!;
    fireEvent.click(within(panel as HTMLElement).getByText("Leagues"));

    await expectPanelClosed();
  });

  // A route change is the signal that a navigation happened, whatever caused
  // it — including a link in a slot the nav cannot introspect.
  it("closes the panel when activePath changes while it is open", async () => {
    const { rerender } = render(
      <Navbar {...defaultProps} navActions={<a href="/search">Search</a>} />,
    );
    await openPanel();

    rerender(
      <Navbar
        {...defaultProps}
        activePath="/leagues"
        navActions={<a href="/search">Search</a>}
      />,
    );

    await expectPanelClosed();
  });

  it("leaves the panel open when activePath is unchanged", async () => {
    const { rerender } = render(<Navbar {...defaultProps} />);
    await openPanel();

    rerender(<Navbar {...defaultProps} user={mockUser} />);

    // A re-render that is not a navigation must not dismiss the panel.
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /open main menu/i }),
      ).toHaveAttribute("aria-expanded", "true");
    });
  });

  it("gives navActions a close callback via the render-prop form", async () => {
    render(
      <Navbar
        {...defaultProps}
        navActions={({ close }) => (
          <a href="/search" onClick={close}>
            Search
          </a>
        )}
      />,
    );
    await openPanel();

    const panel = document.querySelector("[data-roster-mobile-panel]")!;
    fireEvent.click(within(panel as HTMLElement).getByText("Search"));

    await expectPanelClosed();
  });

  it("gives actions a close callback via the render-prop form", async () => {
    render(
      <Navbar
        {...defaultProps}
        actions={({ close }) => (
          <a href="/account" onClick={close}>
            My account
          </a>
        )}
      />,
    );
    await openPanel();

    const panel = document.querySelector("[data-roster-mobile-panel]")!;
    fireEvent.click(within(panel as HTMLElement).getByText("My account"));

    await expectPanelClosed();
  });

  // Desktop: the user menu (Roster's Menu) closes itself when an item is
  // chosen. Pinned so the dropdown half of the "menus should close on
  // navigate" report stays fixed.
  it("closes the desktop user dropdown when a userMenuItem is clicked", async () => {
    render(
      <Navbar
        {...defaultProps}
        user={mockUser}
        userMenuItems={[{ label: "Family area", path: "/family" }]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /user menu/i }));
    const item = await screen.findByText("Family area");

    fireEvent.click(item);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /user menu/i })).toHaveAttribute("aria-expanded", "false");
      expect(screen.queryByText("Family area")).not.toBeInTheDocument();
    });
  });

  describe("the theme rows are the control", () => {
    it("desktop: a menuitemcheckbox with the theme in aria-checked, and nothing focusable inside", () => {
      const { rerender } = render(
        <Navbar {...defaultProps} user={mockUser} onThemeToggle={vi.fn()} themeMode="light" />,
      );
      fireEvent.click(screen.getByRole("button", { name: /user menu/i }));
      const row = screen.getByRole("menuitemcheckbox", { name: "Dark Mode" });
      expect(row).toHaveAttribute("aria-checked", "false");
      expect(within(row).queryByRole("switch")).toBeNull();
      expect(row.querySelector("button, input, a, [tabindex]:not([tabindex='-1'])")).toBeNull();
      expect(within(row).getByTestId("navbar-theme-track")).toHaveAttribute("aria-hidden", "true");

      rerender(<Navbar {...defaultProps} user={mockUser} onThemeToggle={vi.fn()} themeMode="dark" />);
      expect(screen.getByRole("menuitemcheckbox", { name: "Dark Mode" })).toHaveAttribute("aria-checked", "true");
    });

    it("desktop: Enter on the item toggles once", async () => {
      const user = userEvent.setup();
      const onThemeToggle = vi.fn();
      render(<Navbar {...defaultProps} user={mockUser} onThemeToggle={onThemeToggle} />);
      screen.getByRole("button", { name: /user menu/i }).focus();
      await user.keyboard("{Enter}");
      const items = Array.from(screen.getByRole("menu").querySelectorAll("[role^='menuitem']"));
      const index = items.findIndex((i) => i.getAttribute("role") === "menuitemcheckbox");
      expect(index).toBeGreaterThanOrEqual(0);
      for (let k = 0; k < index; k++) await user.keyboard("{ArrowDown}");
      await user.keyboard("{Enter}");
      expect(onThemeToggle).toHaveBeenCalledTimes(1);
    });

    it("mobile: a switch with one tab stop, toggled once by click, Space or Enter", async () => {
      const user = userEvent.setup();
      const onThemeToggle = vi.fn();
      render(<Navbar {...defaultProps} user={mockUser} onThemeToggle={onThemeToggle} themeMode="dark" />);
      fireEvent.click(screen.getByRole("button", { name: /open main menu/i }));
      const row = await screen.findByRole("switch", { name: "Dark Mode" });
      expect(row).toHaveAttribute("aria-checked", "true");
      expect(row).toHaveAttribute("tabindex", "0");
      expect(row.querySelector("button, input, a, [tabindex]")).toBeNull();

      await user.click(row);
      expect(onThemeToggle).toHaveBeenCalledTimes(1);
      row.focus();
      await user.keyboard(" ");
      expect(onThemeToggle).toHaveBeenCalledTimes(2);
      await user.keyboard("{Enter}");
      expect(onThemeToggle).toHaveBeenCalledTimes(3);

      // Held down, it toggles once, not once per repeat.
      fireEvent.keyDown(row, { key: " ", repeat: true });
      fireEvent.keyDown(row, { key: "Enter", repeat: true });
      expect(onThemeToggle).toHaveBeenCalledTimes(3);
    });

    it.each([
      ["desktop menu", /user menu/i, "menuitemcheckbox"],
      ["mobile panel", /open main menu/i, "switch"],
    ])("renders no Switch control in the %s: the row is the one control", async (_where, opener, role) => {
      render(<Navbar {...defaultProps} user={mockUser} onThemeToggle={vi.fn()} />);
      fireEvent.click(screen.getByRole("button", { name: opener }));
      const track = await screen.findByTestId("navbar-theme-track");
      expect(screen.queryAllByRole("switch", { name: "Toggle setting" })).toHaveLength(0);
      /* The track's control is the row, and nothing interactive sits inside it. */
      const control = track.closest('button, [role="switch"], [role="menuitemcheckbox"]');
      expect(control?.getAttribute("role")).toBe(role);
      expect(control!.querySelector("button, input, a, [tabindex]")).toBeNull();
    });
  });
});

describe("slots drawn by placement", () => {
  type SlotProps = { close: () => void; placement: NavbarSlotPlacement };
  type SlotName = "actions" | "navActions";

  /* The bar's own row, after the brand link; and the menu's card. */
  const bar = (root: ParentNode = document) => root.querySelector<HTMLElement>("nav > div > a + div")!;
  const menu = () => document.querySelector<HTMLElement>("[data-roster-mobile-panel]")!;
  const openMenu = async () => {
    const button = screen.getByRole("button", { name: /open main menu/i });
    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute("aria-expanded", "true"));
    await waitFor(() => expect(menu()).not.toBeNull());
  };
  const withSlot = (slot: SlotName, fn: (p: SlotProps) => React.ReactNode, props: Partial<NavbarProps> = {}) => (
    <Navbar {...defaultProps} {...props} {...({ [slot]: fn } as Partial<NavbarProps>)} />
  );
  /* A slot that splits as an account menu would: a button in the bar, a link
     in the menu. On main it gets no placement, so it draws the link in both. */
  const split = ({ close, placement }: SlotProps) =>
    placement === "bar" ? (
      <button type="button">Account menu</button>
    ) : (
      <a href="/account" onClick={close}>
        Your account
      </a>
    );

  it.each(["actions", "navActions"] as const)("%s: each place calls the slot with its own placement", async (slot) => {
    const calls: (string | undefined)[] = [];
    render(
      withSlot(slot, (p) => {
        calls.push(p.placement);
        return <span data-check="copy" data-placement={p.placement} />;
      }),
    );
    await openMenu();
    const placements = (root: HTMLElement) => [...root.querySelectorAll("[data-check='copy']")].map((el) => el.getAttribute("data-placement"));
    expect([placements(bar()), placements(menu())]).toEqual([["bar"], ["menu"]]);
    /* Once for each place in every render, the bar first: so a render that
       calls it a different number of times, or in another order, shows. */
    const pairs = Array.from({ length: Math.ceil(calls.length / 2) }, (_, i) => calls.slice(i * 2, i * 2 + 2).join(","));
    expect(pairs.length).toBeGreaterThan(0);
    expect(new Set(pairs)).toEqual(new Set(["bar,menu"]));
  });

  it.each(["actions", "navActions"] as const)("%s: the bar's content lands in the bar, and the menu's in the menu", async (slot) => {
    render(withSlot(slot, split));
    expect(within(bar()).getByRole("button", { name: "Account menu" })).toBeInTheDocument();
    expect(within(bar()).queryByRole("link", { name: "Your account" })).toBeNull();
    await openMenu();
    expect(within(menu()).getByRole("link", { name: "Your account" })).toBeInTheDocument();
    expect(within(menu()).queryByRole("button", { name: "Account menu" })).toBeNull();
  });

  it("actions: a place the slot leaves null draws its own fallback, and the other keeps the slot's copy", async () => {
    const barOnly = ({ placement }: SlotProps) => (placement === "bar" ? <button type="button">Account menu</button> : null);
    const menuOnly = ({ placement }: SlotProps) => (placement === "menu" ? <a href="/account">Your account</a> : null);

    /* Null in the menu, with onLogin: the menu draws its Log In. */
    render(withSlot("actions", barOnly, { onLogin: vi.fn() }));
    expect(within(bar()).getByRole("button", { name: "Account menu" })).toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: /log in/i })).toBeNull();
    await openMenu();
    expect(within(menu()).getByRole("button", { name: /log in/i })).toBeInTheDocument();
    expect(within(menu()).queryByRole("button", { name: "Account menu" })).toBeNull();

    /* Null in the bar, with a user: the bar draws the user menu, and the
       menu draws the slot's copy in place of the user section. */
    cleanupAndRender(withSlot("actions", menuOnly, { user: mockUser }));
    expect(within(bar()).getByRole("button", { name: /user menu/i })).toBeInTheDocument();
    await openMenu();
    expect(within(menu()).getByRole("link", { name: "Your account" })).toBeInTheDocument();
    expect(within(menu()).queryByRole("button", { name: /log out/i })).toBeNull();

    /* Null in the menu, with neither a user nor onLogin: no section at all. */
    cleanupAndRender(withSlot("actions", barOnly));
    await openMenu();
    expect(menu().childElementCount).toBe(1);
    expect(within(menu()).queryByRole("button", { name: /log in|account menu/i })).toBeNull();

    /* `false` in the bar, as `placement === "menu" && …` gives: the bar draws
       nothing, no Log In, as a `false` slot always has. */
    cleanupAndRender(withSlot("actions", ({ placement }) => placement === "menu" && <a href="/account">Your account</a>, { onLogin: vi.fn() }));
    expect(within(bar()).queryByRole("button", { name: /log in/i })).toBeNull();
    await openMenu();
    expect(within(menu()).getByRole("link", { name: "Your account" })).toBeInTheDocument();
  });

  it("the server draws the bar's copy, and the browser's first render takes it as it is", async () => {
    const ui = withSlot("actions", split);
    /* Without `window`, as on a server: jsdom has one, so code that chose a
       placement by asking for it would take the browser's path here too. */
    vi.stubGlobal("window", undefined);
    let html: string;
    try {
      html = renderToString(ui);
    } finally {
      vi.unstubAllGlobals();
    }
    /* The bar's copy in the bar; the menu isn't open on the server, so its
       copy isn't drawn at all. */
    expect(bar(new DOMParser().parseFromString(html, "text/html")).textContent).toContain("Account menu");
    expect(html).not.toContain("Your account");

    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.appendChild(container);
    const served = within(bar(container)).getByRole("button", { name: "Account menu" });
    const mismatches: unknown[] = [];
    const consoleError = vi.spyOn(console, "error").mockImplementation((...args) => {
      mismatches.push(args.map(String).join(" "));
    });
    let root: Root | undefined;
    try {
      await act(async () => {
        root = hydrateRoot(container, ui, { onRecoverableError: (error) => mismatches.push(String(error)) });
      });
      expect(mismatches).toEqual([]);
      /* Hydrated, not redrawn: React replaces what doesn't match. */
      expect(container.contains(served)).toBe(true);
    } finally {
      act(() => root?.unmount());
      container.remove();
      consoleError.mockRestore();
    }
  });
});

describe("the current page is named, not only colored", () => {
  const items = [
    { label: "Home", path: "/" },
    { label: "Leagues", path: "/leagues" },
    { label: "Schedule", path: "/schedule" },
  ];
  const userMenuItems = [
    { label: "Profile", path: "/profile" },
    { label: "Settings", path: "/settings" },
  ];
  const props = { ...defaultProps, items, userMenuItems, user: mockUser };
  /* Every link's name against its aria-current, in the order they render.
     The user menu's links are menu items by role, so this goes by href. */
  const currents = (root: HTMLElement) =>
    [...root.querySelectorAll("a[href]")].map((link) => [link.textContent, link.getAttribute("aria-current")]);

  const openPanel = async () => {
    fireEvent.click(screen.getByRole("button", { name: /open main menu/i }));
    return (await waitFor(() => {
      const panel = document.querySelector<HTMLElement>("[data-roster-mobile-panel]");
      expect(panel).not.toBeNull();
      return panel;
    }))!;
  };
  const openUserMenu = async () => {
    fireEvent.click(screen.getByRole("button", { name: /user menu/i }));
    return await screen.findByRole("menu");
  };

  it("marks the active link in the bar and the mobile panel, and no other", async () => {
    render(<Navbar {...props} activePath="/leagues" />);
    const bar = screen.getByRole("link", { name: "Leagues" }).parentElement as HTMLElement;
    expect(currents(bar)).toEqual([
      ["Home", null],
      ["Leagues", "page"],
      ["Schedule", null],
    ]);
    expect(currents(await openPanel())).toEqual([
      ["Home", null],
      ["Leagues", "page"],
      ["Schedule", null],
      ["Profile", null],
      ["Settings", null],
    ]);
  });

  it("marks an active user item in the panel and the user menu", async () => {
    render(<Navbar {...props} activePath="/settings" />);
    expect(currents(await openUserMenu())).toEqual([
      ["Profile", null],
      ["Settings", "page"],
    ]);
    cleanup();
    render(<Navbar {...props} activePath="/settings" />);
    const panel = await openPanel();
    expect(currents(panel).filter(([, current]) => current !== null)).toEqual([["Settings", "page"]]);
  });

  it("marks nothing with no activePath", async () => {
    render(<Navbar {...props} activePath={undefined} />);
    expect(document.querySelectorAll("[aria-current]")).toHaveLength(0);
    await openPanel();
    expect(document.querySelectorAll("[aria-current]")).toHaveLength(0);
    cleanup();
    render(<Navbar {...props} activePath={undefined} />);
    await openUserMenu();
    expect(document.querySelectorAll("[aria-current]")).toHaveLength(0);
  });

  it("reaches the element through a router's link, in the bar, the panel and the user menu", async () => {
    /* Shaped like next/link: takes href, renders an anchor, sets no
       aria-current of its own. */
    const RouterLink = ({ to: _to, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to?: string }) => {
      void _to;
      return <a data-router="" {...rest} />;
    };
    render(<Navbar {...props} routerElement={RouterLink} activePath="/leagues" />);
    const leagues = screen.getByRole("link", { name: "Leagues" });
    expect([leagues.hasAttribute("data-router"), leagues.getAttribute("aria-current")]).toEqual([true, "page"]);
    const panel = await openPanel();
    const inPanel = within(panel).getByRole("link", { name: "Leagues" });
    expect([inPanel.hasAttribute("data-router"), inPanel.getAttribute("aria-current")]).toEqual([true, "page"]);
    cleanup();
    render(<Navbar {...props} routerElement={RouterLink} activePath="/profile" />);
    const menu = await openUserMenu();
    const profile = within(menu).getByRole("menuitem", { name: "Profile" });
    expect([profile.hasAttribute("data-router"), profile.getAttribute("aria-current")]).toEqual([true, "page"]);
  });
});
