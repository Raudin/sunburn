import React from 'react';
import { DeparturePickers } from './components/DeparturePickers.jsx';
import { CalendarDays, ChevronDown, LocateFixed, MapPin, Navigation, Sun, Target, TimerReset } from 'lucide-react';

import { Badge, Button, Card, Input, SectionLabel } from './components/ui.jsx';

function CompassDiagram() {
  return (
    <svg className="sun-compass-svg" id="sunCompassSvg" viewBox="0 0 280 280" aria-label="Sun position and matatu heading">
      <circle className="compass-ring" cx="140" cy="140" r="120" />
      <circle className="compass-ring" cx="140" cy="140" r="88" />
      <circle className="compass-ring" cx="140" cy="140" r="56" opacity="0.4" />
      <g id="compassTicks" aria-hidden="true">{Array.from({ length: 72 }, (_, i) => <line key={i} x1="140" y1="22" x2="140" y2={i % 6 === 0 ? 30 : 25} transform={`rotate(${i * 5} 140 140)`} />)}</g>
      <text className="compass-label" id="clN" x="140" y="14" textAnchor="middle">N</text>
      <text className="compass-label" id="clE" x="266" y="144" textAnchor="middle">E</text>
      <text className="compass-label" id="clS" x="140" y="276" textAnchor="middle">S</text>
      <text className="compass-label" id="clW" x="14" y="144" textAnchor="middle">W</text>
      <g className="wheels" aria-hidden="true">{[104, 168].flatMap(x => [86, 178].map(y => <rect key={`${x}-${y}`} x={x} y={y} width="8" height="24" rx="3" />))}</g><rect className="matatu-shape" id="matatuShape" x="110" y="62" width="60" height="156" rx="12" ry="12" />
      <path className="windscreen" d="M118 76 Q140 68 162 76 L159 88 H121 Z" /><path className="aisle" d="M140 101 V176" />{[106, 136, 166].flatMap((y) => [118, 150].map((x) => <rect key={`${x}-${y}`} className="matatu-window-shape" x={x} y={y} width="12" height="16" rx="2" />))}
      <text className="matatu-label" id="leftLabelSvg" x="104" y="140" textAnchor="end">Left</text>
      <text className="matatu-label" id="rightLabelSvg" x="176" y="140" textAnchor="start">Right</text>
      <g className="sun-svg-icon" id="sunIconSvg" visibility="hidden"><circle cx="0" cy="0" r="16" fill="var(--color-accent)" opacity="0.9" /><circle cx="0" cy="0" r="8" fill="var(--color-accent-ink)" opacity="0.9" /></g>
      <text className="heading-arrow-svg" id="headingArrowSvg" x="140" y="50" />
    </svg>
  );
}

export default function App() {
  return (
    <>
      <div className="starfield" id="starfield" />
      <main className="app-container">
        <header className="masthead">
          <Sun aria-hidden="true" size={36} />
          <h1>Matatu Sun Advisor</h1>
          <p className="subtitle">Find the shadier side of your matatu.</p>

        </header>
        <Card className="trip-panel">
          <form id="tripForm">
            <SectionLabel icon={MapPin} htmlFor="startLoc">From</SectionLabel>
            <div className="input-group">
              <Input type="text" id="startLoc" list="loc-list" placeholder="Starting point" defaultValue="Nairobi CBD" autoComplete="off" aria-describedby="locationStatus" />
              <Button className="location-btn" id="gpsBtn" type="button" variant="outline"><LocateFixed size={16} aria-hidden="true" /> <span id="gpsLabel">Use my location</span></Button>
            </div>
            <p className="location-status" id="locationStatus" role="status" />

            <SectionLabel icon={Target} htmlFor="destLoc">To</SectionLabel>
            <div className="input-group">
              <Input type="text" id="destLoc" list="loc-list" placeholder="Destination" defaultValue="Kangemi" autoComplete="off" />
            </div>
            <datalist id="loc-list" />

            <div className="departure-header">
              <SectionLabel icon={CalendarDays} htmlFor="openTime">Departure time</SectionLabel>
              <Button id="resetTimeBtn" type="button" variant="outline"><TimerReset size={16} aria-hidden="true" /> Now</Button>
            </div>
            <DeparturePickers />

            <Button className="calc-btn" id="calcBtn" type="submit" variant="primary"><span className="spinner" aria-hidden="true" /><Navigation size={17} aria-hidden="true" /><span id="calcLabel">Find my seat</span></Button>
          </form>

          <div role="status" aria-atomic="true">
            <div className="seat-result" id="verdictBox" hidden>
              <h2 id="verdictTitle" />
              <div className="seat-context" id="verdictContext" hidden>
                <strong id="verdictTrip" />
                <time id="verdictTime" />
              </div>
              <p id="verdictAdvice" />
              <p className="seat-source" id="verdictSource" hidden />
            </div>
          </div>
        </Card>

        <section className="workspace" aria-label="Trip details">
          <div className="advisor-panel">
            <div className="advisor-copy">
              <h2>Sun and travel direction</h2>
              <p>The diagram shows left and right as you face the front of the matatu.</p>
            </div>
            <div className="diagram-container"><CompassDiagram /></div>
          </div>

          <div className="output-grid">
            <div className="map-panel">
              <h2 className="ui-section-label"><MapPin size={15} aria-hidden="true" /> Route map</h2>
              <div className="map-container" id="mapContainer"><div id="map" /></div>
              <p className="map-placeholder" id="routePlaceholder">Find your seat to see the route.</p>
              <div className="route-summary" id="routeSummary" hidden><span id="routeDist" /><span id="routeHeading" /><Badge variant="muted" id="routeBadgeMap" /></div>
            </div>
            <details className="solar-details">
              <summary><Sun size={16} aria-hidden="true" /> Sun throughout the day <ChevronDown size={17} aria-hidden="true" /></summary>
              <div className="solar-body">
              <p className="solar-data" id="solarReading" />
              <div className="timeline-container" id="timelineContainer" aria-hidden="true">
                <svg className="timeline-svg" viewBox="0 0 600 70" preserveAspectRatio="none">
                  <rect className="timeline-bar" x="0" y="10" width="600" height="50" rx="6" />
                  <path id="timelineCurve" d="" fill="none" stroke="var(--color-accent)" strokeWidth="2.5" strokeLinecap="round" />
                  <line className="timeline-marker" id="timelineMarker" x1="300" y1="5" x2="300" y2="65" />
                  <circle id="timelineSunDot" cx="300" cy="35" r="8" fill="var(--color-accent)" stroke="var(--color-accent-ink)" strokeWidth="2" />
                </svg>
              </div>
              <div className="slider-wrap">
                <label className="sr-only" htmlFor="timeSlider">Adjust departure time</label>
                <input type="range" className="time-slider" id="timeSlider" min="300" max="1140" step="10" defaultValue="720" />
                <div className="slider-header" aria-hidden="true"><span>5 AM</span><span>Noon</span><span>7 PM</span></div>
              </div>
              </div>
            </details>
          </div>
        </section>
      </main>
    </>
  );
}
