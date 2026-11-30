import { useLayoutEffect, useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Navbar, type NavbarProps, type NavbarSlotPlacement } from "./Navbar";
import { Badge } from "../../atoms/Badge/Badge";
import { Button } from "../../atoms/Button/Button";
import { Menu, MenuButton, MenuItem, MenuItems } from "../../molecules/Menu/Menu";

const InteractiveWrapper = ({
  args,
  className = "bg-gray-50 dark:bg-gray-950 min-h-75",
  children,
}: {
  args: NavbarProps;
  className?: string;
  children?: ReactNode;
}) => {
  const [isDark, setIsDark] = useState(false);

  return (
    <div className={isDark ? "dark" : ""}>
      <div
        className={`rst:relative rst:w-full rst:transition-colors rst:duration-300 ${className}`}
      >
        <Navbar
          {...args}
          themeMode={isDark ? "dark" : "light"}
          onThemeToggle={() => setIsDark(!isDark)}
        />
        {children || (
          <div className="rst:p-12 rst:text-center rst:opacity-30 rst:font-bold rst:text-3xl rst:text-gray-500 rst:dark:text-gray-400">
            Page Content Area
          </div>
        )}
      </div>
    </div>
  );
};

const meta = {
  title: "Organisms/Navbar",
  component: Navbar,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component: `
### The Application Header

The **Navbar** is the primary navigation controller for the application. It is designed to be **responsive**, **themeable**, and **router-agnostic**.

#### 🔧 Implementation Guide

**1. Routing Integration**
This component is framework-agnostic. To use it with a specific router (like React Router), pass the router's Link component to the \`routerElement\` prop:
\`\`\`tsx
import { NavLink } from "react-router-dom";
<Navbar routerElement={NavLink} ... />
\`\`\`

**2. Layout & Positioning (Defaults)**
By default, the Navbar renders with \`variant="default"\` and \`position="sticky"\`. 
* The \`default\` variant is fully theme-aware: it renders pure white in light mode and deep \`gray-950\` in dark mode to seamlessly blend into your application's background.
* Using \`sticky\` ensures the Navbar stays at the top of the viewport when scrolling, without pulling it out of the document flow (meaning you don't need to add top padding to your page content). 
* Use \`fixed\` only when you want the Navbar to float *over* elements like large hero images.

**3. Theming & Dark Mode**
The component supports multiple visual variants to suit different contexts. Additionally, if you pass a function to the \`onThemeToggle\` prop, the Navbar adds a Dark Mode row to both the user menu (a checkbox item, which keeps the menu open when chosen) and the mobile slide-out menu (a switch).

The user menu is Roster's \`Menu\`: the arrows, Home, End and a typed letter move through it, Escape closes it and returns focus to the avatar, and every row is 44px tall. Otherwise it looks as it did before it was a \`Menu\`, its own white fill included, whatever \`--roster-popover-bg\` says.

The mobile slide-out takes focus when it opens, and closes when focus or a tap goes anywhere else. A \`Menu\` in \`actions\` opens inside it: its panel counts as part of the slide-out, which stays open under it.

**4. Custom Brand Element (brandElement prop)**
Pass a React node to \`brandElement\` to replace the default brand name \`<span>\` with custom markup. The logo image is always rendered; this only controls the text element. Use this when you need mixed weights, colors, or other rich styling that a plain string cannot express.
\`\`\`tsx
<Navbar
  brandElement={
    <span className="text-sm tracking-widest text-indigo-400">
      <span className="font-bold">HARBOR</span>
      <span className="font-extralight"> LANE</span>
    </span>
  }
/>
\`\`\`

**5. Auth-Gated Nav Items (userMenuItems prop)**
Pass \`userMenuItems\` to inject additional navigation links that only appear when a \`user\` is present. On desktop they appear in the avatar dropdown (above Log Out). On mobile they appear as nav items in the slide-out panel, separated from the main \`items\` by a divider. Ideal for role-gated links like Admin panels.
\`\`\`tsx
<Navbar
  user={{ initials: "BS" }}
  onLogout={handleLogout}
  userMenuItems={[{ label: "Admin", path: "/admin" }]}
/>
\`\`\`

**6. Handling the Guest State (onLogin prop)**
Pass \`onLogin\` to wire up the built-in *Log In* button that appears when no \`user\` is provided. Without it the button renders but does nothing.
\`\`\`tsx
<Navbar onLogin={() => router.push("/auth")} />
\`\`\`

**7. Custom Auth UI (actions prop)**
Pass any React node to \`actions\` to fully replace the built-in user avatar menu and *Log In* button. The same content is mirrored into the mobile slide-out panel. Use this as the escape hatch for apps with custom auth flows, framework-specific link components, or loading skeleton states.
\`\`\`tsx
<Navbar
  actions={
    <div className="flex items-center gap-3">
      <NavAuth />
    </div>
  }
/>
\`\`\`

**8. Nav Item Badges (badge on NavItem)**
Each object in the \`items\` array accepts an optional \`badge\` prop: any ReactNode rendered inline after the link text. Use it for "New" labels, notification counts, or status indicators. The badge renders in both the desktop nav and the mobile slide-out panel.
\`\`\`tsx
<Navbar
  items={[
    { label: "Browse", path: "/games" },
    {
      label: "Quick Vote",
      path: "/vote",
      badge: <Badge variant="primary" fill="light" size="xs">New</Badge>,
    },
  ]}
/>
\`\`\`

**9. Persistent Nav-Level Actions (navActions prop)**
Use \`navActions\` to inject controls that should live between the nav links and the user menu, without replacing the built-in user menu. On desktop it renders inline; on mobile it renders above the nav links in the slide-out panel. The canonical use case is a search icon that expands into a search bar after the page's hero search scrolls above the fold.
\`\`\`tsx
<Navbar
  user={{ initials: "BS" }}
  navActions={<SearchToggle />}
/>
\`\`\`
`,
      },
    },
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "slate", "primary", "white", "transparent"],
      description: "The visual theme of the navbar.",
      table: { defaultValue: { summary: "default" } },
    },
    themeMode: {
      control: "radio",
      options: ["light", "dark"],
      description: "Explicitly overrides the text contrast mode.",
    },
    notificationVariant: {
      control: "select",
      options: ["primary", "error", "amber", "success", "neutral"],
      description: "The color scheme for the notification badge.",
    },
    position: {
      control: "select",
      options: ["fixed", "sticky", "static"],
      description: "CSS positioning behavior.",
      table: { defaultValue: { summary: "sticky" } },
    },
    activePath: {
      control: "text",
      description: "The current route path used to highlight the active link.",
    },
    user: {
      control: "object",
      description:
        "User profile object. Pass 'undefined' to render the Guest state. Includes optional `avatarSrc` (image URL) and `avatarColor` (initials fallback color scheme).",
    },
    onLogin: { action: "login clicked" },
    onLogout: { action: "logout clicked" },
    onInboxClick: { action: "inbox clicked" },
    onThemeToggle: { action: "theme toggled" },
    actions: {
      control: false,
      description:
        "Custom React node rendered in the right-side action area. When provided, replaces the built-in user menu and Log In button on desktop and the user section in the mobile panel.",
    },
    navActions: {
      control: false,
      description:
        "Extra content rendered between the nav links and the user menu on desktop; above the nav links in the mobile slide-out panel. Does not replace the user menu; use `actions` for full replacement.",
    },
  },
  args: {
    position: "sticky",
  },
  render: (args) => <InteractiveWrapper args={args} />,
} satisfies Meta<typeof Navbar>;

