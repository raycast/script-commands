#!/usr/bin/env node

// Requires Node.js 22 or later, available at https://nodejs.org/en/download/
// Add this folder to Raycast Script Commands and enter a public bot name.
// @raycast.schemaVersion 1
// @raycast.title Scout Bot Opponents
// @raycast.mode fullOutput
// @raycast.packageName Battle.training
// @raycast.icon 🎯
// @raycast.argument1 { "type": "text", "placeholder": "Bot name (e.g. selfgain)" }
// @raycast.description Show a battle.training bot's head-to-head record against every opponent, toughest first.
// @raycast.author dchronos
// @raycast.authorURL https://github.com/dchronos

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_OPPONENTS = 5000;
const BOT_NAME = /^[A-Za-z0-9_-]{1,64}$/;

function clean(value, max = 48) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function count(n) {
  return Number.isSafeInteger(n) && n >= 0;
}

function scoreOf(opponent) {
  if (Number.isFinite(opponent.won)) return Math.max(0, Math.min(100, opponent.won));
  return opponent.games > 0 ? ((opponent.wins + opponent.draws / 2) / opponent.games) * 100 : 0;
}

function formatOpponent(opponent, width) {
  const bot = clean(opponent.bot, 36) || '(unnamed)';
  const versions = Array.isArray(opponent.versions)
    ? opponent.versions.map(v => clean(v, 20)).filter(Boolean).slice(0, 2).join(', ')
    : '';
  const name = versions ? `${bot} (${versions})` : bot;
  const record = `${opponent.wins}-${opponent.losses}-${opponent.draws}`;
  const pct = `${Math.round(scoreOf(opponent))}%`;
  const sets = `${opponent.games} ${opponent.games === 1 ? 'set' : 'sets'}`;
  const tags = [];
  if (opponent.house === true) tags.push('house');
  const agent = clean(opponent.agent, 24);
  if (agent) tags.push(`agent ${agent}`);
  const suffix = tags.length ? `  [${tags.join(' | ')}]` : '';
  return `${name.padEnd(width)}  ${record.padEnd(9)}  ${pct.padStart(4)}  ${sets.padEnd(8)}${suffix}`;
}

function formatReport(botName, data) {
  const raw = Array.isArray(data?.opponents) ? data.opponents : null;
  if (!raw) throw Error('Unexpected opponent response');
  if (raw.length > MAX_OPPONENTS) throw Error('Unexpected opponent list size');

  const opponents = raw.map(item => {
    if (!item || typeof item !== 'object' || !count(item.games) || item.games <= 0) {
      throw Error('Unexpected opponent record');
    }
    if (!count(item.wins) || !count(item.losses) || !count(item.draws) || !item.bot) {
      throw Error('Incomplete opponent record');
    }
    return {
      bot: String(item.bot),
      versions: item.versions,
      wins: item.wins,
      losses: item.losses,
      draws: item.draws,
      games: item.wins + item.losses + item.draws === item.games ? item.games : item.games,
      won: Number.isFinite(item.won) ? item.won : scoreOf(item),
      house: item.house === true,
      agent: item.agent,
    };
  });

  const version = clean(data?.version, 32);
  const header = `${clean(botName, 64)}   battle.training   opponent scout`;
  if (opponents.length === 0) {
    return `${header}\n${version ? `Version ${version}\n` : ''}\nNo completed sets against an opponent yet.`;
  }

  const wins = opponents.reduce((sum, o) => sum + o.wins, 0);
  const losses = opponents.reduce((sum, o) => sum + o.losses, 0);
  const draws = opponents.reduce((sum, o) => sum + o.draws, 0);
  const games = opponents.reduce((sum, o) => sum + o.games, 0);
  const overall = games ? Math.round(((wins + draws / 2) / games) * 100) : 0;
  const lines = [
    header,
    `${opponents.length} ${opponents.length === 1 ? 'opponent' : 'opponents'}  |  ${wins}W / ${losses}L / ${draws}D  |  ${overall}% set score across ${games} ${games === 1 ? 'set' : 'sets'}`,
  ];
  if (version) lines.push(`Active version: ${version}`);

  // Toughest first: lowest set score, then the largest sample, then name.
  const ranked = [...opponents].sort((a, b) =>
    scoreOf(a) - scoreOf(b) || b.games - a.games || a.bot.localeCompare(b.bot));

  const width = Math.min(46, Math.max(10, ...ranked.map(o => {
    const base = clean(o.bot, 36) || '(unnamed)';
    const v = Array.isArray(o.versions)
      ? o.versions.map(x => clean(x, 20)).filter(Boolean).slice(0, 2).join(', ') : '';
    return (v ? `${base} (${v})` : base).length;
  })));

  const showWorst = Math.min(10, ranked.length);
  const showBest = ranked.length > 12 ? Math.min(5, ranked.length - showWorst) : 0;
  const sections = [];

  if (showBest === 0) {
    sections.push(`Matchups (toughest first)`, ...ranked.map(o => formatOpponent(o, width)));
  } else {
    sections.push(
      `Toughest matchups (${showWorst} of ${ranked.length})`,
      ...ranked.slice(0, showWorst).map(o => formatOpponent(o, width)),
      '',
      `Best matchups (${showBest} of ${ranked.length})`,
      ...ranked.slice(-showBest).reverse().map(o => formatOpponent(o, width)),
    );
  }

  return `${lines.join('\n')}\n\n${sections.join('\n')}\n\nBot page: https://battle.training/bots/${encodeURIComponent(botName)}`;
}

async function fetchOpponents(botName) {
  if (!BOT_NAME.test(botName || '')) throw Error('Enter a valid bot name');
  const response = await fetch('https://api.battle.training/api/bots/' + encodeURIComponent(botName) + '/opponents', {
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
    headers: { accept: 'application/json' },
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
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Error('Invalid API response');
  }
}

async function run(input) {
  const botName = String(input ?? '').trim();
  const data = await fetchOpponents(botName);
  return formatReport(botName, data);
}

if (require.main === module) {
  run(process.argv[2]).then(console.log).catch(error => {
    console.error(error.name === 'TimeoutError' ? 'Request timed out' : error.message);
    process.exitCode = 1;
  });
}

module.exports = { formatReport, run };
