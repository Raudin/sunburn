import SunCalc from "suncalc";

export function sunPosition(date, coords) {
  const position = SunCalc.getPosition(date, coords.lat, coords.lon);
  return {
    azimuth: ((position.azimuth * 180) / Math.PI + 180) % 360,
    altitude: (position.altitude * 180) / Math.PI,
  };
}

/**
 * Estimate clear-sky direct-beam sun intensity (0–100%) from solar altitude
 * using Kasten–Young air mass and Meinel atmospheric transmission.
 */
export function sunIntensity(altitude) {
  if (altitude <= 0) return { percent: 0, label: "None", level: "none" };
  const sinAlt = Math.sin((altitude * Math.PI) / 180);
  const airMass = 1 / (sinAlt + 0.50572 * (altitude + 6.07995) ** -1.6364);
  const ratio = 0.7 ** (airMass ** 0.678) / 0.7;
  const percent = Math.min(100, Math.max(1, Math.round(ratio * 100)));
  if (percent < 35) return { percent, label: "Low", level: "low" };
  if (percent < 65) return { percent, label: "Moderate", level: "moderate" };
  if (percent < 85) return { percent, label: "High", level: "high" };
  return { percent, label: "Intense", level: "intense" };
}

export function bearing(lat1, lon1, lat2, lon2) {
  const toRad = (degrees) => (degrees * Math.PI) / 180;
  const toDeg = (radians) => (radians * 180) / Math.PI;
  const deltaLon = toRad(lon2 - lon1);
  const y = Math.sin(deltaLon) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(deltaLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function haversine(lat1, lon1, lat2, lon2) {
  const radius = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function angleDiff(a, b) {
  const difference = Math.abs(a - b) % 360;
  return difference > 180 ? 360 - difference : difference;
}

export function directionName(degrees) {
  const directions = [
    "N",
    "NNE",
    "NE",
    "ENE",
    "E",
    "ESE",
    "SE",
    "SSE",
    "S",
    "SSW",
    "SW",
    "WSW",
    "W",
    "WNW",
    "NW",
    "NNW",
  ];
  return directions[Math.round(degrees / 22.5) % 16];
}

export function routeHeading(routeCoordinates) {
  let sine = 0;
  let cosine = 0;
  for (let i = 0; i < routeCoordinates.length - 1; i += 1) {
    const [lon1, lat1] = routeCoordinates[i];
    const [lon2, lat2] = routeCoordinates[i + 1];
    const direction = bearing(lat1, lon1, lat2, lon2);
    const distance = haversine(lat1, lon1, lat2, lon2);
    const radians = (direction * Math.PI) / 180;
    sine += Math.sin(radians) * distance;
    cosine += Math.cos(radians) * distance;
  }
  return ((Math.atan2(sine, cosine) * 180) / Math.PI + 360) % 360;
}

export function sunTimes(date, coords) {
  const times = SunCalc.getTimes(date, coords.lat, coords.lon);
  return {
    sunrise: times.sunrise,
    solarNoon: times.solarNoon,
    sunset: times.sunset,
  };
}

export function analyzeTripExposure(
  routeCoordinates,
  startCoords,
  destCoords,
  departureDate,
) {
  const points =
    routeCoordinates?.length > 1
      ? routeCoordinates
      : [
          [startCoords.lon, startCoords.lat],
          [destCoords.lon, destCoords.lat],
        ];
  const segments = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [lon1, lat1] = points[i];
    const [lon2, lat2] = points[i + 1];
    const dist = haversine(lat1, lon1, lat2, lon2);
    if (dist <= 0) continue;
    segments.push({
      lat: (lat1 + lat2) / 2,
      lon: (lon1 + lon2) / 2,
      dir: bearing(lat1, lon1, lat2, lon2),
      dist,
    });
  }

  let leftSunDist = 0;
  let rightSunDist = 0;
  let sunlitDist = 0;
  for (const seg of segments) {
    const { azimuth, altitude } = sunPosition(departureDate, {
      lat: seg.lat,
      lon: seg.lon,
    });
    if (altitude < 0 || altitude > 75) continue;
    sunlitDist += seg.dist;
    const leftDiff = angleDiff(azimuth, (seg.dir + 270) % 360);
    const rightDiff = angleDiff(azimuth, (seg.dir + 90) % 360);
    if (Math.abs(leftDiff - rightDiff) < 10) continue;
    if (leftDiff < rightDiff) leftSunDist += seg.dist;
    else rightSunDist += seg.dist;
  }

  const leftSunPct = sunlitDist > 0 ? Math.round((leftSunDist / sunlitDist) * 100) : 0;
  const rightSunPct = sunlitDist > 0 ? Math.round((rightSunDist / sunlitDist) * 100) : 0;
  const switchesSides = leftSunPct >= 20 && rightSunPct >= 20;
  let safeSide = null;
  if (leftSunDist > rightSunDist * 1.08) safeSide = "right";
  else if (rightSunDist > leftSunDist * 1.08) safeSide = "left";

  return {
    safeSide,
    leftSunPct,
    rightSunPct,
    switchesSides,
  };
}
