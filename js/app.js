import { PRESET_LOCATIONS } from "./data.js";
import { attachLocationAutocomplete } from "./autocomplete.js";
import {
  loadRecentRoutes,
  readRouteParams,
  saveRecentRoute,
  writeRouteParams,
} from "./storage.js";
import {
  analyzeTripExposure,
  angleDiff,
  bearing,
  directionName,
  haversine,
  routeHeading,
  sunPosition,
} from "./calculations.js";
import { createMapController } from "./map.js";
import { getElements, setLoading } from "./ui.js";
import { createSunController } from "./sun.js";

const elements = getElements();
const mapController = createMapController();
const tripDateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});
const directionLabels = [
  elements.clN,
  elements.clE,
  elements.clS,
  elements.clW,
];
let darkMode = true;
let userCoords = null;
let startRevision = 0;
let resolvedStart = null;
let resolvedDestination = null;
let trip = null;
let activeRequest = null;
const ICONS = {
  moon: "https://bvconuycpdvgzbvbkijl.supabase.co/storage/v1/object/public/sizes/0fa56a-circle/dynamic/200/color.webp",
  sun: "https://bvconuycpdvgzbvbkijl.supabase.co/storage/v1/object/public/sizes/8bbd16-location/dynamic/200/color.webp",
};

function knownCoordinates(name, kind = "start") {
  if (name === "My Location" || name.toLowerCase() === "gps") return userCoords;
  if (Object.hasOwn(PRESET_LOCATIONS, name)) return PRESET_LOCATIONS[name];
  if (kind === "destination") {
    return resolvedDestination?.name === name ? resolvedDestination.coords : null;
  }
  return resolvedStart?.name === name ? resolvedStart.coords : null;
}

function currentLocation() {
  return knownCoordinates(elements.startLoc.value.trim(), "start");
}

function updateTheme() {
  document.documentElement.setAttribute(
    "data-theme",
    darkMode ? "dark" : "light",
  );
  if (elements.themeToggle)
    elements.themeToggle.innerHTML = `<img src="${darkMode ? ICONS.moon : ICONS.sun}" alt="">`;
  mapController.setDarkMode(darkMode);
}

