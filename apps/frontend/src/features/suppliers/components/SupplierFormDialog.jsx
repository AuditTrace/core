import { useState } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'

const initialForm = {
  name: '',
  category: '',
  country: '',
  legalOwner: '',
  criticality: 'medium',
}

function SupplierFormDialog({ supplier, onClose, onSave, pending }) {
  const [form, setForm] = useState(supplier ?? initialForm)
  const isEditing = Boolean(supplier)

  function updateField(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }))
  }

  function submit(event) {
    event.preventDefault()
    onSave(form)
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/40 p-4">
      <section
        aria-labelledby="supplier-form-title"
        aria-modal="true"
        className="w-full max-w-xl rounded-xl border bg-card p-6 shadow-xl"
        role="dialog"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold" id="supplier-form-title">
              {isEditing ? 'Editar fornecedor' : 'Novo fornecedor'}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Informe os dados cadastrais e a criticidade operacional.
            </p>
          </div>
          <Button
            aria-label="Fechar formulário"
            className="-mr-2 -mt-2"
            onClick={onClose}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <X />
          </Button>
        </div>
        <form className="space-y-4" onSubmit={submit}>
          <label className="block space-y-1.5 text-sm font-medium">
            Nome do fornecedor
            <input
              autoFocus
              className="h-10 w-full rounded-md border bg-background px-3 font-normal"
              maxLength={120}
              name="name"
              onChange={updateField}
              required
              value={form.name}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm font-medium">
              Categoria
              <input
                className="h-10 w-full rounded-md border bg-background px-3 font-normal"
                maxLength={80}
                name="category"
                onChange={updateField}
                required
                value={form.category}
              />
            </label>
            <label className="block space-y-1.5 text-sm font-medium">
              País
              <input
                className="h-10 w-full rounded-md border bg-background px-3 font-normal"
                maxLength={80}
                name="country"
                onChange={updateField}
                required
                value={form.country}
              />
            </label>
          </div>
          <label className="block space-y-1.5 text-sm font-medium">
            Proprietário legal
            <input
              className="h-10 w-full rounded-md border bg-background px-3 font-normal"
              maxLength={120}
              name="legalOwner"
              onChange={updateField}
              value={form.legalOwner ?? ''}
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            Criticidade
            <select
              className="h-10 w-full rounded-md border bg-background px-3 font-normal"
              name="criticality"
              onChange={updateField}
              value={form.criticality}
            >
              <option value="critical">Crítica</option>
              <option value="high">Alta</option>
              <option value="medium">Média</option>
              <option value="low">Baixa</option>
            </select>
          </label>
          <div className="flex justify-end gap-2 border-t pt-4">
            <Button onClick={onClose} type="button" variant="outline">
              Cancelar
            </Button>
            <Button disabled={pending} type="submit">
              {pending
                ? 'Salvando…'
                : isEditing
                  ? 'Salvar alterações'
                  : 'Cadastrar'}
            </Button>
          </div>
        </form>
      </section>
    </div>
  )
}

export { SupplierFormDialog }
