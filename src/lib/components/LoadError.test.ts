import { render, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { LoadError as LoadFailure } from "../data/loader";
import LoadError from "./LoadError.svelte";

test("names what failed and offers a retry", async () => {
  const onretry = vi.fn();
  render(LoadError, { error: new LoadFailure("elections/state-rep.json", "HTTP 503"), onretry });
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Could not load the State Representative election history (data/elections/state-rep.json): HTTP 503.",
  );
  await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
  expect(onretry).toHaveBeenCalledOnce();
});
