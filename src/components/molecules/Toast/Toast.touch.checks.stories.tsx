import { useEffect } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Toaster } from "./Toaster";
import { toast } from "./toast-api";
import { Button } from "../../atoms/Button/Button";
import { realInputOrSkip } from "../../../test/real-input";

/**
 * A finger on a leaving toast, in Chromium and WebKit with a touch screen:
 * a tap on its action, and a second tap 100ms into the fade, where the faded
 * button still is, runs it once. Through 5.32.0 the second ran it again. The
 * button is one the app put in the message, as before `action`, so the check
 * says the same thing on `main`.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Molecules/Toast/Touch checks",
  tags: ["!dev", "!autodocs", "touch"],
  parameters: { layout: "padded" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function Page() {
  useEffect(() => {
    toast.remove();
    return () => {
      toast.remove();
    };
  }, []);
  return <Toaster position="bottom-center" />;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const ATapDuringTheFadeLandsNowhere: Story = {
  render: () => <Page />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    await real.page.viewport(375, 700);
    let runs = 0;
    toast.success(
      (t) => (
        <span>
          Deleted Wildcats.{" "}
          <Button
            size="sm"
            variant="outline"
            colorScheme="neutral"
            data-check="action"
            onClick={() => {
              runs++;
              toast.dismiss(t.id);
            }}
          >
            Undo
          </Button>
        </span>
      ),
      { duration: 10_000 },
    );
    let button: HTMLElement | null = null;
    await waitFor(() => {
      button = document.querySelector<HTMLElement>('[data-check="action"]');
      expect(button, "no Undo button in the toast").not.toBeNull();
    });
    await wait(400);
    await real.commands.realTap('[data-check="action"]');
    await wait(100);
    await expect(button!.closest("[aria-live]")!.className).toContain("rst:opacity-0");
    await real.commands.realTap('[data-check="action"]');
    await wait(300);
    await expect(runs, "taps that ran").toBe(1);
  },
};
