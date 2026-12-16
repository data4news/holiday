// Shared by the browser (live fetch) and scripts/build-ornaments.js (cached ornaments.json).

const API = 'https://api.github.com';

function pagesUrl(login, name) {
  const host = `${login.toLowerCase()}.github.io`;
  return name.toLowerCase() === host ? `https://${host}/` : `https://${host}/${name}/`;
}

export function toOrnament(repo, parent = null) {
  // Ignore repo.homepage: forks can inherit the parent's, which would point at the wrong site.
  // github.io URLs redirect to custom domains, so this works for those too.
  const login = repo.owner.login;
  const published = Boolean(repo.has_pages);
  return {
    login,
    avatar: repo.owner.avatar_url,
    repo: repo.html_url,
    url: published ? pagesUrl(login, repo.name) : repo.html_url,
    published,
    parent,
    created_at: repo.created_at,
  };
}

// Breadth-first walk of the fork network. fetchJson(url) must throw on a non-OK response.
export async function collectOrnaments({ owner, repo, fetchJson, maxDepth = 5 }) {
  const root = await fetchJson(`${API}/repos/${owner}/${repo}`);
  const ornaments = [toOrnament(root)];
  const seen = new Set([root.owner.login.toLowerCase()]);
  const children = [];

  let frontier = [root];
  for (let depth = 0; depth < maxDepth && frontier.length; depth++) {
    const next = [];
    for (const r of frontier) {
      if (!r.forks_count) continue;
      for (let page = 1; ; page++) {
        const forks = await fetchJson(`${API}/repos/${r.full_name}/forks?per_page=100&sort=oldest&page=${page}`);
        for (const f of forks) {
          const key = f.owner.login.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          children.push(toOrnament(f, r.owner.login));
          next.push(f);
        }
        if (forks.length < 100) break;
      }
    }
    frontier = next;
  }

  children.sort((a, b) => a.created_at.localeCompare(b.created_at));
  return ornaments.concat(children);
}

// Used when both the API and ornaments.json are unavailable.
export function fallbackRoot({ owner, repo }) {
  return {
    login: owner,
    avatar: `https://github.com/${owner}.png`,
    repo: `https://github.com/${owner}/${repo}`,
    url: pagesUrl(owner, repo),
    published: true,
    parent: null,
    created_at: '',
  };
}
