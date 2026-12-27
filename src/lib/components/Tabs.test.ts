import { render, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import TabsHarness from "../../test/TabsHarness.svelte";

test("tabs follow the ARIA tabs pattern from the keyboard", async () => {
  const user = userEvent.setup();
  render(TabsHarness);
  const tablist = screen.getByRole("tablist", { name: "Test details" });
  expect(tablist).toBeInTheDocument();
  const tabs = screen.getAllByRole("tab");
  expect(tabs.map((t) => t.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
  expect(screen.getByRole("tabpanel")).toHaveAccessibleName("Overview");

  await user.tab();
  expect(tabs[0]).toHaveFocus();
  await user.keyboard("{ArrowRight}");
  expect(tabs[1]).toHaveFocus();
  expect(tabs[1]).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("tabpanel")).toHaveTextContent("Showing elections");

  await user.keyboard("{End}");
  expect(tabs[2]).toHaveFocus();
  expect(screen.getByRole("tabpanel")).toHaveTextContent("Showing places");
  await user.keyboard("{ArrowRight}");
  expect(tabs[0]).toHaveFocus();
  await user.keyboard("{ArrowLeft}");
  expect(tabs[2]).toHaveFocus();
  await user.keyboard("{Home}");
  expect(tabs[0]).toHaveFocus();
  expect(tabs[0]).toHaveAttribute("aria-selected", "true");

  // Tab leaves the tab list for the panel; only one tab is a tab stop.
  await user.tab();
  expect(screen.getByRole("tabpanel")).toHaveFocus();
});
