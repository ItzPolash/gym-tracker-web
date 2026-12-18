import { test, expect } from "@playwright/test";
test("mobile routine, resumed offline workout, history, backup and restore", async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Routines", exact: true })
    .click();
  await page.getByRole("button", { name: "New routine" }).click();
  await page.getByLabel("Routine name", { exact: true }).fill("Push day");
  await page.getByLabel("Exercise name", { exact: true }).fill("Bench press");
  await page.getByLabel("Exercise 1 set 1 weight", { exact: true }).fill("40");
  await page.getByLabel("Exercise 1 set 1 reps", { exact: true }).fill("8");
  await page.getByRole("button", { name: "Save routine", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Push day", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Start / resume workout" }).click();
  await expect(
    page.getByLabel("Bench press set 1 weight", { exact: true }),
  ).toHaveValue("40");
  await page.getByLabel("Bench press set 1 complete", { exact: true }).click();
  await expect(
    page.getByLabel("Bench press set 1 complete", { exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await page.getByRole("button", { name: "Resume workout" }).click();
  await expect(
    page.getByLabel("Bench press set 1 complete", { exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: /Ready for offline use|Offline app installed/ }),
  ).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: /Show up\. Get stronger\./ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resume workout" }).click();
  await page.getByLabel("Bench press set 2 weight", { exact: true }).fill("45");
  await page.getByLabel("Bench press set 2 reps", { exact: true }).click();
  await expect(
    page.getByLabel("Bench press set 2 weight", { exact: true }),
  ).toHaveValue("45");
  await page.getByLabel("Bench press set 2 complete", { exact: true }).click();
  await expect(
    page.getByLabel("Bench press set 2 complete", { exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Finish workout", exact: true })
    .click();
  await expect(
    page.getByText("WORKOUT COMPLETE", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "History", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Push day", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("2 completed sets · 770 kg", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Calendar", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Push day", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  await page.getByLabel("Theme", { exact: true }).selectOption("light");
  await expect(page.locator("html")).toHaveClass("light");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export backup" }).click();
  const download = await downloadPromise;
  const file = await download.path();
  expect(file).toBeTruthy();
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Restore a Gym Track JSON backup").setInputFiles(file!);
  await expect(page.getByText("Backup restored successfully.")).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Routines", exact: true })
    .click();
  await page.getByRole("button", { name: "Start / resume workout" }).click();
  await expect(
    page.getByLabel("Bench press set 2 weight", { exact: true }),
  ).toHaveValue("45");
  await page.screenshot({
    path: "test-results/mobile-workout.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
