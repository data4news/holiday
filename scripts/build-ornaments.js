// Writes site/ornaments.json so the tree loads instantly and survives API rate limits.
import { writeFile } from 'node:fs/promises';
import { SOURCE, MAX_DEPTH } from '../site/config.js';
import { collectOrnaments } from '../site/forks.js';

const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'holiday-tree' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function fetchJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res.json();
}

const ornaments = await collectOrnaments({ ...SOURCE, fetchJson, maxDepth: MAX_DEPTH });
const out = { source: `${SOURCE.owner}/${SOURCE.repo}`, ornaments };
await writeFile(new URL('../site/ornaments.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.log(`wrote ${ornaments.length} ornament(s)`);