export default meta;
type Story = StoryObj<typeof Navbar>;

const mockLogo = "https://placehold.co/40x40/4F46E5/FFF?text=M";
const defaultItems = [
  { label: "Schedule", path: "/schedule" },
  { label: "My Leagues", path: "/leagues" },
  { label: "Settings", path: "/settings" },
];
const mockUser = {
  initials: "MS",
  notificationCount: 0,
  avatarSrc: "https://i.pravatar.cc/150?u=ms",
};

export const DefaultTheme: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    variant: "default",
    user: mockUser,
  },
  parameters: {
    docs: {
      description: {
        story:
          "The **Default** variant is the true baseline. It uses pure white in light mode and deep `gray-950` in dark mode to blend perfectly into the application background. **Click the user avatar in this interactive story** to try the Dark Mode row.",
      },
    },
  },
};

/**
 * The theme row in the user menu is the control: a `menuitemcheckbox` whose
 * `aria-checked` is the theme. The track inside only draws the state; it is
 * not focusable, not a switch, and not a pointer target, so a click anywhere
 * on the row, over the track included, toggles once.
 */
export const ThemeToggleRow: Story = {
  args: { ...DefaultTheme.args },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(document.body);
    await userEvent.click(canvas.getByRole("button", { name: /user menu/i }));
    const row = await page.findByRole("menuitemcheckbox", { name: "Dark Mode" });
    await expect(row).toHaveAttribute("aria-checked", "false");
    /* Measured once the menu has finished opening, at full size. */
    const menu = row.closest<HTMLElement>("[role='menu']")!;
    await waitFor(() => expect([menu.getAnimations().length, getComputedStyle(menu).scale]).toEqual([0, "none"]));
    // Nothing inside the row is a control of its own.
    await expect(within(row).queryByRole("switch")).toBeNull();
    await expect(row.querySelector("button, input, a, [tabindex]:not([tabindex='-1'])")).toBeNull();

    const track = within(row).getByTestId("navbar-theme-track");
    await expect(track).toHaveAttribute("aria-hidden", "true");
    const r = track.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    for (const [dx, dy] of [[0, 0], [0, -10], [0, 10]]) {
      await expect(row.contains(document.elementFromPoint(cx + dx, cy + dy))).toBe(true);
    }
    /* The track is drawn with the Switch's styles, and those include a 44px
       hit area. It must not reach the item next to it: the edge of "Log Out"
       belongs to "Log Out". */
    const rowBox = row.getBoundingClientRect();
    await expect(row.contains(document.elementFromPoint(cx, rowBox.bottom + 2))).toBe(false);
    await expect(row.contains(document.elementFromPoint(cx, rowBox.top - 2))).toBe(false);

    await expect(canvasElement.querySelector(".dark")).toBeNull();
    // Whatever is under the track takes the click; the track itself can not.
    await userEvent.click(document.elementFromPoint(cx, cy) as HTMLElement);
    await expect(canvasElement.querySelector(".dark")).not.toBeNull();

    // The menu stays open on a toggle, and the row reports the new state.
    await expect(page.getByRole("menuitemcheckbox", { name: "Dark Mode" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(canvas.getByRole("button", { name: /user menu/i })).toHaveAttribute("aria-expanded", "true");
  },
};

export const SlateTheme: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    variant: "slate",
    user: mockUser,
  },
  parameters: {
    docs: {
      description: {
        story:
          "The **Slate** variant forces a dark, moody surface in both light and dark modes. Excellent for contrast-heavy dashboards.",
      },
    },
  },
};

