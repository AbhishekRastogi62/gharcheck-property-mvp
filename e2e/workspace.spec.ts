import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import JSZip from "jszip";

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
});
const open = async (page: Page) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Find a RERA project" })).toBeVisible();
};
async function lookup(page: Page, id: string) {
  await page.getByLabel("Project, promoter or RERA number").fill(id);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page
    .locator(".hit")
    .filter({ hasText: id })
    .first()
    .getByRole("button", { name: /Save & review|Open review/ })
    .click();
  await expect(page.getByText("Seller details match", { exact: true })).toBeVisible();
}
test("search, save, score, review, reload, compare, export and delete", async ({ page }) => {
  await open(page);
  await lookup(page, "UPRERAPRJ4115");
  await page.getByRole("navigation").getByText("RERA search").click();
  await lookup(page, "UPRERAPRJ918");
  await expect(page.getByRole("link", { name: "Uttar Pradesh RERA" })).toHaveAttribute(
    "href",
    /up-rera.in/,
  );
  await page.getByLabel("Seller’s RERA number").fill("UPRERAPRJ918");
  await page.getByLabel("Seller’s Project name").fill("ATS Allure");
  await page.getByLabel("Seller’s Promoter").fill("Different promoter");
  await expect(page.locator(".score strong")).toHaveText("67%");
  await page.getByText("Save comparison").click();
  await page.getByText("Registration and phase").click();
  await page.getByLabel("Comparison result").first().selectOption("mismatch");
  await page.getByLabel("What did you find?").first().fill("Different test phases");
  await page.getByRole("button", { name: "Save note" }).click();
  await page.reload();
  await expect(page.locator("summary").first()).toContainText("Difference found");
  await page.getByRole("link", { name: /Buyer checklist/ }).click();
  await page.getByRole("checkbox").first().check();
  await page.reload();
  await expect(page.getByText("1 of 8 complete")).toBeVisible();
  await page.getByRole("link", { name: "Open property review" }).click();
  const download = page.waitForEvent("download");
  await page.getByText("Download report").click();
  const report = await readFile(await (await download).path(), "utf8");
  expect(report).toContain("Different test phases");
  expect(report).toContain("67%");
  expect(report).toContain("[x] Confirm");
  await page.getByText("All properties").click();
  await page.getByLabel("Search saved properties").fill("UPRERAPRJ918");
  await expect(page.locator(".property")).toHaveCount(1);
  await page.getByText("Compare", { exact: true }).click();
  await expect(page.locator(".comparison")).toContainText("Different test phases");
  await page.goBack();
  await page.getByText("ATS ALLURE").click();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Delete property").click();
  await expect(page.getByText("Saved properties")).toBeVisible();
  await expect(page.getByText("ATS ALLURE")).toHaveCount(0);
});
test("legacy records survive migration and general progress stays separate", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem(
      "gharcheck-properties",
      JSON.stringify([
        {
          id: "legacy",
          projectName: "Old case",
          propertyType: "Plot",
          address: "Test",
          city: "Pune",
          builderName: "Example",
          state: "Maharashtra",
        },
      ]),
    );
    localStorage.setItem(
      "gharcheck-checks-legacy",
      JSON.stringify([{ status: "matched", summary: "Test note preserved", checkedAt: "2026-12-26" }]),
    );
    localStorage.setItem("gharcheck-checklist", "[true,true]");
    localStorage.setItem(
      "gharcheck-documents",
      JSON.stringify([{ id: "test", originalName: "Legacy.txt", extractedText: "Mortgage" }]),
    );
  });
  await page.reload();
  await expect(page.getByText("2 of 8 complete")).toBeVisible();
  await expect(page.getByText("Legacy.txt")).toBeVisible();
  await page.locator(".property").filter({ hasText: "Old case" }).click();
  await page.getByText("Registration and phase").click();
  await expect(page.getByLabel("What did you find?").first()).toHaveValue("Test note preserved");
  await page.getByRole("link", { name: /Buyer checklist/ }).click();
  await expect(page.getByText("0 of 8 complete")).toBeVisible();
});
test("state filters and portal-only entries stay distinct", async ({ page }) => {
  await open(page);
  await page.getByLabel("State or union territory").selectOption("Karnataka");
  await page.getByLabel("Project, promoter or RERA number").fill("Sunflower Springs");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.locator(".hit").first()).toContainText("PRM/KA/RERA/");
  await page.getByLabel("State or union territory").selectOption("Goa");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText("Search the authority portal")).toBeVisible();
  await expect(page.locator(".hit")).toHaveCount(0);
  await expect(page.getByText("Open Goa RERA")).toHaveAttribute("href", /rera.goa.gov.in/);
});
test("mobile routes fit, changing cases keeps progress separate and reset persists", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await open(page);
  await lookup(page, "UPRERAPRJ4115");
  await page.getByRole("navigation").getByText("RERA search").click();
  await lookup(page, "UPRERAPRJ918");
  await page.getByRole("navigation").getByText("RERA search").click();
  await page.getByRole("checkbox").nth(1).check();
  for (const name of ["RERA search", "Shortlist", "Documents", "Checklist"]) {
    await page.getByRole("navigation").getByText(name).click();
    await expect(page.locator("nav [aria-current]")).toHaveText(name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  }
  await expect(page.getByText("1 of 8 complete")).toBeVisible();
  await page.getByLabel("Selected property").selectOption({ label: "ATS RHAPSODY" });
  await expect(page.getByText("0 of 8 complete")).toBeVisible();
  await page.getByText("Local data").click();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Erase all local records").click();
  await expect(page.locator(".property")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".property")).toHaveCount(0);
});
test("rejects empty files, analyses TXT and moves a review between cases", async ({ page }) => {
  await open(page);
  await page.getByRole("navigation").getByText("Documents").click();
  await page.getByRole("navigation").getByText("RERA search").click();
  await lookup(page, "UPRERAPRJ918");
  await page.getByRole("navigation").getByText("Documents").click();
  await page.getByLabel("Selected property").selectOption("");
  const input = page.locator("input[type=file]");
  await input.setInputFiles({ name: "empty.txt", mimeType: "text/plain", buffer: Buffer.alloc(0) });
  await expect(page.getByRole("alert")).toContainText("empty");
  await input.setInputFiles({
    name: "test.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("A mortgage and a court stay order"),
  });
  await expect(page.getByText("Charge or mortgage", { exact: true })).toBeVisible();
  await page.getByLabel("Linked property").selectOption({ label: "ATS ALLURE" });
  await page.reload();
  await page.getByText("test.txt").click();
  await expect(page.getByText("Review prompt")).toHaveCount(2);
  page.once("dialog", (d) => d.accept());
  await page.getByText("Delete file").click();
  await expect(page.getByText("test.txt")).toHaveCount(0);
});

