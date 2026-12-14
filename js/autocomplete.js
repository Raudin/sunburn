import { PRESET_LOCATIONS } from "./data.js";

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const KENYA_VIEWBOX = "33.9,5.0,41.9,-4.7";
const DEBOUNCE_MS = 280;

function formatPlace(item) {
  const addr = item.address || {};
  const primary =
    item.name ||
    addr.neighbourhood ||
    addr.suburb ||
    addr.town ||
    addr.city ||
    item.display_name?.split(",")[0]?.trim() ||
    "";
  const parts = [
    addr.suburb && addr.suburb !== primary ? addr.suburb : null,
    addr.city || addr.town || addr.county || addr.state,
    addr.country,
  ].filter(Boolean);
  const subtitle =
    parts.length > 0
      ? [...new Set(parts)].join(", ")
      : item.display_name?.split(",").slice(1, 3).join(",").trim() || "";
  const lat = parseFloat(item.lat);
  const lon = parseFloat(item.lon);
  if (!primary || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { name: primary, subtitle, coords: { lat, lon } };
}

function localMatches(query) {
  const q = query.trim().toLowerCase();
  return Object.entries(PRESET_LOCATIONS)
    .filter(([name]) => !q || name.toLowerCase().includes(q))
    .slice(0, 5)
    .map(([name, coords]) => ({
      name,
      subtitle: "Saved stage, Kenya",
      coords,
    }));
}

async function fetchNominatim(query, signal) {
  const params = new URLSearchParams({
    format: "jsonv2",
    addressdetails: "1",
    limit: "5",
    viewbox: KENYA_VIEWBOX,
    q: query,
  });
  const response = await fetch(`${NOMINATIM_URL}?${params}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) return [];
  const data = await response.json();
  return Array.isArray(data) ? data.map(formatPlace).filter(Boolean) : [];
}

export function attachLocationAutocomplete({ input, listEl, onSelect }) {
  let items = [];
  let activeIndex = -1;
  let debounceTimer = null;
  let searchController = null;
  let isOpen = false;

  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");
  input.setAttribute("aria-controls", listEl.id);

  function setOpen(open) {
    isOpen = open;
    listEl.hidden = !open;
    input.setAttribute("aria-expanded", String(open));
    if (!open) {
      activeIndex = -1;
      input.removeAttribute("aria-activedescendant");
    }
  }

  function render({ loading = false, empty = false } = {}) {
    listEl.replaceChildren();
    if (items.length === 0 && !loading && !empty) {
      setOpen(false);
      return;
    }

    items.forEach((item, index) => {
      const li = document.createElement("li");
      li.id = `${listEl.id}-opt-${index}`;
      li.className = "suggestion-item";
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(index === activeIndex));

      const nameEl = document.createElement("span");
      nameEl.className = "suggestion-name";
      nameEl.textContent = item.name;
      li.appendChild(nameEl);

      if (item.subtitle) {
        const subEl = document.createElement("span");
        subEl.className = "suggestion-sub";
        subEl.textContent = item.subtitle;
        li.appendChild(subEl);
      }

      li.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        choose(index);
      });
      listEl.appendChild(li);
    });

    if (loading) {
      const status = document.createElement("li");
      status.className = "suggestion-status";
      status.textContent = "Searching map…";
      listEl.appendChild(status);
    } else if (empty) {
      const status = document.createElement("li");
      status.className = "suggestion-status";
      status.textContent = "No matching places found";
      listEl.appendChild(status);
    }

    setOpen(true);
  }

  function highlight(index) {
    if (items.length === 0) return;
    activeIndex = (index + items.length) % items.length;
    const options = listEl.querySelectorAll('[role="option"]');
    options.forEach((opt, i) => {
      opt.setAttribute("aria-selected", String(i === activeIndex));
    });
    const active = options[activeIndex];
    if (active) {
      input.setAttribute("aria-activedescendant", active.id);
      active.scrollIntoView({ block: "nearest" });
    }
  }

  function choose(index) {
    const item = items[index];
    if (!item) return;
    const label =
      item.subtitle && item.subtitle !== "Saved stage, Kenya"
        ? `${item.name}, ${item.subtitle.split(",")[0].trim()}`
        : item.name;
    input.value = label;
    setOpen(false);
    onSelect(label, item.coords);
  }

  async function runSearch(query) {
    searchController?.abort();
    const trimmed = query.trim();
    const locals = localMatches(trimmed);
    items = locals;
    activeIndex = -1;

    if (trimmed.length < 2) {
      render();
      return;
    }

    render({ loading: true });
    searchController = new AbortController();
    try {
      const remote = await fetchNominatim(trimmed, searchController.signal);
      const seen = new Set(locals.map((item) => item.name.toLowerCase()));
      const merged = [
        ...locals,
        ...remote.filter((item) => !seen.has(item.name.toLowerCase())),
      ].slice(0, 6);
      items = merged;
      activeIndex = -1;
      render({ empty: merged.length === 0 });
    } catch (error) {
      if (!searchController.signal.aborted) {
        render({ empty: locals.length === 0 });
      }
    }
  }

  input.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    const value = input.value;
    const locals = localMatches(value);
    items = locals;
    activeIndex = -1;
    if (value.trim().length >= 2) {
      render({ loading: true });
      debounceTimer = setTimeout(() => runSearch(value), DEBOUNCE_MS);
    } else {
      render();
    }
  });

  input.addEventListener("focus", () => {
    const locals = localMatches(input.value);
    if (locals.length > 0 && !isOpen) {
      items = locals;
      render();
    }
  });

  input.addEventListener("blur", () => {
    setOpen(false);
  });

  input.addEventListener("keydown", (e) => {
    if (!isOpen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      const locals = localMatches(input.value);
      if (locals.length > 0) {
        items = locals;
        render();
      }
    }
    if (!isOpen) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      highlight(activeIndex + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      highlight(activeIndex <= 0 ? items.length - 1 : activeIndex - 1);
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      choose(activeIndex);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  });
}
