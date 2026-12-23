#!/usr/bin/env node

// Dependency: Node.js 20+ is required. Install from https://nodejs.org or `brew install node`.
//
// Setup:
// 1. Create an API key in Novdora: Settings -> API management.
// 2. Save ~/.config/novdora/config.json with:
//    { "apiKey": "YOUR_NOVDORA_API_KEY", "apiUrl": "https://auth.owenonline.uk/novdora-api" }
//    (NOVDORA_API_KEY and NOVDORA_API_URL environment variables also work.)
//
// @raycast.schemaVersion 1
// @raycast.title Search Novdora
// @raycast.mode fullOutput
// @raycast.icon 🔖
// @raycast.packageName Novdora
// @raycast.description Search Novdora links by title, URL, description, summary or tags.
// @raycast.author Owen Wei
// @raycast.authorURL https://github.com/OwenGitHub1
// @raycast.argument1 { "type": "text", "placeholder": "Search links (empty = recent)" }
// @raycast.argument2 { "type": "text", "placeholder": "Tags (comma separated, optional)", "optional": true }

import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const DEFAULT_API_URL = "https://auth.owenonline.uk/novdora-api";

async function loadConfig() {
  let fileConfig = {};
  const configPath = path.join(os.homedir(), ".config", "novdora", "config.json");
  try {
    const parsed = JSON.parse(await readFile(configPath, "utf8"));
    if (parsed && typeof parsed === "object") fileConfig = parsed;
  } catch {
    // Environment variables can be used without a config file.
  }
  const apiKey = process.env.NOVDORA_API_KEY || fileConfig.apiKey || "";
  if (!apiKey) {
    throw new Error(
      'Missing Novdora API key. Add {"apiKey":"YOUR_NOVDORA_API_KEY"} to ~/.config/novdora/config.json.',
    );
  }
  const apiUrl = (
    process.env.NOVDORA_API_URL ||
    process.env.NOVDORA_API_BASE ||
    fileConfig.apiUrl ||
    DEFAULT_API_URL
  ).replace(/\/+$/, "");
  return { apiUrl, apiKey };
}

async function apiRequest(config, method, requestPath, { query, body } = {}) {
  const params = new URLSearchParams();
  if (query) {
    for (const [key, raw] of Object.entries(query)) {
      if (raw === undefined || raw === null || raw === "") continue;
      const param = key === "tags" ? "tag" : key;
      const values = Array.isArray(raw) ? raw : [raw];
      for (const value of values) {
        if (value !== undefined && value !== null && value !== "")
          params.append(param, String(value));
      }
    }
  }
  const qs = params.toString();
  const url = `${config.apiUrl}${requestPath}${qs ? `?${qs}` : ""}`;
  const headers = { Accept: "application/json", "X-API-Key": config.apiKey };
  const init = { method, headers };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const response = await fetch(url, init);
    const text = await response.text();
    let payload = {};
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = {};
      }
    }
    if (response.ok) return payload;
    const code = typeof payload.error === "string" ? payload.error : `http_${response.status}`;
    if (response.status === 429 && code !== "daily_quota_exceeded" && attempt < 3) {
      const wait = Number(response.headers.get("retry-after") ?? 1);
      await new Promise((resolve) => setTimeout(resolve, Math.min(5, Math.max(0.2, wait)) * 1000));
      continue;
    }
    throw new Error(
      `Novdora API ${response.status} [${code}]: ${payload.message || payload.error || "request failed"}`,
    );
  }
  throw new Error("Novdora API request failed");
}

try {
  const config = await loadConfig();
  const query = process.argv[2]?.trim() ?? "";
  const tags = (process.argv[3] ?? "")
    .split(/[,，;；|]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
  const data = await apiRequest(config, "GET", "/api/v1/search", {
    query: { q: query, tag: tags, limit: 20 },
  });
  if (!data.links?.length) {
    console.log("No matching Novdora links.");
    process.exit(0);
  }
  for (const link of data.links) {
    const tagsText = link.tags?.length ? ` #${link.tags.join(" #")}` : "";
    const summary = link.summary || link.description || "";
    console.log(`${link.title || "(untitled)"} - ${link.url}${tagsText}`);
    if (summary) console.log(`  ${summary}`);
    console.log(`  [${link.id}]${link.favorite ? " ★" : ""}`);
  }
  console.log(`\n${data.meta.count} of ${data.meta.total} matching link(s)`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