export const ActiveLinkState: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    activePath: "/leagues",
    variant: "default",
    user: mockUser,
  },
  parameters: {
    docs: {
      description: {
        story:
          "When the `activePath` prop matches a navigation item's `path`, the link text transforms to indicate the user's current location.",
      },
    },
  },
};

export const PrimaryTheme: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    variant: "primary",
    user: mockUser,
  },
  parameters: {
    docs: {
      description: {
        story:
          "The **Primary** variant applies the brand's primary color as the background. Its text is `primary-700`'s ink token, as on every other solid fill: white by default, and an app with a light primary sets `--roster-primary-700-ink` to a dark color so the brand and links stay readable. In dark mode the fill is `primary-950` and the text stays white.",
      },
    },
  },
};

export const FallbackInitials: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    variant: "default",
    user: {
      initials: "MS",
      notificationCount: 0,
      avatarSrc: undefined,
    },
  },
  parameters: {
    docs: {
      description: {
        story:
          "Demonstrates the avatar's behavior when no image source is provided. The component automatically falls back to the user's initials.",
      },
    },
  },
};

export const WhiteTheme: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    variant: "white",
    user: mockUser,
  },
  parameters: {
    docs: {
      description: {
        story:
          "The **White** variant is designed for lighter contexts, but unlike `default`, it transitions to an elevated surface gray (`gray-600`) in dark mode rather than sinking into the deep background.",
      },
    },
  },
};

export const Transparent: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    variant: "transparent",
    position: "fixed",
    user: mockUser,
  },
  render: (args) => (
    <InteractiveWrapper
      args={args}
      className="rst:bg-linear-to-br rst:from-indigo-900 rst:via-purple-900 rst:to-black rst:min-h-125"
    >
      <div className="rst:pt-32 rst:px-8 rst:text-white rst:text-center">
        <h1 className="rst:text-5xl rst:font-extrabold rst:tracking-tight">
          Enter the Arena
        </h1>
      </div>
    </InteractiveWrapper>
  ),
  parameters: {
    docs: {
      description: {
        story:
          "The **Transparent** variant removes borders and backgrounds, allowing it to overlay hero images or gradients seamlessly. Notice how `position: fixed` is used here to allow the hero image to slide up underneath it.",
      },
    },
  },
};

