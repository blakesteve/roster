import { useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Sheet } from "./Sheet";
import { Dialog } from "../Dialog/Dialog";
import { PageRegions } from "../../../test/PageRegions";
import { realInputOrSkip } from "../../../test/real-input";
import { untilFrame } from "../../../test/settle";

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
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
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
        await untilFrame(() => (outer === "sheet" ? /^Close in Table$/ : / in Table$/).test(where()), `focus in Table, at ${where()}`);
        await real.commands.realClick('[data-check="report"]');
        await untilFrame(() => where() === "Close in Report", `focus on Report's Close, at ${where()}`);
        if (!during) {
          await untilFrame(() => !named("Table"), "the table's sheet gone");
          leaving = !!panel();
          break;
        }
        /* Its leave starts within a frame or two; 30 frames is far past
           that on any runner. */
        leaving = await untilFrame(panel, "the table's leave", 30).then(
          () => true,
          () => false,
        );
        if (leaving) break;
        misses += 1;
        /* Back to the start: Report closed (which opens the table's sheet
           again), then the table's, and nothing left open. */
        while (named("Report") || named("Table")) {
          await real.commands.realPress(["Escape"]);
          await untilFrame(() => !document.querySelector('[role="dialog"] [data-enter], [role="dialog"] [data-leave]'), "the sheets at rest", 600);
          await frame();
          await frame();
        }
      }
      if (way === "Escape") await real.commands.realPress(["Escape"]);
      else {
        const close = named("Report")!.querySelector<HTMLElement>('button[aria-label="Close"]')!;
        close.setAttribute("data-close-report", "");
        await real.commands.realClick("[data-close-report]");
      }
      /* Report gone, then 25 frames more for any focus that's coming. Counted
         in frames, so a slow runner waits as long in its own terms. */
      const trail: string[] = [];
      for (let i = 0; i < 600 && named("Report"); i++) {
        trail.push(where());
        await frame();
      }
      for (let i = 0; i < 25; i++) {
        trail.push(where());
        await frame();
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
