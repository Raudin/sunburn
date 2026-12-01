export function getElements() {
  const ids = [
    'tripForm', 'checkDate', 'checkTime', 'dateCaption', 'timeCaption', 'resetTimeBtn', 'timeSlider', 'solarReading', 'timelineContainer',
    'startLoc', 'destLoc', 'gpsBtn', 'gpsLabel', 'locationStatus', 'calcBtn', 'calcLabel',
    'routeSummary', 'routePlaceholder', 'routeDist', 'routeHeading', 'routeBadgeMap',
    'verdictBox', 'verdictTitle', 'verdictContext', 'verdictTrip', 'verdictTime', 'verdictAdvice', 'verdictSource', 'themeToggle', 'sunIconSvg', 'leftLabelSvg',
    'rightLabelSvg', 'headingArrowSvg', 'matatuShape', 'clN', 'clE', 'clS', 'clW',
    'timelineCurve', 'timelineMarker', 'timelineSunDot', 'starfield',
  ];
  return Object.fromEntries(ids.map((id) => [id, document.getElementById(id)]));
}

export function createStars(container, count = 80) {
  for (let i = 0; i < count; i += 1) {
    const star = document.createElement('div');
    star.className = 'star';
    const size = Math.random() * 2 + 1;
    star.style.width = `${size}px`;
    star.style.height = `${size}px`;
    star.style.left = `${Math.random() * 100}%`;
    star.style.top = `${Math.random() * 100}%`;
    star.style.animationDelay = `${Math.random() * 3}s`;
    star.style.animationDuration = `${Math.random() * 3 + 2}s`;
    container.appendChild(star);
  }
}

export function setLoading(button, loading) {
  const spinner = button.querySelector('.spinner');
  button.disabled = loading;
  button.classList.toggle('loading', loading);
  if (spinner) spinner.style.display = loading ? 'inline-block' : 'none';
}