export const WithNotifications: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    variant: "default",
    notificationVariant: "amber",
    user: {
      initials: "MS",
      notificationCount: 3,
      avatarSrc: undefined,
    },
  },
  parameters: {
    docs: {
      description: {
        story:
          "Displays a badge on the user avatar when `notificationCount` is greater than zero.",
      },
    },
  },
};

export const MobileView: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    activePath: "/leagues",
    variant: "default",
    user: {
      initials: "MS",
      notificationCount: 2,
    },
  },
  render: (args) => (
    <div style={{ width: 375, maxWidth: "100%", position: "relative", margin: "0 auto" }}>
      {/*
        Scoped CSS that forces the mobile layout regardless of viewport width.
        It targets Roster's prefixed classes (rst:md:flex, rst:md:hidden); the
        unprefixed selectors this once used matched nothing, so the story showed
        the desktop nav on a wide screen.
        rst:md:flex → desktop nav (must stay hidden)
        rst:md:hidden → hamburger + mobile panel items (must show)
        rst:flex rst:md:hidden → the same, where it lays out as a row
      */}
      <style>{`
        .navbar-mobile-demo .rst\\:md\\:flex               { display: none  !important; }
        .navbar-mobile-demo .rst\\:md\\:hidden             { display: block !important; }
        .navbar-mobile-demo .rst\\:flex.rst\\:md\\:hidden  { display: flex  !important; }
      `}</style>
      <div className="navbar-mobile-demo">
        <InteractiveWrapper args={args} />
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          "Renders in a 375 px container with scoped CSS overrides that force Tailwind's mobile breakpoint classes, so no viewport addon is required and it works on the Docs page too. Click the hamburger to open the panel; tapping anywhere outside dismisses it.",
      },
    },
  },
};

export const GuestState: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    variant: "default",
    activePath: "/schedule",
    // No `user`, so this renders the guest state with a Log In button
    onLogin: () => alert("navigate to /auth"),
  },
  parameters: {
    docs: {
      description: {
        story:
          "When no `user` is provided the Navbar renders a *Log In* button. Pass `onLogin` to make it functional; without it the button renders but does nothing. The same button is also surfaced in the mobile slide-out panel.",
      },
    },
  },
};

export const CustomActions: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    variant: "default",
    activePath: "/schedule",
    // Intentionally no `user`, `onLogout`, or `onInboxClick`: actions replaces all of that
    actions: (
      <div className="rst:flex rst:items-center rst:gap-3">
        <a
          href="/login"
          className="rst:text-sm rst:text-gray-600 rst:dark:text-gray-300 rst:hover:text-gray-900 rst:dark:hover:text-white rst:transition-colors"
        >
          Sign In
        </a>
        <a
          href="/signup"
          className="rst:rounded-md rst:bg-primary-600 rst:px-4 rst:py-1.5 rst:text-sm rst:font-semibold rst:text-white rst:hover:bg-primary-700 rst:transition-colors"
        >
          Get Started
        </a>
      </div>
    ),
  },
  parameters: {
    docs: {
      description: {
        story:
          "When the `actions` prop is provided it completely replaces the built-in user menu and *Log In* button on desktop, and the user section in the mobile slide-out panel. Use this to plug in any custom auth UI (framework links, OAuth buttons, loading skeletons) without forking the component.",
      },
    },
  },
};

export const CustomBrandElement: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    variant: "transparent",
    position: "fixed",
    user: mockUser,
    brandElement: (
      <span style={{ fontSize: "0.75rem", letterSpacing: "0.15em", color: "#818cf8" }}>
        <span style={{ fontWeight: 700 }}>HARBOR</span>
        <span style={{ fontWeight: 200 }}> LANE</span>
      </span>
    ),
  },
  render: (args) => (
    <InteractiveWrapper
      args={args}
      className="rst:bg-linear-to-br rst:from-indigo-950 rst:via-zinc-900 rst:to-black rst:min-h-125"
    >
      <div className="rst:pt-32 rst:px-8 rst:text-white rst:text-center">
        <h1 className="rst:text-5xl rst:font-extrabold rst:tracking-tight rst:opacity-30">Page Content</h1>
      </div>
    </InteractiveWrapper>
  ),
  parameters: {
    docs: {
      description: {
        story:
          "The `brandElement` prop replaces the plain brand name `<span>` with arbitrary markup, allowing mixed font weights, custom colors, and any other styling a string cannot express. The logo image is always rendered alongside it. Inline styles are used here to avoid conflicts with host-app CSS resets.",
      },
    },
  },
};

