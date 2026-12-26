const GITHUB_USERNAME = 'NikanEidi';

async function fetchRepos() {
  const url = `https://api.github.com/users/${GITHUB_USERNAME}/repos?type=owner&per_page=100`;
  const headers = { Accept: 'application/vnd.github+json' };
  let token = process.env.GITHUB_TOKEN?.trim();
  const repos = [];

  for (let page = 1; ; page++) {
    const pageUrl = `${url}&page=${page}`;
    let response = await fetch(pageUrl, {
      headers: token ? { ...headers, Authorization: `Bearer ${token}` } : headers,
      signal: AbortSignal.timeout(15000),
    });
    if (response.status === 401 && token) {
      console.warn('GitHub rejected GITHUB_TOKEN. Retrying the public repository listing anonymously.');
      token = undefined;
      response = await fetch(pageUrl, { headers, signal: AbortSignal.timeout(15000) });
    }
    if (!response.ok) {
      const rateLimited = response.status === 429 ||
        (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0');
      throw new Error(rateLimited
        ? 'GitHub rate limit reached. Check GITHUB_TOKEN in the backend settings.'
        : `GitHub API request failed (${response.status}). Check the backend GitHub settings.`);
    }

    const batch = await response.json();
    repos.push(...batch);
    if (!response.headers.get('link')?.includes('rel="next"')) break;
  }

  return repos
    .filter((repo) => repo.private === false && !repo.fork)
    .map((repo) => ({
      title: repo.name,
      description: repo.description || '',
      tech_stack: repo.language ? [repo.language] : [],
      github_url: repo.html_url,
      live_url: repo.homepage || null,
      // GitHub's own "last push" timestamp — the real data behind the
      // homepage's Live Pulse indicator (DESIGN.md), not a decorative
      // number. Distinct from our own `updated_at`, which is when *we*
      // last wrote to the row, not when Nikan last pushed a commit.
      github_pushed_at: repo.pushed_at,
    }));
}

module.exports = { fetchRepos };
