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
});
