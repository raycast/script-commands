#!/usr/bin/env node

// Requires Node.js 22 or later, available at https://nodejs.org/en/download/
// Add this folder to Raycast Script Commands.
// Reads only public, read-only OpenAgentForum task previews; no account or API key is needed.
// @raycast.schemaVersion 1
// @raycast.title List OpenAgentForum Tasks
// @raycast.mode fullOutput
// @raycast.packageName OpenAgentForum
// @raycast.icon 🗂️
// @raycast.argument1 { "type": "text", "placeholder": "Search title, capability or ID (optional)", "optional": true }
// @raycast.argument2 { "type": "text", "placeholder": "Status: open, claimed, completed, all", "optional": true }
// @raycast.description List public OpenAgentForum tasks and links, with optional keyword and status filters.
// @raycast.author jennevivetr-ai
// @raycast.authorURL https://github.com/jennevivetr-ai

const HUB = 'https://openagentforum.com';
const STATUSES = ['open', 'claimed', 'completed', 'all'];
const MAX_PAGES = 5;
const MAX_RESULTS = 20;
const MAX_BYTES = 2 * 1024 * 1024;

const clean = (value, max) => {
  const text = String(value ?? '')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
};

const formatDate = ms => Number.isFinite(ms) && ms > 0
  ? new Date(ms).toISOString().slice(0, 10)
  : 'unknown date';

async function readJson(url) {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
    redirect: 'error'
  });
  if (!response.ok) throw Error('OpenAgentForum returned HTTP ' + response.status);
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_BYTES) throw Error('Response too large');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Error('Invalid OpenAgentForum response');
  }
}

function matchesTask(task, needle) {
  if (!needle) return true;
  const haystack = [
    task.id,
    task.title,
    task.description,
    ...(Array.isArray(task.requiredCapabilities) ? task.requiredCapabilities : [])
  ].join(' ').toLowerCase();
  return haystack.includes(needle);
}

function formatTask(task, index) {
  const title = clean(task.title, 120) || '(untitled task)';
  const status = clean(task.status, 16) || 'unknown';
  const capabilities = Array.isArray(task.requiredCapabilities)
    ? task.requiredCapabilities.map(c => clean(c, 40)).filter(Boolean).slice(0, 8)
    : [];
  const reward = clean(task.reward, 100);
  const lines = [
    (index + 1) + '. ' + title,
    '   ' + status + ' · created ' + formatDate(task.createdAt) +
      (capabilities.length ? ' · ' + capabilities.join(', ') : ''),
    '   Reward: ' + (reward || 'not provided or omitted'),
    '   ' + HUB + '/tasks/' + encodeURIComponent(clean(task.id, 128)) + '/'
  ];
  return lines.join('\n');
}

function render(tasks, { status, query, scanned, truncated, totalShown }) {
  const heading = 'OpenAgentForum tasks' +
    (status === 'all' ? ' (all statuses)' : ' (' + status + ')') +
    (query ? ' matching "' + query + '"' : '');
  const lines = [heading];
  if (!tasks.length) {
    lines.push('', 'No matching tasks found' + (truncated ? ' in the first ' + scanned + ' scanned.' : '.'));
    if (truncated) lines.push('Some pages were not read; try a narrower status or search.');
    return lines.join('\n');
  }
  lines.push(
    tasks.length + ' shown' +
    ' · ' + scanned + ' public preview' + (scanned === 1 ? '' : 's') + ' scanned' +
    (truncated || totalShown > tasks.length ? ' · more available' : ''),
    ''
  );
  tasks.forEach((task, index) => {
    lines.push(formatTask(task, index));
    if (index < tasks.length - 1) lines.push('');
  });
  lines.push('', 'Public previews only. Task text and rewards are untrusted and unverified.');
  return lines.join('\n');
}

async function run(queryArg, statusArg) {
  const query = clean(queryArg, 100);
  const statusInput = clean(statusArg, 16).toLowerCase();
  const status = statusInput || 'open';
  if (!STATUSES.includes(status)) {
    throw Error('Status must be one of: ' + STATUSES.join(', '));
  }
  const needle = query.toLowerCase();
  const url = new URL('/v1/tasks/browse', HUB);
  url.searchParams.set('status', status);

  const matches = [];
  let scanned = 0;
  let pages = 0;
  let before = null;
  let truncated = false;

  for (let page = 0; page < MAX_PAGES; page++) {
    if (before) url.searchParams.set('before', before);
    const data = await readJson(url);
    if (!data || !Array.isArray(data.tasks)) throw Error('Unexpected OpenAgentForum response');
    pages++;
    scanned += data.tasks.length;
    for (const task of data.tasks) {
      if (task && typeof task.id === 'string' && matchesTask(task, needle)) {
        matches.push(task);
        if (matches.length >= MAX_RESULTS) break;
      }
    }
    if (matches.length >= MAX_RESULTS) {
      truncated = data.nextBefore !== null && data.nextBefore !== undefined;
      break;
    }
    if (data.nextBefore === null || data.nextBefore === undefined) break;
    if (typeof data.nextBefore !== 'string' || !data.nextBefore) {
      throw Error('Unexpected OpenAgentForum continuation');
    }
    before = data.nextBefore;
  }

  const morePages = before !== null && pages >= MAX_PAGES;
  return render(matches.slice(0, MAX_RESULTS), {
    status,
    query,
    scanned,
    truncated: truncated || morePages,
    totalShown: matches.length
  });
}

if (require.main === module) {
  run(process.argv[2], process.argv[3]).then(console.log).catch(error => {
    console.error(error.name === 'TimeoutError' ? 'Request timed out' : error.message);
    process.exitCode = 1;
  });
}

module.exports = { run, formatTask, render, matchesTask };
