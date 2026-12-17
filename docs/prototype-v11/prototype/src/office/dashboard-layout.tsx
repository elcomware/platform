import { useId, useState, type ReactNode } from 'react'
import { ChartNoAxesCombined, ClipboardList, type LucideIcon } from 'lucide-react'
import { DayPlan } from './DayPlan'
import { StrategyPulse } from './Strategy'
import type { PanelProps } from './model'
import './dashboard.css'

type Choice = { label: string; icon: LucideIcon; controls: string }

export function DashboardSwitch({
  label,
  choices,
  selected,
  change,
}: {
  label: string
  choices: [Choice, Choice]
  selected: boolean
  change: (alt: boolean) => void
}) {
  return (
    <div className="db-options" role="group" aria-label={label}>
      {choices.map(({ label, icon: Icon, controls }, i) => (
        <button
          key={controls}
          type="button"
          aria-pressed={selected === !!i}
          aria-controls={controls}
          onClick={() => change(!!i)}
        >
          <Icon size={15} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  )
}

// Both columns remain mounted when switching on phones so that dashboard
// filters, selected project, and unsaved assignment edits stay intact.
export function DashboardGrid({
  panel,
  work,
  insight,
}: {
  panel: PanelProps
  work: ReactNode
  insight: ReactNode
}) {
  const [insights, setInsights] = useState(false)
  const id = useId()
  return (
    <div className="db-layout" data-show={insights ? 'insights' : 'work'}>
      <DashboardSwitch
        label="Dashboard view"
        choices={[
          { label: 'Priorities', icon: ClipboardList, controls: id + '-work' },
          { label: 'Insights', icon: ChartNoAxesCombined, controls: id + '-insights' },
        ]}
        selected={insights}
        change={setInsights}
      />
      <div id={id + '-work'} className="db-main">
        <DayPlan {...panel} />
        {work}
      </div>
      <aside id={id + '-insights'} className="db-aside" aria-label="Business performance">
        <StrategyPulse {...panel} />
        {insight}
      </aside>
    </div>
  )
}
