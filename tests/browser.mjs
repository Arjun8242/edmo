import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.setDefaultTimeout(15000);
const button = (name) => page.getByRole("button", { name });
const click = (name) => button(name).click();
const checkWidth = async () =>
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
page.on("dialog", (dialog) => dialog.accept());
const pageErrors = [];
page.on("pageerror", (error) =>
  pageErrors.push(page.url() + " " + error.message),
);

try {
  await page.goto("http://localhost:3100");
  await click(/Maya Chen/);
  await page.getByRole("link", { name: "New campaign" }).click();
  await click("Use sample brief");
  await click("Save brief");
  await click("Generate recommendations");
  await page.getByRole("checkbox", { name: "Meta" }).uncheck();
  await click("Save changes");
  await button("Plan saved").waitFor();
  await page.reload();
  await page.getByText("150 / 200 registrations").waitFor();
  await checkWidth();
  await click("Approve plan");
  const headline = page.getByLabel(/Headline/);
  await headline.fill("x".repeat(31));
  await page.getByText(/Use 30 characters/).waitFor();
  await headline.fill("Explore our MBA");
  await click("Save edits");
  await click("Approve asset");
  for (const name of [
    "LinkedIn ad",
    "Retargeting ad",
    "Landing page",
    "Registration form",
  ]) {
    await click(new RegExp(name + " · Draft"));
    if (name === "Registration form") {
      await click("Remove email consent");
      await page.getByText(/explicit permission/).waitFor();
      await click("Restore email consent");
    }
    await click("Approve asset");
    await button(new RegExp(name + " · Approved")).waitFor();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await checkWidth();
  await click("Regenerate");
  await button(/Registration form · Draft/).waitFor();
  await click("Approve asset");
  await button(/Registration form · Approved/).waitFor();
  await click("Review campaign");
  await click("Simulate launch");
  await click("Cancel");
  await click("Simulate launch");
  await click("Confirm launch");
  await page.getByText("Simulated launch", { exact: true }).waitFor();
  await page.reload();
  await page.getByText("Simulated launch", { exact: true }).waitFor();
  await checkWidth();
  const campaignUrl = page.url();
  await click("Maya Chen");
  await click(/Alex Reed/);
  await page.getByText("Access denied").waitFor();
  await page.goto(campaignUrl);
  await page.getByText("Access denied").waitFor();
  assert.equal(
    (await page.request.get("http://localhost:3100/api/campaigns")).status(),
    403,
  );
  assert.deepEqual(pageErrors, []);
  console.log("Chrome workflow passed");
} catch (error) {
  console.error((await page.locator("body").innerText()).slice(0, 900));
  throw error;
} finally {
  await browser.close();
}
