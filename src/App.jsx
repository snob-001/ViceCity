import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import {
  ScanEye,
  Video,
  Image as Panorama,
  RotateCcw,
  Box,
  Images,
  Building2,
  Heart,
  Move,
  Mouse,
  Plus,
  Minus,
  ChevronRight,
  ChevronLeft,
  Maximize,
  Minimize,
  Info,
  Play,
  Pause,
  X,
  MapPin,
} from 'lucide-react'
import '@fontsource-variable/manrope/index.css'
import { reduced } from './motion'
import Skyline from './Skyline'
import ScrollFilm from './ScrollFilm'
import GoogleCity, { MapLink } from './GoogleCity'
import { extraPhotos, britamViews, skyline, source, license, mapStops } from './places'
import Panel, { iconProps } from './Rentals'
import { views, stops } from './city/viewpoints'
import './style.css'

import { tour, district } from './atlas/geo'
const Atlas = React.lazy(() => import('./Atlas'))
const Tour = React.lazy(() => import('./Tour'))
const photoStops = skyline.map((item) => ({ ...item, thumb: source(item, true) }))
const bundledGallery = [
  {
    name: 'Blue hour',
    file: 0,
    alt: 'Panoramic Nairobi skyline with a glass railing in the foreground at dusk',
  },
  {
    name: 'Glass towers',
    file: 3,
    alt: 'Close view of the illuminated faceted tower beside a high-rise under construction',
  },
  {
    name: 'City lights',
    file: 1,
    alt: 'Wide rooftop view with the first office lights shining through the dusk',
  },
  {
    name: 'After sunset',
    file: 2,
    alt: 'The Nairobi skyline at twilight, seen across the glass balustrade',
  },
]
// Place a rights-cleared rooftop.mp4 here before building to add a film stop.
const media = import.meta.glob('./media/**/*.{mp4,MP4}', {
  eager: true,
  query: '?url',
  import: 'default',
})
bundledGallery.push(...extraPhotos)
Object.values(media).forEach((video, i) =>
  bundledGallery.push({ name: 'Rooftop film ' + (i + 1), file: 0, video }),
)
const photoUrl = (photo) => photo.src || './photos/' + photo.file + '.jpg'
const savedKey = 'skyframe-saved-v1'
function IconButton({ label, children, className = '', ...props }) {
  return (
    <button className={'round glass ' + className} title={label} aria-label={label} {...props}>
      {children}
    </button>
  )
}
function Compass({ needle, reset }) {
  return (
    <button onClick={reset} className="compass glass" title="Reset camera" aria-label="Reset camera">
      <svg viewBox="0 0 64 64" ref={needle} aria-hidden="true">
        {Array.from({ length: 32 }, (_, i) => (
          <path
            key={i}
            d={'M32 5 v' + (i % 4 === 0 ? 5 : 2.6)}
            stroke="currentColor"
            strokeWidth="1.15"
            opacity={i % 4 === 0 ? 1 : 0.55}
            transform={'rotate(' + i * 11.25 + ' 32 32)'}
          />
        ))}
        <path d="M32 15 38 33 32 31 26 33Z" fill="#ffcc60" />
        <path d="M32 49 38 33 32 31 26 33Z" fill="#fff" />
      </svg>
      <span>N</span>
    </button>
  )
}
function Flag() {
  return (
    <svg className="flag" width="23" height="16" viewBox="0 0 30 20" aria-label="Kenya">
      <path d="M0 0H30V20H0Z" fill="#fff" />
      <path d="M0 0H30V6H0Z" fill="#101114" />
      <path d="M0 7H30V13H0Z" fill="#c3232c" />
      <path d="M0 14H30V20H0Z" fill="#15804b" />
      <g stroke="#fff" strokeWidth=".8">
        <path d="M10.7 2 19.3 18M10.7 18 19.3 2" />
        <path d="M15 2Q21 10 15 18Q9 10 15 2" fill="#b81e26" />
        <path d="M15 3V17" />
      </g>
    </svg>
  )
}

