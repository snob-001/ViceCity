import { googleTour } from './places'
import { MapLink } from './GoogleCity'
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  Search,
  X,
  Compass,
  ChevronRight,
  ChevronLeft,
  Building2,
  Box,
  ArrowUpRight,
  Plus,
  Minus,
  RotateCw,
  RotateCcw,
  Map,
  Layers,
  Satellite,
  Play,
  Pause,
  Construction,
  MapPin,
  Route,
  Plane,
  Crosshair,
  Heart,
  ArrowRight,
  Info,
} from 'lucide-react'
import {
  detailURL,
  tour,
  nearestTo,
  distance,
  latLon,
  loadRecords,
  lookupRows,
  searchPlaces,
  metres,
} from './atlas/geo'
import { createAtlas } from './atlas/camera'
import { listings, formatRent } from './listings'
import mapData from './atlas/meta.json'
import './atlas.css'
const start = {
  guided: true,
  district: tour[0],
  full: false,
  x: -4,
  z: -18,
  index: 0,
  scene: true,
  span: 255,
  loading: true,
}
function Tool({ name, children, onClick, className = '', ...props }) {
  return (
    <button
      aria-label={name}
      title={name}
      className={'map-tool ' + className}
      onClick={onClick}
      {...props}
    >
      {children}
    </button>
  )
}
function resultText(item) {
  if (item.kind === 'Construction') return 'Construction · OpenStreetMap status'
  if (!item.h) return item.subtitle || item.kind
  return (
    item.kind +
    ' · ' +
    (item.h < 0 ? 'Approx. ' : '') +
    Math.abs(item.h) +
    ' m' +
    (item.h > 0 ? ' from map tags' : ' estimated')
  )
}
export default function Atlas({
  initial,
  blocked,
  onMap,
  onModel,
  onRent,
  onInfo,
  saved,
  openUnit,
  photos,
  onPhoto,
}) {
  const root = useRef(),
    api = useRef(),
    box = useRef(),
    state = useRef()
  const [view, update] = useState(start),
    [query, setQuery] = useState(''),
    [results, setResults] = useState(false)
  const [records, setRecords] = useState([]),
    [sites, setSites] = useState(false),
    [aerial, setAerial] = useState(true),
    [imagery, setImagery] = useState('loading'),
    [siteList, setSiteList] = useState([]),
    [rents, setRents] = useState(false)
  const [playing, play] = useState(false),
    [selected, select] = useState(null),
    [error, setError] = useState(false),
    [attempt, retry] = useState(0)
  const { guided, district, full, x, z, index, loading } = view
  const close = () => {
    setResults(false)
    setQuery('')
    box.current?.blur()
  }
  const go = (item) => {
    close()
    api.current?.aim(item)
  }
  state.current = { aerial, sites, siteList, selected, blocked, paused: false }
  useLayoutEffect(
    () =>
      createAtlas(
        root.current,
        mapData,
        api,
        {
          change: update,
          imagery: setImagery,
          play,
          select,
          ui: () => state.current,
          error: () => setError(true),
        },
        initial,
      ),
    [],
  )
  useEffect(() => {
    if (initial) api.current?.aim(initial)
  }, [initial])
  useEffect(() => {
    api.current?.refresh()
  }, [aerial, sites, rents, siteList, selected, blocked])
  useEffect(() => {
    const c = new AbortController()
    loadRecords('lookup', c.signal)
      .then((v) => setRecords(lookupRows(v)))
      .catch(() => {
        if (!c.signal.aborted) setError(true)
      })
    loadRecords('sites', c.signal)
      .then((v) =>
        setSiteList(
          v.map(([x, z, h, type, name, id]) => ({
            x,
            z,
            h,
            id,
            name: name || (type === 2 ? 'Construction area' : 'Construction site'),
            kind: 'Construction',
          })),
        ),
      )
      .catch(() => {
        if (!c.signal.aborted) setError(true)
      })
    return () => c.abort()
  }, [attempt])
  useEffect(() => {
    function blur(e) {
      if (!e.target.closest('.atlas-search')) close()
    }
    document.addEventListener('pointerdown', blur)
    return () => document.removeEventListener('pointerdown', blur)
  }, [])
  const matches = useMemo(() => searchPlaces(query, records, { x, z }), [query, records, results])
  const here = selected || { x, z }
  const closest = nearestTo(here, listings)
  const site = sites && siteList.length ? nearestTo(here, siteList) : null
  const openDistrict = (d) => api.current?.jump(d.i)
  const title =
    selected?.name ||
    (full ? 'Nairobi County' : guided && district.model === 3 ? 'Britam Tower' : district.name)
  const model = selected
    ? tour.find((d) => d.model != null && distance(d, selected) < 60)?.model
    : district.model
  const matchedImage = photos.findIndex(
    (item) =>
      item.hood === district.name || (!item.hood && item.model === district.model && item.model !== 0),
  )
  const photoIndex = district.i === 0 ? 0 : matchedImage
  const loc = latLon(here.x, here.z)
    .map((a) => a.toFixed(5))
    .join(' , ')
  return (
    <div ref={root} className={'atlas' + (full ? ' wide-city' : '') + (view.scene ? ' in-flight' : '')}>
      <canvas
        className="terrain"
        aria-label="Interactive 3D map of Nairobi. Drag to explore. Shift-drag to orbit."
      />
      <canvas className="cars" aria-hidden="true" />
      <canvas className="blocks" aria-hidden="true" />
      <canvas className="flight-scene" aria-hidden="true" />
      <img className="flight-poster" src="./districts/0.webp" alt="" />
      <div className="map-vignette" />
      <div className="map-pins">
        {selected && (
          <span
            className="focus-pin"
            data-x={selected.x}
            data-z={selected.z}
            data-h={Math.abs(selected.h || 0)}
          >
            <i />
          </span>
        )}
        {rents &&
          listings.map((u) => (
            <button
              hidden
              className="rent-pin"
              aria-label={u.neighbourhood + ' · ' + formatRent(u.price) + ' sample rent'}
              key={u.id}
              data-x={u.x}
              data-z={u.z}
              onClick={() => openUnit(u)}
              title={u.neighbourhood + ' · ' + u.name + ' · Sample rent'}
            >
              {saved.includes(u.id) && <Heart size={12} fill="currentColor" />}KSh {u.price / 1000}k
            </button>
          ))}
      </div>
      <div className="atlas-search">
        <div className="searchbox glass">
          <Search size={19} />
          <input
            ref={box}
            value={query}
            aria-label="Search Nairobi"
            placeholder="Area, road or building"
            onChange={(e) => {
              setQuery(e.target.value)
              setResults(true)
            }}
            onFocus={() => setResults(true)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') close()
              if (e.key === 'Enter' && matches.length) go(matches[0])
            }}
          />
          {results && (
            <Tool name="Close search" onClick={close}>
              <X />
            </Tool>
          )}
        </div>
        {results && (
          <div className="suggestions glass">
            <strong>
              {query
                ? matches.length
                  ? 'Matches in Nairobi'
                  : 'No matching place'
                : tour.length + ' places on the city tour'}
            </strong>
            {matches.map((d, i) => (
              <button key={d.name + i} onClick={() => go(d)}>
                {d.kind === 'District' ? <Route /> : <MapPin />}
                <span>
                  {d.name}
                  <small>{d.subtitle || d.kind + ' · ' + metres(distance(d, here))}</small>
                </span>
                <ChevronRight />
              </button>
            ))}
            {!matches.length && <p>Try a neighbourhood, road or named landmark such as Yaya Centre.</p>}
          </div>
        )}
      </div>
      <div className="map-layers">
        <button className="glass" aria-pressed={sites} onClick={() => setSites(!sites)}>
          <Construction />
          Construction
        </button>
        <button className="glass" aria-pressed={rents} onClick={() => setRents(!rents)}>
          <Building2 />
          Sample rents
        </button>
        {view.scene ? (
          <button className="glass" onClick={() => api.current?.wide()}>
            <Map />
            Full city
          </button>
        ) : (
          <button
            className="glass return-three"
            onClick={() => (full ? api.current.jump(0, true) : api.current.dive())}
          >
            <Box />
            3D buildings
          </button>
        )}
      </div>
      {sites && (
        <div className="site-hint glass">
          <b />
          Mapped sites · Status may change
          {site && (
            <button onClick={() => go(site)}>
              Nearest site <ArrowRight size={13} />
            </button>
          )}
        </div>
      )}
      <div className="atlas-tools">
        <Tool name="Orient north" className="glass bearing" onClick={() => api.current.north()}>
          <Compass />
        </Tool>
        <div className="glass">
          <Tool name="Zoom in" onClick={() => api.current.zoom(0.63)}>
            <Plus />
          </Tool>
          <Tool name="Zoom out" onClick={() => api.current.zoom(1.58)}>
            <Minus />
          </Tool>
        </div>
        <div className="glass">
          <Tool name="Rotate left" onClick={() => api.current.rotate(-Math.PI / 6)}>
            <RotateCcw />
          </Tool>
          <Tool name="Rotate right" onClick={() => api.current.rotate(Math.PI / 6)}>
            <RotateCw />
          </Tool>
          <Tool
            name="Satellite imagery"
            className="satellite-tool"
            aria-pressed={aerial && imagery === 'ready'}
            onClick={() => {
              if (imagery === 'error') {
                setImagery('loading')
                api.current.retryImagery()
                setAerial(true)
              } else setAerial(!aerial)
            }}
          >
            <Satellite />
          </Tool>
          <Tool name="Change map tilt" onClick={() => api.current.tilt()}>
            <Layers />
          </Tool>
        </div>
      </div>
      <div className="city-readout">
        <div className="eyebrow">
          <i />
          {guided
            ? 'City flight  /  ' + String(index + 1).padStart(2, '0') + ' of ' + tour.length
            : full
              ? 'County overview'
              : 'Free explore'}
          {loading && <span>Loading detail</span>}
        </div>
        <h1 className={title.length > 17 ? 'long' : ''}>
          {title}
          <span>.</span>
        </h1>
        <p>
          {selected
            ? resultText(selected)
            : full
              ? 'Select any point to explore the area'
              : guided
                ? district.model === 3
                  ? 'Upper Hill · Hospital Road'
                  : district.subtitle
                : loc}
        </p>
        <div className="place-actions">
          {!view.scene && (
            <button className="glass return-three" onClick={() => api.current.dive()}>
              <Box />
              Fly down here
            </button>
          )}
          {selected && (
            <Tool name="Close selection" className="glass" onClick={() => select(null)}>
              <X />
            </Tool>
          )}
          <button className="glass" onClick={() => onRent(full ? null : here)}>
            <Building2 />
            {full ? 'Units to let' : 'Units nearby'}
            {!full && <small>{metres(distance(here, closest))}</small>}
          </button>
          {model != null && !full && (
            <button className="glass" onClick={() => onModel(model)}>
              <Box />
              Tower tour
            </button>
          )}
          {guided && photoIndex >= 0 && (
            <button className="glass photo-jump" onClick={() => onPhoto(photoIndex)}>
              <img alt="" src={photos[photoIndex].thumb} />
              Photo
            </button>
          )}
          {guided && (
            <MapLink id={googleTour[district.i]} onMap={onMap} className="glass map-external">
              <ArrowUpRight size={16} />
            </MapLink>
          )}
          {selected && (
            <a
              className="glass"
              href={detailURL(here.x, here.z)}
              target="_blank"
              rel="noreferrer"
              aria-label="Open location in Google Maps"
            >
              <ArrowUpRight />
            </a>
          )}
        </div>
      </div>
      <button
        className="radar"
        title="Jump anywhere in Nairobi"
        aria-label="Jump to a point on the overview map"
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect()
          if (!e.detail) return api.current.wide()
          api.current.overview(
            ((e.clientX - b.left) / b.width) * 54000 - 20000,
            ((e.clientY - b.top) / b.height) * 36000 - 16000,
          )
        }}
      >
        <i />
      </button>
      <div className="atlas-footer">
        <div className="flight-type glass">
          <button aria-pressed={guided} onClick={() => !guided && api.current.toggle()}>
            <Plane />
            Fly
          </button>
          <button aria-pressed={!guided} onClick={() => guided && api.current.toggle()}>
            <Crosshair />
            Explore
          </button>
        </div>
        {guided ? (
          <div className="route-bar glass">
            <Tool name="Previous district" onClick={() => api.current.step(-1)}>
              <ChevronLeft />
            </Tool>
            <Tool name={playing ? 'Pause flight' : 'Play flight'} onClick={() => api.current.play()}>
              {playing ? <Pause /> : <Play fill="currentColor" />}
            </Tool>
            <input
              type="range"
              min="0"
              max={tour.length - 1}
              step=".001"
              defaultValue={0}
              className="route-range"
              style={{ '--value': (index / (tour.length - 1)) * 100 + '%' }}
              aria-label="Fly across Nairobi"
              aria-valuetext={district.name}
              onInput={(e) => api.current.jump(+e.target.value, true)}
              onKeyDown={(e) => {
                if (e.key.startsWith('Arrow')) {
                  e.preventDefault()
                  api.current.step(['ArrowLeft', 'ArrowDown'].includes(e.key) ? -1 : 1)
                }
              }}
            />
            <Tool name="Next district" onClick={() => api.current.step(1)}>
              <ChevronRight />
            </Tool>
          </div>
        ) : (
          <button className="resume glass" onClick={() => openDistrict(district)}>
            <Route />
            Join tour here
          </button>
        )}
        <div className="map-guide">
          {guided ? 'Scroll to fly · Drag sideways to orbit' : 'Drag to pan · Shift-drag to orbit'}
        </div>
        <Tool name="Map information" className="glass" onClick={onInfo}>
          <Info />
        </Tool>
      </div>
      <div className="map-attribution">
        <a target="_blank" rel="noreferrer" href="https://www.openstreetmap.org/copyright">
          © OpenStreetMap contributors
        </a>{' '}
        · Estimated heights · Simulated traffic
        {aerial && imagery === 'ready' && (
          <a
            className="sat-credit"
            target="_blank"
            rel="noreferrer"
            href="https://dataspace.copernicus.eu/"
          >
            Contains modified Copernicus Sentinel data (2026)
          </a>
        )}
        {imagery === 'error' && (
          <span className="sat-credit" role="status">
            Street map only · Tap satellite to retry
          </span>
        )}
      </div>
      {error && (
        <button
          className="map-retry glass"
          onClick={() => {
            setError(false)
            api.current.retry()
            retry((v) => v + 1)
          }}
        >
          Map data unavailable · Retry
        </button>
      )}
    </div>
  )
}