async function resolveCoordinates(name, signal, kind = "start") {
  const known = knownCoordinates(name, kind);
  if (known || name === "My Location" || name.toLowerCase() === "gps")
    return known;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(name)}`;
    const response = await fetch(url, {
      signal,
      headers: { Accept: "application/json" },
    });
    const results = await response.json();
    const lat = parseFloat(results?.[0]?.lat);
    const lon = parseFloat(results?.[0]?.lon);
    return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
  } catch (error) {
    if (!signal.aborted) console.warn("Geocode failed:", error);
    return null;
  }
}

function fetchGPS() {
  const revision = startRevision;
  elements.gpsBtn.disabled = true;
  elements.gpsLabel.textContent = "Locating…";
  elements.locationStatus.textContent = "";

  function finish() {
    elements.gpsBtn.disabled = false;
    elements.gpsLabel.textContent = "Use my location";
    return revision === startRevision;
  }

  function unavailable() {
    if (finish())
      elements.locationStatus.textContent =
        "Location unavailable. Enter your starting point.";
  }

  if (!navigator.geolocation) return unavailable();
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      if (!finish()) return;
      userCoords = { lat: coords.latitude, lon: coords.longitude };
      elements.startLoc.value = "My Location";
      onRouteChange(elements.startLoc);
      elements.locationStatus.textContent = "Using your current location.";
    },
    unavailable,
    { timeout: 8000 },
  );
}

function updateCompass(heading, sunAzimuth, sunAltitude) {
  const relativeSun = (sunAzimuth - heading + 360) % 360;
  const radians = ((relativeSun - 90) * Math.PI) / 180;
  const x = 140 + Math.cos(radians) * 92;
  const y = 140 + Math.sin(radians) * 92;
  elements.sunIconSvg.setAttribute(
    "visibility",
    sunAltitude < 0 ? "hidden" : "visible",
  );
  elements.sunIconSvg.style.transform = `translate(${x}px, ${y}px)`;
  const direction = directionName(heading);
  elements.headingArrowSvg.textContent = `↑ ${direction}`;
  elements.clN.classList.toggle("active", direction.includes("N"));
  elements.clE.classList.toggle("active", direction.includes("E"));
  elements.clS.classList.toggle("active", direction.includes("S"));
  elements.clW.classList.toggle("active", direction.includes("W"));
}

function highlightSeats(safeSide) {
  elements.leftLabelSvg.classList.toggle("safe", safeSide === "left");
  elements.rightLabelSvg.classList.toggle("safe", safeSide === "right");
}

function clearCompass() {
  elements.sunIconSvg.setAttribute("visibility", "hidden");
  elements.headingArrowSvg.textContent = "";
  directionLabels.forEach((label) => label.classList.remove("active"));
  highlightSeats(null);
}

function showResult(state, title, advice, context = null) {
  elements.verdictTitle.textContent = title;
  elements.verdictAdvice.textContent = advice;
  elements.verdictTrip.textContent = context?.route ?? "";
  elements.verdictTime.textContent = context
    ? tripDateFormat.format(context.date)
    : "";
  elements.verdictTime.dateTime = context?.date.toISOString() ?? "";
  elements.verdictContext.hidden = !context;
  elements.verdictSource.textContent = context?.source ?? "";
  elements.verdictSource.hidden = !context;
  elements.shareTripBtn.hidden = state !== "ready";
  const previousState = elements.verdictBox.dataset.state;
  if (state !== previousState) {
    elements.verdictBox.classList.toggle(
      "lookup-complete",
      previousState === "loading" && state === "ready",
    );
    elements.verdictBox.dataset.state = state;
  }
  elements.verdictBox.hidden = false;
}

function refreshRecommendation(date) {
  const {
    startName,
    destinationName,
    start,
    destination,
    heading,
    sunAnchor,
    routeCoordinates,
  } = trip;
  const { azimuth, altitude } = sunPosition(date, start);
  if (altitude >= 0) mapController.drawSunDirection(sunAnchor, azimuth);
  else mapController.clearSunDirection();
  updateCompass(heading, azimuth, altitude);

  const exposure = analyzeTripExposure(
    routeCoordinates,
    start,
    destination,
    date,
  );
  const leftDistance = angleDiff(azimuth, (heading + 270) % 360);
  const rightDistance = angleDiff(azimuth, (heading + 90) % 360);
  let title = "Either side is fine";
  let advice;
  let safeSide = null;
  if (altitude < 0) {
    advice = "The sun is below the horizon at departure.";
  } else if (altitude > 75) {
    advice = "The sun is almost overhead, so both sides get similar exposure.";
  } else if (routeCoordinates?.length > 1 && exposure.safeSide) {
    safeSide = exposure.safeSide;
    title = `Sit on the ${safeSide}`;
    const sunSide = safeSide === "right" ? "left" : "right";
    const pct = safeSide === "right" ? exposure.leftSunPct : exposure.rightSunPct;
    advice = exposure.switchesSides
      ? `Road turns mid-trip — sun hits the ${sunSide} side for ${pct}% of the ride.`
      : `Sun hits the ${sunSide} side for ${pct}% of the route as you face forward.`;
  } else if (leftDistance === rightDistance) {
    advice =
      "The sun is directly ahead or behind, so both sides get similar exposure.";
  } else {
    safeSide = leftDistance < rightDistance ? "right" : "left";
    title = `Sit on the ${safeSide}`;
    advice = `The sun is on the ${safeSide === "right" ? "left" : "right"} as you face forward.`;
  }
  highlightSeats(safeSide);
  const source = routeCoordinates
    ? "Analyzed across road turns at departure."
    : "Straight-line estimate. Road directions were unavailable.";
  showResult("ready", title, advice, {
    route: `${startName} → ${destinationName}`,
    date,
    source,
  });
}

function setCalculating(calculating) {
  setLoading(elements.calcBtn, calculating);
  elements.calcLabel.textContent = calculating
    ? "Checking your trip…"
    : "Find my seat";
}

function cancelCalculation() {
  if (!activeRequest) return;
  activeRequest.abort();
  activeRequest = null;
  setCalculating(false);
}

function clearTrip() {
  if (!trip) return;
  trip = null;
  mapController.clearRoute();
  clearCompass();
  elements.routeSummary.hidden = true;
  elements.routePlaceholder.hidden = false;
}

function onRouteChange(input, { keepResolved = false } = {}) {
  input.removeAttribute("aria-invalid");
  if (input === elements.startLoc) {
    startRevision += 1;
    if (!keepResolved) resolvedStart = null;
    elements.locationStatus.textContent = "";
    sun.update();
  } else if (input === elements.destLoc && !keepResolved) {
    resolvedDestination = null;
  }
  if (trip || activeRequest || elements.verdictBox.dataset.state === "stale") {
    cancelCalculation();
    clearTrip();
    showResult("stale", "Trip changed", "Find your seat again for this route.");
  } else {
    elements.verdictBox.hidden = true;
  }
}

function refreshDeparture() {
  const invalidDeparture =
    elements.checkDate.hasAttribute("aria-invalid") ||
    elements.checkTime.hasAttribute("aria-invalid");
  elements.checkDate.removeAttribute("aria-invalid");
  elements.checkTime.removeAttribute("aria-invalid");
  sun.syncSliderFromTime();
  sun.update();
  const date = sun.selectedDateTime();
  if (trip && date) {
    refreshRecommendation(date);
  } else if (trip) {
    mapController.clearSunDirection();
    clearCompass();
    showResult(
      "stale",
      "Choose a departure date and time",
      "The seat recommendation will update when both are set.",
    );
  } else if (activeRequest) {
    cancelCalculation();
    showResult(
      "stale",
      "Departure time changed",
      "Find your seat again for this departure.",
    );
  } else if (invalidDeparture && date) {
    elements.verdictBox.hidden = true;
  }
}

function tripError(field, message) {
  field.setAttribute("aria-invalid", "true");
  showResult("error", "Check your trip", message);
  field.focus();
}

async function getRoadRoute(start, destination, signal) {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${start.lon},${start.lat};${destination.lon},${destination.lat}?overview=full&geometries=geojson`;
    const response = await fetch(url, { signal });
    const data = await response.json();
    const route = data.code === "Ok" ? data.routes?.[0] : null;
    if (
      route?.geometry?.coordinates?.length > 1 &&
      Number.isFinite(route.distance)
    )
      return route;
  } catch (error) {
    if (!signal.aborted) console.warn("OSRM failed:", error);
  }
  return null;
}

