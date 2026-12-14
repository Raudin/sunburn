import { directionName, sunIntensity, sunPosition, sunTimes } from "./calculations.js";

const firstMinute = 5 * 60;
const lastMinute = 19 * 60;
const timeFormat = new Intl.DateTimeFormat(navigator.language, {
  timeStyle: "short",
});
const pad = (value) => String(value).padStart(2, "0");

// Map altitude to the 100-unit plot, leaving room for the sun at each extreme.
function plotY(altitude, minAltitude, range) {
  return 12 + (1 - (altitude - minAltitude) / range) * 76;
}

export function createSunController(elements, getLocation) {
  let dailyCurve = null;

  function selectedDateTime() {
    const date = new Date(
      `${elements.checkDate.value}T${elements.checkTime.value}`,
    );
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function buildDailyCurve(dateKey, date, coords) {
    const sampleCount = (lastMinute - firstMinute) / 20;
    const times = [];
    for (let i = 0; i <= sampleCount; i += 1) {
      const time = new Date(date);
      time.setHours(0, firstMinute + i * 20, 0, 0);
      times.push({ altitude: sunPosition(time, coords).altitude });
    }
    const maxAltitude = Math.max(...times.map((time) => time.altitude), 1);
    const minAltitude = Math.min(...times.map((time) => time.altitude), -10);
    const range = maxAltitude - minAltitude || 1;
    const path = times
      .map((time, index) => {
        const x = (index / sampleCount) * 600;
        const y = plotY(time.altitude, minAltitude, range);
        return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join("");
    const horizon = plotY(0, minAltitude, range);
    elements.timelineCurve.setAttribute("d", path);
    elements.sunArea.setAttribute("d", `${path} L600,${horizon} H0 Z`);
    elements.daylightBand.setAttribute("height", horizon);
    elements.sunHorizon.setAttribute("y1", horizon);
    elements.sunHorizon.setAttribute("y2", horizon);
    elements.timelineContainer.style.setProperty("--horizon-y", `${horizon}%`);
    return { dateKey, lat: coords.lat, lon: coords.lon, minAltitude, range };
  }

  function updateTimeline(date, coords, altitude) {
    const dateKey = elements.checkDate.value;
    if (
      !dailyCurve ||
      dailyCurve.dateKey !== dateKey ||
      dailyCurve.lat !== coords.lat ||
      dailyCurve.lon !== coords.lon
    ) {
      dailyCurve = buildDailyCurve(dateKey, date, coords);
    }
    const { minAltitude, range } = dailyCurve;
    const currentMinutes = date.getHours() * 60 + date.getMinutes();
    const fraction =
      (currentMinutes - firstMinute) / (lastMinute - firstMinute);
    const markerVisibility =
      fraction >= 0 && fraction <= 1 ? "visible" : "hidden";
    const markerX = fraction * 600;
    elements.timelineMarker.setAttribute("visibility", markerVisibility);
    elements.timelineSunDot.hidden = markerVisibility === "hidden";
    elements.timelineMarker.setAttribute("x1", markerX);
    elements.timelineMarker.setAttribute("x2", markerX);
    const dotY = plotY(altitude, minAltitude, range);
    elements.timelineMarker.setAttribute("y1", dotY);
    elements.timelineMarker.setAttribute("y2", 100);
    elements.timelineSunDot.style.left = `${fraction * 100}%`;
    elements.timelineSunDot.style.top = `${dotY}%`;
  }

  function update() {
    const coords = getLocation();
    const date = selectedDateTime();
    elements.solarTime.textContent = date ? timeFormat.format(date) : "";
    elements.solarTime.dateTime = date ? elements.checkTime.value : "";
    elements.timelineContainer.hidden = !coords || !date;
    if (!date) {
      elements.solarReading.textContent =
        "Choose a departure date and time to see the sun position.";
      elements.solarIntensity.hidden = true;
      elements.solarTimes.hidden = true;
      return;
    }
    if (!coords) {
      elements.solarReading.textContent =
        "Find your seat to see the sun position at your starting point.";
      elements.solarIntensity.hidden = true;
      elements.solarTimes.hidden = true;
      return;
    }
    const { azimuth, altitude } = sunPosition(date, coords);
    const { percent, label, level } = sunIntensity(altitude);
    const { sunrise, solarNoon, sunset } = sunTimes(date, coords);
    elements.solarReading.textContent = `Sun direction ${directionName(azimuth)} (${Math.round(azimuth)}°). Height ${Math.round(altitude)}°`;
    elements.solarIntensity.hidden = false;
    elements.solarIntensity.dataset.level = level;
    elements.solarIntensity.textContent =
      level === "none"
        ? "Intensity: None (below horizon)"
        : `Intensity: ${label} (${percent}%)`;
    elements.solarTimes.hidden = false;
    elements.solarTimes.textContent = `Sunrise ${timeFormat.format(sunrise)} · Noon ${timeFormat.format(solarNoon)} · Sunset ${timeFormat.format(sunset)}`;
    updateTimeline(date, coords, altitude);
  }

  function setDefaultTime() {
    const now = new Date();
    elements.checkDate.value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    elements.checkTime.value = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }

  function syncSliderFromTime() {
    const dateValue = elements.checkDate.value;
    elements.dateCaption.textContent = dateValue
      ? new Date(dateValue + "T12:00").toLocaleDateString(undefined, {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "Choose date";
    elements.timeCaption.textContent = elements.checkTime.value
      ? timeFormat.format(new Date("2000-01-01T" + elements.checkTime.value))
      : "Choose time";
    if (elements.checkTime.value) {
      const [hours, minutes] = elements.checkTime.value.split(":").map(Number);
      elements.timeSlider.value = hours * 60 + minutes;
    }
    const sliderTime = new Date();
    sliderTime.setHours(0, Number(elements.timeSlider.value), 0, 0);
    elements.timeSlider.setAttribute(
      "aria-valuetext",
      timeFormat.format(sliderTime),
    );
  }

  function syncTimeFromSlider() {
    const total = Number(elements.timeSlider.value);
    elements.checkTime.value = `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
  }

  function scrubToPointer(clientX) {
    const rect = elements.solarPlot.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const step = Number(elements.timeSlider.step) || 10;
    const raw = firstMinute + ratio * (lastMinute - firstMinute);
    const snapped = Math.round(raw / step) * step;
    elements.timeSlider.value = String(
      Math.min(lastMinute, Math.max(firstMinute, snapped)),
    );
    elements.timeSlider.dispatchEvent(new Event("input", { bubbles: true }));
  }

  if (elements.solarPlot) {
    let scrubbing = false;
    elements.solarPlot.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      scrubbing = true;
      elements.solarPlot.setPointerCapture(e.pointerId);
      scrubToPointer(e.clientX);
    });
    elements.solarPlot.addEventListener("pointermove", (e) => {
      if (!scrubbing) return;
      scrubToPointer(e.clientX);
    });
    const endScrub = () => {
      scrubbing = false;
    };
    elements.solarPlot.addEventListener("pointerup", endScrub);
    elements.solarPlot.addEventListener("pointercancel", endScrub);
  }

  return {
    selectedDateTime,
    update,
    setDefaultTime,
    syncSliderFromTime,
    syncTimeFromSlider,
  };
}