export const CustomAvatarColor: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    variant: "default",
    activePath: "/schedule",
    user: { initials: "MS", notificationCount: 0, avatarColor: "teal" },
  },
  parameters: {
    docs: {
      description: {
        story:
          "When `user.avatarColor` is set, the initials avatar uses that color scheme instead of the default `primary`. If `user.avatarSrc` is also provided, the color only shows as a fallback when the image fails to load.",
      },
    },
  },
};

export const NavItemBadge: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: [
      { label: "Schedule", path: "/schedule" },
      {
        label: "Quick Vote",
        path: "/vote",
        badge: (
          <Badge variant="primary" fill="light" size="xs">
            New
          </Badge>
        ),
      },
      { label: "Settings", path: "/settings" },
    ],
    variant: "default",
    user: mockUser,
  },
  parameters: {
    docs: {
      description: {
        story:
          "Each `NavItem` accepts an optional `badge` prop: any ReactNode rendered inline after the link label. Use it for \"New\" labels, version tags, or status indicators. The badge appears in both the desktop nav and the mobile slide-out panel.",
      },
    },
  },
};

export const NavActionsSlot: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    variant: "transparent",
    position: "fixed",
    user: mockUser,
    navActions: (
      <button
        aria-label="Search"
        className="rst:flex rst:h-8 rst:w-8 rst:cursor-pointer rst:items-center rst:justify-center rst:rounded-full rst:text-gray-300 rst:hover:bg-white/10 rst:hover:text-white rst:transition-colors"
        onClick={() => alert("search clicked")}
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="rst:h-4 rst:w-4" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
        </svg>
      </button>
    ),
  },
  render: (args) => (
    <InteractiveWrapper
      args={args}
      className="rst:bg-linear-to-br rst:from-indigo-950 rst:via-zinc-900 rst:to-black rst:min-h-125"
    >
      <div className="rst:pt-32 rst:px-8 rst:text-white rst:text-center">
        <h1 className="rst:text-5xl rst:font-extrabold rst:tracking-tight rst:opacity-30">Page Content</h1>
      </div>
    </InteractiveWrapper>
  ),
  parameters: {
    docs: {
      description: {
        story:
          "The `navActions` prop renders custom content between the nav links and the user menu on desktop, and above the nav links in the mobile slide-out panel. The user menu is unaffected. The canonical use-case is a persistent search icon that only appears after the page's hero search scrolls above the fold.",
      },
    },
  },
};

export const SlotClosesMobilePanel: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    activePath: "/leagues",
    variant: "default",
    user: mockUser,
    navActions: ({ close }: { close: () => void }) => (
      <a
        href="#help"
        onClick={close}
        className="rst:text-sm rst:font-medium rst:text-primary-600 rst:hover:underline rst:dark:text-primary-400"
      >
        Help
      </a>
    ),
  },
  render: (args) => (
    <div style={{ width: 375, maxWidth: "100%", position: "relative", margin: "0 auto" }}>
      <style>{`
        .navbar-mobile-demo .rst\\:md\\:flex               { display: none  !important; }
        .navbar-mobile-demo .rst\\:md\\:hidden             { display: block !important; }
        .navbar-mobile-demo .rst\\:flex.rst\\:md\\:hidden  { display: flex  !important; }
      `}</style>
      <div className="navbar-mobile-demo">
        <InteractiveWrapper args={args} />
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          "The built-in nav items dismiss the mobile panel themselves, but `actions` and `navActions` hold content the nav cannot introspect — a router link in either one navigates with the nav still mounted in the layout, leaving the panel open over the new page. Two things fix that: the panel closes on its own whenever `activePath` changes, and both slots accept a function form that hands you `close`. This story uses the function form; open the hamburger and click **Help**.",
      },
    },
  },
};

/* A slot that switches on where it's drawn: an account menu in the bar, and
   its rows listed in the menu, where a menu opened from inside the menu would
   be one step too many. */
