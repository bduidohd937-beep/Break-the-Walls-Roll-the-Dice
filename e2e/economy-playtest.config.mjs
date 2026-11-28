import { defineConfig } from "@playwright/test";
import base from "./playwright.config.mjs";
export default defineConfig({ ...base, testMatch: "**/*.playtest.mjs", timeout: 240_000, reporter: [["list"], ["json", { outputFile: "economy-results.json" }]] });
