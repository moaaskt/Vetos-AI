import { useEffect, useState, useMemo, type FormEvent } from 'react'
import { PawPrint, Plus, RefreshCw, Search, User, Cake, Tag, AlertCircle, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Modal } from '../components/Modal'
import { PageHeader } from '../components/PageHeader'
import { api, type Client, type Pet } from '../lib/api'
import { Button } from '../components/ui/button'
import { Skeleton } from '../components/ui/skeleton'
import { EmptyState } from '../components/EmptyState'
import { Input as BaseInput } from '../components/ui/input'

export function getSpeciesLabel(species?: string): string {
  switch (species?.toUpperCase()) {
    case 'DOG':
      return 'Cão'
    case 'CAT':
      return 'Gato'
    case 'OTHER':
      return 'Outro'
    default:
      return species || 'Não especificada'
  }
}

export function normalizeSpecies(species?: string): 'DOG' | 'CAT' | 'OTHER' {
  if (!species) return 'OTHER';
  const clean = species.trim().toLowerCase();
  
  if (
    ['cão', 'cao', 'canina', 'canino', 'dog', 'cachorro', 'cadela', 'cadelas', 'cachorros'].some(
      (term) => clean.includes(term),
    )
  ) {
    return 'DOG';
  }
  
  if (
    ['gato', 'gata', 'felino', 'felina', 'cat', 'gatos', 'gatas'].some((term) =>
      clean.includes(term),
    )
  ) {
    return 'CAT';
  }
  
  return 'OTHER';
}

