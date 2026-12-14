import path from "node:path";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test.describe("Variant explorer", () => {
  test("loads built-in sample and supports CSV export", async ({ page }) => {
    await page.goto("/variants");

    await page.getByRole("button", { name: "Load Sample VCF" }).click();

    await expect(page.getByText("Loaded sample VCF with 2162 variants.")).toBeVisible();
    await expect(page.locator("tbody tr").first()).toBeVisible();

    const chromosomeSelect = page.locator('label:has-text("Chromosome") select');
    const options = await chromosomeSelect.locator("option").allTextContents();
    const firstChromosome = options.find((value) => value !== "ALL");

    if (firstChromosome) {
      await chromosomeSelect.selectOption(firstChromosome);
      await expect(page.locator("tbody tr").first()).toBeVisible();
    }

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("filtered-variants.csv");
  });

  test("uploads a local VCF file", async ({ page }) => {
    await page.goto("/variants");

    const fixturePath = path.resolve(process.cwd(), "public/filtered-variants.vcf");
    await page.locator('input[type="file"]').setInputFiles(fixturePath);

    await expect(page.getByText("Loaded filtered-variants.vcf with 2162 variants.")).toBeVisible();
    await expect(page.locator("tbody tr").first()).toBeVisible();
  });

  test("shows rejection diagnostics and exports only selected synthetic records", async ({ page }) => {
    await page.goto("/variants");
    await page.locator('input[type="file"]').setInputFiles("tests/fixtures/vcf/malformed.vcf");
    await expect(page.getByText(/Rejected 3 record\(s\)/)).toBeVisible();
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.getByText(/Line 3: Position must be a positive safe integer/)).toBeVisible();

    await page.locator('input[type="file"]').setInputFiles("tests/fixtures/vcf/synthetic.vcf");
    await expect(page.getByText("Loaded synthetic.vcf with 10 variants.")).toBeVisible();
    await expect(page.locator("tbody tr")).toHaveCount(10);
    await page.getByLabel("Variant Type").selectOption("Mixed");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    const download = await downloadPromise;
    const actual = await readFile(await download.path(), "utf8");
    const expected = await readFile("tests/fixtures/vcf/mixed.expected.csv", "utf8");
    expect(actual + "\n").toBe(expected);
  });

  test("paginates the sample, keeping summary and CSV scoped to all matches", async ({ page }) => {
    await page.goto("/variants");
    await page.getByRole("button", { name: "Load Sample VCF" }).click();
    await expect(page.getByText("Loaded sample VCF with 2162 variants.")).toBeVisible();
    await expect(page.locator("tbody tr")).toHaveCount(100);
    await expect(page.getByText("Showing 1–100 of 2162 records")).toBeVisible();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText("Showing 101–200 of 2162 records")).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    const csv = await readFile(await (await downloadPromise).path(), "utf8");
    expect(csv.split("\n")).toHaveLength(2163);
  });

  test("local selection supersedes a delayed sample request without uploading genomic data", async ({ page }) => {
    let unblock: () => void = () => undefined;
    const release = new Promise<void>(resolve => { unblock = resolve; });
    let requested: () => void = () => undefined;
    const started = new Promise<void>(resolve => { requested = resolve; });
    let markFinished: () => void = () => undefined;
    const finished = new Promise<void>(resolve => { markFinished = resolve; });
    const outgoing: string[] = [];
    await page.route("**/filtered-variants.vcf", async route => {
      requested();
      try {
        await release;
        await route.fulfill({ status: 200, body: "invalid old sample" }).catch(() => undefined);
      } finally {
        markFinished();
      }
    });
    try {
      await page.goto("/variants");
      const origin = new URL(page.url()).origin;
      // Include worker-originated HTTP requests, not only page requests.
      // Never log payloads, query strings or local genomic content.
      page.context().on("request", request => {
        const url = new URL(request.url());
        if (!["http:", "https:"].includes(url.protocol)) return;
        const unexpected = !["GET", "HEAD", "OPTIONS"].includes(request.method()) ||
          url.origin !== origin || url.pathname.startsWith("/api/") || Boolean(request.postData());
        if (unexpected) outgoing.push(`${request.method()} ${url.origin === origin ? url.pathname : "[external origin]"}`);
      });
      await page.getByRole("button", { name: "Load Sample VCF" }).click();
      await started;
      await page.locator('input[type="file"]').setInputFiles("tests/fixtures/vcf/synthetic.vcf");
      await expect(page.getByText("Loaded synthetic.vcf with 10 variants.")).toBeVisible();
      unblock();
      await finished;
      await expect(page.getByText("Loaded synthetic.vcf with 10 variants.")).toBeVisible();
      await expect(page.locator("tbody tr")).toHaveCount(10);
      expect(outgoing).toEqual([]);
    } finally {
      unblock();
    }
  });
});
