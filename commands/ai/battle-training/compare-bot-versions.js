#!/usr/bin/env node

// Requires Node.js 22 or later, available at https://nodejs.org/en/download/
// Add this folder to Raycast Script Commands and enter a public bot name.
// @raycast.schemaVersion 1
// @raycast.title Compare Bot Versions
// @raycast.mode fullOutput
// @raycast.packageName Battle.training
// @raycast.icon 🏁
// @raycast.argument1 { "type": "text", "placeholder": "Bot name (e.g. house-starter)" }
// @raycast.description Compare the active bot with its most recent earlier version that played.
// @raycast.author jennevivetr-ai
// @raycast.authorURL https://github.com/jennevivetr-ai

const count = n => Number.isSafeInteger(n) && n >= 0;
const signed = n => n > 0 ? '+' + n : String(n);

function summary(v) {
  const label = String(v.label ?? '').replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 48);
  const lines = [label || '(unnamed)'];
  if (!count(v.games) || !v.games) return lines.concat('No recorded games');
  const record = [v.wins, v.losses, v.draws];
  lines.push(v.games + ' games' + (record.every(count) && record.reduce((a,b) => a+b) === v.games
    ? '   W/L/D ' + record.join('/') : ''));
  if (Number.isFinite(v.rating)) {
    lines.push('Rating ' + v.rating + (count(v.rd) ? '   RD ' + v.rd : ''));
  }
  const { timeouts, exceptions, idle_ticks } = v.health ?? {};
  if ([timeouts, exceptions, idle_ticks].every(count)) {
    lines.push(timeouts + ' timeouts   ' + exceptions + ' exceptions   ' + idle_ticks + ' idle ticks');
  }
  return lines;
}

function compare(versions) {
  if (!Array.isArray(versions) || versions.length > 5000) throw Error('Unexpected version list');
  const active = versions.filter(v => v?.active === true);
  if (active.length !== 1 || !count(active[0].created_at)) throw Error('No unique active version');
  const current = active[0];
  const prior = versions.filter(v => v?.active === false && v.smoke_ok === true &&
    count(v.games) && v.games > 0 && count(v.created_at) && v.created_at < current.created_at)
    .sort((a,b) => b.created_at - a.created_at)[0];
  const lines = ['Active', ...summary(current), ''];
  if (!prior) return lines.concat('No earlier tested version with games.').join('\n');
  lines.push('Earlier', ...summary(prior));
  if (count(current.games) && current.games && [current.rating, prior.rating].every(Number.isFinite)) {
    lines.push('', 'Rating difference: ' + signed(current.rating - prior.rating));
    lines.push('Samples and opponents differ. RD measures rating uncertainty.');
  }
  return lines.join('\n');
}

async function run(name) {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(name || '')) throw Error('Enter a valid bot name');
  const response = await fetch('https://api.battle.training/api/bots/' + name, {
    signal: AbortSignal.timeout(10000), redirect: 'error'
  });
  if (response.status === 404) throw Error('Bot not found');
  if (!response.ok) throw Error('Public API returned HTTP ' + response.status);
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 2 * 1024 * 1024) throw Error('Response too large');
    chunks.push(chunk);
  }
  let data;
  try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw Error('Invalid API response'); }
  return name + '   battle.training\n\n' + compare(data?.versions);
}

if (require.main === module) {
  run(process.argv[2]?.trim()).then(console.log).catch(error => {
    console.error(error.name === 'TimeoutError' ? 'Request timed out' : error.message);
    process.exitCode = 1;
  });
}

module.exports = { compare, run };
