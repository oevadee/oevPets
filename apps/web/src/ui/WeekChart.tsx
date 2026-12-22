'use client';

import { formatMetric, metricNames, type Metric, type Week } from '@oevpets/core';
import { Segmented } from 'oev-design-system/web';
import { useState } from 'react';

const METRICS = (Object.keys(metricNames) as Metric[]).map((value) => ({ value, label: metricNames[value] }));

const dayName = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** One bar for each week. The week that is pointed at, or this one, is written out above. */
export function WeekChart({ weeks }: { weeks: Week[] }) {
  const [metric, setMetric] = useState<Metric>('minutes');
  const [chosen, setChosen] = useState<string | null>(null);
  const shown = weeks.find(({ monday }) => monday === chosen) ?? weeks.at(-1)!;
  const most = Math.max(...weeks.map((week) => week[metric]));
  return (
    <div className="stack">
      <Segmented label="Show" value={metric} onChange={setMetric} options={METRICS} />
      <p className="chart-value" aria-live="polite">
        <strong>{formatMetric(metric, shown[metric])}</strong>{' '}
        <span className="oev-muted">{shown === weeks.at(-1) ? 'this week' : `week of ${dayName(shown.monday)}`}</span>
      </p>
      <div className="chart" onMouseLeave={() => setChosen(null)}>
        {weeks.map((week) => (
          <button
            key={week.monday}
            type="button"
            className="chart-week"
            aria-label={`Week of ${dayName(week.monday)}: ${formatMetric(metric, week[metric])}`}
            aria-pressed={week === shown}
            onMouseEnter={() => setChosen(week.monday)}
            onFocus={() => setChosen(week.monday)}
            onClick={() => setChosen(week.monday)}
          >
            <span className="chart-bar" style={{ height: most ? `${(week[metric] / most) * 100}%` : 0 }} />
          </button>
        ))}
      </div>
      <div className="row between oev-note" aria-hidden="true">
        <span>{dayName(weeks[0]!.monday)}</span>
        <span>This week</span>
      </div>
      <details>
        <summary className="oev-muted">As a table</summary>
        <table className="chart-table">
          <thead><tr><th scope="col">Week of</th>{METRICS.map(({ value, label }) => <th key={value} scope="col">{label}</th>)}</tr></thead>
          <tbody>
            {[...weeks].reverse().map((week) => (
              <tr key={week.monday}>
                <th scope="row">{dayName(week.monday)}</th>
                {METRICS.map(({ value }) => <td key={value}>{formatMetric(value, week[value])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
