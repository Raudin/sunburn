import { NAIROBI } from "./data.js";
import L from "leaflet";
import sunSprite from "../src/assets/sun-marker.svg";

export function createMapController() {
  let map;
  let routeLayer;
  let markers = [];
  let sunLine = null;
  let sunMarker = null;
  const tileUrl = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

  function updateTheme() {
    if (!map) return;
    map.eachLayer((layer) => {
      if (layer instanceof L.TileLayer) map.removeLayer(layer);
    });
    L.tileLayer(tileUrl, {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);
  }

  function init() {
    if (map) return;
    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    map = L.map("map", {
      zoomControl: true,
      scrollWheelZoom: false,
      fadeAnimation: false,
      inertia: !motionPreference.matches,
    }).setView([NAIROBI.lat, NAIROBI.lon], 11);

    const container = map.getContainer();
    const arrows = new Map([
      ["ArrowLeft", [-1, 0]],
      ["ArrowRight", [1, 0]],
      ["ArrowUp", [0, -1]],
      ["ArrowDown", [0, 1]],
    ]);
    function panWithArrow(event) {
      const direction = arrows.get(event.key);
      if (
        !direction ||
        event.target !== container ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      map.stop();
      const distance = map.options.keyboardPanDelta * (event.shiftKey ? 3 : 1);
      map.panBy([direction[0] * distance, direction[1] * distance], {
        animate: false,
      });
    }

    function updateInertia() {
      map.options.inertia = !motionPreference.matches;
      if (motionPreference.matches) map.stop();
    }

    const resize = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    resize.observe(container);
    container.addEventListener("keydown", panWithArrow);
    motionPreference.addEventListener("change", updateInertia);
    map.once("unload", () => {
      resize.disconnect();
      container.removeEventListener("keydown", panWithArrow);
      motionPreference.removeEventListener("change", updateInertia);
    });
    updateTheme();
  }

  function setDarkMode(value) {
    updateTheme();
  }

  function clearSunDirection() {
    sunLine?.remove();
    sunMarker?.remove();
    sunLine = null;
    sunMarker = null;
  }

  function clearRoute() {
    if (routeLayer) map.removeLayer(routeLayer);
    routeLayer = null;
    markers.forEach((marker) => map.removeLayer(marker));
    markers = [];
    clearSunDirection();
  }

  function drawRoute(start, destination, routeCoordinates) {
    init();
    clearRoute();
    const bounds = [
      [start.lat, start.lon],
      [destination.lat, destination.lon],
    ];
    markers.push(
      L.circleMarker([start.lat, start.lon], {
        radius: 6,
        color: "var(--color-ink)",
        fillColor: "var(--color-ink)",
        fillOpacity: 0.9,
        weight: 2,
      })
        .addTo(map)
        .bindPopup("Start"),
    );
    markers.push(
      L.circleMarker([destination.lat, destination.lon], {
        radius: 6,
        color: "var(--color-accent-2)",
        fillColor: "var(--color-accent-2)",
        fillOpacity: 0.9,
        weight: 2,
      })
        .addTo(map)
        .bindPopup("Dest"),
    );
    if (routeCoordinates?.length) {
      const latLngs = routeCoordinates.map(([lon, lat]) => [lat, lon]);
      routeLayer = L.polyline(latLngs, {
        color: "var(--color-ink)",
        weight: 3,
        opacity: 0.8,
        dashArray: "6 6",
      }).addTo(map);
      bounds.push(...latLngs);
    } else {
      routeLayer = L.polyline(bounds, {
        color: "var(--color-ink-2)",
        weight: 3,
        opacity: 0.8,
        dashArray: "5 7",
      }).addTo(map);
    }
    map.fitBounds(bounds, { padding: [20, 20], animate: false });
  }

  function drawSunDirection(start, azimuth, distanceMeters = 2200) {
    init();
    const earthRadius = 6371e3;
    const bearingRadians = (azimuth * Math.PI) / 180;
    const latitudeRadians = (start.lat * Math.PI) / 180;
    const longitudeRadians = (start.lon * Math.PI) / 180;
    const angularDistance = distanceMeters / earthRadius;
    const sunLatitude = Math.asin(
      Math.sin(latitudeRadians) * Math.cos(angularDistance) +
        Math.cos(latitudeRadians) *
          Math.sin(angularDistance) *
          Math.cos(bearingRadians),
    );
    const sunLongitude =
      longitudeRadians +
      Math.atan2(
        Math.sin(bearingRadians) *
          Math.sin(angularDistance) *
          Math.cos(latitudeRadians),
        Math.cos(angularDistance) -
          Math.sin(latitudeRadians) * Math.sin(sunLatitude),
      );
    const sunPoint = [
      (sunLatitude * 180) / Math.PI,
      (sunLongitude * 180) / Math.PI,
    ];
    const startPoint = [start.lat, start.lon];

    const points = [startPoint, sunPoint];
    if (sunLine) {
      sunLine.setLatLngs(points);
    } else {
      sunLine = L.polyline(points, {
        color: "var(--color-accent-2)",
        weight: 2,
        opacity: 0.9,
        dashArray: "5 7",
      }).addTo(map);
    }

    const label = `Sun direction · ${azimuth.toFixed(0)}°`;
    if (sunMarker) {
      sunMarker.setLatLng(sunPoint);
      sunMarker.setTooltipContent(label);
    } else {
      sunMarker = L.marker(sunPoint, {
        icon: L.icon({
          iconUrl: sunSprite,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
          className: "sun-map-marker",
        }),
        zIndexOffset: 500,
      })
        .addTo(map)
        .bindTooltip(label, { direction: "top", offset: [0, -12] });
    }
  }

  return {
    init,
    setDarkMode,
    clearRoute,
    clearSunDirection,
    drawRoute,
    drawSunDirection,
  };
}
