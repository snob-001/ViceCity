import { filterRentals } from './listings'
import { distance, metres } from './atlas/geo'
import { skyline, license } from './places'
import React, { useEffect, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  Box,
  X,
  Check,
  Building2,
  Maximize2,
} from 'lucide-react'
import { listings, formatRent, roomPhoto } from './listings'
import { views } from './city/viewpoints'
export const iconProps = { size: 20, strokeWidth: 1.7, 'aria-hidden': true }

function Price({ value }) {
  return (
    <div className="price">
      {formatRent(value)} <small>/ month</small>
    </div>
  )
}
function Favourite({ unit, saved, toggle }) {
  const has = saved.includes(unit.id)
  return (
    <button
      type="button"
      className={'like round' + (has ? ' liked' : '')}
      onClick={() => toggle(unit.id)}
      aria-label={(has ? 'Remove from saved units · ' : 'Save unit · ') + unit.name}
      aria-pressed={has}
    >
      <Heart {...iconProps} fill={has ? 'currentColor' : 'none'} />
    </button>
  )
}

function Listing({ unit, back, onView, ...savedProps }) {
  const [photo, show] = useState(0)
  const shift = (d) => show((photo + unit.images.length + d) % unit.images.length)
  const touch = useRef(null)
  return (
    <>
      <div className="panel-head">
        <button className="back" onClick={back}>
          <ChevronLeft {...iconProps} /> Units to let
        </button>
      </div>
      <div className="detail">
        <div
          className="unit-photo"
          onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - touch.current
            if (Math.abs(dx) > 45) shift(dx < 0 ? 1 : -1)
          }}
        >
          <img
            src={roomPhoto(unit.images[photo])}
            alt={'Illustrative interior · ' + unit.name + ' · ' + (photo + 1)}
          />
          <Favourite unit={unit} {...savedProps} />
          {unit.images.length > 1 && (
            <>
              <button className="prev round" aria-label="Previous interior" onClick={() => shift(-1)}>
                <ChevronLeft {...iconProps} />
              </button>
              <button className="next round" aria-label="Next interior" onClick={() => shift(1)}>
                <ChevronRight {...iconProps} />
              </button>
              <span>
                {photo + 1} / {unit.images.length}
              </span>
            </>
          )}
        </div>
        <p className="sample">Sample listing · Illustrative photos and rent</p>
        <h2>{unit.name}</h2>
        <p className="near">
          <MapPin size={16} /> {unit.neighbourhood} · Approximate area
        </p>
        <Price value={unit.price} />
        <div className="stats">
          <span>
            <Building2 {...iconProps} />
            Floor {unit.floor}
          </span>
          <span>
            <Maximize2 {...iconProps} />
            {unit.area} m²
          </span>
        </div>
        <p>{unit.description}</p>
        <ul>
          {unit.features.map((f) => (
            <li key={f}>
              <Check size={17} />
              {f}
            </li>
          ))}
        </ul>
        <button className="primary wide" onClick={() => onView(unit)}>
          <Box {...iconProps} />
          View area in 3D
        </button>
      </div>
    </>
  )
}

