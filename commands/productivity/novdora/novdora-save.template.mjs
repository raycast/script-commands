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
// @raycast.title Save Link to Novdora
// @raycast.mode compact
// @raycast.icon ➕
// @raycast.packageName Novdora
// @raycast.description Save a URL to Novdora (strips tracking parameters; uses the clipboard when no URL is passed).
// @raycast.author Owen Wei
// @raycast.authorURL https://github.com/OwenGitHub1
// @raycast.argument1 { "type": "text", "placeholder": "URL (empty = clipboard)", "optional": true }
// @raycast.argument2 { "type": "text", "placeholder": "Title (optional)", "optional": true }
// @raycast.argument3 { "type": "text", "placeholder": "Tags (comma separated)", "optional": true }

import { execFileSync } from "node:child_process";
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
  let url = process.argv[2]?.trim() ?? "";
  if (!url) {
    const clipboard = execFileSync("pbpaste", { encoding: "utf8" }).trim();
    url = clipboard.split(/\s+/).find((part) => /^https?:\/\//i.test(part)) ?? "";
  }
  if (!/^https?:\/\//i.test(url)) {
    throw new Error("Provide an http(s) URL in the argument or clipboard.");
  }
  const title = process.argv[3]?.trim() ?? "";
  const tags = (process.argv[4] ?? "")
    .split(/[,，;；|]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
  const data = await apiRequest(config, "POST", "/api/v1/links", {
    body: {
      url,
      ...(title ? { title } : {}),
      ...(tags.length ? { tags } : {}),
    },
  });
  console.log(`Saved: ${data.link.title || data.link.url}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