const accountByPlacement = ({ close, placement }: { close: () => void; placement: NavbarSlotPlacement }) =>
  placement === "bar" ? (
    <Menu>
      <MenuButton size="sm" variant="outline" colorScheme="neutral">
        Account
      </MenuButton>
      <MenuItems align="end" offset={8}>
        <MenuItem href="#profile">Profile</MenuItem>
        <MenuItem href="#billing">Billing</MenuItem>
        <MenuItem onSelect={() => {}}>Sign out</MenuItem>
      </MenuItems>
    </Menu>
  ) : (
    <div className="rst:grid rst:gap-2">
      <Button variant="ghost" colorScheme="neutral" className="rst:w-full rst:justify-start" onClick={close}>
        Profile
      </Button>
      <Button variant="ghost" colorScheme="neutral" className="rst:w-full rst:justify-start" onClick={close}>
        Billing
      </Button>
      <Button variant="outline" colorScheme="neutral" className="rst:w-full rst:justify-center" onClick={close}>
        Sign out
      </Button>
    </div>
  );

/* The root's text size, set for the story's own frame and put back after.
   Only in a frame of its own (`inline: false`): on the docs page every inline
   story shares one root. */
function RootText({ percent, children }: { percent: number; children: ReactNode }) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const was = root.style.fontSize;
    root.style.fontSize = `${percent}%`;
    return () => {
      root.style.fontSize = was;
    };
  }, [percent]);
  return <>{children}</>;
}

export const SlotsByPlacement: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    activePath: "/leagues",
    variant: "default",
    actions: accountByPlacement,
  },
  render: (args) => <InteractiveWrapper args={args} className="rst:bg-gray-50 rst:dark:bg-gray-950 rst:min-h-80" />,
  parameters: {
    docs: {
      story: { inline: false, height: "340px" },
      description: {
        story:
          "`actions` and `navActions` each take a function, called once for the bar and once for the menu with `placement`, `\"bar\"` or `\"menu\"`. This one draws an account menu in the bar and lists its rows in the menu. At 100% text the bar has room for its links from 768px, so here the bar shows its copy; narrow the window and the menu shows the other.",
      },
    },
  },
};

export const SlotsByPlacementAtLargeText: Story = {
  args: SlotsByPlacement.args,
  render: (args) => (
    <RootText percent={200}>
      <InteractiveWrapper args={args} className="rst:bg-gray-50 rst:dark:bg-gray-950 rst:min-h-80" />
    </RootText>
  ),
  parameters: {
    docs: {
      story: { inline: false, height: "860px" },
      description: {
        story:
          "The same slot with the page's text at 200%, in a frame of its own. At this size the bar is too tight for its links below 1,536px, so the menu takes their place on a laptop too: open it, and the slot has drawn its menu copy there. A slot that switched at 768px on its own would show its account menu inside Navbar's menu here.",
      },
    },
  },
};

export const WithUserMenuItems: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    variant: "default",
    activePath: "/schedule",
    user: mockUser,
    userMenuItems: [{ label: "Admin", path: "/admin" }],
  },
  parameters: {
    docs: {
      description: {
        story:
          "Pass `userMenuItems` to inject role-gated links into the avatar dropdown on desktop (above Log Out) and into the mobile panel nav section (below the main items, separated by a divider). Items are only rendered when `user` is provided; they are silently ignored for guests. **Click the avatar** to see the Admin link in the dropdown.",
      },
    },
  },
};

export const CustomLogoSize: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    variant: "default",
    activePath: "/schedule",
    logoSize: "2.75rem",
    logoClassName: "rounded-full",
  },
  parameters: {
    docs: {
      description: {
        story:
          "`logoSize` accepts any CSS length (`\"2.75rem\"`) or a bare number read as pixels. `logoClassName` replaces the default rounding rather than adding to it, so a circular mark can pass `rounded-full` and a square one an empty string. Both default to the previous hard-coded `h-8 w-8 rounded-md`, so existing usage is unchanged.",
      },
    },
  },
};

