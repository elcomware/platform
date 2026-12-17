import {
  useId,
  useLayoutEffect,
  useState,
  useRef,
  useEffect,
  type CSSProperties,
  type ReactNode,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import {
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  MoveHorizontal,
  GripVertical,
  GripHorizontal,
  RotateCcw,
} from 'lucide-react'
import { HelpTip } from './HelpTip'
import './preview-frame.css'

type Preferences = { width?: number; height?: number; zoom?: number }
type Axis = 'width' | 'height'
type Drag = { axis: Axis; id: number; start: number; value: number }
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(x, max))
function restore(key: string): Preferences {
  try {
    const p = JSON.parse(localStorage.getItem(key) || '{}')
    return Object.fromEntries(
      ['width', 'height', 'zoom'].filter((k) => Number.isFinite(p[k])).map((k) => [k, p[k]]),
    )
  } catch {
    return {}
  }
}

export function PreviewFrame({
  children,
  toolbar,
  label,
  storageKey,
  pageWidth,
}: {
  children: ReactNode
  toolbar?: ReactNode
  label: string
  storageKey: string
  pageWidth: number
}) {
  const key = 'ew-preview-v1-' + storageKey
  const [saved, setSaved] = useState<Preferences>(() => restore(key))
  const [expanded, setExpanded] = useState<Preferences>({})
  const [initialHeight, setInitialHeight] = useState(600)
  const [full, setFull] = useState(false)
  const prefs = full ? expanded : saved
  const setPrefs = full ? setExpanded : setSaved
  const [bounds, setBounds] = useState({ width: 0, canvas: 0, canvasHeight: 0, pageHeight: 0 })
  const [drag, setDrag] = useState<Drag>()
  const host = useRef<HTMLDivElement>(null)
  const tools = useRef<HTMLDivElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const expand = useRef<HTMLButtonElement>(null)
  const id = useId()
  const maxWidth = Math.max(0, Math.floor(bounds.width - 36))
  const minWidth = Math.min(270, maxWidth)
  const width = clamp(prefs.width ?? maxWidth, minWidth, maxWidth)
  const height = clamp(prefs.height ?? initialHeight, 260, 1440)
  const fit = Math.max(0.05, Math.min(1, (bounds.canvas - 26) / pageWidth))
  const factor = prefs.zoom === undefined ? fit : clamp(prefs.zoom, 0.1, 2)
  const percent = Math.round(factor * 100)
  useEffect(() => {
    if (drag || full) return
    try {
      localStorage.setItem(key, JSON.stringify(prefs))
    } catch {
      /* storage may be disabled */
    }
  }, [prefs, drag, key, full])

  // Keep both handles reachable on a laptop. A user's explicit height takes precedence.
  useLayoutEffect(() => {
    if (full) return
    const resize = () => {
      const top = Math.max(0, tools.current!.getBoundingClientRect().bottom)
      setInitialHeight(clamp(Math.floor(window.innerHeight - top - 40), 300, 1440))
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(tools.current!)
    window.addEventListener('resize', resize)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', resize)
    }
  }, [full])
  useLayoutEffect(() => {
    function measure() {
      if (!host.current?.clientWidth || !page.current || !viewport.current) return
      const next = {
        width: host.current.clientWidth,
        canvas: viewport.current.clientWidth,
        canvasHeight: viewport.current.clientHeight,
        pageHeight: Math.ceil(page.current.offsetHeight),
      }
      setBounds((p) =>
        p.width === next.width &&
        p.canvas === next.canvas &&
        p.canvasHeight === next.canvasHeight &&
        p.pageHeight === next.pageHeight
          ? p
          : next,
      )
    }
    const observer = new ResizeObserver(measure)
    for (const node of [host.current!, viewport.current!, page.current!]) observer.observe(node)
    measure()
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    const v = viewport.current!
    v.scrollTop = 0
    v.scrollLeft = 0
  }, [pageWidth])
  useLayoutEffect(() => {
    if (!full) return
    const frame = host.current!
    const previous = document.body.style.overflow
    const restoreButton = expand.current
    document.body.style.overflow = 'hidden'
    frame.showPopover?.()
    const disabled: HTMLElement[] = []
    for (
      let node: HTMLElement | null = frame;
      node && node !== document.body;
      node = node.parentElement
    ) {
      for (const sibling of Array.from(node.parentElement?.children ?? []))
        if (
          sibling !== node &&
          sibling instanceof HTMLElement &&
          !sibling.inert &&
          !sibling.matches('script,style,.ew-tip-float')
        ) {
          sibling.inert = true
          disabled.push(sibling)
        }
    }
    expand.current?.focus({ preventScroll: true })
    function escape(e: globalThis.KeyboardEvent) {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault()
        setFull(false)
      }
    }
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('keydown', escape)
      disabled.forEach((node) => (node.inert = false))
      document.body.style.overflow = previous
      if (frame.hidePopover && frame.matches(':popover-open')) frame.hidePopover()
      restoreButton?.focus({ preventScroll: true })
    }
  }, [full])
  function resize(axis: Axis, value: number) {
    const result = Math.round(
      axis === 'height' ? clamp(value, 260, 1440) : clamp(value, minWidth, maxWidth),
    )
    setPrefs((p) => ({ ...p, [axis]: result }))
  }
  function handle(axis: Axis) {
    const horizontal = axis === 'width'
    const now = horizontal ? width : height
    const start = (e: PointerEvent<HTMLDivElement>) => {
      if (!e.isPrimary || e.button !== 0) return
      e.preventDefault()
      e.currentTarget.focus({ preventScroll: true })
      e.currentTarget.setPointerCapture(e.pointerId)
      setDrag({ axis, id: e.pointerId, start: horizontal ? e.clientX : e.clientY, value: now })
    }
    const move = (e: PointerEvent<HTMLDivElement>) => {
      if (drag?.id !== e.pointerId || drag.axis !== axis) return
      const diff = horizontal ? (e.clientX - drag.start) * 2 : e.clientY - drag.start
      resize(axis, drag.value + diff)
    }
    const keys = (e: KeyboardEvent<HTMLDivElement>) => {
      const step = e.shiftKey ? 100 : 24
      if (e.key === 'Home') resize(axis, 0)
      else if (e.key === 'End') resize(axis, Number.MAX_SAFE_INTEGER)
      else if (e.key === (horizontal ? 'ArrowLeft' : 'ArrowUp')) resize(axis, now - step)
      else if (e.key === (horizontal ? 'ArrowRight' : 'ArrowDown')) resize(axis, now + step)
      else return
      e.preventDefault()
    }
    return (
      <div
        role="separator"
        tabIndex={0}
        className={'pf-handle pf-' + axis}
        aria-label={'Preview ' + axis}
        aria-controls={id}
        aria-orientation={horizontal ? 'vertical' : 'horizontal'}
        aria-valuemin={horizontal ? minWidth : 260}
        aria-valuemax={horizontal ? maxWidth : 1440}
        aria-valuenow={now}
        aria-valuetext={now + ' pixels'}
        onKeyDown={keys}
        onPointerDown={start}
        onPointerMove={move}
        onLostPointerCapture={() => setDrag(undefined)}
        onPointerCancel={() => setDrag(undefined)}
        onDoubleClick={() => setPrefs((p) => ({ ...p, [axis]: undefined }))}
      >
        {horizontal ? <GripVertical size={18} /> : <GripHorizontal size={18} />}
      </div>
    )
  }
  function zoom(direction: number) {
    const next = clamp(Math.round(factor * 100) + direction * 10, 10, 200) / 100
    const box = viewport.current!
    const top = (box.scrollTop * next) / factor
    const centre = (box.scrollLeft + box.clientWidth / 2) / Math.max(box.scrollWidth, 1)
    setPrefs((p) => ({ ...p, zoom: next }))
    requestAnimationFrame(() => {
      box.scrollTop = top
      box.scrollLeft = box.scrollWidth * centre - box.clientWidth / 2
    })
  }
  return (
    <div
      ref={host}
      className={'ew-proof-view' + (full ? ' pf-full' : '') + (drag ? ' pf-dragging' : '')}
      role={full ? 'dialog' : 'region'}
      aria-modal={full || undefined}
      aria-label={label}
      popover={full ? 'manual' : undefined}
    >
      <div className="pf-tools" ref={tools}>
        {toolbar}
        <div className="pf-common" role="group" aria-label="Preview size">
          <div className="pf-set">
            <button
              type="button"
              aria-label="Zoom out"
              disabled={percent <= 10}
              onClick={() => zoom(-1)}
            >
              <ZoomOut size={17} />
            </button>
            <span className="pf-percent" aria-live="polite">
              {percent}%
            </span>
            <button type="button" aria-label="Zoom in" disabled={percent >= 200} onClick={() => zoom(1)}>
              <ZoomIn size={17} />
            </button>
            <button
              type="button"
              aria-label="Fit width"
              aria-pressed={prefs.zoom === undefined}
              onClick={() => setPrefs((p) => ({ ...p, zoom: undefined }))}
            >
              <MoveHorizontal size={17} />
              <span>Fit width</span>
            </button>
          </div>
          <div className="pf-set">
            <button type="button" aria-label="Reset preview size" onClick={() => setPrefs({})}>
              <RotateCcw size={16} />
            </button>
            <HelpTip label="preview size">
              {full
                ? 'Drag the right grip to change width. Restore returns to your saved size.'
                : 'Drag the right or bottom grip to resize.'}{' '}
              Use the arrow keys on a grip for smaller changes. Double-click a grip to reset it. Fit
              width keeps the entire page in view horizontally.
            </HelpTip>
            <button
              type="button"
              ref={expand}
              aria-label={full ? 'Restore preview' : 'Expand preview'}
              onClick={() => {
                if (!full) setExpanded({})
                setFull((v) => !v)
              }}
            >
              {full ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
              <span>{full ? 'Restore' : 'Expand'}</span>
            </button>
          </div>
        </div>
      </div>
      <div className="pf-stage">
        <div
          className="pf-window"
          style={{ width: maxWidth ? width : '100%', height: full ? '100%' : height }}
        >
          <div
            ref={viewport}
            className="pf-scroll"
            id={id}
            tabIndex={0}
            role="group"
            aria-label={label + ' pages'}
          >
            <div
              className="pf-size"
              style={{
                width: Math.ceil(pageWidth * factor),
                height: Math.ceil(bounds.pageHeight * factor),
              }}
            >
              <div
                ref={page}
                className="pf-page"
                style={
                  {
                    width: pageWidth,
                    transform: 'scale(' + factor + ')',
                    '--proof-height': Math.floor((bounds.canvasHeight - 26) / factor) + 'px',
                  } as CSSProperties
                }
              >
                {children}
              </div>
            </div>
          </div>
          {maxWidth > minWidth && handle('width')}
          {!full && handle('height')}
        </div>
      </div>
    </div>
  )
}
