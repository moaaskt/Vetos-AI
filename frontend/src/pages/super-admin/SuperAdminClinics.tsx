import { useEffect, useState, useMemo } from 'react'
import { api } from '../../lib/api'
import { useAuth } from '../../context/AuthContext'
import { LogIn, Building2, Search, RefreshCw, Calendar, ShieldCheck, AlertCircle, ArrowUpRight } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/card'
import { Button } from '../../components/ui/button'
import { Skeleton } from '../../components/ui/skeleton'
import { EmptyState } from '../../components/EmptyState'
import { PageHeader } from '../../components/PageHeader'
import { Input as BaseInput } from '../../components/ui/input'

type Clinic = {
  id: string
  name: string
  createdAt: string
}

export function SuperAdminClinics() {
  const [clinics, setClinics] = useState<Clinic[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const { impersonate } = useAuth()

  async function loadClinics() {
    setIsLoading(true)
    try {
      const response = await api.get<Clinic[]>('/clinics')
      setClinics(response.data)
      setError('')
    } catch {
      setError('Não foi possível carregar a lista de clínicas. Verifique a conexão com o servidor.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let isMounted = true
    api.get<Clinic[]>('/clinics')
      .then((response) => {
        if (isMounted) {
          setClinics(response.data)
          setError('')
        }
      })
      .catch(() => {
        if (isMounted) {
          setError('Não foi possível carregar a lista de clínicas. Verifique a conexão com o servidor.')
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false)
        }
      })
    return () => { isMounted = false }
  }, [])

  const handleImpersonate = async (clinicId: string) => {
    try {
      await impersonate(clinicId)
    } catch (e) {
      alert('Falha ao iniciar a sessão de acesso à clínica. Verifique os logs de rede ou credenciais.')
      console.error(e)
    }
  }

  const filteredClinics = useMemo(() => {
    if (!searchQuery) return clinics
    const query = searchQuery.toLowerCase()
    return clinics.filter(c => 
      c.name.toLowerCase().includes(query) || 
      c.id.toLowerCase().includes(query)
    )
  }, [clinics, searchQuery])

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Ambientes Hospitalares Cadastrados"
        badge="Supervisão Multi-Tenant"
        description="Supervisione as contas das clínicas parceiras, revise as datas de implantação e acesse os ambientes de forma segura para auditoria e suporte técnico."
        action={
          <div className="flex items-center gap-3">
            <Button onClick={loadClinics} variant="outline" className="h-10 gap-2">
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Sincronizar Clínicas
            </Button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-foreground">
          <AlertCircle className="h-5 w-5 shrink-0 text-destructive" />
          <span>{error}</span>
        </div>
      )}

      {/* Busca e contagem */}
      <div className="flex flex-col items-center justify-between gap-4 rounded-lg border border-border bg-card p-4 sm:flex-row">
        <div className="relative w-full sm:w-[420px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <BaseInput
            type="search"
            placeholder="Filtrar por nome da clínica ou identificador UUID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-10 border-input bg-background pl-10"
          />
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium self-end sm:self-auto shrink-0">
          <span>Exibindo</span>
          <span className="rounded-md bg-secondary px-2 py-0.5 font-semibold text-foreground tabular-nums">{filteredClinics.length}</span>
          <span className="tabular-nums">de {clinics.length} clínicas parceiras</span>
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-border px-5 py-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
              <Building2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Banco de Dados de Unidades
            </CardTitle>
            <CardDescription className="text-xs">Sessões de suporte e acesso de auditoria monitoradas ativamente</CardDescription>
          </div>
          <span className="hidden shrink-0 items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary sm:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Cofre Super Admin
          </span>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-border text-xs font-medium text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Unidade Hospitalar / Clínica</th>
                  <th scope="col" className="px-5 py-3 font-medium">UUID do Tenant</th>
                  <th scope="col" className="px-5 py-3 font-medium">Data de Adesão</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Ações de Suporte</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredClinics.map((clinic) => (
                  <tr key={clinic.id} className="group transition-colors duration-150 hover:bg-accent/40">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary" aria-hidden="true">
                        {clinic.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-semibold text-foreground transition-colors duration-150 group-hover:text-primary">{clinic.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-md bg-secondary px-2 py-1 font-mono text-xs text-muted-foreground">
                        {clinic.id}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <span>
                          {new Date(clinic.createdAt).toLocaleDateString([], { dateStyle: 'medium' })}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button 
                        variant="outline"
                        size="sm"
                        onClick={() => handleImpersonate(clinic.id)}
                        className="gap-2 hover:border-primary/40 hover:bg-accent/40 hover:text-primary group/btn"
                      >
                        <LogIn className="h-3.5 w-3.5 text-primary transition-transform duration-150 ease-out-strong group-hover/btn:translate-x-0.5" aria-hidden="true" />
                        <span>Acessar Ambiente</span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!isLoading && filteredClinics.length === 0 && (
            <div className="py-12">
              <EmptyState
                icon={Building2}
                title={searchQuery ? "Nenhuma clínica encontrada na busca" : "Nenhuma clínica cadastrada na plataforma"}
                description={searchQuery ? "Tente refinar a busca do UUID ou limpe o campo de filtro." : "Não há clínicas ou hospitais veterinários cadastrados atualmente no banco de dados."}
                actionLabel={searchQuery ? "Limpar Filtro" : "Sincronizar Clínicas"}
                onAction={() => searchQuery ? setSearchQuery('') : loadClinics()}
              />
            </div>
          )}

          {isLoading && (
            <div className="p-6 space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-lg bg-muted" />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