export default function App() {
  const [index, setIndex] = useState(0),
    [photo, setPhoto] = useState(0)
  const [clip, setClip] = useState('')
  const localFile = useRef()
  const gallery = clip
    ? [...bundledGallery, { name: 'Local film', file: 0, video: clip }]
    : bundledGallery
  useEffect(
    () => () => {
      if (clip) URL.revokeObjectURL(clip)
    },
    [clip],
  )
  function openFilm(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setClip(URL.createObjectURL(file))
    setPhoto(bundledGallery.length)
    event.target.value = ''
  }
  const [display, setDisplay] = useState(() => (window.location.hash === '#skyline' ? 'sky' : 'atlas')),
    [frame, setFrame] = useState(0),
    [focus, inspect] = useState(null),
    [googlePlace, onMap] = useState(''),
    photos = display === 'photos',
    sky = display === 'sky',
    model = display === 'model',
    atlas = display === 'atlas',
    [anchor, setAnchor] = useState(null),
    [rental, setRental] = useState(null),
    [point, setPoint] = useState(null),
    [panel, open] = useState('')
  const [mode, setMode] = useState('loading'),
    [paused, setPaused] = useState(reduced)
  const [full, setFull] = useState(false),
    [clean, setClean] = useState(false)
  const [saved, setSaved] = useState(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(savedKey))
      return Array.isArray(ids) ? ids : []
    } catch {
      return []
    }
  })
  const [playing, setPlaying] = useState(false)
  const progress = useRef(),
    strip = useRef()
  const api = useRef(),
    needle = useRef(),
    title = useRef(),
    lastWheel = useRef(-2000),
    touch = useRef(null)
  const slide = photos ? photo : sky ? frame : index
  const items = photos ? gallery : sky ? skyline : stops
  function viewCity(item) {
    const destination = item?.hood
      ? district(item.hood)
      : item?.model != null
        ? tour.find((d) => d.model === item.model)
        : item
    setAnchor(destination || tour[0])
    changeMode('atlas')
  }
  function rentAt(pt) {
    setPoint(pt)
    open('local')
  }
  function choose(i) {
    if (photos) setPhoto(i)
    else if (sky) api.current?.go(i)
    else if (model && i === index) api.current?.move(i)
    else setIndex(i)
  }
  function navigate(d) {
    if (sky) return api.current?.step(d)
    if (model && index === 6) choose(d === 1 ? 2 : 1)
    else if (model && index === 5) choose(d === 1 ? 4 : 1)
    else choose((slide + d + items.length) % items.length)
  }
  function changeMode(view) {
    setClean(false)
    setPlaying(false)
    if (view === 'photos' && sky && skyline[frame].original)
      setPhoto(gallery.findIndex((item) => item.file === skyline[frame].file))
    if (view === 'sky' && photos && !gallery[photo].video)
      setFrame(skyline.findIndex((p) => p.original && p.file === gallery[photo].file))
    if (view === 'model' && sky) setIndex(skyline[frame].model)
    if (view === 'sky' && model) {
      const i = skyline[frame].model === index ? frame : skyline.findIndex((item) => item.model === index)
      setFrame(i >= 0 ? i : 0)
    }
    if (view !== 'model') inspect(null)
    if (view === 'atlas' || view === 'sky' || location.hash === '#city')
      history.replaceState(
        null,
        '',
        location.pathname +
          location.search +
          (view === 'atlas' ? '#city' : view === 'sky' ? '#skyline' : ''),
      )
    setDisplay(view)
  }
  useLayoutEffect(() => {
    if ((!sky && !photos) || !strip.current) return
    const row = strip.current,
      el = row.children[photos ? photo : frame]
    row.scrollTo({
      left: el.offsetLeft + (el.clientWidth - row.clientWidth) / 2,
      behavior: reduced() ? 'instant' : 'smooth',
    })
  }, [frame, sky, photos, photo])
  function toggleSaved(id) {
    const result = saved.includes(id) ? saved.filter((s) => s !== id) : [...saved, id]
    setSaved(result)
    try {
      localStorage.setItem(savedKey, JSON.stringify(result))
    } catch {
      /* Session-only if storage is disabled. */
    }
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.documentElement.requestFullscreen)
        await document.documentElement.requestFullscreen()
      else setClean((c) => !c)
    } catch {
      setClean((c) => !c)
    }
  }
  useLayoutEffect(() => {
    if (!title.current || reduced()) return
    const t = gsap.fromTo(
      title.current,
      { y: 14, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.59, ease: 'power3.out' },
    )
    return () => t.kill()
  }, [display, slide, clean])
  useEffect(() => {
    function wheel(e) {
      if (
        (photos && gallery[photo].video) ||
        sky ||
        atlas ||
        panel ||
        googlePlace ||
        e.ctrlKey ||
        Math.abs(e.deltaY) < 3
      )
        return
      e.preventDefault()
      const now = performance.now()
      if (now - lastWheel.current < (photos ? 480 : 1150)) return
      lastWheel.current = now
      navigate(e.deltaY > 0 ? 1 : -1)
    }
    function key(e) {
      if (
        atlas ||
        panel ||
        googlePlace ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.target.type === 'range'
      )
        return
      if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key)) navigate(1)
      else if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) navigate(-1)
      else if (e.key === 'Home') choose(0)
      else if (e.key === 'End') choose(items.length - 1)
      else if (e.key === 'Escape') {
        if (clean) setClean(false)
        else if (!sky) changeMode('sky')
        else choose(0)
      } else if (!photos && ['+', '=', '-'].includes(e.key)) api.current?.zoom(e.key === '-' ? -1 : 1)
      else if (model && ['a', 'd'].includes(e.key.toLowerCase()))
        api.current?.rotate(e.key.toLowerCase() === 'a' ? 1 : -1)
      else return
      e.preventDefault()
    }
    const fs = () => setFull(!!document.fullscreenElement)
    window.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', key)
    document.addEventListener('fullscreenchange', fs)
    return () => {
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', key)
      document.removeEventListener('fullscreenchange', fs)
    }
  })
  const selected = photos ? gallery[photo] : sky ? skyline[frame] : focus || views[index]
  return (
    <main
      className={
        (atlas ? 'atlas-mode ' : photos ? 'gallery ' : sky ? 'sky-mode ' : 'map-mode ') +
        (photos && selected.video ? 'watching-film ' : '') +
        (clean ? 'clean' : '')
      }
    >
      {atlas && (
        <React.Suspense
          fallback={
            <div className="load-city" style={{ backgroundImage: 'url(./atlas/preview.webp)' }} />
          }
        >
          <Atlas
            initial={anchor}
            onMap={onMap}
            blocked={!!(panel || googlePlace)}
            saved={saved}
            onInfo={() => open('info')}
            onRent={rentAt}
            openUnit={(u) => {
              setRental(u)
              open('unit')
            }}
            photos={photoStops}
            onPhoto={(i) => {
              setFrame(i)
              changeMode('sky')
            }}
            onModel={(i) => {
              changeMode('model')
              setIndex(i)
            }}
          />
        </React.Suspense>
      )}
      {sky && (
        <Skyline
          index={frame}
          api={api}
          onIndex={setFrame}
          onMap={onMap}
          progress={progress}
          blocked={!!(panel || googlePlace)}
          playing={playing}
          onPause={() => setPlaying(false)}
        />
      )}
      {model && (
        <React.Suspense
          fallback={
            <div className="load-city" style={{ backgroundImage: 'url(./views/' + index + '.webp)' }} />
          }
        >
          <Tour
            api={api}
            index={index}
            active
            paused={paused || !!panel || !!googlePlace}
            onMove={navigate}
            onOpen={choose}
            onMode={setMode}
            onInspect={inspect}
            needle={needle}
          />
        </React.Suspense>
      )}
      {photos && (
        <div
          className="photograph"
          onTouchStart={(e) => {
            touch.current = e.touches[0]
          }}
          onTouchEnd={(e) => {
            if (selected.video || !touch.current) return
            const dx = touch.current.clientX - e.changedTouches[0].clientX,
              dy = touch.current.clientY - e.changedTouches[0].clientY
            if (Math.max(Math.abs(dx), Math.abs(dy)) > 42)
              navigate((Math.abs(dx) > Math.abs(dy) ? dx : dy) > 0 ? 1 : -1)
          }}
        >
          <img className="blurred" alt="" src={photoUrl(selected)} />
          {selected.video ? (
            <ScrollFilm key={selected.video} src={selected.video} blocked={!!(panel || googlePlace)} />
          ) : (
            <img className="actual" key={photo} alt={selected.alt} src={photoUrl(selected)} />
          )}
          <div className="shade" />
        </div>
      )}
      <header>
        <button
          aria-label="Skyframe home"
          className="brand"
          onClick={() => {
            setAnchor({ ...tour[0] })
            changeMode('atlas')
            setIndex(0)
            setFrame(0)
          }}
        >
          <img alt="" src="./mark.svg" />
          Skyframe
        </button>
        <nav aria-label="View mode" className="glass switcher">
          <button aria-pressed={sky} onClick={() => changeMode('sky')}>
            <Panorama {...iconProps} />
            Skyline
          </button>
          <button
            aria-pressed={atlas}
            onClick={() => {
              if (atlas) setAnchor({ ...tour[0] })
              else
                viewCity(
                  model ? { model: index === 6 ? 1 : index } : sky && frame > 0 ? skyline[frame] : null,
                )
            }}
          >
            <Box {...iconProps} />
            3D city
          </button>
          <button aria-pressed={photos} onClick={() => changeMode('photos')}>
            <Images {...iconProps} />
            KICC photos
          </button>
        </nav>
        <div className="actions">
          <IconButton label="Saved units" onClick={() => open('saved')}>
            <Heart {...iconProps} fill={saved.length ? 'currentColor' : 'none'} />
            {saved.length > 0 && <small>{saved.length}</small>}
          </IconButton>
          <button className="primary" onClick={() => open('units')}>
            <Building2 {...iconProps} /> Units to let
          </button>
        </div>
      </header>
      {!atlas && (
        <>
          {!photos && (
            <aside className="tools" aria-label="Camera controls">
              {model ? (
                <Compass needle={needle} reset={() => api.current?.move(index)} />
              ) : (
                <IconButton label="Reset photograph" onClick={() => api.current?.move()}>
                  <RotateCcw size={19} />
                </IconButton>
              )}
              <div className="zoom glass">
                <button aria-label="Zoom in" title="Zoom in" onClick={() => api.current?.zoom(1)}>
                  <Plus {...iconProps} />
                </button>
                <button aria-label="Zoom out" title="Zoom out" onClick={() => api.current?.zoom(-1)}>
                  <Minus {...iconProps} />
                </button>
              </div>
            </aside>
          )}
          <section
            ref={title}
            className={'caption' + (slide !== 0 || photos || focus ? ' detail-title' : '')}
            aria-live="polite"
            aria-atomic="true"
          >
            <div className="kicker">
              {!photos && !slide && !focus ? (
                <>
                  <Flag />
                  Kenya
                  <i />
                  <span>{sky ? 'KICC rooftop' : '3D city model'}</span>
                </>
              ) : (
                <>
                  <MapPin size={16} />
                  {photos ? 'KICC rooftop' : selected.area}
                  {sky && selected.original && (
                    <>
                      <i />
                      <span>Original {String(selected.file + 1).padStart(2, '0')}</span>
                    </>
                  )}
                </>
              )}
            </div>
            <h1 className={focus ? 'focused-name' : ''}>
              {selected.name}
              <span>.</span>
            </h1>
            <div className="context-actions">
              {sky && selected.time && (
                <div className="daytime glass" role="group" aria-label="Britam photography">
                  {britamViews.map((t) => (
                    <button
                      key={t.i}
                      aria-pressed={frame === t.i}
                      onClick={() => api.current?.go(t.i, true)}
                    >
                      {t.time}
                    </button>
                  ))}
                </div>
              )}
              {sky && (
                <button
                  className={'nearby ' + (slide === 0 ? 'compare' : 'glass')}
                  onClick={() => viewCity(slide === 0 ? null : selected)}
                >
                  <Box size={17} />
                  {slide === 0 ? 'Explore Nairobi in 3D' : 'Explore in 3D'}
                </button>
              )}
              {sky && !selected.original && !selected.time && (
                <button
                  className="nearby glass"
                  onClick={() =>
                    rentAt(
                      selected.hood
                        ? district(selected.hood)
                        : tour.find((d) => d.model === selected.model) || tour[0],
                    )
                  }
                >
                  <Building2 size={16} />
                  Nearby units
                </button>
              )}
              {model && (
                <button
                  className="nearby glass"
                  onClick={() => viewCity({ model: index === 6 ? 1 : index })}
                >
                  <MapPin size={16} />
                  City map
                </button>
              )}
              {sky && selected.original && (
                <button className="nearby glass" onClick={() => changeMode('photos')}>
                  <Images size={17} />
                  Full photo
                </button>
              )}
              {model && index === 3 && !focus && (
                <button
                  className="nearby compare"
                  onClick={() => {
                    changeMode('sky')
                    setFrame(britamViews[1].i)
                  }}
                >
                  <Panorama size={17} />
                  Real photos
                </button>
              )}
              {model && focus && (
                <>
                  <button className="nearby glass" onClick={() => choose(index)}>
                    <RotateCcw size={16} />
                    Return to tour
                  </button>
                  <a
                    href={
                      'https://www.google.com/maps/@?api=1&map_action=map&center=' +
                      focus.lat +
                      '%2C' +
                      focus.lng +
                      '&zoom=19&basemap=satellite'
                    }
                    className="nearby glass"
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MapPin size={16} />
                    Satellite view
                  </a>
                </>
              )}
              {model && !focus && <MapLink id={mapStops[index]} className="nearby glass" onMap={onMap} />}
              {photos && (
                <>
                  <input
                    type="file"
                    hidden
                    ref={localFile}
                    accept="video/mp4,video/webm,video/quicktime"
                    aria-label="Select a local video"
                    onChange={openFilm}
                  />
                  <button className="nearby glass" onClick={() => localFile.current.click()}>
                    <Video size={17} /> {selected.video ? 'Change video' : 'Open video'}
                  </button>
                  {selected.video && <span className="film-cue">Scroll or swipe to scrub</span>}
                </>
              )}
              {((model && !focus && index === 1) || (photos && !selected.video)) && (
                <button
                  className="nearby glass"
                  onClick={() => {
                    changeMode('model')
                    setIndex(6)
                  }}
                >
                  <ScanEye size={18} /> Rooftop view
                </button>
              )}
              {index === 6 && model && !focus && (
                <button className="nearby glass" onClick={() => changeMode('photos')}>
                  <Images size={17} /> Rooftop photos
                </button>
              )}
              {index > 0 && index !== 4 && model && !focus && (
                <button className="nearby glass" onClick={() => open('nearby')}>
                  <Building2 size={17} /> Nearby units
                </button>
              )}
            </div>
          </section>
          <footer>
            {sky ? (
              <div className="scroll-cue">
                <div>
                  <Mouse size={17} />
                  <span>Scroll to explore</span>
                </div>
                <div className="sky-count">
                  <b>{String(frame + 1).padStart(2, '0')}</b>
                  <i />
                  {String(skyline.length).padStart(2, '0')}
                </div>
              </div>
            ) : (
              <div className="instructions">
                <span>
                  <Mouse size={18} />
                  <span>{photos && selected.video ? 'Scroll through film' : 'Scroll to explore'}</span>
                </span>
                {!photos && (
                  <>
                    <i />
                    <span>
                      <Move size={17} />{' '}
                      {sky
                        ? 'Drag to pan'
                        : mode === 'live'
                          ? 'Tap a building · Drag to orbit'
                          : 'Drag to orbit'}
                    </span>
                  </>
                )}
              </div>
            )}
            <div className="rail" aria-label={photos ? 'Rooftop photographs' : 'Tour stops'}>
              <IconButton label="Previous view" onClick={() => navigate(-1)}>
                <ChevronLeft {...iconProps} />
              </IconButton>
              <div className="film" ref={strip}>
                {items.map((item, i) => (
                  <button
                    key={item.name}
                    aria-current={
                      !focus && (slide === i || (model && index === 6 && i === 1)) ? 'step' : undefined
                    }
                    className={'thumb' + (item.original ? ' original-thumb' : '')}
                    title={item.name}
                    aria-label={i === 0 && !photos ? 'Nairobi overview' : item.name}
                    onClick={() => choose(i)}
                  >
                    {item.video && <Play className="film-icon" fill="white" size={18} />}
                    <img
                      alt=""
                      draggable="false"
                      src={
                        photos
                          ? photoUrl(item)
                          : sky
                            ? source(item, true)
                            : './views/thumb-' + i + '.webp'
                      }
                    />
                  </button>
                ))}
              </div>
              <IconButton label="Next view" onClick={() => navigate(1)}>
                <ChevronRight {...iconProps} />
              </IconButton>
            </div>
            <div className="utilities">
              {sky && (
                <IconButton
                  label={playing ? 'Pause tour' : 'Play tour'}
                  onClick={() => {
                    if (!playing) api.current?.play()
                    setPlaying(!playing)
                  }}
                >
                  {playing ? <Pause {...iconProps} /> : <Play {...iconProps} />}
                </IconButton>
              )}
              {mode !== 'loading' && model && (
                <IconButton
                  label={paused ? 'Play traffic' : 'Pause traffic'}
                  onClick={() => setPaused((v) => !v)}
                >
                  {paused ? <Play {...iconProps} /> : <Pause {...iconProps} />}
                </IconButton>
              )}
              <IconButton label="About and controls" onClick={() => open('info')}>
                <Info {...iconProps} />
              </IconButton>
              <IconButton label={full ? 'Exit fullscreen' : 'Fullscreen'} onClick={fullscreen}>
                {full ? <Minimize {...iconProps} /> : <Maximize {...iconProps} />}
              </IconButton>
            </div>
            {sky && (
              <input
                ref={progress}
                className="sky-progress"
                type="range"
                min={0}
                max={skyline.length - 1}
                step={0.001}
                defaultValue={frame}
                aria-label="Skyline scroll position"
                aria-valuetext={selected.name + ' · ' + (frame + 1) + ' of ' + skyline.length}
                onKeyDown={(e) => {
                  const val = {
                    ArrowLeft: frame - 1,
                    ArrowDown: frame - 1,
                    ArrowUp: frame + 1,
                    ArrowRight: frame + 1,
                    Home: 0,
                    End: skyline.length - 1,
                  }[e.key]
                  if (val !== undefined) {
                    e.preventDefault()
                    api.current?.go(val)
                  }
                }}
                onInput={(e) => api.current?.seek(e.target.valueAsNumber)}
              />
            )}
          </footer>
          {clean && (
            <IconButton className="exit" label="Show controls" onClick={() => setClean(false)}>
              <X {...iconProps} />
            </IconButton>
          )}
          {sky && (
            <div className="credits">
              {selected.author ? (
                <>
                  <a href={selected.href} target="_blank" rel="noreferrer">
                    © {selected.author}
                  </a>{' '}
                  ·{' '}
                  <a href={selected.license || license} target="_blank" rel="noreferrer">
                    {selected.code || 'CC BY-SA 4.0'}
                  </a>
                </>
              ) : (
                'KICC rooftop · Original photograph'
              )}
            </div>
          )}
          {model && (
            <div className="credits">
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                © OpenStreetMap contributors
              </a>{' '}
              · Estimated heights
            </div>
          )}
        </>
      )}
      {googlePlace && <GoogleCity initial={googlePlace} onClose={() => onMap('')} />}
      {panel && (
        <Panel
          type={panel}
          initial={panel === 'unit' ? rental : null}
          point={panel === 'local' ? point : null}
          onClose={() => open('')}
          saved={saved}
          toggle={toggleSaved}
          mode={model ? mode : 'skyline'}
          startView={index === 6 ? 1 : index}
          onView={(u) => {
            open('')
            setAnchor({ name: u.neighbourhood, kind: 'Sample rental area', x: u.x, z: u.z, span: 1070 })
            changeMode('atlas')
          }}
        />
      )}
    </main>
  )
}
