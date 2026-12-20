import { useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Sheet } from "./Sheet";
import { Dialog } from "../Dialog/Dialog";
import { PageRegions } from "../../../test/PageRegions";
import { realInputOrSkip } from "../../../test/real-input";

/**
 * A sheet opened from another overlay, closed while that overlay is still
 * leaving, checked with real keys and a real mouse in Chromium and WebKit at
 * 375px.
 *
 * Report, in the table's sheet, closes the table's sheet and opens its own.
 * Closing Report opens the table's sheet again, and the app gives focus back
 * to Report once Report has left (`onAfterClose`). Closed while the table's
 * sheet is still leaving, that open turns the leave around, so the table's
 * sheet never left: it becomes the top dialog again when Report goes. Through
 * 5.31.1, Headless UI ran the table sheet's initial focus again then, and
 * because Sheet always handed it a target (Close, by default), it moved focus
 * from Report to Close. Headless UI keeps focus that's already inside only
 * when it's given no target.
 *
 * - **Closed during the leave, focus stays on Report,** by Escape and by
 *   Report's Close. The leave is held open (a 3s `data-leave` duration on
 *   the table's panel), and the check waits until the table's sheet is
 *   leaving before Report closes, so the race is in the check rather than
 *   in a wait. If Headless UI skips the leave, there is no race, and the
 *   scenario runs again, up to three times. The twin is `main`, where focus
 *   ends on Close.
 * - **Closed after the leave, focus stays on Report,** as it always did.
 *   The table's sheet opens fresh, its Close takes focus, and the app's
 *   give-back moves it on.
 * - **A Dialog in the table's place keeps Report too.** Roster's Dialog hands
 *   Headless UI no target, so its guard applies: the same check, as a guard
 *   rather than a twin.
 * - **A fresh open still focuses a Sheet's Close,** the ruled default.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Organisms/Sheet/Top again checks",
  tags: ["!dev", "!autodocs", "real-input"],
  parameters: { layout: "padded" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Outer = "sheet" | "dialog";
const HOLD = ".hold-leave[data-leave]{transition-duration:3000ms!important}";

function Table({ outer, hold }: { outer: Outer; hold: boolean }) {
  const [table, setTable] = useState(false);
  const [report, setReport] = useState(false);
  const [reportMounted, setReportMounted] = useState(false);
  const reportButton = useRef<HTMLButtonElement>(null);
  const inside = (
    <button
      type="button"
      ref={reportButton}
      data-check="report"
      onClick={() => {
        setTable(false);
        setReportMounted(true);
        setReport(true);
      }}
    >
      Report
    </button>
  );
  const common = { isOpen: table, onClose: () => setTable(false), title: "Table", className: hold ? "hold-leave" : undefined };
  return (
    <PageRegions>
      <style>{HOLD}</style>
      <button type="button" data-check="open-table" onClick={() => setTable(true)}>
        Open the table
      </button>
      {outer === "sheet" ? <Sheet {...common}>{inside}</Sheet> : <Dialog {...common}>{inside}</Dialog>}
      {reportMounted && (
        <Sheet
          isOpen={report}
          title="Report"
          onClose={() => {
            setReport(false);
            setTable(true);
          }}
          onAfterClose={() => {
            setReportMounted(false);
            reportButton.current?.focus();
          }}
        >
          <p>Why are you reporting this?</p>
        </Sheet>
      )}
    </PageRegions>
  );
}

const named = (name: string) => [...document.querySelectorAll('[role="dialog"]')].find((d) => d.querySelector("h2")?.textContent === name) ?? null;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const where = () => {
  const el = document.activeElement as HTMLElement | null;
  if (!el || el === document.body) return "body";
  if (el.dataset.check) return el.dataset.check;
  for (const name of ["Table", "Report"]) if (named(name)?.contains(el)) return `${el.getAttribute("aria-label") ?? el.tagName.toLowerCase()} in ${name}`;
  return el.tagName.toLowerCase();
};

type Way = "Escape" | "Close";
function check(outer: Outer, way: Way, during: boolean): Story {
  return {
    render: () => <Table outer={outer} hold={during} />,
    play: async () => {
      const real = realInputOrSkip();
      if (!real) return;
      await real.page.viewport(375, 700);
      const panel = () => named("Table")?.querySelector("[data-leave]") ?? null;
      /* The race, held: the table's sheet still there and leaving when
         Report closes. Its leave starts a frame or so after Report takes
         focus, so the check waits for it; and now and then Headless UI skips
         a transition outright, which leaves no race to check, so then the
         scenario runs again from the start (`misses` counts those). */
      let leaving = false;
      let misses = 0;
      for (let attempt = 0; attempt < 3; attempt++) {
        await real.commands.realClick('[data-check="open-table"]');
        /* A fresh open: a Sheet's Close, the ruled default; a Dialog's own. */
        await waitFor(() => expect(where()).toMatch(outer === "sheet" ? /^Close in Table$/ : / in Table$/));
        await real.commands.realClick('[data-check="report"]');
        await waitFor(() => expect(where()).toBe("Close in Report"));
        if (!during) {
          await waitFor(() => expect(named("Table")).toBeNull(), { timeout: 3000 });
          leaving = !!panel();
          break;
        }
        leaving = await waitFor(() => expect(panel()).not.toBeNull(), { timeout: 1000 }).then(
          () => true,
          () => false,
        );
        if (leaving) break;
        misses += 1;
        /* Back to the start: Report closed (which opens the table's sheet
           again), then the table's, and nothing left open. */
        while (named("Report") || named("Table")) {
          await real.commands.realPress(["Escape"]);
          await waitFor(() => expect(document.querySelector('[role="dialog"] [data-enter], [role="dialog"] [data-leave]')).toBeNull(), { timeout: 4000 });
          await wait(50);
        }
      }
      if (way === "Escape") await real.commands.realPress(["Escape"]);
      else {
        const close = named("Report")!.querySelector<HTMLElement>('button[aria-label="Close"]')!;
        close.setAttribute("data-close-report", "");
        await real.commands.realClick("[data-close-report]");
      }
      /* Report gone, then long enough for any focus that's coming. */
      const trail: string[] = [];
      const t0 = performance.now();
      while (named("Report") && performance.now() - t0 < 5000) {
        trail.push(where());
        await wait(16);
      }
      for (let i = 0; i < 25; i++) {
        trail.push(where());
        await wait(16);
      }
      const log = JSON.stringify({ outer, way, during, leaving, misses, end: where(), trail: trail.filter((f, i) => f !== trail[i - 1]) });
      console.info(`TOP AGAIN ${log}`);
      await expect(leaving, log).toBe(during);
      await expect(!!named("Table"), log).toBe(true);
      await expect(where(), log).toBe("report");
    },
  };
}

export const ClosedByEscapeDuringTheLeaveFocusStaysOnReport = check("sheet", "Escape", true);
export const ClosedByCloseDuringTheLeaveFocusStaysOnReport = check("sheet", "Close", true);
export const ClosedByEscapeAfterTheLeaveFocusStaysOnReport = check("sheet", "Escape", false);
export const ClosedByCloseAfterTheLeaveFocusStaysOnReport = check("sheet", "Close", false);
export const ADialogInTheTablesPlaceKeepsReport = check("dialog", "Escape", true);