async function calculateRoute(event) {
  event.preventDefault();
  if (activeRequest) return;
  const startName = elements.startLoc.value.trim();
  const destinationName = elements.destLoc.value.trim();
  const date = sun.selectedDateTime();
  if (!startName)
    return tripError(elements.startLoc, "Enter a starting point.");
  if (!destinationName)
    return tripError(elements.destLoc, "Enter a destination.");
  if (!date)
    return tripError(
      elements.checkDate.value ? elements.checkTime : elements.checkDate,
      "Enter a departure date and time.",
    );

  clearTrip();
  const request = new AbortController();
  activeRequest = request;
  setCalculating(true);
  showResult(
    "loading",
    "Checking your trip…",
    "Finding the route and the sun’s position at departure.",
  );
  const start = await resolveCoordinates(startName, request.signal, "start");
  if (request.signal.aborted) return;
  const destination = start
    ? await resolveCoordinates(destinationName, request.signal, "destination")
    : null;
  if (request.signal.aborted) return;
  if (start) {
    resolvedStart = { name: startName, coords: start };
    sun.update();
  }

  const directDistance =
    start && destination
      ? haversine(start.lat, start.lon, destination.lat, destination.lon)
      : 0;
  const route =
    directDistance > 0
      ? await getRoadRoute(start, destination, request.signal)
      : null;
  if (request.signal.aborted) return;
  activeRequest = null;
  setCalculating(false);
  if (!start)
    return tripError(
      elements.startLoc,
      "Starting point not found. Check the name or choose a suggested place.",
    );
  if (!destination)
    return tripError(
      elements.destLoc,
      "Destination not found. Check the name or choose a suggested place.",
    );
  if (!directDistance)
    return tripError(
      elements.destLoc,
      "Choose a destination different from your starting point.",
    );

  const routeCoordinates = route?.geometry.coordinates;
  const heading = routeCoordinates
    ? routeHeading(routeCoordinates)
    : bearing(start.lat, start.lon, destination.lat, destination.lon);
  const distanceKm = (route?.distance ?? directDistance) / 1000;
  const midpoint = routeCoordinates?.[Math.floor(routeCoordinates.length / 2)];
  const sunAnchor = midpoint
    ? { lat: midpoint[1], lon: midpoint[0] }
    : {
        lat: (start.lat + destination.lat) / 2,
        lon: (start.lon + destination.lon) / 2,
      };
  trip = {
    startName,
    destinationName,
    start,
    destination,
    heading,
    sunAnchor,
    routeCoordinates,
  };

  if (startName !== "My Location") {
    renderRecentRoutes(
      saveRecentRoute({ startName, start, destinationName, destination }),
    );
  }
  writeRouteParams({ startName, start, destinationName, destination });

  elements.routeDist.textContent = `${distanceKm.toFixed(1)} km`;
  elements.routeHeading.textContent = `${directionName(heading)} (${heading.toFixed(1)}°)`;
  elements.routeBadgeMap.textContent = routeCoordinates
    ? "Road route"
    : "Straight-line estimate";
  elements.routeBadgeMap.dataset.source = routeCoordinates
    ? "road"
    : "estimate";
  elements.routeSummary.hidden = false;
  elements.routePlaceholder.hidden = true;
  mapController.drawRoute(start, destination, routeCoordinates);
  refreshRecommendation(date);
}

