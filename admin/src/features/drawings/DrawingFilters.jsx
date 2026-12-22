import { useCallback, useState } from 'react'
import { SelectField, TextField } from '../../components/form/Field'
import Button from '../../components/ui/Button'
import SearchInput from '../../components/ui/SearchInput'
import { EMPTY_FILTERS, hasFilters } from './filters'

const MORE = ['classification', 'approval', 'revision', 'from', 'to']

/**
 * Register filters. Search, discipline and floor are always visible; the rest sit behind
 * "More filters" so the page stays simple. Dropdowns replace the old row of discipline chips.
 * People who only see GFC drawings get no work-in-progress options (the Server ignores them anyway).
 */
export default function DrawingFilters({ filters, onChange, disciplines, levels, classifications, seesWork, scope }) {
  const moreActive = MORE.filter((key) => filters[key]).length
  const [showMore, setShowMore] = useState(moreActive > 0)
  const set = (key) => (event) => onChange({ ...filters, [key]: event.target.value })
  const setSearch = useCallback((q) => onChange((current) => ({ ...current, q })), [onChange])
  const compact = '[&>label]:sr-only [&>div]:mt-0'

  const approvals = [
    { value: 'gfc', label: 'Has a current GFC' },
    ...(seesWork && scope === 'all'
      ? [
          { value: 'no_gfc', label: 'No GFC yet' },
          { value: 'under_review', label: 'Waiting for review' },
          { value: 'rejected', label: 'Changes requested' },
          { value: 'issued', label: 'Issued, not for construction' },
        ]
      : []),
  ]

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <SearchInput value={filters.q} onChange={setSearch} placeholder="Search drawing number or name" />
        <SelectField
          label="Discipline"
          className={compact}
          value={filters.disciplineId}
          onChange={set('disciplineId')}
          placeholder="All disciplines"
          options={disciplines.map((d) => ({ value: d.id, label: d.name }))}
        />
        <SelectField
          label="Floor or area"
          className={compact}
          value={filters.level}
          onChange={set('level')}
          placeholder="All floors"
          options={levels.map((level) => ({ value: level, label: level }))}
          disabled={!levels.length && !filters.level}
        />
        <Button variant="outline" icon="filter" onClick={() => setShowMore((v) => !v)} aria-expanded={showMore}>
          {showMore ? 'Fewer filters' : moreActive ? `More filters (${moreActive})` : 'More filters'}
        </Button>
      </div>

      {showMore && (
        <div className="grid gap-3 rounded-xl border border-line bg-ivory/60 p-3 sm:grid-cols-2 lg:grid-cols-5">
          {seesWork && (
            <SelectField
              label="Classification"
              value={filters.classification}
              onChange={set('classification')}
              placeholder="Any"
              options={classifications.map((c) => ({ value: c.key, label: c.name }))}
            />
          )}
          <SelectField label="Approval status" value={filters.approval} onChange={set('approval')} placeholder="Any" options={approvals} />
          <TextField label="Version" hint="For example V3" value={filters.revision} onChange={set('revision')} maxLength={20} autoComplete="off" />
          <TextField label="Uploaded from" type="date" value={filters.from} onChange={set('from')} max={filters.to || undefined} />
          <TextField label="Uploaded to" type="date" value={filters.to} onChange={set('to')} min={filters.from || undefined} />
        </div>
      )}

      {hasFilters(filters) && (
        <Button variant="ghost" size="sm" icon="close" onClick={() => onChange(EMPTY_FILTERS)}>
          Clear all filters
        </Button>
      )}
    </div>
  )
}