export function Pets() {
  const [pets, setPets] = useState<Pet[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  async function loadData() {
    setIsLoading(true)

    try {
      const [petsResponse, clientsResponse] = await Promise.all([
        api.get<Pet[]>('/pets'),
        api.get<Client[]>('/clients'),
      ])
      setPets(petsResponse.data)
      setClients(clientsResponse.data)
      setError('')
    } catch {
      setError('Não foi possível carregar as fichas dos pacientes.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let isMounted = true

    Promise.all([api.get<Pet[]>('/pets'), api.get<Client[]>('/clients')])
      .then(([petsResponse, clientsResponse]) => {
        if (isMounted) {
          setPets(petsResponse.data)
          setClients(clientsResponse.data)
          setError('')
        }
      })
      .catch(() => {
        if (isMounted) {
          setError('Não foi possível carregar as fichas dos pacientes.')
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

  function ownerName(pet: Pet) {
    return pet.client?.name ?? clients.find((client) => client.id === pet.clientId)?.name ?? 'Sem Tutor Vinculado'
  }

  const filteredPets = useMemo(() => {
    if (!searchQuery) return pets
    const query = searchQuery.toLowerCase()
    return pets.filter(p => 
      p.name.toLowerCase().includes(query) || 
      p.species.toLowerCase().includes(query) ||
      p.breed?.toLowerCase().includes(query) ||
      ownerName(p).toLowerCase().includes(query)
    )
  }, [pets, clients, searchQuery])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pacientes"
        description="Pesquise, visualize e cadastre pacientes da clínica. Cada animal fica vinculado à ficha do tutor responsável."
        action={
          <Button onClick={() => setIsModalOpen(true)} className="h-10 gap-2">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Cadastrar paciente
          </Button>
        }
      />

      {error && (
        <div role="alert" className="flex items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-foreground">
          <AlertCircle className="h-5 w-5 shrink-0 text-destructive" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <BaseInput
            type="search"
            placeholder="Pesquisar por paciente, espécie, raça ou tutor..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-10 bg-card pl-10" aria-label="Pesquisar pacientes"
          />
        </div>
        <div className="flex shrink-0 items-center gap-2 self-end text-sm text-muted-foreground sm:self-auto">
          <span>Exibindo</span>
          <span className="font-semibold text-foreground tabular-nums">{filteredPets.length}</span>
          <span>de <span className="tabular-nums">{pets.length}</span> pacientes</span>
          <Button onClick={loadData} variant="ghost" size="icon" title="Atualizar dados" className="ml-1 h-9 w-9 text-muted-foreground hover:text-foreground" aria-label="Atualizar dados">
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {(isLoading || filteredPets.length > 0) && (
      <section aria-label="Lista de pacientes" className="overflow-hidden rounded-lg border border-border bg-card">
        <ul className="divide-y divide-border">
          {filteredPets.map((pet) => (
            <li key={pet.id}>
              <Link
                to={`/pets/${pet.id}`}
                className="group flex items-center gap-4 px-4 py-4 transition-[transform,background-color,color,border-color,opacity] duration-150 ease-out-strong hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/60 active:scale-[0.99] sm:px-5"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <PawPrint className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="truncate font-heading text-base font-semibold tracking-tight text-foreground transition-[color] duration-150 ease-out-strong group-hover:text-primary">
                      {pet.name}
                    </span>
                    <span className="inline-flex shrink-0 items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                      {getSpeciesLabel(pet.species)}
                    </span>
                  </span>
                  <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{ownerName(pet)}</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {pet.breed || 'Raça não especificada'}
                    </span>
                    <span className="flex items-center gap-1.5 tabular-nums">
                      <Cake className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {pet.age !== null && pet.age !== undefined ? `${pet.age} ${pet.age === 1 ? 'ano' : 'anos'}` : 'Idade desconhecida'}
                    </span>
                  </span>
                </span>
                <span className="hidden shrink-0 items-center gap-1 text-sm font-medium text-primary sm:flex">
                  Prontuário
                  <ChevronRight className="h-4 w-4 transition-transform duration-150 ease-out-strong group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground sm:hidden" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
        {isLoading && (
          <div className="divide-y divide-border" aria-hidden="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4">
                <Skeleton className="h-11 w-11 shrink-0 rounded-lg bg-muted" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-40 rounded bg-muted" />
                  <Skeleton className="h-4 w-64 max-w-full rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      )}

      {!isLoading && filteredPets.length === 0 && (
        <div className="rounded-lg border border-dashed border-border bg-card py-6">
          <EmptyState
            icon={PawPrint}
            title={searchQuery ? "Nenhum paciente encontrado na busca" : "Nenhum paciente cadastrado"}
            description={searchQuery ? "Tente ajustar os termos da pesquisa ou limpe o filtro." : "Cadastre o primeiro animal para iniciar o registro de prontuários clínicos e agendamentos."}
            actionLabel={searchQuery ? "Limpar Filtro" : "Cadastrar Paciente"}
            onAction={() => searchQuery ? setSearchQuery('') : setIsModalOpen(true)}
          />
        </div>
      )}

      {isModalOpen && (
        <PetModal
          clients={clients}
          onClose={() => setIsModalOpen(false)}
          onCreated={() => {
            setIsModalOpen(false)
            loadData()
          }}
        />
      )}
    </div>
  )
}

function PetModal({
  clients,
  onClose,
  onCreated,
}: {
  clients: Client[]
  onClose: () => void
  onCreated: () => void
}) {
  const [name, setName] = useState('')
  const [species, setSpecies] = useState('DOG')
  const [breed, setBreed] = useState('')
  const [age, setAge] = useState('')
  const [clientId, setClientId] = useState(clients[0]?.id ?? '')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      await api.post('/pets', {
        name,
        species,
        breed: breed || undefined,
        age: age ? Number(age) : undefined,
        clientId,
      })
      onCreated()
    } catch {
      setError('Não foi possível cadastrar o paciente. Verifique os dados informados.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal title="Cadastrar Novo Paciente" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        <Input label="Nome do Paciente" placeholder="Ex: Thor, Mel" value={name} onChange={setName} required />
        <label className="block space-y-2">
          <span className="block text-sm font-medium text-foreground">
            Espécie <span className="text-primary">*</span>
          </span>
          <select
            className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground transition-[border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
            value={species}
            onChange={(event) => setSpecies(event.target.value)}
            required
          >
            <option value="DOG" className="bg-card text-foreground">Cão</option>
            <option value="CAT" className="bg-card text-foreground">Gato</option>
            <option value="OTHER" className="bg-card text-foreground">Outro</option>
          </select>
        </label>
        <Input label="Raça ou Pelagem (Opcional)" placeholder="Ex: Poodle, SRD" value={breed} onChange={setBreed} />
        <Input label="Idade em Anos (Opcional)" placeholder="Ex: 4" value={age} onChange={setAge} type="number" min="0" />
        
        <label className="block space-y-2">
          <span className="block text-sm font-medium text-foreground">Tutor Responsável</span>
          <select
            className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground transition-[border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
            value={clientId}
            onChange={(event) => setClientId(event.target.value)}
            required
          >
            {clients.map((client) => (
              <option key={client.id} value={client.id} className="bg-card text-foreground">
                {client.name} ({client.email || 'Sem e-mail'})
              </option>
            ))}
          </select>
        </label>

        {clients.length === 0 && (
          <div className="flex items-center gap-3 rounded-lg border border-amber-600/30 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-800 dark:text-amber-300">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>Cadastre ao menos um tutor responsável antes de incluir prontuários de pacientes.</span>
          </div>
        )}

        {error && (
          <div role="alert" className="flex items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-foreground">
            <AlertCircle className="h-5 w-5 shrink-0 text-destructive" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            className="h-9"
            disabled={isSubmitting || clients.length === 0}
          >
            {isSubmitting ? 'Salvando ficha...' : 'Confirmar Cadastro'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function Input({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  required = false,
  min,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  required?: boolean
  min?: string
}) {
  return (
    <label className="block space-y-2">
      <span className="block text-sm font-medium text-foreground">
        {label} {required && <span className="text-primary">*</span>}
      </span>
      <BaseInput
        type={type}
        min={min}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        className="h-10 bg-card"
      />
    </label>
  )
}