export default function Panel({ type, onClose, saved, toggle, onView, mode, startView, initial, point }) {
  const panel = useRef(),
    scroll = useRef()
  const [selected, select] = useState(initial),
    [term, search] = useState(''),
    [cap, setCap] = useState(''),
    [near, locate] = useState(point)
  const [filter, filterBy] = useState(type === 'saved' ? 'Saved' : 'All')
  const [spot, filterSpot] = useState(type === 'nearby' ? startView : null)
  useEffect(() => {
    const dialog = panel.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  useEffect(() => {
    scroll.current.scrollTop = 0
  }, [selected, filter, spot, cap])
  const matches = filterRentals({ filter, saved, spot, term, cap, point: near })
  return (
    <dialog
      ref={panel}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === panel.current) onClose()
      }}
      aria-label={type === 'info' ? 'About Skyframe' : 'Units to let'}
      className="panel"
    >
      <div className="sheet">
        <button onClick={onClose} className="close round" aria-label="Close panel">
          <X {...iconProps} />
        </button>
        <div className="scroll" ref={scroll}>
          {type === 'info' ? (
            <div className="info">
              <h2>About Skyframe</h2>
              <p>
                Skyline combines the four original KICC photographs with credited city views. Gold dots
                mark the originals. Select KICC photos to see them uncropped.
              </p>
              <p>
                The city view uses an OpenStreetMap snapshot dated 13 December 2026. The county spans
                about 696 km². Coverage varies and some places are missing. Map data ©{' '}
                <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                  OpenStreetMap contributors
                </a>
                .
                <a href={new URL('./city/nairobi.json', import.meta.url).href} download="nairobi.json">
                  Tower tour data (ODbL)
                </a>
                .{' '}
                <a href="./atlas/map.json" download>
                  City tile index (ODbL)
                </a>
                . The façades and most heights are estimates. Traffic is simulated. The rental listings,
                interior photographs and prices are examples.
              </p>
              <h3>Explore the city</h3>
              <p>
                Scroll or swipe vertically through Skyline, drag the gold timeline, or press play. Use the
                arrows to go directly to a view. Select Day, Dusk or Night on a Britam photo to compare
                the same tower in different light. A landmark pin opens Google Maps. Choose 3D city and
                scroll to fly across Nairobi. Drag sideways to orbit the buildings. Drag the slider to
                skip ahead. Switch to Explore and drag the city to travel anywhere. Scroll or pinch to
                zoom, Shift-drag to orbit, or press A, D and T for rotation and tilt. Choose Full city for
                the county overview. Tap an area to fly in or use 3D buildings to return to KICC. Orange
                markers are construction tags in the map snapshot. They may be outdated. Crane symbols are
                illustrative. Rent pins show sample areas. Distances are straight lines.
              </p>
              <p>
                {mode === 'skyline'
                  ? 'Use the search field to find a neighbourhood, street or building. Select Tower tour at a central landmark for closer views.'
                  : mode === 'live'
                    ? 'Select any visible building to fly closer, then drag to orbit. Return to tour restores the last stop. Use the playback control to pause traffic.'
                    : 'This browser is showing pre-rendered 3D angles. Drag to rotate in 5° steps at Britam and 15° at the other stops. Traffic moves at each main stop. Enable WebGL 2 for continuous orbit and animated traffic from every angle.'}
              </p>
              <p>
                Use the satellite button to toggle the ground image beneath the buildings. The Sentinel-2
                image from 12 August 2026 covers about 10 metres per pixel. Contains modified Copernicus
                Sentinel data (2026).
              </p>
              <p>
                In KICC photos, select Open video to play a clip from your device. Scroll over the video
                or swipe vertically to move through the film. The file stays in this browser.
              </p>
              <h3>Image credits</h3>
              <p>
                {skyline
                  .filter((p) => p.author)
                  .map((p) => (
                    <React.Fragment key={p.file}>
                      <a href={p.href} target="_blank" rel="noreferrer">
                        {p.name} · {p.author}
                      </a>{' '}
                      ·{' '}
                      <a href={p.license || license} target="_blank" rel="noreferrer">
                        {p.code || 'CC BY-SA 4.0'}
                      </a>
                      <br />
                    </React.Fragment>
                  ))}
                Wikimedia Commons photos were resized and cropped to fit.
              </p>
              <p>
                Sky texture from{' '}
                <a href="https://polyhaven.com/a/the_sky_is_on_fire" target="_blank" rel="noreferrer">
                  The Sky Is On Fire by Greg Zaal
                </a>
                . Example interiors from{' '}
                <a href="https://unsplash.com/" target="_blank" rel="noreferrer">
                  Unsplash
                </a>
                .
              </p>
            </div>
          ) : selected ? (
            <Listing
              unit={selected}
              saved={saved}
              toggle={toggle}
              back={() => select(null)}
              onView={onView}
            />
          ) : (
            <>
              <div className="panel-head">
                <h2>Units to let</h2>
              </div>
              <p className="sample">Demo listings · Photos and rents are illustrative</p>
              <div className="rent-search">
                <input
                  type="search"
                  placeholder="Area or unit type"
                  aria-label="Area or unit type"
                  value={term}
                  onChange={(e) => search(e.target.value)}
                />
                <select
                  aria-label="Maximum monthly rent"
                  value={cap}
                  onChange={(e) => setCap(e.target.value)}
                >
                  <option value="">Any budget</option>
                  {[35000, 50000, 80000, 100000, 150000, 200000].map((n) => (
                    <option key={n} value={n}>
                      Up to {n / 1000}k
                    </option>
                  ))}
                </select>
              </div>
              {near && (
                <button className="filter-spot" onClick={() => locate(null)}>
                  Nearest first · Straight-line distances <X size={14} />
                </button>
              )}
              <div className="filters">
                {['All', 'Apartments', 'Offices', 'Saved'].map((t) => (
                  <button key={t} aria-pressed={t === filter} onClick={() => filterBy(t)}>
                    {t}
                    {t === 'Saved' ? ' (' + saved.length + ')' : ''}
                  </button>
                ))}
              </div>
              {spot && (
                <button className="filter-spot" onClick={() => filterSpot(null)}>
                  Near {views[spot].name} <X size={16} />
                </button>
              )}
              <div className="cards">
                {matches.map((u) => (
                  <article key={u.id}>
                    <button className="unit" onClick={() => select(u)}>
                      <img src={roomPhoto(u.images[0])} alt="" loading="lazy" />
                      <div>
                        <h3>{u.name}</h3>
                        <span>
                          {u.neighbourhood} · {u.area} m²{' '}
                          {near && '· ' + metres(distance(near, u)) + ' away'}
                        </span>
                        <Price value={u.price} />
                      </div>
                    </button>
                    <Favourite unit={u} saved={saved} toggle={toggle} />
                  </article>
                ))}
                {!matches.length && (
                  <div className="empty">
                    <Heart size={27} />
                    <h3>{filter === 'Saved' ? 'No saved units here' : 'No units match this filter'}</h3>
                    <p>
                      {filter === 'Saved'
                        ? 'Select the heart on a listing to keep it on this device.'
                        : 'Explore all areas and property types.'}
                    </p>
                    <button
                      className="primary"
                      onClick={() => {
                        filterBy('All')
                        filterSpot(null)
                        setCap('')
                        search('')
                        locate(null)
                      }}
                    >
                      View all units
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </dialog>
  )
}
