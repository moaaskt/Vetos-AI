import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Mail,
  MessageSquare,
  Check,
  XCircle,
  RotateCcw,
  Loader2,
  Eye,
  Search,
  CheckCircle,
  ArrowLeft,
} from 'lucide-react'
import { notificationsApi } from '../../api/notifications'
import type { NotificationLog, GetLogsParams } from '../../api/notifications'
import { formatDateTimeWithPreferences, useDisplayPreferences } from '../../lib/datePreferences'

export function NotificationLogsPage() {
  const [logs, setLogs] = useState<NotificationLog[]>([])
  const [totalLogs, setTotalLogs] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoadingLogs, setIsLoadingLogs] = useState(false)
  const [logsFilters, setLogsFilters] = useState<GetLogsParams>({
    page: 1,
    limit: 10,
    status: '',
    channel: '',
    event: '',
    to: '',
  })
  const [retryingLogId, setRetryingLogId] = useState<string | null>(null)
  const [loadError, setLoadError] = useState('')
  const displayPreferences = useDisplayPreferences()
  const [selectedLogForPreview, setSelectedLogForPreview] = useState<NotificationLog | null>(null)

  // Global Alert
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const showAlert = (message: string, type: 'success' | 'error' = 'success') => {
    setAlert({ message, type })
    setTimeout(() => setAlert(null), 5000)
  }

  const loadLogs = async () => {
    setIsLoadingLogs(true)
    setLoadError('')
    try {
      const data = await notificationsApi.getLogs(logsFilters)
      setLogs(data.items)
      setTotalLogs(data.total)
      setTotalPages(data.totalPages)
    } catch (err) {
      console.error(err)
      setLoadError('Falha ao carregar o histórico de envios.')
    } finally {
      setIsLoadingLogs(false)
    }
  }

  useEffect(() => {
    loadLogs()
  }, [logsFilters.page, logsFilters.status, logsFilters.channel, logsFilters.event])

  const handleRetryLog = async (id: string) => {
    setRetryingLogId(id)
    try {
      await notificationsApi.retryNotification(id)
      showAlert('Envio enfileirado novamente com sucesso!')
      setTimeout(() => {
        loadLogs()
      }, 1000)
    } catch (err) {
      console.error(err)
      showAlert('Falha ao re-tentar o envio do log.', 'error')
    } finally {
      setRetryingLogId(null)
    }
  }

  const getEventLabel = (event: string) => {
    switch (event) {
      case 'APPOINTMENT_CREATED':
        return 'Agendamento Criado'
      case 'APPOINTMENT_REMINDER_24H':
        return 'Lembrete de Consulta (24h antes)'
      case 'APPOINTMENT_REMINDER_2H':
        return 'Lembrete de Consulta (2h antes)'
      case 'APPOINTMENT_FOLLOW_UP':
        return 'Acompanhamento Pós-Consulta'
      case 'VACCINE_EXPIRATION':
        return 'Vencimento de Vacina'
      case 'RETENTION':
        return 'Reengajamento de Clientes Inativos'
      case 'TEST_EMAIL':
        return 'Teste de E-mail'
      case 'TEST_WHATSAPP':
        return 'Teste de WhatsApp'
      default:
        return event
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Alert Header */}
      {alert && (
        <div
          role="status"
          className={`fixed right-4 top-4 z-50 flex max-w-sm items-center gap-3 rounded-lg border bg-card px-4 py-3 text-foreground animate-in fade-in slide-in-from-top-2 duration-150 ease-out-strong ${
            alert.type === 'success' ? 'border-primary/40' : 'border-destructive/40'
          }`}
        >
          {alert.type === 'success' ? <CheckCircle className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" /> : <XCircle className="h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />}
          <span className="text-sm font-semibold">{alert.message}</span>
        </div>
      )}

      {/* Header Area */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 md:flex-row md:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
            <Link to="/settings" className="hover:text-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 rounded-sm">Configurações</Link>
            <span>/</span>
            <Link to="/settings/messaging" className="hover:text-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 rounded-sm">Mensageria</Link>
            <span>/</span>
            <span className="text-foreground font-medium">Histórico</span>
          </div>
          <h1 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">Histórico de Envios (Logs)</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Monitore o status e veja o conteúdo de todas as mensagens enviadas aos tutores.
          </p>
        </div>
        <Link
          to="/settings/messaging"
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-3 text-xs font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50 shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar ao Hub
        </Link>
      </div>

      {/* Filters bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-4">
        <div className="flex-1 min-w-[200px] relative">
          <input
            type="text"
            aria-label="Pesquisar por destinatário"
            placeholder="Pesquisar por destinatário..."
            value={logsFilters.to || ''}
            onChange={(e) => setLogsFilters({ ...logsFilters, to: e.target.value })}
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30 h-9 pl-9"
          />
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        </div>

        {/* Status filter */}
        <select
          aria-label="Filtrar por status"
          value={logsFilters.status || ''}
          onChange={(e) => setLogsFilters({ ...logsFilters, status: e.target.value, page: 1 })}
          className="h-9 cursor-pointer rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong focus:border-primary focus:ring-2 focus:ring-ring/30"
        >
          <option value="">Todos os status</option>
          <option value="SENT">Enviado</option>
          <option value="FAILED">Falhou</option>
          <option value="PENDING">Pendente</option>
        </select>

        {/* Channel filter */}
        <select
          aria-label="Filtrar por canal"
          value={logsFilters.channel || ''}
          onChange={(e) => setLogsFilters({ ...logsFilters, channel: e.target.value, page: 1 })}
          className="h-9 cursor-pointer rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong focus:border-primary focus:ring-2 focus:ring-ring/30"
        >
          <option value="">Todos os canais</option>
          <option value="EMAIL">E-mail</option>
          <option value="WHATSAPP">WhatsApp</option>
        </select>

        {/* Event filter */}
        <select
          aria-label="Filtrar por gatilho"
          value={logsFilters.event || ''}
          onChange={(e) => setLogsFilters({ ...logsFilters, event: e.target.value, page: 1 })}
          className="h-9 cursor-pointer rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong focus:border-primary focus:ring-2 focus:ring-ring/30"
        >
          <option value="">Todos os gatilhos</option>
          <option value="APPOINTMENT_CREATED">Agendamento Criado</option>
          <option value="APPOINTMENT_REMINDER_24H">Lembrete 24h</option>
          <option value="APPOINTMENT_REMINDER_2H">Lembrete 2h</option>
          <option value="APPOINTMENT_FOLLOW_UP">Acompanhamento</option>
          <option value="VACCINE_EXPIRATION">Vacinação</option>
          <option value="RETENTION">Reengajamento</option>
          <option value="TEST_EMAIL">Teste de E-mail</option>
          <option value="TEST_WHATSAPP">Teste de WhatsApp</option>
        </select>

        <button
          onClick={loadLogs}
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-3 text-xs font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
        >
          Filtrar
        </button>
      </div>

      {/* Table Area */}
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {isLoadingLogs ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-sm text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
            <span>Carregando histórico...</span>
          </div>
        ) : loadError ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 px-6 py-8 text-sm font-medium text-foreground">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={loadLogs}
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-input bg-card px-4 text-sm font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
            >
              Tentar novamente
            </button>
          </div>
        ) : logs.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm leading-relaxed text-muted-foreground">
            Nenhum registro de notificação encontrado com os filtros atuais.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                  <th scope="col" className="px-5 py-3 font-medium">Destinatário</th>
                  <th scope="col" className="px-5 py-3 font-medium">Canal / Gatilho</th>
                  <th scope="col" className="px-5 py-3 font-medium">Status</th>
                  <th scope="col" className="px-5 py-3 font-medium">Data de Envio</th>
                  <th scope="col" className="px-5 py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((log) => (
                  <tr key={log.id} className="align-middle transition-colors duration-150 hover:bg-accent/40">
                    <td className="px-5 py-4">
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-foreground">{log.to}</span>
                        <span className="text-xs text-muted-foreground">
                          {log.client?.name || log.appointment?.client?.name || 'Cliente Geral'}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        {log.channel === 'EMAIL' ? (
                          <span className="inline-flex items-center gap-1 rounded-full badge-neutral px-2 py-0.5 text-xs font-medium">
                            <Mail className="h-3 w-3" aria-hidden="true" /> E-MAIL
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full badge-primary px-2 py-0.5 text-xs font-medium">
                            <MessageSquare className="h-3 w-3" aria-hidden="true" /> WHATSAPP
                          </span>
                        )}
                        <span className="max-w-[180px] truncate rounded-full badge-neutral px-2 py-0.5 text-xs">
                          {getEventLabel(log.event)}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      {log.status === 'SENT' ? (
                        <span className="inline-flex items-center gap-1 rounded-full badge-primary px-2 py-0.5 text-xs font-medium">
                          <Check className="h-3 w-3" aria-hidden="true" /> ENVIADO
                        </span>
                      ) : log.status === 'FAILED' ? (
                        <div className="flex flex-col items-start gap-1">
                          <span className="inline-flex items-center gap-1 rounded-full badge-danger px-2 py-0.5 text-xs font-medium">
                            <XCircle className="h-3 w-3" aria-hidden="true" /> FALHOU
                          </span>
                          {log.errorMessage && (
                            <span className="max-w-[180px] truncate text-xs text-destructive" title={log.errorMessage}>
                              {log.errorMessage}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full badge-warning px-2 py-0.5 text-xs font-medium">
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> PENDENTE
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-sm text-muted-foreground tabular-nums">
                      {formatDateTimeWithPreferences(log.createdAt, displayPreferences)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setSelectedLogForPreview(log)}
                          title="Visualizar mensagem"
                          aria-label="Visualizar mensagem"
                          className="grid h-8 w-8 place-items-center rounded-md border border-input bg-card text-muted-foreground hover:bg-accent hover:text-foreground transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </button>
                        {log.status === 'FAILED' && (
                          <button
                            onClick={() => handleRetryLog(log.id)}
                            disabled={retryingLogId === log.id}
                            title="Reenviar notificação"
                            aria-label="Reenviar notificação"
                            className="grid h-8 w-8 place-items-center rounded-md border border-input bg-card text-primary hover:border-primary/40 hover:bg-accent/40 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
                          >
                            {retryingLogId === log.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination controls */}
        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3.5">
            <span className="text-xs text-muted-foreground">
              Página <strong className="font-semibold text-foreground tabular-nums">{logsFilters.page}</strong> de <strong className="font-semibold text-foreground tabular-nums">{totalPages}</strong> (Total de <span className="tabular-nums">{totalLogs}</span> registros)
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setLogsFilters({ ...logsFilters, page: Number(logsFilters.page) - 1 })}
                disabled={Number(logsFilters.page) === 1}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-3 text-xs font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
              >
                Anterior
              </button>
              <button
                onClick={() => setLogsFilters({ ...logsFilters, page: Number(logsFilters.page) + 1 })}
                disabled={Number(logsFilters.page) === totalPages}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-3 text-xs font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
              >
                Próxima
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: LOG MESSAGE PREVIEW */}
      {selectedLogForPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setSelectedLogForPreview(null)} />
          <div className="z-10 mx-4 flex max-h-[calc(100vh-2rem)] w-full max-w-lg flex-col space-y-5 overflow-y-auto rounded-lg border border-border bg-card p-6 animate-in fade-in zoom-in-95 duration-150 ease-out-strong">
            <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <h3 className="font-heading text-lg font-semibold tracking-[-0.02em] text-foreground">Conteúdo da Notificação</h3>
                <span className="mt-0.5 block break-all font-mono text-xs text-muted-foreground">ID: {selectedLogForPreview.id}</span>
              </div>
              <button
                onClick={() => setSelectedLogForPreview(null)}
                className="rounded-md px-2 py-1 text-sm font-medium text-muted-foreground underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
              >
                Fechar
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-3 gap-2 border-b border-border pb-3">
                <span className="font-medium text-muted-foreground">Destinatário:</span>
                <span className="col-span-2 break-all font-mono font-semibold text-foreground">{selectedLogForPreview.to}</span>
              </div>
              {selectedLogForPreview.subject && (
                <div className="grid grid-cols-3 gap-2 border-b border-border pb-3">
                  <span className="font-medium text-muted-foreground">Assunto:</span>
                  <span className="col-span-2 font-medium text-foreground">{selectedLogForPreview.subject}</span>
                </div>
              )}
              <div className="grid grid-cols-3 gap-2 border-b border-border pb-3">
                <span className="font-medium text-muted-foreground">Gatilho / Evento:</span>
                <span className="col-span-2 text-foreground font-medium">{getEventLabel(selectedLogForPreview.event)}</span>
              </div>
              <div className="space-y-1.5">
                <span className="block font-medium text-muted-foreground">Texto Enviado:</span>
                <div className="whitespace-pre-wrap rounded-lg border border-border bg-muted/40 p-4 text-sm leading-relaxed text-foreground">
                  {selectedLogForPreview.body}
                </div>
              </div>
              {selectedLogForPreview.errorMessage && (
                <div className="space-y-1 rounded-lg border alert-danger p-4">
                  <span className="block text-xs font-semibold">Mensagem de Erro do Servidor:</span>
                  <p className="break-words font-mono text-xs leading-relaxed">{selectedLogForPreview.errorMessage}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
