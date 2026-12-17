import { useEffect, useState, useMemo, type FormEvent } from 'react'
import { RefreshCw, Users, Search, Phone, Mail, Calendar, UserPlus, AlertCircle, ChevronRight, CheckCircle2 } from 'lucide-react'
import { Modal } from '../components/Modal'
import { PageHeader } from '../components/PageHeader'
import { api, type Client } from '../lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Skeleton } from '../components/ui/skeleton'
import { EmptyState } from '../components/EmptyState'
import { Input as BaseInput } from '../components/ui/input'
import { formatDateWithPreferences, useDisplayPreferences } from '../lib/datePreferences'

export function Clients() {
  const displayPreferences = useDisplayPreferences()
  const [clients, setClients] = useState<Client[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const [selectedClient, setSelectedClient] = useState<Client | null>(null)

  async function loadClients() {
    setIsLoading(true)

    try {
      const response = await api.get<Client[]>('/clients')
      setClients(response.data)
      setError('')
    } catch {
      setError('Não foi possível carregar o diretório de clientes.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let isMounted = true

    api
      .get<Client[]>('/clients')
      .then((response) => {
        if (isMounted) {
          setClients(response.data)
          setError('')
        }
      })
      .catch(() => {
        if (isMounted) {
          setError('Não foi possível carregar o diretório de clientes.')
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [])

  const filteredClients = useMemo(() => {
    if (!searchQuery) return clients
    const query = searchQuery.toLowerCase()
    return clients.filter(c => 
      c.name.toLowerCase().includes(query) || 
      c.email?.toLowerCase().includes(query) ||
      c.phone?.toLowerCase().includes(query)
    )
  }, [clients, searchQuery])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Diretório de Clientes"
        badge="Tutores Responsáveis"
        description="Gerencie os cadastros de clientes e tutores, contatos telefônicos, e-mails verificados e histórico de relacionamento."
        action={
          <Button onClick={() => { setSelectedClient(null); setIsModalOpen(true); }} className="h-10 gap-2">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Cadastrar Cliente
          </Button>
        }
      />

      {error && (
        <div role="alert" className="flex items-center gap-3 rounded-lg border alert-danger px-4 py-3 text-sm font-medium text-foreground">
          <AlertCircle className="h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <Card className="overflow-hidden border-border bg-card">
        <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-border px-5 py-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
              <Users className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Banco de Dados de Tutores
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs">Cadastros sincronizados em todas as estações de atendimento</CardDescription>
          </div>
          <span className="hidden shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground sm:inline-flex">
            <CheckCircle2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Cadastros Ativos
          </span>
        </CardHeader>

        {/* Filter and Search Bar */}
        <div className="flex flex-col gap-3 border-b border-border px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <label className="sr-only" htmlFor="client-search">
              Buscar por nome do cliente, e-mail ou telefone
            </label>
            <BaseInput
              id="client-search"
              type="search"
              placeholder="Buscar por nome do cliente, e-mail ou telefone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 rounded-lg bg-background pl-9 shadow-none"
            />
          </div>
          <div className="flex shrink-0 items-center gap-2 self-end text-xs text-muted-foreground sm:self-auto">
            <span>
              Exibindo{' '}
              <span className="font-semibold text-foreground tabular-nums">{filteredClients.length}</span>{' '}
              de <span className="tabular-nums">{clients.length}</span> clientes
            </span>
            <Button onClick={loadClients} variant="ghost" size="icon" title="Atualizar lista" aria-label="Atualizar lista" className="h-9 w-9 text-muted-foreground hover:text-foreground">
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </Button>
          </div>
        </div>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Cliente / Tutor</th>
                  <th scope="col" className="px-5 py-3 font-medium">Endereço de E-mail</th>
                  <th scope="col" className="px-5 py-3 font-medium">Telefone de Contato</th>
                  <th scope="col" className="px-5 py-3 font-medium">Data de Cadastro</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredClients.map((client) => (
                  <tr key={client.id} className="transition-[background-color] duration-150 ease-out-strong hover:bg-accent/40">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full icon-primary text-xs font-semibold">
                          {client.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-semibold text-foreground">
                          {client.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      {client.email ? (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                          <span>{client.email}</span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">Não cadastrado</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {client.phone ? (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                          <span className="tabular-nums">{client.phone}</span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">Não informado</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {client.createdAt ? formatDateWithPreferences(client.createdAt, displayPreferences) : 'Desconhecida'}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button onClick={() => { setSelectedClient(client); setIsModalOpen(true); }} variant="outline" size="sm" className="h-9 gap-1 px-3 text-xs">
                        <span>Detalhes</span>
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!isLoading && filteredClients.length === 0 && (
            <div className="p-5">
              <EmptyState
                icon={Users}
                title={searchQuery ? "Nenhum cliente encontrado na busca" : "Nenhum cliente cadastrado"}
                description={searchQuery ? "Tente refinar os termos da pesquisa ou limpe o campo de filtro." : "Seu diretório de clientes está vazio. Cadastre o primeiro tutor para iniciar o vínculo de prontuários."}
                actionLabel={searchQuery ? "Limpar Busca" : "Cadastrar Cliente"}
                onAction={() => { if (searchQuery) { setSearchQuery('') } else { setSelectedClient(null); setIsModalOpen(true); } }}
              />
            </div>
          )}

          {isLoading && (
            <div className="space-y-3 p-5" aria-hidden="true">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-12 w-full rounded-md bg-muted" />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {isModalOpen && (
        <ClientModal
          clientToEdit={selectedClient}
          existingClients={clients}
          onClose={() => { setIsModalOpen(false); setSelectedClient(null); }}
          onCreated={() => {
            setIsModalOpen(false)
            setSelectedClient(null)
            loadClients()
          }}
        />
      )}
    </div>
  )
}

import axios from 'axios'

function formatCpf(val: string) {
  const nums = val.replace(/\D/g, '').slice(0, 11)
  if (nums.length <= 3) return nums
  if (nums.length <= 6) return `${nums.slice(0, 3)}.${nums.slice(3)}`
  if (nums.length <= 9) return `${nums.slice(0, 3)}.${nums.slice(3, 6)}.${nums.slice(6)}`
  return `${nums.slice(0, 3)}.${nums.slice(3, 6)}.${nums.slice(6, 9)}-${nums.slice(9)}`
}

function formatCep(val: string) {
  const nums = val.replace(/\D/g, '').slice(0, 8)
  if (nums.length <= 5) return nums
  return `${nums.slice(0, 5)}-${nums.slice(5)}`
}

function formatPhone(val: string) {
  const nums = val.replace(/\D/g, '').slice(0, 11)
  if (nums.length <= 2) return nums
  if (nums.length <= 6) return `(${nums.slice(0, 2)}) ${nums.slice(2)}`
  if (nums.length <= 10) return `(${nums.slice(0, 2)}) ${nums.slice(2, 6)}-${nums.slice(6)}`
  return `(${nums.slice(0, 2)}) ${nums.slice(2, 7)}-${nums.slice(7)}`
}

interface ClientModalProps {
  clientToEdit?: Client | null
  existingClients: Client[]
  onClose: () => void
  onCreated: () => void
}

function ClientModal({ clientToEdit, existingClients, onClose, onCreated }: ClientModalProps) {
  const [activeTab, setActiveTab] = useState<'basics' | 'contacts' | 'address' | 'emergency'>('basics')
  
  // Dados Básicos
  const [name, setName] = useState(clientToEdit?.name || '')
  const [cpf, setCpf] = useState(clientToEdit?.cpf ? formatCpf(clientToEdit.cpf) : '')
  const [rg, setRg] = useState(clientToEdit?.rg || '')
  const [birthDate, setBirthDate] = useState(clientToEdit?.birthDate ? new Date(clientToEdit.birthDate).toISOString().split('T')[0] : '')

  // Contatos
  const [email, setEmail] = useState(clientToEdit?.email || '')
  const [phone, setPhone] = useState(clientToEdit?.phone ? formatPhone(clientToEdit.phone) : '')
  const [whatsapp, setWhatsapp] = useState(clientToEdit?.whatsapp ? formatPhone(clientToEdit.whatsapp) : '')
  const [emailAlt, setEmailAlt] = useState(clientToEdit?.emailAlt || '')

  // Endereço
  const [postalCode, setPostalCode] = useState(clientToEdit?.postalCode ? formatCep(clientToEdit.postalCode) : '')
  const [street, setStreet] = useState(clientToEdit?.street || '')
  const [number, setNumber] = useState(clientToEdit?.number || '')
  const [complement, setComplement] = useState(clientToEdit?.complement || '')
  const [neighborhood, setNeighborhood] = useState(clientToEdit?.neighborhood || '')
  const [city, setCity] = useState(clientToEdit?.city || '')
  const [state, setState] = useState(clientToEdit?.state || '')

  // Emergência
  const [emergencyName, setEmergencyName] = useState(clientToEdit?.emergencyName || '')
  const [emergencyPhone, setEmergencyPhone] = useState(clientToEdit?.emergencyPhone ? formatPhone(clientToEdit.emergencyPhone) : '')

  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoadingCep, setIsLoadingCep] = useState(false)

  // Algoritmo de validação de CPF no frontend
  const isCpfValid = useMemo(() => {
    const cleanCpf = cpf.replace(/\D/g, '')
    if (cleanCpf === '') return true // Vazio é aceito como opcional
    if (cleanCpf.length < 11) return false
    if (/^(\d)\1{10}$/.test(cleanCpf)) return false

    let sum = 0
    let remainder

    for (let i = 1; i <= 9; i++) sum = sum + parseInt(cleanCpf.substring(i - 1, i)) * (11 - i)
    remainder = (sum * 10) % 11
    if (remainder === 10 || remainder === 11) remainder = 0
    if (remainder !== parseInt(cleanCpf.substring(9, 10))) return false

    sum = 0
    for (let i = 1; i <= 10; i++) sum = sum + parseInt(cleanCpf.substring(i - 1, i)) * (12 - i)
    remainder = (sum * 10) % 11
    if (remainder === 10 || remainder === 11) remainder = 0
    if (remainder !== parseInt(cleanCpf.substring(10, 11))) return false

    return true
  }, [cpf])

  // Validação em tempo real se o CPF já pertence a outro tutor/cliente cadastrado
  const isCpfDuplicate = useMemo(() => {
    const cleanCpf = cpf.replace(/\D/g, '')
    if (cleanCpf === '') return false

    return existingClients.some(client => {
      const clientCpf = client.cpf ? client.cpf.replace(/\D/g, '') : ''
      // Se for edição, desconsiderar o próprio cliente editado
      const isSelf = clientToEdit ? client.id === clientToEdit.id : false
      return !isSelf && clientCpf === cleanCpf
    })
  }, [cpf, existingClients, clientToEdit])

  const cpfStatusMessage = useMemo(() => {
    const cleanCpf = cpf.replace(/\D/g, '')
    if (cleanCpf === '') return null
    if (cleanCpf.length < 11) {
      return <span className="text-xs font-medium text-amber-700">CPF incompleto</span>
    }
    if (!isCpfValid) {
      return <span className="text-xs text-destructive font-medium">CPF inválido</span>
    }
    if (isCpfDuplicate) {
      return <span className="text-xs text-destructive font-medium">CPF já em uso nesta clínica</span>
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        CPF válido
      </span>
    )
  }, [cpf, isCpfValid, isCpfDuplicate])

  const isFormInvalid = useMemo(() => {
    const cleanCpf = cpf.replace(/\D/g, '')
    if (cleanCpf === '') return false
    return cleanCpf.length < 11 || !isCpfValid || isCpfDuplicate
  }, [cpf, isCpfValid, isCpfDuplicate])

  // Busca de CEP
  useEffect(() => {
    const cleanCep = postalCode.replace(/\D/g, '')
    if (cleanCep.length === 8) {
      setIsLoadingCep(true)
      axios.get(`https://viacep.com.br/ws/${cleanCep}/json/`)
        .then((res) => {
          if (res.data && !res.data.erro) {
            setStreet(res.data.logradouro || '')
            setNeighborhood(res.data.bairro || '')
            setCity(res.data.localidade || '')
            setState(res.data.uf || '')
          }
        })
        .catch(() => {
          // Tratar de forma silenciosa para não travar preenchimento manual
        })
        .finally(() => {
          setIsLoadingCep(false)
        })
    }
  }, [postalCode])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isFormInvalid) return
    setError('')
    setIsSubmitting(true)

    const payload = {
      name,
      email: email || undefined,
      phone: phone ? phone.replace(/\D/g, '') : undefined,
      cpf: cpf ? cpf.replace(/\D/g, '') : null, // Garante que seja persistido como null e não string inválida
      rg: rg || undefined,
      birthDate: birthDate || undefined,
      whatsapp: whatsapp ? whatsapp.replace(/\D/g, '') : undefined,
      emailAlt: emailAlt || undefined,
      postalCode: postalCode ? postalCode.replace(/\D/g, '') : undefined,
      street: street || undefined,
      number: number || undefined,
      complement: complement || undefined,
      neighborhood: neighborhood || undefined,
      city: city || undefined,
      state: state || undefined,
      emergencyName: emergencyName || undefined,
      emergencyPhone: emergencyPhone ? emergencyPhone.replace(/\D/g, '') : undefined,
    }

    try {
      if (clientToEdit) {
        await api.patch(`/clients/${clientToEdit.id}`, payload)
      } else {
        await api.post('/clients', payload)
      }
      onCreated()
    } catch (err: any) {
      if (err.response?.status === 409) {
        setError('CPF já cadastrado para outro cliente nesta clínica.')
      } else if (err.response?.data?.message === 'CPF inválido.') {
        setError('O CPF informado é inválido.')
      } else {
        setError('Não foi possível salvar o cadastro. Verifique os dados e tente novamente.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal title={clientToEdit ? 'Editar Cliente / Tutor' : 'Cadastrar Cliente / Tutor'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="max-h-[80vh] space-y-5 overflow-y-auto pr-1 pt-1">
        {/* Navigation Tabs */}
        <div className="mb-1 flex gap-1 overflow-x-auto whitespace-nowrap border-b border-border text-sm" role="tablist" aria-label="Seções do cadastro">
          <button
            type="button"
            role="tab"
            onClick={() => setActiveTab('basics')}
            aria-selected={activeTab === 'basics'}
            className={`-mb-px min-h-11 border-b-2 px-3 py-2 font-medium transition-[color,border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 ${
              activeTab === 'basics' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Dados Básicos
          </button>
          <button
            type="button"
            role="tab"
            onClick={() => setActiveTab('contacts')}
            aria-selected={activeTab === 'contacts'}
            className={`-mb-px min-h-11 border-b-2 px-3 py-2 font-medium transition-[color,border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 ${
              activeTab === 'contacts' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Contatos
          </button>
          <button
            type="button"
            role="tab"
            onClick={() => setActiveTab('address')}
            aria-selected={activeTab === 'address'}
            className={`-mb-px min-h-11 border-b-2 px-3 py-2 font-medium transition-[color,border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 ${
              activeTab === 'address' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Endereço
          </button>
          <button
            type="button"
            role="tab"
            onClick={() => setActiveTab('emergency')}
            aria-selected={activeTab === 'emergency'}
            className={`-mb-px min-h-11 border-b-2 px-3 py-2 font-medium transition-[color,border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 ${
              activeTab === 'emergency' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Emergência
          </button>
        </div>

        {/* Tab Contents */}
        {activeTab === 'basics' && (
          <div className="space-y-4">
            <Field label="Nome Completo do Tutor" placeholder="Ex: Dr. Roberto Guimarães" value={name} onChange={setName} required />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Field label="CPF" placeholder="Ex: 000.000.000-00" value={cpf} onChange={(val) => setCpf(formatCpf(val))} />
                <div className="min-h-4 px-1">{cpfStatusMessage}</div>
              </div>
              <Field label="RG" placeholder="Ex: 12.345.678-9" value={rg} onChange={setRg} />
            </div>
            <Field label="Data de Nascimento" type="date" value={birthDate} onChange={setBirthDate} />
          </div>
        )}

        {activeTab === 'contacts' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="E-mail Principal" placeholder="Ex: roberto@email.com" value={email} onChange={setEmail} type="email" />
              <Field label="E-mail Alternativo" placeholder="Ex: roberto.alt@email.com" value={emailAlt} onChange={setEmailAlt} type="email" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="WhatsApp Principal" placeholder="Ex: (11) 98888-0123" value={whatsapp} onChange={(val) => setWhatsapp(formatPhone(val))} type="tel" />
              <Field label="Telefone Fixo / Secundário" placeholder="Ex: (11) 5555-0123" value={phone} onChange={(val) => setPhone(formatPhone(val))} type="tel" />
            </div>
          </div>
        )}

        {activeTab === 'address' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2">
                <Field
                  label={`CEP ${isLoadingCep ? '(Buscando...)' : ''}`}
                  placeholder="Ex: 01001-000"
                  value={postalCode}
                  onChange={(val) => setPostalCode(formatCep(val))}
                />
              </div>
              <Field label="UF" placeholder="Ex: SP" value={state} onChange={(val) => setState(val.toUpperCase().slice(0, 2))} maxLength={2} />
            </div>
            <Field label="Logradouro" placeholder="Ex: Avenida Paulista" value={street} onChange={setStreet} />
            <div className="grid grid-cols-3 gap-4">
              <Field label="Número" placeholder="Ex: 1000" value={number} onChange={setNumber} />
              <div className="col-span-2">
                <Field label="Complemento" placeholder="Ex: Apto 12" value={complement} onChange={setComplement} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Bairro" placeholder="Ex: Bela Vista" value={neighborhood} onChange={setNeighborhood} />
              <Field label="Cidade" placeholder="Ex: São Paulo" value={city} onChange={setCity} />
            </div>
          </div>
        )}

        {activeTab === 'emergency' && (
          <div className="space-y-4">
            <Field label="Nome do Contato de Emergência" placeholder="Ex: Maria Guimarães (Esposa)" value={emergencyName} onChange={setEmergencyName} />
            <Field label="Telefone de Emergência" placeholder="Ex: (11) 98888-0000" value={emergencyPhone} onChange={(val) => setEmergencyPhone(formatPhone(val))} type="tel" />
          </div>
        )}

        {error && (
          <div role="alert" className="flex items-center gap-3 rounded-lg border alert-danger px-4 py-3 text-sm font-medium text-foreground">
            <AlertCircle className="h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" className="h-10" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            className="h-10"
            disabled={isSubmitting || isFormInvalid}
          >
            {isSubmitting ? 'Salvando...' : clientToEdit ? 'Salvar Alterações' : 'Confirmar Cadastro'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  required = false,
  maxLength,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  required?: boolean
  maxLength?: number
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-medium text-foreground">
        {label} {required && <span className="text-primary">*</span>}
      </span>
      <BaseInput
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        maxLength={maxLength}
        className="h-10 rounded-lg bg-background shadow-none"
      />
    </label>
  )
}

