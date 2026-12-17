import { HelpTip } from './HelpTip'
import type { ReactNode } from 'react'
export type DataColumn<T> = {
  key: string
  label: string
  value: (row: T) => string | number
  render?: (row: T) => ReactNode
  filter?: boolean
  align?: 'left' | 'right'
}
export type DataAction = { label: string; run: () => void; disabled?: boolean; danger?: boolean }
export type DataBulk<T> = {
  label: string
  run: (rows: T[]) => void
  disabled?: boolean
  danger?: boolean
}
export type DataProps<T> = {
  rows: readonly T[]
  columns: DataColumn<T>[]
  actions?: (row: T) => DataAction[]
  bulk?: DataBulk<T>[]
  title?: string
  heading?: ReactNode
  tools?: ReactNode
  help?: string
  empty?: string
  pageSize?: number
}
import { useState, useMemo, useRef, useLayoutEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  EllipsisVertical,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
  SlidersHorizontal,
  Download,
  X,
  Check,
} from 'lucide-react'
import './table.css'
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })
const norm = (v: unknown) =>
  String(v ?? '')
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase()
function exportRows<T>(rows: T[], columns: DataColumn<T>[], title: string) {
  const escape = (value: unknown) => {
    const raw = String(value ?? '')
    const safe = typeof value === 'string' && /^[\s\u0000-\u001f]*[=+@-]/.test(raw) ? "'" + raw : raw
    return '"' + safe.replaceAll('"', '""') + '"'
  }
  const csv = [
    columns.map((c) => escape(c.label)).join(','),
    ...rows.map((row) => columns.map((c) => escape(c.value(row))).join(',')),
  ].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
  a.download = title.replace(/[^\w-]+/g, '-') + '.csv'
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 8000)
}
function RowMenu({
  anchor,
  actions,
  close,
  label,
}: {
  anchor: HTMLButtonElement
  actions: DataAction[]
  close: () => void
  label: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    const position = () => {
      const trigger = anchor.getBoundingClientRect()
      const x = Math.max(
        10,
        Math.min(window.innerWidth - node.offsetWidth - 10, trigger.right - node.offsetWidth),
      )
      const below = trigger.bottom + 6
      const y =
        below + node.offsetHeight < window.innerHeight - 8
          ? below
          : Math.max(10, trigger.top - node.offsetHeight - 6)
      node.style.left = x + 'px'
      node.style.top = y + 'px'
    }
    position()
    window.addEventListener('resize', position)
    node.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')[1]?.focus({ preventScroll: true })
    return () => {
      window.removeEventListener('resize', position)
      node.close()
      if (anchor.isConnected) anchor.focus({ preventScroll: true })
    }
  }, [anchor])
  return createPortal(
    <dialog
      ref={dialog}
      className="ew-menu"
      aria-label={'Actions for ' + label}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
      onKeyDown={(e) => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
        e.preventDefault()
        const items = Array.from(
          e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
        ).slice(1)
        if (!items.length) return
        const index = items.indexOf(document.activeElement as HTMLButtonElement)
        const i =
          e.key === 'End'
            ? items.length - 1
            : e.key === 'Home'
              ? 0
              : (index + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
        items[i]?.focus()
      }}
    >
      <div>
        <header>
          <strong>{label}</strong>
          <button type="button" aria-label="Close actions" onClick={close}>
            <X size={15} />
          </button>
        </header>
        {actions.map((a, i) => (
          <button
            type="button"
            disabled={a.disabled}
            className={a.danger ? 'danger' : ''}
            key={i}
            onClick={() => {
              dialog.current?.close()
              close()
              a.run()
            }}
          >
            {a.label}
          </button>
        ))}
      </div>
    </dialog>,
    document.body,
  )
}
export function DataTable<T extends { id: string }>({
  rows,
  columns,
  title = 'Records',
  heading,
  tools,
  help,
  empty = 'No records yet.',
  bulk = [],
  actions,
  pageSize = 10,
}: DataProps<T>) {
  const identity = useId()
  const [query, setQuery] = useState(''),
    [filters, setFilters] = useState<Record<string, string>>({}),
    [expanded, expand] = useState(false)
  const [sort, order] = useState<{ key: string; dir: 1 | -1 } | null>(null)
  const [size, resize] = useState(pageSize),
    [cursor, goto] = useState(1),
    [jump, enter] = useState<string | null>(null)
  const [checked, tick] = useState<Set<string>>(new Set()),
    [menu, setMenu] = useState<{ id: string; anchor: HTMLButtonElement } | null>(null)
  const terms = norm(query).split(/\s+/).filter(Boolean)
  const fields = columns.filter((c) => c.filter)
  const count = Object.values(filters).filter(Boolean).length
  const filtered = useMemo(() => {
    const result = rows.filter((row) => {
      if (fields.some((c) => !!filters[c.key] && String(c.value(row)) !== filters[c.key])) return false
      if (!terms.length) return true
      const text = columns.map((c) => norm(c.value(row))).join(' ')
      return terms.every((t) => text.includes(t))
    })
    const col = columns.find((c) => c.key === sort?.key)
    if (col && sort)
      result.sort((a, b) => {
        const left = col.value(a),
          right = col.value(b)
        return (
          sort.dir *
          (typeof left === 'number' && typeof right === 'number'
            ? left - right
            : collator.compare(String(left), String(right)))
        )
      })
    return result
  }, [rows, columns, query, filters, sort])
  const pages = Math.max(1, Math.ceil(filtered.length / size)),
    page = Math.min(pages, Math.max(1, cursor))
  const offset = (page - 1) * size,
    visible = filtered.slice(offset, offset + size)
  const chosen = filtered.filter((r) => checked.has(r.id)),
    some = visible.some((r) => checked.has(r.id)),
    all = some && visible.every((r) => checked.has(r.id))
  const selection = bulk.length > 0
  const selected = menu && visible.find((x) => x.id === menu.id)
  const available = selected && actions ? actions(selected) : []
  const updateSelection = (list: T[], on: boolean) => {
    const next = new Set(checked)
    for (const row of list)
      if (on) next.add(row.id)
      else next.delete(row.id)
    tick(next)
  }
  function go(n: number) {
    enter(null)
    goto(Math.max(1, Math.min(pages, Math.floor(n) || 1)))
  }
  function reset() {
    go(1)
    tick(new Set())
    setMenu(null)
  }
  function clear() {
    reset()
    setQuery('')
    setFilters({})
  }
  const name = (row: T) => String(columns[0]?.value(row) ?? row.id)
  return (
    <section className="ew-table" aria-label={title}>
      <div className="et-tools">
        <div className="et-heading">
          {heading ?? <strong>{title}</strong>}
          <span aria-live="polite">
            {filtered.length}
            {filtered.length !== rows.length ? ' / ' + rows.length : ''}
          </span>
          {help && <HelpTip label={title}>{help}</HelpTip>}
          {tools}
        </div>
        <div className="et-search">
          <Search size={16} />
          <input
            type="search"
            aria-label={'Search ' + title}
            placeholder="Search records"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              reset()
            }}
          />
          {query && !count && (
            <button type="button" aria-label="Clear filters" onClick={clear}>
              <X size={15} />
            </button>
          )}
        </div>
        {fields.length > 0 && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={identity}
            onClick={() => expand(!expanded)}
          >
            <SlidersHorizontal size={15} />
            Filters{count > 0 ? ' · ' + count : ''}
          </button>
        )}
        {count > 0 && !expanded && (
          <button type="button" aria-label="Clear filters" onClick={clear}>
            <X size={15} />
          </button>
        )}
        <button
          type="button"
          aria-label={'Export ' + title + ' as CSV'}
          title="Export selection or filtered records"
          disabled={!filtered.length}
          onClick={() => exportRows(chosen.length ? chosen : filtered, columns, title)}
        >
          <Download size={16} />
          <span className="et-export-label">CSV</span>
        </button>
      </div>
      {expanded && (
        <div className="et-filters" id={identity}>
          {fields.map((col) => (
            <label key={col.key}>
              {col.label}
              <select
                value={filters[col.key] || ''}
                onChange={(e) => {
                  setFilters({ ...filters, [col.key]: e.target.value })
                  reset()
                }}
              >
                <option value="">All</option>
                {[...new Set(rows.map((r) => String(col.value(r) ?? '')).filter(Boolean))]
                  .sort(collator.compare)
                  .map((x) => (
                    <option key={x}>{x}</option>
                  ))}
              </select>
            </label>
          ))}
          {count > 0 && (
            <button type="button" onClick={clear}>
              <X size={15} /> Clear filters
            </button>
          )}
        </div>
      )}
      {selection && chosen.length > 0 && (
        <div className="et-bulk">
          <span>
            <Check size={15} /> {chosen.length} selected
          </span>
          {all && chosen.length < filtered.length && (
            <button type="button" onClick={() => updateSelection(filtered, true)}>
              Select all {filtered.length}
            </button>
          )}
          {bulk.map((a, i) => (
            <button
              type="button"
              key={i}
              disabled={a.disabled}
              className={a.danger ? 'danger' : ''}
              onClick={() => {
                a.run(chosen)
                tick(new Set())
              }}
            >
              {a.label}
            </button>
          ))}
          <button type="button" aria-label="Clear selection" onClick={() => tick(new Set())}>
            <X size={15} />
          </button>
        </div>
      )}
      <div className="et-scroll" tabIndex={0} role="region" aria-label={title + ' table'}>
        <table aria-label={title}>
          <thead>
            <tr>
              {selection && (
                <th className="et-check">
                  <input
                    type="checkbox"
                    aria-label="Select page"
                    checked={all}
                    disabled={!visible.length}
                    ref={(x) => {
                      if (x) x.indeterminate = some && !all
                    }}
                    onChange={() => updateSelection(visible, !all)}
                  />
                </th>
              )}
              {columns.map((c) => {
                const active = sort?.key === c.key
                const Icon = !active ? ChevronsUpDown : sort.dir === 1 ? ArrowUp : ArrowDown
                return (
                  <th
                    key={c.key}
                    scope="col"
                    data-align={c.align}
                    aria-sort={active ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        order(
                          !active
                            ? { key: c.key, dir: 1 }
                            : sort.dir === 1
                              ? { key: c.key, dir: -1 }
                              : null,
                        )
                        go(1)
                      }}
                    >
                      {c.label}
                      <Icon size={13} />
                    </button>
                  </th>
                )
              })}
              {actions && (
                <th scope="col" className="et-action">
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => {
              const menuItems = actions?.(row)
              return (
                <tr key={row.id} data-active={checked.has(row.id) || menu?.id === row.id}>
                  {selection && (
                    <td className="et-check">
                      <input
                        type="checkbox"
                        aria-label={'Select ' + name(row)}
                        checked={checked.has(row.id)}
                        onChange={(e) => updateSelection([row], e.target.checked)}
                      />
                    </td>
                  )}
                  {columns.map((c) => (
                    <td key={c.key} data-align={c.align}>
                      {c.render ? c.render(row) : c.value(row)}
                    </td>
                  ))}
                  {actions && (
                    <td className="et-action">
                      {menuItems?.length ? (
                        <button
                          type="button"
                          aria-label={'Actions for ' + name(row)}
                          aria-expanded={menu?.id === row.id}
                          aria-haspopup="dialog"
                          onClick={(e) => setMenu({ id: row.id, anchor: e.currentTarget })}
                        >
                          <EllipsisVertical size={18} />
                        </button>
                      ) : (
                        <span aria-label="No permitted actions">—</span>
                      )}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {!visible.length && (
        <p className="et-empty">{rows.length ? 'No records match your filters.' : empty}</p>
      )}
      {menu && selected && available.length > 0 && (
        <RowMenu
          anchor={menu.anchor}
          label={name(selected)}
          actions={available}
          close={() => setMenu(null)}
        />
      )}
      <footer className="et-pager">
        <span>
          {filtered.length ? offset + 1 : 0}–{offset + visible.length} of {filtered.length}
        </span>
        <label>
          Rows
          <select
            aria-label="Rows per page"
            value={size}
            onChange={(e) => {
              resize(Number(e.target.value))
              go(1)
            }}
          >
            {[...new Set([5, 10, 20, 25, 50, 100, pageSize])]
              .sort((a, b) => a - b)
              .map((n) => (
                <option key={n}>{n}</option>
              ))}
          </select>
        </label>
        {pages > 1 && (
          <div>
            <button type="button" disabled={page === 1} aria-label="First page" onClick={() => go(1)}>
              <ChevronsLeft />
            </button>
            <button
              type="button"
              disabled={page === 1}
              aria-label="Previous page"
              onClick={() => go(page - 1)}
            >
              <ChevronLeft />
            </button>
            <label>
              <span className="et-page-label">Page</span>
              <input
                key={page}
                inputMode="numeric"
                type="number"
                min={1}
                max={pages}
                aria-label="Go to page"
                placeholder={String(page)}
                value={jump ?? String(page)}
                onChange={(e) => enter(e.target.value)}
                onFocus={(e) => e.target.select()}
                onBlur={() => {
                  if (jump) go(Number(jump))
                  else enter(null)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') enter(null)
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    go(Math.floor(Number(jump) || page))
                  }
                }}
              />
              of {pages}
            </label>
            <button
              type="button"
              disabled={page === pages}
              aria-label="Next page"
              onClick={() => go(page + 1)}
            >
              <ChevronRight />
            </button>
            <button
              type="button"
              disabled={page === pages}
              aria-label="Last page"
              onClick={() => go(pages)}
            >
              <ChevronsRight />
            </button>
          </div>
        )}
      </footer>
    </section>
  )
}
