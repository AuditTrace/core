import { Search } from 'lucide-react'
import { useId, useRef } from 'react'
import { Button, Input } from '@/shared/components/ui'
import { entityKey, entityText, eventLabel } from '../logic/auditRecords'

function FilterSelect({ label, name, value, options, onChange }) {
  const id = useId()
  const hasValue = options.some(([option]) => option === value)
  return (
    <div className="grid min-w-0 content-start gap-1.5 text-sm font-medium">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        className="h-10 w-full min-w-0 truncate rounded-md border bg-background px-2.5 text-sm font-normal shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
        value={value}
        onChange={(event) => onChange(name, event.target.value)}
      >
        {value && !hasValue && <option value={value}>{value}</option>}
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </div>
  )
}

function AuditFilters({
  isEvidence,
  filters,
  events,
  evidence,
  actorName,
  onChange,
  onClear,
}) {
  const searchRef = useRef(null)
  const entityOptions = new Map(
    events.map((event) => [entityKey(event), entityText(event)]),
  )
  const typeOptions = new Map(
    events.map((event) => [event.eventType, eventLabel(event)]),
  )
  const actorOptions = new Set(
    events.map((event) => event.actorId).filter(Boolean),
  )
  const alertOptions = new Set(
    evidence.map((item) => item.alertId).filter(Boolean),
  )

  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-3 border-b bg-surface px-4 py-4 sm:grid-cols-4 lg:px-5 xl:grid-cols-12">
      <label className="col-span-2 grid min-w-0 content-start gap-1.5 text-sm font-medium xl:col-span-4">
        Buscar registro
        <span className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
          />
          <Input
            ref={searchRef}
            type="search"
            className="pl-9"
            placeholder={
              isEvidence ? 'Evidência, alerta ou ID' : 'Evento, descrição ou ID'
            }
            value={filters.busca}
            onChange={(event) => onChange('busca', event.target.value)}
          />
        </span>
      </label>
      <div className="col-span-2 sm:col-span-1 xl:col-span-3">
        <FilterSelect
          name="entidade"
          label="Entidade"
          value={filters.entidade}
          options={[['', 'Todas'], ...entityOptions]}
          onChange={onChange}
        />
      </div>
      {isEvidence ? (
        <div className="col-span-2 sm:col-span-1 xl:col-span-3">
          <FilterSelect
            name="alerta"
            label="Alerta"
            value={filters.alerta}
            options={[
              ['', 'Todos'],
              ...[...alertOptions].map((id) => [id, id]),
            ]}
            onChange={onChange}
          />
        </div>
      ) : (
        <>
          <div className="col-span-1 xl:col-span-3">
            <FilterSelect
              name="tipo"
              label="Tipo de evento"
              value={filters.tipo}
              options={[['', 'Todos'], ...typeOptions]}
              onChange={onChange}
            />
          </div>
          <div className="col-span-1 xl:col-span-2">
            <FilterSelect
              name="ordem"
              label="Ordenar por"
              value={filters.ordem}
              options={[
                ['', 'Mais recentes'],
                ['cronologica', 'Mais antigos'],
              ]}
              onChange={onChange}
            />
          </div>
          <div className="col-span-2 sm:col-span-1 xl:col-span-4">
            <FilterSelect
              name="ator"
              label="Ator"
              value={filters.ator}
              options={[
                ['', 'Todos'],
                ...[...actorOptions].map((id) => [id, actorName(id)]),
              ]}
              onChange={onChange}
            />
          </div>
          {[
            ['de', 'De'],
            ['ate', 'Até'],
          ].map(([name, label]) => (
            <label
              key={name}
              className="grid min-w-0 content-start gap-1.5 text-sm font-medium xl:col-span-3"
            >
              {label}
              <Input
                className="px-2 font-normal"
                type="date"
                value={filters[name]}
                onChange={(event) => onChange(name, event.target.value)}
              />
            </label>
          ))}
        </>
      )}
      {Object.values(filters).some(Boolean) && (
        <div className="col-span-2 flex items-end xl:justify-end">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              searchRef.current?.focus()
              onClear()
            }}
          >
            Limpar filtros
          </Button>
        </div>
      )}
    </div>
  )
}

export { AuditFilters }