export const Translated: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: [
      { label: "Calendario", path: "/schedule" },
      { label: "Mis ligas", path: "/leagues" },
    ],
    activePath: "/schedule",
    user: { ...mockUser, notificationCount: 2 },
    onInboxClick: () => {},
    onLogout: () => {},
    onThemeToggle: () => {},
    labels: {
      openMainMenu: "Abrir el menú",
      closeMainMenu: "Cerrar el menú",
      openUserMenu: "Abrir el menú de usuario",
      logIn: "Entrar",
      logOut: "Salir",
      darkMode: "Modo oscuro",
      pendingInvitations: "Invitaciones pendientes",
      inbox: (count) => `Bandeja (${count})`,
    },
  },
  parameters: {
    docs: {
      description: {
        story:
          "Every word the Navbar writes itself is an entry in `labels`, with an English default: the menu buttons' names, Log In and Log Out, the theme row, and the inbox in the user menu and the menu panel. Pass any of them and the rest stay English. Open the user menu, or narrow the window and open the menu, to see them.",
      },
    },
  },
};

/* A wide lockup, mark and wordmark in one image, drawn inline so the story
   needs no network. */
const mockLockup =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='32' viewBox='0 0 240 32'%3E%3Crect width='32' height='32' rx='6' fill='%234F46E5'/%3E%3Ctext x='44' y='23' font-family='system-ui,sans-serif' font-size='20' font-weight='700' fill='%234F46E5'%3ETidewater%3C/text%3E%3C/svg%3E";

export const WideLogo: Story = {
  args: {
    logoSrc: mockLockup,
    logoHeight: "2rem",
    logoWidth: "15rem",
    logoClassName: "",
    brandName: "Tidewater",
    brandElement: <span className="rst:sr-only">Tidewater</span>,
    items: defaultItems,
    variant: "default",
    activePath: "/schedule",
  },
  parameters: {
    docs: {
      description: {
        story:
          "A logo that isn't square takes `logoHeight` (or `logoWidth`) in place of `logoSize`, and keeps its own proportions; the menu panel's copy takes the same box. Here a 240 by 32 lockup is `2rem` by `15rem`: set both sides when you know the ratio, so the box is held before the image loads and the name beside it doesn't move. A box that doesn't match the image fits it inside, against the start edge, rather than stretching it. `logoHeight` alone works too, with the width following the image once it loads. Where the lockup already carries the name, keep the name for screen readers in a visually hidden `brandElement`: the logo's alt stays empty either way.",
      },
    },
  },
};

export const ThemeModeAuto: Story = {
  args: {
    logoSrc: mockLogo,
    brandName: "Tidewater",
    items: defaultItems,
    variant: "default",
    activePath: "/schedule",
    user: mockUser,
    themeMode: "auto",
  },
  render: (args) => (
    <div className="dark">
      <div className="rst:bg-gray-950 rst:min-h-75">
        <Navbar {...args} />
        <div className="rst:p-12 rst:text-center rst:font-bold rst:text-3xl rst:text-gray-400 rst:opacity-40">
          Ancestor carries .dark
        </div>
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          "`themeMode=\"auto\"` follows the nearest ancestor carrying the `.dark` class, so a class-based dark app does not have to wire the nav into its theme state. Without it the mode is inferred from `variant`, which renders near-black links on a black bar until `themeMode` is passed manually. This story sets `.dark` on a wrapper and passes no theme state at all.",
      },
    },
  },
};

/**
 * The mobile panel's theme row is a `switch`: one tab stop, its state in
 * `aria-checked`, toggled by a click, Space or Enter, once each.
 */
export const MobileThemeSwitch: Story = {
  args: { ...MobileView.args },
  render: MobileView.render,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /open main menu/i }));
    const page = within(document.body);
    const row = await page.findByRole("switch", { name: "Dark Mode" });
    /* Once the panel has taken focus, a frame after it opens: a key pressed
       sooner could land on its close button instead. */
    await waitFor(() => expect(page.getByRole("button", { name: "Close menu" })).toHaveFocus());
    await expect(row).toHaveAttribute("aria-checked", "false");
    await expect(row).toHaveAttribute("tabindex", "0");
    await expect(row.querySelector("button, input, a, [tabindex]")).toBeNull();
    await expect(within(row).getByTestId("navbar-theme-track")).toHaveAttribute("aria-hidden", "true");

    await userEvent.click(row);
    await expect(row).toHaveAttribute("aria-checked", "true");
    row.focus();
    await userEvent.keyboard(" ");
    await expect(row).toHaveAttribute("aria-checked", "false");
    await userEvent.keyboard("{Enter}");
    await expect(row).toHaveAttribute("aria-checked", "true");
  },
};