for (const format of ["pdf", "docx", "png"]) {
  test(format + " is read on device with no outside requests", async ({ page, baseURL, context }) => {
    const outside: string[] = [];
    page.on("request", (req) => {
      if (req.url().startsWith("http") && new URL(req.url()).origin !== new URL(baseURL!).origin)
        outside.push(req.url());
    });
    const source = await context.newPage();
    await source.setContent('<p style="margin:50px;font:52px Arial">Mortgage agreement</p>');
    const zip = new JSZip();
    zip.file(
      "word/document.xml",
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Mortgage agreement</w:t></w:r></w:p></w:body></w:document>',
    );
    const buffer =
      format === "pdf"
        ? await source.pdf()
        : format === "png"
          ? await source.screenshot({ clip: { x: 0, y: 0, width: 800, height: 165 } })
          : await zip.generateAsync({ type: "nodebuffer" });
    await source.close();
    await open(page);
    await page.getByRole("navigation").getByText("Documents").click();
    await page.locator("input[type=file]").setInputFiles({
      name: "example." + format,
      mimeType: format === "png" ? "image/png" : "application/" + format,
      buffer,
    });
    await expect(page.getByText("Charge or mortgage", { exact: true })).toBeVisible({ timeout: 30000 });
    expect(outside).toEqual([]);
  });
}
test("live search previews coverage and opens evidence without saving", async ({ page }) => {
  await open(page);
  const input = page.getByLabel("Project, promoter or RERA number");
  await input.fill("PCGRERA240218000002");
  const results = page.getByRole("region", { name: "Live project matches" });
  await expect(results).toContainText("Coverage", { timeout: 14000 });
  await expect(results).toContainText("cases with orders");
  await results.getByRole("button").first().click();
  await expect(page.locator(".hit .profile").first()).toBeVisible();
  await expect(page.locator(".hit .profile").first()).toContainText("Latest order");
  await page.getByRole("navigation").getByText("Shortlist").click();
  await expect(page.getByText("Start your shortlist")).toBeVisible();
});
test("mobile typeahead switches prompts and opens a concern", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 810 });
  await open(page);
  const input = page.getByLabel("Project, promoter or RERA number");
  await input.fill("Sunflower Springs");
  await input.fill("PCGRERA190922001519");
  const results = page.getByRole("region", { name: "Live project matches" });
  await expect(results).toContainText("Conflicting entries", { timeout: 14000 });
  await results.getByRole("button").first().click();
  await expect(page.locator(".hit .profile").first()).toContainText("delay list");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});
