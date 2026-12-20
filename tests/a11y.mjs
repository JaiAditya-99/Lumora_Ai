import { spawn } from "node:child_process";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const routes = ["/", "/features", "/how-it-works", "/about", "/accessibility", "/login", "/sign-up", "/guardian-dashboard", "/emergency", "/profile", "/contact", "/download", "/assist", "/assist/ocr", "/assist/object-recognition", "/assist/currency", "/assist/medicine", "/voice", "/location"];
const baseUrl = "http://127.0.0.1:3000";
let server;
let ownsServer = false;

async function isServerReady() {
  try {
    const response = await fetch(baseUrl);
    return response.ok || response.status < 500;
  } catch {
    return false;
  }
}

if (!(await isServerReady())) {
  server = spawn("npm", ["run", "start", "--", "-H", "127.0.0.1", "-p", "3000"], { stdio: "ignore" });
  ownsServer = true;
  for (let attempt = 0; attempt < 40 && !(await isServerReady()); attempt += 1) await new Promise((resolve) => setTimeout(resolve, 500));
}

if (!(await isServerReady())) {
  if (server) server.kill("SIGTERM");
  console.error("Could not start the production server for accessibility tests.");
  process.exit(1);
}

const browser = await chromium.launch({ headless: true, executablePath: "/usr/local/bin/chromium", args: ["--no-sandbox"] });
let failed = false;
try {
  for (const route of routes) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    console.log(`${route}: ${results.violations.length} violations`);
    for (const violation of results.violations) console.log(`  ${violation.id}: ${violation.help}`);
    if (results.violations.length) failed = true;
    await context.close();
  }
} finally {
  await browser.close();
  if (ownsServer && server) server.kill("SIGTERM");
}
process.exit(failed ? 1 : 0);
