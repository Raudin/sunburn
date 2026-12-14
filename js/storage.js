const STORAGE_KEY = "matatu-recent-routes";
const MAX_RECENT = 4;

export function loadRecentRoutes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

export function saveRecentRoute(entry) {
  if (!entry?.startName || !entry?.destinationName) return loadRecentRoutes();
  const key = `${entry.startName.toLowerCase()}→${entry.destinationName.toLowerCase()}`;
  const existing = loadRecentRoutes().filter(
    (item) =>
      `${item.startName.toLowerCase()}→${item.destinationName.toLowerCase()}` !==
      key,
  );
  const next = [entry, ...existing].slice(0, MAX_RECENT);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-mode failures.
  }
  return next;
}

export function readRouteParams() {
  const params = new URLSearchParams(window.location.search);
  const startName = params.get("from")?.trim() || "";
  const destinationName = params.get("to")?.trim() || "";
  const slat = parseFloat(params.get("slat"));
  const slon = parseFloat(params.get("slon"));
  const dlat = parseFloat(params.get("dlat"));
  const dlon = parseFloat(params.get("dlon"));
  if (!startName || !destinationName) return null;
  return {
    startName,
    destinationName,
    start:
      Number.isFinite(slat) && Number.isFinite(slon)
        ? { lat: slat, lon: slon }
        : null,
    destination:
      Number.isFinite(dlat) && Number.isFinite(dlon)
        ? { lat: dlat, lon: dlon }
        : null,
  };
}

export function writeRouteParams({
  startName,
  start,
  destinationName,
  destination,
}) {
  const url = new URL(window.location.href);
  url.searchParams.set("from", startName);
  url.searchParams.set("to", destinationName);
  if (start) {
    url.searchParams.set("slat", start.lat.toFixed(4));
    url.searchParams.set("slon", start.lon.toFixed(4));
  }
  if (destination) {
    url.searchParams.set("dlat", destination.lat.toFixed(4));
    url.searchParams.set("dlon", destination.lon.toFixed(4));
  }
  window.history.replaceState({}, "", url);
}
