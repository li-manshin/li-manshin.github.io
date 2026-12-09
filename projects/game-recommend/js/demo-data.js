const PAGE_SIZE = 20;
let snapshot;

function loadSnapshot() {
  snapshot ??= fetch(new URL('../assets/demo-games.json', import.meta.url))
    .then((response) => {
      if (!response.ok) throw new Error(`Demo data request failed: HTTP ${response.status}`);
      return response.json();
    })
    .catch((error) => {
      snapshot = undefined;
      throw error;
    });
  return snapshot;
}

export async function getPreviewGames({ sort, genres, after, store, device, signal }) {
  const data = await loadSnapshot();
  signal?.throwIfAborted();

  const matches = sort === 'popular'
    ? data.featured.map((id) => data.games.find((game) => game.id === id))
    : data.games.filter((game) => (
      (after === null || game.id > after)
      && (!store || game.demoStores.includes(store))
      && (!device || game.demoDevices.includes(device))
      && (!genres.length || game.genres.some(({ id }) => genres.includes(id)))
    ));
  const games = matches.slice(0, PAGE_SIZE);
  const hasMore = sort !== 'popular' && matches.length > PAGE_SIZE;
  return { count: games.length, games, pagination: { limit: PAGE_SIZE, hasMore, nextCursor: hasMore ? games.at(-1).id : null } };
}

export async function getPreviewGenres() {
  const { genres } = await loadSnapshot();
  return genres;
}
