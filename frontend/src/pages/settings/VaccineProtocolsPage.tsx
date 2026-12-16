import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'
import { normalizeSpecies } from '../Pets'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Card, CardContent } from '../../components/ui/card'
import { Modal } from '../../components/Modal'
import {
  Plus,
  Trash2,
  Syringe,
  ChevronRight,
  Loader2,
  AlertCircle,
} from 'lucide-react'

type ProtocolDose = {
  id?: string
  vaccineName: string
  doseOrder: number
  intervalDays: number
}

type VaccineProtocol = {
  id: string
  name: string
  species: string
  doses: ProtocolDose[]
}

export function VaccineProtocolsPage() {
  const [protocols, setProtocols] = useState<VaccineProtocol[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  
  // Form State
  const [editingId, setEditingId] = useState<string | null>(null)
  const [protocolName, setProtocolName] = useState('')
  const [protocolSpecies, setProtocolSpecies] = useState('DOG')
  const [doses, setDoses] = useState<ProtocolDose[]>([
    { vaccineName: '', doseOrder: 1, intervalDays: 0 }
  ])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [modalError, setModalError] = useState('')

  async function loadProtocols() {
    setIsLoading(true)
    try {
      const response = await api.get('/vaccines/protocols')
      setProtocols(response.data)
      setError('')
    } catch {
      setError('Falha ao carregar protocolos vacinais.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadProtocols()
  }, [])

  function handleOpenCreate() {
    setModalError('')
    setEditingId(null)
    setProtocolName('')
    setProtocolSpecies('DOG')
    setDoses([{ vaccineName: '', doseOrder: 1, intervalDays: 0 }])
    setIsModalOpen(true)
  }

  async function handleOpenEdit(protocol: VaccineProtocol) {
    setModalError('')
    setEditingId(protocol.id)
    setProtocolName(protocol.name)
    setProtocolSpecies(protocol.species)
    setDoses(protocol.doses.map(d => ({
      vaccineName: d.vaccineName,
      doseOrder: d.doseOrder,
      intervalDays: d.intervalDays
    })))
    setIsModalOpen(true)
  }

  function handleAddDoseField() {
    const nextOrder = doses.length + 1
    // A primeira dose normalmente é no dia 0, as próximas sugerem intervalo de 21 dias por padrão
    const defaultInterval = nextOrder === 1 ? 0 : 21
    setDoses([
      ...doses,
      { vaccineName: '', doseOrder: nextOrder, intervalDays: defaultInterval }
    ])
  }

  function handleRemoveDoseField(index: number) {
    if (doses.length === 1) return
    const updated = doses.filter((_, i) => i !== index)
    // Atualiza a ordem de todas após a remoção
    const reordered = updated.map((d, i) => ({
      ...d,
      doseOrder: i + 1
    }))
    setDoses(reordered)
  }

  function handleDoseChange(index: number, field: keyof ProtocolDose, value: any) {
    const updated = [...doses]
    updated[index] = {
      ...updated[index],
      [field]: value
    }
    setDoses(updated)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!protocolName.trim()) {
      setModalError('Informe o nome do protocolo.')
      return
    }
    
    // Valida doses
    const invalidDose = doses.some(d => !d.vaccineName.trim())
    if (invalidDose) {
      setModalError('Por favor, preencha o nome de todas as doses.')
      return
    }
    setModalError('')

    setIsSubmitting(true)
    try {
      const payload = {
        name: protocolName,
        species: protocolSpecies,
        doses: doses.map((d, i) => ({
          vaccineName: d.vaccineName,
          doseOrder: i + 1,
          intervalDays: Number(d.intervalDays)
        }))
      }

      if (editingId) {
        await api.put(`/vaccines/protocols/${editingId}`, payload)
      } else {
        await api.post('/vaccines/protocols', payload)
      }

      setIsModalOpen(false)
      await loadProtocols()
    } catch (submitError) {
      const message = (submitError as { response?: { data?: { message?: string } } })?.response?.data?.message
      setModalError(message || 'Erro ao salvar o protocolo vacinal. Verifique os dados e tente novamente.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Deseja realmente excluir este protocolo vacinal? Esta ação não afetará registros de vacinas já aplicadas em pacientes.')) return
    try {
      await api.delete(`/vaccines/protocols/${id}`)
      await loadProtocols()
    } catch {
      setError('Falha ao excluir o protocolo.')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <nav aria-label="Trilha de navegação" className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Link to="/settings" className="rounded-sm transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60">
              Configurações
            </Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="text-foreground" aria-current="page">Protocolos Vacinais</span>
          </nav>
          <h1 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">
            Protocolos Vacinais
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Configure protocolos de imunização recorrentes por espécie para aplicação ágil nos prontuários.
          </p>
        </div>

        <Button onClick={handleOpenCreate} className="h-10 shrink-0 gap-2">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Novo Protocolo
        </Button>
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border alert-danger px-4 py-3 text-sm font-medium text-foreground">
          <AlertCircle className="h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
          <span className="min-w-0 flex-1">{error}</span>
          {protocols.length === 0 && (
            <Button type="button" variant="outline" size="sm" onClick={loadProtocols}>
              Tentar novamente
            </Button>
          )}
        </div>
      )}

      {/* Main Area */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center space-y-3 rounded-lg border border-border bg-card py-16" aria-busy="true">
          <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">Carregando protocolos...</p>
        </div>
      ) : protocols.length === 0 && error ? null : protocols.length === 0 ? (
        <div className="flex flex-col items-center justify-center space-y-4 rounded-lg border border-dashed border-border bg-card px-6 py-14 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg icon-primary">
            <Syringe className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold tracking-tight text-foreground">Nenhum protocolo configurado</h2>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Crie protocolos padrão de vacinação para automatizar a geração de doses futuras nos cães e gatos de sua clínica.
            </p>
          </div>
          <Button onClick={handleOpenCreate} variant="outline" className="h-10">
            Criar Primeiro Protocolo
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {protocols.map((protocol) => (
            <Card key={protocol.id} className="flex flex-col justify-between border-border bg-card transition-[border-color] duration-150 ease-out-strong hover:border-primary/40">
              <CardContent className="flex flex-1 flex-col justify-between space-y-5 p-5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <h2 className="truncate text-base font-semibold tracking-tight text-foreground" title={protocol.name}>
                      {protocol.name}
                    </h2>
                    <span className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
                      normalizeSpecies(protocol.species) === 'DOG'
                        ? 'badge-primary'
                        : normalizeSpecies(protocol.species) === 'CAT'
                        ? 'badge-violet'
                        : 'badge-neutral'
                    }`}>
                      {normalizeSpecies(protocol.species) === 'DOG' ? 'CÃO' : normalizeSpecies(protocol.species) === 'CAT' ? 'GATO' : 'OUTRO'}
                    </span>
                  </div>

                  <div className="space-y-2 border-t border-border pt-3">
                    <p className="text-xs font-medium text-muted-foreground">Etapas de Imunização</p>
                    <div className="flex flex-wrap gap-2 max-h-[120px] overflow-y-auto pr-1">
                      {protocol.doses.map((dose, index) => (
                        <div
                          key={index}
                          className="flex items-center gap-1.5 rounded-md border border-border bg-secondary/60 px-2.5 py-1 text-xs font-medium text-foreground"
                        >
                          <span className="font-semibold text-primary tabular-nums">#{dose.doseOrder}</span>
                          <span className="truncate max-w-[100px]">{dose.vaccineName}</span>
                          {dose.doseOrder > 1 && (
                            <span className="text-[11px] text-muted-foreground tabular-nums">({dose.intervalDays}d)</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-end gap-2 border-t border-border pt-4">
                  <button
                    onClick={() => handleDelete(protocol.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out-strong hover:bg-accent hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97]"
                    title="Excluir Protocolo"
                    aria-label="Excluir Protocolo"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <Button
                    onClick={() => handleOpenEdit(protocol)}
                    variant="outline"
                    className="h-8 text-xs font-medium"
                  >
                    Editar Configuração
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Modal - Cadastro/Edição de Protocolo */}
      {isModalOpen && (
        <Modal
          title={editingId ? 'Editar Protocolo Vacinal' : 'Criar Protocolo Vacinal'}
          onClose={() => setIsModalOpen(false)}
        >
          <form onSubmit={handleSubmit} className="max-h-[75vh] space-y-5 overflow-y-auto pr-1 pt-2">
            <label className="block space-y-2">
              <span className="block text-sm font-medium text-foreground">Nome do Protocolo</span>
              <Input
                type="text"
                placeholder="Ex: Protocolo Inicial Filhote Canino"
                value={protocolName}
                onChange={(e) => setProtocolName(e.target.value)}
                required
                className="h-10 border-border bg-card text-foreground"
              />
            </label>

            <label className="block space-y-2">
              <span className="block text-sm font-medium text-foreground">Espécie Recomendada</span>
              <select
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground transition-[border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
                value={protocolSpecies}
                onChange={(e) => setProtocolSpecies(e.target.value)}
                required
              >
                <option value="DOG">Cão (Canina)</option>
                <option value="CAT">Gato (Felina)</option>
                <option value="OTHER">Outros</option>
              </select>
            </label>

            {/* Doses List */}
            <div className="space-y-3 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">Doses e Intervalos</span>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleAddDoseField}
                  className="h-8 gap-1 px-2.5 text-xs font-medium text-primary hover:bg-accent hover:text-primary"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Adicionar Dose
                </Button>
              </div>

              <div className="space-y-3">
                {doses.map((dose, index) => (
                  <div key={index} className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
                    <span className="w-6 shrink-0 text-xs font-semibold text-primary tabular-nums">
                      #{index + 1}
                    </span>

                    <Input
                      type="text"
                      placeholder="Nome da Vacina (Ex: V10, Antirrábica)"
                      value={dose.vaccineName}
                      onChange={(e) => handleDoseChange(index, 'vaccineName', e.target.value)}
                      required
                      className="h-9 flex-1 border-border bg-background text-foreground"
                    />

                    {index > 0 ? (
                      <div className="flex items-center gap-1.5 shrink-0 w-28">
                        <Input
                          type="number"
                          min="1"
                          placeholder="Dias"
                          value={dose.intervalDays}
                          onChange={(e) => handleDoseChange(index, 'intervalDays', e.target.value)}
                          required
                          className="h-9 w-16 border-border bg-background text-center text-foreground tabular-nums"
                        />
                        <span className="text-xs text-muted-foreground">dias</span>
                      </div>
                    ) : (
                      <div className="w-28 shrink-0 pl-2 text-xs text-muted-foreground">
                        Dose Inicial (D0)
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handleRemoveDoseField(index)}
                      disabled={doses.length === 1}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out-strong hover:bg-accent hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40"
                      aria-label={`Remover dose ${index + 1}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {modalError && (
              <div role="alert" className="rounded-lg border alert-danger px-4 py-3 text-sm font-medium text-foreground">
                {modalError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-border pt-5">
              <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)} className="h-10">
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-10"
              >
                {isSubmitting ? 'Salvando...' : 'Salvar Protocolo'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
