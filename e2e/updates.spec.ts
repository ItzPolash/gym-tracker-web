import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { createHash } from "node:crypto";

test("an installed app picks up releases without losing workouts or an open editor", async ({
  page,
  context,
}) => {
  const base = "/gym-tracker-web/";
  const dist = join(process.cwd(), "dist");
  const index = await readFile(join(dist, "index.html"), "utf8");
  const worker = await readFile(join(dist, "sw.js"), "utf8");
  let release = 1;
  // Serve actual production assets but vary the index and its precache revision
  // to simulate successive deployments on the same origin.
  const contentTypes: Record<string, string> = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".webmanifest": "application/manifest+json",
  };
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, "http://localhost").pathname;
    if (!path.startsWith(base)) {
      res.writeHead(404).end();
      return;
    }
    const name = path.slice(base.length) || "index.html";
    if (name.includes("..")) {
      res.writeHead(404).end();
      return;
    }
    const html = index.replace(
      "<title>Gym Track</title>",
      `<title>Gym Track ${release}</title>`,
    );
    const revision = createHash("md5").update(html).digest("hex");
    try {
      let body: string | Buffer;
      if (name === "index.html") body = html;
      else if (name === "sw.js") {
        body = worker.replace(
          /url:"index\.html",revision:"[^"]+"/,
          `url:"index.html",revision:"${revision}"`,
        );
      } else body = await readFile(join(dist, name));
      res
        .writeHead(200, {
          "Content-Type":
            contentTypes[extname(name)] ?? "application/octet-stream",
          "Cache-Control": "no-store",
        })
        .end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string")
    throw Error("Test server did not start");
  const url = `http://127.0.0.1:${address.port}${base}`;
  try {
    await page.goto(url);
    await expect(page).toHaveTitle("Gym Track 1");
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBe(true);
    await page.getByRole("button", { name: "Routines", exact: true }).click();
    await page.getByRole("button", { name: "New routine" }).click();
    await page
      .getByLabel("Routine name", { exact: true })
      .fill("Keep this routine");
    await page.getByLabel("Exercise name", { exact: true }).fill("Squat");
    await page
      .getByRole("button", { name: "Save routine", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Keep this routine", exact: true }),
    ).toBeVisible();

    release = 2;
    // The first reload can still be intercepted by the old service worker.
    // The new controller should trigger a second reload on Home automatically.
    await page.reload();
    await expect(page).toHaveTitle("Gym Track 2", { timeout: 20000 });
    await page.getByRole("button", { name: "Routines", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Keep this routine", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "New routine" }).click();
    await page
      .getByLabel("Routine name", { exact: true })
      .fill("Unsaved draft");

    release = 3;
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.getByText(/Update ready\. Return to Home/)).toBeVisible({
      timeout: 20000,
    });
    await expect(page.getByLabel("Routine name", { exact: true })).toHaveValue(
      "Unsaved draft",
    );
    await expect(page).toHaveTitle("Gym Track 2");
    await page.getByLabel("Exercise name", { exact: true }).fill("Press");
    await page
      .getByRole("button", { name: "Save routine", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Unsaved draft", exact: true }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Go to Home" }).click();
    await expect(page).toHaveTitle("Gym Track 3");

    await context.setOffline(true);
    await page.reload();
    await expect(page).toHaveTitle("Gym Track 3");
    await page.getByRole("button", { name: "Routines", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Keep this routine", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Unsaved draft", exact: true }),
    ).toBeVisible();
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
