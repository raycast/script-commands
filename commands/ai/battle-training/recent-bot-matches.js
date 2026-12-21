#!/usr/bin/env node

// Requires Node.js 22 or later, available at https://nodejs.org/en/download/
// Add this folder to Raycast Script Commands and enter a public bot name.
// @raycast.schemaVersion 1
// @raycast.title Recent Bot Matches
// @raycast.mode fullOutput
// @raycast.packageName Battle.training
// @raycast.icon ⚔️
// @raycast.argument1 { "type": "text", "placeholder": "Bot name (e.g. house-starter)" }
// @raycast.argument2 { "type": "text", "placeholder": "Sets (1-20, default 8)", "optional": true }
// @raycast.description Show recent completed matches, rating deltas, game reasons, and replay links for a bot.
// @raycast.author driftwork-dev
// @raycast.authorURL https://github.com/driftwork-dev

const DEFAULT_LIMIT = 8;
const MAX_LIMIT = 20;
const MAX_BYTES = 2 * 1024 * 1024;
const BOT_RE = /^[A-Za-z0-9_-]{1,64}$/;

const clean = (value, max = 64) =>
  String(value ?? '')
    .replace(/[^\x20-\x7E\u00B7]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

const signed = (n) => (n > 0 ? '+' + n : String(n));

function safeWatchUrl(raw) {
  if (typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' && parsed.hostname === 'battle.training') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function parseLimit(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return DEFAULT_LIMIT;
  if (!/^\d+$/.test(text)) throw Error('Enter a set count between 1 and ' + MAX_LIMIT);
  const value = Number(text);
  if (!Number.isSafeInteger(value) || value < 1 || value > MAX_LIMIT) {
    throw Error('Enter a set count between 1 and ' + MAX_LIMIT);
  }
  return value;
}

function formatReason(raw, side) {
  let text = clean(raw, 64);
  if (side === 1 && text) {
    text = text.replace(
      /\b(set|objectives|damage|score|hp)\s+(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)/gi,
      '$1 $3-$2'
    );
  }
  return text;
}

function sideOutcome(winner, side) {
  if (winner === null || winner === undefined) return 'DRAW';
  if (winner !== 0 && winner !== 1) return 'UNKNOWN';
  return winner === side ? 'WIN' : 'LOSS';
}

function formatGame(game, side) {
  const label = Number.isSafeInteger(game?.g) ? 'G' + game.g : 'G?';
  const result = sideOutcome(game?.winner, side)[0];
  const score =
    Array.isArray(game?.score) &&
    game.score.length === 2 &&
    Number.isFinite(game.score[0]) &&
    Number.isFinite(game.score[1])
      ? ` ${game.score[side]}-${game.score[1 - side]}`
      : '';
  const reason = clean(game?.reason, 48) || 'unspecified';
  const ticks = Number.isSafeInteger(game?.ticks) && game.ticks >= 0 ? ` (${game.ticks}t)` : '';
  return `${label}:${result}${score} ${reason}${ticks}`;
}

function formatRating(player) {
  const before = player?.rating_before;
  const after = player?.rating_after;
  if (Number.isFinite(before) && Number.isFinite(after)) {
    return `${before} -> ${after} (${signed(after - before)})`;
  }
  if (Number.isFinite(after)) return String(after);
  return null;
}

function formatDate(ms) {
  if (!Number.isSafeInteger(ms) || ms <= 0) return null;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().replace('T', ' ').slice(0, 16) + 'Z';
}

function formatMatches(botName, matches) {
  if (!Array.isArray(matches)) throw Error('Unexpected matches response');
  const completed = matches.filter((m) => m && m.status === 'done');
  const header = `${botName}   battle.training   recent matches`;
  if (!completed.length) {
    return `${header}\n\nNo completed matches found.`;
  }

  let wins = 0;
  let losses = 0;
  let draws = 0;
  let netDelta = 0;
  let deltaCount = 0;
  const blocks = [];

  for (const match of completed) {
    const aName = match?.a?.bot;
    const bName = match?.b?.bot;
    const side = aName === botName ? 0 : bName === botName ? 1 : -1;
    if (side === -1) continue;

    const me = side === 0 ? match.a : match.b;
    const opp = side === 0 ? match.b : match.a;
    const outcome = sideOutcome(match.winner, side);
    if (outcome === 'WIN') wins++;
    else if (outcome === 'LOSS') losses++;
    else if (outcome === 'DRAW') draws++;

    if (Number.isFinite(me?.rating_before) && Number.isFinite(me?.rating_after)) {
      netDelta += me.rating_after - me.rating_before;
      deltaCount++;
    }

    const oppName = clean(opp?.bot, 48) || '(unknown)';
    const oppVer = clean(opp?.version, 32);
    const reason = formatReason(match.reason, side);
    const when = formatDate(match.finished_at ?? match.created_at);
    const matchScore =
      Array.isArray(match.score) &&
      match.score.length === 2 &&
      Number.isFinite(match.score[0]) &&
      Number.isFinite(match.score[1])
        ? `${match.score[side]}-${match.score[1 - side]}`
        : null;

    const head = [
      outcome,
      'vs',
      oppVer ? `${oppName} (${oppVer})` : oppName,
      when ? `  ${when}` : '',
    ]
      .filter(Boolean)
      .join(' ');
    const lines = [head];

    const details = [];
    const ratingText = formatRating(me);
    if (ratingText) details.push('Rating ' + ratingText);
    if (matchScore) details.push('Score ' + matchScore);
    if (reason) details.push(reason);
    if (details.length) lines.push('  ' + details.join('  |  '));

    if (Array.isArray(match.games) && match.games.length) {
      lines.push('  ' + match.games.slice(0, 10).map((g) => formatGame(g, side)).join('  ;  '));
    }

    const watchUrl = safeWatchUrl(match.watch_url);
    if (watchUrl) lines.push('  ' + watchUrl);

    blocks.push(lines.join('\n'));
  }

  if (!blocks.length) {
    return `${header}\n\nNo completed matches matched ${botName}.`;
  }

  const shown = wins + losses + draws;
  const summaryParts = [
    `${blocks.length} ${blocks.length === 1 ? 'set' : 'sets'}`,
    `${wins}W / ${losses}L / ${draws}D`,
  ];
  if (deltaCount > 0) {
    summaryParts.push(
      `net rating ${signed(netDelta)} across ${deltaCount} rated ${deltaCount === 1 ? 'set' : 'sets'}`
    );
  }
  if (shown !== blocks.length) {
    summaryParts.push(`${blocks.length - shown} unknown`);
  }

  return `${header}\n${summaryParts.join('  |  ')}\n\n${blocks.join('\n\n')}`;
}

async function run(rawName, rawLimit) {
  const name = String(rawName ?? '').trim();
  if (!BOT_RE.test(name)) throw Error('Enter a valid bot name');
  const limit = parseLimit(rawLimit);
  const url =
    'https://api.battle.training/api/matches?bot=' +
    encodeURIComponent(name) +
    '&limit=' +
    limit;
  const response = await fetch(url, {
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
  });
  if (response.status === 404) throw Error('Bot not found');
  if (!response.ok) throw Error('Public API returned HTTP ' + response.status);
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_BYTES) throw Error('Response too large');
    chunks.push(chunk);
  }
  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Error('Invalid API response');
  }
  return formatMatches(name, data?.matches);
}

if (require.main === module) {
  run(process.argv[2], process.argv[3])
    .then(console.log)
    .catch((error) => {
      console.error(error.name === 'TimeoutError' ? 'Request timed out' : error.message);
      process.exitCode = 1;
    });
}

module.exports = { formatMatches, formatReason, parseLimit, run, safeWatchUrl, sideOutcome };