const sun = createSunController(elements, currentLocation);
attachLocationAutocomplete({
  input: elements.startLoc,
  listEl: elements.startSuggestions,
  onSelect(name, coords) {
    resolvedStart = { name, coords };
    onRouteChange(elements.startLoc, { keepResolved: true });
  },
});
attachLocationAutocomplete({
  input: elements.destLoc,
  listEl: elements.destSuggestions,
  onSelect(name, coords) {
    resolvedDestination = { name, coords };
    onRouteChange(elements.destLoc, { keepResolved: true });
  },
});
if (elements.themeToggle)
  elements.themeToggle.addEventListener("click", () => {
    darkMode = !darkMode;
    updateTheme();
  });
elements.resetTimeBtn.addEventListener("click", () => {
  sun.setDefaultTime();
  refreshDeparture();
});
elements.checkDate.addEventListener("input", refreshDeparture);
elements.checkTime.addEventListener("input", refreshDeparture);
elements.timeSlider.addEventListener("input", () => {
  sun.syncTimeFromSlider();
  refreshDeparture();
});
elements.gpsBtn.addEventListener("click", fetchGPS);
let swapCount = 0;
elements.swapLocBtn.addEventListener("click", () => {
  swapCount += 1;
  const icon = elements.swapLocBtn.querySelector("svg");
  if (icon) icon.style.transform = `rotate(${swapCount * 180}deg)`;
  const prevStart = elements.startLoc.value;
  const prevDest = elements.destLoc.value;
  const prevResolvedStart = resolvedStart;
  const prevResolvedDest = resolvedDestination;
  elements.startLoc.value = prevDest;
  elements.destLoc.value = prevStart;
  resolvedStart = prevResolvedDest;
  resolvedDestination = prevResolvedStart;
  onRouteChange(elements.startLoc, { keepResolved: true });
  onRouteChange(elements.destLoc, { keepResolved: true });
});
elements.tripForm.addEventListener("submit", calculateRoute);
elements.startLoc.addEventListener("input", () =>
  onRouteChange(elements.startLoc),
);
elements.destLoc.addEventListener("input", () =>
  onRouteChange(elements.destLoc),
);

function renderRecentRoutes(routes = loadRecentRoutes()) {
  if (!elements.recentRoutes) return;
  elements.recentRoutes.replaceChildren();
  if (!routes.length) {
    elements.recentRoutes.hidden = true;
    return;
  }
  routes.forEach((entry) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "recent-chip";
    btn.textContent = `${entry.startName} → ${entry.destinationName}`;
    btn.addEventListener("click", () => {
      elements.startLoc.value = entry.startName;
      elements.destLoc.value = entry.destinationName;
      resolvedStart = entry.start
        ? { name: entry.startName, coords: entry.start }
        : null;
      resolvedDestination = entry.destination
        ? { name: entry.destinationName, coords: entry.destination }
        : null;
      onRouteChange(elements.startLoc, { keepResolved: true });
      onRouteChange(elements.destLoc, { keepResolved: true });
      calculateRoute(new Event("submit", { cancelable: true }));
    });
    elements.recentRoutes.appendChild(btn);
  });
  elements.recentRoutes.hidden = false;
}

if (elements.shareTripBtn) {
  let shareTimer = null;
  elements.shareTripBtn.addEventListener("click", async () => {
    const shareUrl = window.location.href;
    const shareText = trip
      ? `${elements.verdictTitle.textContent} — ${trip.startName} → ${trip.destinationName}`
      : "Matatu Sun Side Advisor";
    if (navigator.share) {
      try {
        await navigator.share({ title: shareText, url: shareUrl });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      elements.shareLabel.textContent = "Link copied";
      clearTimeout(shareTimer);
      shareTimer = setTimeout(() => {
        elements.shareLabel.textContent = "Share trip";
      }, 2000);
    } catch {
      elements.shareLabel.textContent = "Copy failed";
    }
  });
}

updateTheme();
sun.setDefaultTime();
refreshDeparture();
mapController.init();
renderRecentRoutes();
const initialParams = readRouteParams();
if (initialParams) {
  elements.startLoc.value = initialParams.startName;
  elements.destLoc.value = initialParams.destinationName;
  if (initialParams.start) {
    resolvedStart = { name: initialParams.startName, coords: initialParams.start };
  }
  if (initialParams.destination) {
    resolvedDestination = {
      name: initialParams.destinationName,
      coords: initialParams.destination,
    };
  }
  sun.update();
  calculateRoute(new Event("submit", { cancelable: true }));
}
