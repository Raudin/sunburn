import React from 'react';
import { DeparturePickers } from './components/DeparturePickers.jsx';
import matatuSprite from './assets/matatu-sunrise.png';
import sunSprite from './assets/sun-marker.svg';
import { ArrowUpDown, CalendarDays, ChevronDown, LocateFixed, MapPin, Navigation, Share2, Sun, Target, TimerReset } from 'lucide-react';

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
      <image href={matatuSprite} x="101" y="62" width="78" height="156" aria-hidden="true" />
      <text className="matatu-label" id="leftLabelSvg" x="104" y="140" textAnchor="end">Left</text>
      <text className="matatu-label" id="rightLabelSvg" x="176" y="140" textAnchor="start">Right</text>
      <g className="sun-svg-icon" id="sunIconSvg" visibility="hidden"><image href={sunSprite} x="-18" y="-18" width="36" height="36" aria-hidden="true" /></g>
      <text className="heading-arrow-svg" id="headingArrowSvg" x="140" y="50" />
    </svg>
  );
}

export default function App() {
  const [solarOpen, setSolarOpen] = React.useState(true);

  return (
    <>
      <main className="app-container">
        <header className="masthead">
          <Sun aria-hidden="true" size={36} />
          <h1>Matatu Sun Advisor</h1>
          <p className="subtitle">Find the shadier side of your matatu.</p>

        </header>
        <Card className="trip-panel">
          <div className="recent-routes" id="recentRoutes" hidden aria-label="Recent trips" />
          <form id="tripForm">
            <SectionLabel icon={MapPin} htmlFor="startLoc">From</SectionLabel>
            <div className="input-group">
              <div className="autocomplete-wrap">
                <Input type="text" id="startLoc" placeholder="Starting point" defaultValue="Nairobi CBD" autoComplete="off" aria-describedby="locationStatus" />
                <ul className="location-suggestions" id="startSuggestions" role="listbox" aria-label="Starting point suggestions" hidden />
              </div>
              <Button className="location-btn" id="gpsBtn" type="button" variant="outline"><LocateFixed size={16} aria-hidden="true" /> <span id="gpsLabel">Use my location</span></Button>
            </div>
            <p className="location-status" id="locationStatus" role="status" />

            <div className="to-header">
              <SectionLabel icon={Target} htmlFor="destLoc">To</SectionLabel>
              <Button className="swap-btn" id="swapLocBtn" type="button" variant="outline" aria-label="Swap starting point and destination"><ArrowUpDown size={15} aria-hidden="true" /> Swap</Button>
            </div>
            <div className="input-group">
              <div className="autocomplete-wrap">
                <Input type="text" id="destLoc" placeholder="Destination" defaultValue="Kangemi" autoComplete="off" />
                <ul className="location-suggestions" id="destSuggestions" role="listbox" aria-label="Destination suggestions" hidden />
              </div>
            </div>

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
              <Button className="share-btn" id="shareTripBtn" type="button" variant="outline" hidden><Share2 size={15} aria-hidden="true" /> <span id="shareLabel">Share trip</span></Button>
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
            <div className="solar-details">
              <button
                type="button"
                className="solar-summary"
                aria-expanded={solarOpen}
                aria-controls="solarPanel"
                onClick={() => setSolarOpen((open) => !open)}
              >
                <Sun size={16} aria-hidden="true" /> Sun throughout the day <ChevronDown size={17} aria-hidden="true" />
              </button>
              <div id="solarPanel" className="solar-collapse" data-open={solarOpen} inert={!solarOpen || undefined}>
                <div className="solar-collapse-inner">
                  <div className="solar-body">
              <div className="solar-readout">
                <time id="solarTime" />
                <p className="solar-data" id="solarReading" />
                <p className="solar-intensity" id="solarIntensity" hidden />
                <p className="solar-times" id="solarTimes" hidden />
              </div>
              <div className="timeline-container" id="timelineContainer" aria-hidden="true">
                <div className="solar-plot" id="solarPlot">
                  <svg className="timeline-svg" viewBox="0 0 600 100" preserveAspectRatio="none">
                    <defs>
                      <path id="timelineCurve" />
                      <linearGradient id="sunFill" x2="0" y2="1" gradientUnits="objectBoundingBox">
                        <stop className="sun-fill-stop" stopOpacity=".36" />
                        <stop className="sun-fill-stop" offset="1" stopOpacity=".04" />
                      </linearGradient>
                      <clipPath id="daylightClip"><rect id="daylightBand" width="600" /></clipPath>
                    </defs>
                    <path className="sun-grid" d="M150 0V100 M300 0V100 M450 0V100" />
                    <path id="sunArea" fill="url(#sunFill)" clipPath="url(#daylightClip)" />
                    <line id="sunHorizon" className="sun-horizon" x1="0" x2="600" />
                    <use href="#timelineCurve" className="sun-track" />
                    <use href="#timelineCurve" className="daylight-track" clipPath="url(#daylightClip)" />
                    <line className="timeline-marker" id="timelineMarker" />
                  </svg>
                  <span className="horizon-label">0°</span>
                  <span id="timelineSunDot" className="timeline-sun"><Sun size={20} strokeWidth={2.5} /></span>
                </div>
              </div>
              <div className="slider-wrap">
                <label className="sr-only" htmlFor="timeSlider">Adjust departure time</label>
                <input type="range" className="time-slider" id="timeSlider" min="300" max="1140" step="10" defaultValue="720" />
                <div className="slider-header" aria-hidden="true"><span>5 AM</span><span>Noon</span><span>7 PM</span></div>
              </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
