export function getElements() {
  const ids = [
    "tripForm",
    "checkDate",
    "checkTime",
    "dateCaption",
    "timeCaption",
    "resetTimeBtn",
    "timeSlider",
    "solarReading",
    "solarIntensity",
    "solarPlot",
    "timelineContainer",
    "startLoc",
    "startSuggestions",
    "destLoc",
    "destSuggestions",
    "swapLocBtn",
    "gpsBtn",
    "gpsLabel",
    "locationStatus",
    "calcBtn",
    "calcLabel",
    "routeSummary",
    "routePlaceholder",
    "routeDist",
    "routeHeading",
    "routeBadgeMap",
    "verdictBox",
    "verdictTitle",
    "verdictContext",
    "verdictTrip",
    "verdictTime",
    "verdictAdvice",
    "verdictSource",
    "themeToggle",
    "sunIconSvg",
    "leftLabelSvg",
    "rightLabelSvg",
    "headingArrowSvg",
    "clN",
    "clE",
    "clS",
    "clW",
    "timelineCurve",
    "timelineMarker",
    "timelineSunDot",
    "solarTime",
    "daylightBand",
    "sunArea",
    "sunHorizon",
  ];
  return Object.fromEntries(ids.map((id) => [id, document.getElementById(id)]));
}

export function setLoading(button, loading) {
  const spinner = button.querySelector(".spinner");
  button.disabled = loading;
  button.classList.toggle("loading", loading);
  if (spinner) spinner.style.display = loading ? "inline-block" : "none";
}
