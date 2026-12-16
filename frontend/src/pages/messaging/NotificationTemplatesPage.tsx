import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Mail,
  MessageSquare,
  Info,
  CheckCircle,
  XCircle,
  Loader2,
  ArrowLeft,
} from 'lucide-react'
import { notificationsApi } from '../../api/notifications'
import type { NotificationTemplate } from '../../api/notifications'

export function NotificationTemplatesPage() {
  const [templates, setTemplates] = useState<NotificationTemplate[]>([])
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [editingTemplate, setEditingTemplate] = useState<NotificationTemplate | null>(null)
  const [isSavingTemplate, setIsSavingTemplate] = useState(false)
  const [templateSubject, setTemplateSubject] = useState('')
  const [templateBody, setTemplateBody] = useState('')
  const [metaTemplateName, setMetaTemplateName] = useState('')
  const [metaTemplateLang, setMetaTemplateLang] = useState('pt_BR')
  const [templateActive, setTemplateActive] = useState(true)

  // Global Alert
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const showAlert = (message: string, type: 'success' | 'error' = 'success') => {
    setAlert({ message, type })
    setTimeout(() => setAlert(null), 5000)
  }

  const loadTemplates = async () => {
    setIsLoadingTemplates(true)
    setLoadError('')
    try {
      const data = await notificationsApi.getTemplates()
      setTemplates(data)
    } catch (err) {
      console.error(err)
      setLoadError('Falha ao carregar os templates de mensagem.')
    } finally {
      setIsLoadingTemplates(false)
    }
  }

  useEffect(() => {
    loadTemplates()
  }, [])

  const handleEditTemplate = (template: NotificationTemplate) => {
    setEditingTemplate(template)
    setTemplateSubject(template.subject || '')
    setTemplateBody(template.body)
    setMetaTemplateName(template.metaTemplateName || '')
    setMetaTemplateLang(template.metaTemplateLang || 'pt_BR')
    setTemplateActive(template.active)
  }

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingTemplate) return
    setIsSavingTemplate(true)
    try {
      await notificationsApi.updateTemplate({
        event: editingTemplate.event,
        channel: editingTemplate.channel,
        subject: editingTemplate.channel === 'EMAIL' ? templateSubject : undefined,
        body: templateBody,
        metaTemplateName: editingTemplate.channel === 'WHATSAPP' ? (metaTemplateName.trim() || undefined) : undefined,
        metaTemplateLang: editingTemplate.channel === 'WHATSAPP' ? (metaTemplateLang.trim() || 'pt_BR') : undefined,
        active: templateActive,
      })
      showAlert('Modelo de mensagem atualizado com sucesso!')
      setEditingTemplate(null)
      loadTemplates()
    } catch (err: any) {
      console.error(err)
      showAlert(err.response?.data?.message || 'Erro ao salvar modelo.', 'error')
    } finally {
      setIsSavingTemplate(false)
    }
  }

  const handleToggleTemplateActive = async (template: NotificationTemplate) => {
    try {
      await notificationsApi.updateTemplate({
        event: template.event,
        channel: template.channel,
        subject: template.subject || undefined,
        body: template.body,
        active: !template.active,
      })
      showAlert(`Modelo ${!template.active ? 'ativado' : 'desativado'} com sucesso!`)
      loadTemplates()
    } catch (err) {
      console.error(err)
      showAlert('Erro ao alterar status do modelo.', 'error')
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
      default:
        return event
    }
  }

  const getPlaceholdersForEvent = (event: string) => {
    const common = ['{{clientName}}', '{{petName}}']
    switch (event) {
      case 'APPOINTMENT_CREATED':
      case 'APPOINTMENT_REMINDER_24H':
      case 'APPOINTMENT_REMINDER_2H':
      case 'APPOINTMENT_FOLLOW_UP':
        return [...common, '{{appointmentDate}}']
      case 'VACCINE_EXPIRATION':
        return [...common, '{{vaccineName}}', '{{vaccineDate}}']
      case 'RETENTION':
        return [...common]
      default:
        return common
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
            <span className="text-foreground font-medium">Modelos</span>
          </div>
          <h1 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">Modelos de Notificação (Templates)</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Customize o assunto e o corpo das mensagens automáticas enviadas aos tutores.
          </p>
        </div>
        <Link
          to="/settings/messaging"
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-4 text-sm font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50 shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar ao Hub
        </Link>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {isLoadingTemplates ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-sm text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
            <span>Carregando modelos de notificação...</span>
          </div>
        ) : loadError ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 px-6 py-8 text-sm font-medium text-foreground">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={loadTemplates}
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-input bg-card px-4 text-sm font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
            >
              Tentar novamente
            </button>
          </div>
        ) : templates.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm leading-relaxed text-muted-foreground">
            Nenhum template encontrado para esta clínica.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                  <th scope="col" className="px-5 py-3 font-medium">Evento de Disparo</th>
                  <th scope="col" className="px-5 py-3 font-medium">Canal</th>
                  <th scope="col" className="px-5 py-3 font-medium">Assunto / Prévia</th>
                  <th scope="col" className="px-5 py-3 font-medium text-center">Status</th>
                  <th scope="col" className="px-5 py-3 font-medium text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {templates.map((template) => (
                  <tr key={template.id} className="align-middle transition-colors duration-150 hover:bg-accent/40">
                    <td className="px-5 py-4">
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-foreground">{getEventLabel(template.event)}</span>
                        <span className="text-xs text-muted-foreground font-mono mt-0.5">{template.event}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      {template.channel === 'EMAIL' ? (
                        <span className="inline-flex items-center gap-1 rounded-full badge-neutral px-2 py-0.5 text-xs font-medium">
                          <Mail className="h-3 w-3" aria-hidden="true" /> E-mail
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full badge-primary px-2 py-0.5 text-xs font-medium">
                          <MessageSquare className="h-3 w-3" aria-hidden="true" /> WhatsApp
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 max-w-xs md:max-w-md">
                      <div className="truncate flex flex-col pr-4">
                        {template.channel === 'EMAIL' && (
                          <span className="truncate text-sm font-medium text-foreground">Assunto: {template.subject || '(Sem assunto)'}</span>
                        )}
                        {template.channel === 'WHATSAPP' && template.metaTemplateName && (
                          <span className="mb-0.5 flex items-center gap-1 break-all font-mono text-xs font-medium text-primary">
                            Meta Template: {template.metaTemplateName} ({template.metaTemplateLang || 'pt_BR'})
                          </span>
                        )}
                        <span className="truncate text-sm text-muted-foreground">{template.body}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <div className="flex justify-center">
                        <button
                          onClick={() => handleToggleTemplateActive(template)}
                          aria-label={template.active ? 'Desativar modelo' : 'Ativar modelo'}
                          aria-pressed={template.active}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-[background-color,transform] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 active:scale-[0.97] ${
                            template.active ? 'bg-primary' : 'bg-muted'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white ring-0 transition-transform duration-150 ease-out-strong ${
                              template.active ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => handleEditTemplate(template)}
                        className="rounded-md px-2 py-1 text-sm font-semibold text-primary underline-offset-4 transition-[color,transform] duration-150 ease-out-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 active:scale-[0.97]"
                      >
                        Editar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* DRAWER / MODAL: EDIT TEMPLATE */}
      {editingTemplate && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setEditingTemplate(null)} />
          <div className="z-10 flex h-full w-full max-w-xl flex-col justify-between border-l border-border bg-card p-6 animate-in slide-in-from-right duration-150 ease-out-strong">
            <div className="space-y-6 overflow-y-auto pr-1 flex-1">
              <div>
                <h3 className="font-heading text-lg font-semibold tracking-[-0.02em] text-foreground">Editar Modelo de Mensagem</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  Customização de gatilhos e templates de notificação da clínica.
                </p>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 rounded-lg border border-border bg-muted/40 p-4 text-sm">
                  <div>
                    <span className="block text-xs font-medium text-muted-foreground">Gatilho</span>
                    <span className="font-semibold text-foreground">{getEventLabel(editingTemplate.event)}</span>
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-muted-foreground">Canal</span>
                    <span className="font-semibold text-foreground flex items-center gap-1 mt-0.5">
                      {editingTemplate.channel === 'EMAIL' ? <Mail className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> : <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />}
                      {editingTemplate.channel}
                    </span>
                  </div>
                </div>

                {editingTemplate.channel === 'EMAIL' && (
                  <div className="space-y-1.5">
                    <label htmlFor="template-subject" className="text-sm font-medium text-foreground">Assunto do E-mail</label>
                    <input
                      id="template-subject"
                      type="text"
                      value={templateSubject}
                      onChange={(e) => setTemplateSubject(e.target.value)}
                      placeholder="Insira o assunto"
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30"
                      required
                    />
                  </div>
                )}

                {editingTemplate.channel === 'WHATSAPP' && (
                  <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-muted/40 p-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label htmlFor="meta-template-name" className="text-sm font-medium text-foreground">Nome do Modelo na Meta (Template Name)</label>
                      <input
                        id="meta-template-name"
                        type="text"
                        value={metaTemplateName}
                        onChange={(e) => setMetaTemplateName(e.target.value)}
                        placeholder="ex: lembrete_consulta_24h"
                        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30 font-mono"
                      />
                      <span className="block text-xs leading-relaxed text-muted-foreground">
                        Nome exato aprovado no Gerenciador do WhatsApp Meta.
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="meta-template-lang" className="text-sm font-medium text-foreground">Código de Idioma Meta</label>
                      <input
                        id="meta-template-lang"
                        type="text"
                        value={metaTemplateLang}
                        onChange={(e) => setMetaTemplateLang(e.target.value)}
                        placeholder="pt_BR"
                        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30 font-mono"
                      />
                      <span className="block text-xs leading-relaxed text-muted-foreground">
                        Padrão: <code>pt_BR</code>.
                      </span>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="template-body" className="text-sm font-medium text-foreground">Conteúdo da Mensagem</label>
                  <textarea
                    id="template-body"
                    rows={8}
                    value={templateBody}
                    onChange={(e) => setTemplateBody(e.target.value)}
                    placeholder="Digite a mensagem..."
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30 leading-relaxed"
                    required
                  />
                </div>

                <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-4">
                  <div>
                    <span className="block text-sm font-medium text-foreground">Modelo Ativo</span>
                    <span className="text-xs leading-relaxed text-muted-foreground">Se desativado, notificações para este gatilho e canal não serão enviadas.</span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={templateActive}
                      onChange={(e) => setTemplateActive(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-6 bg-muted peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring/50 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-transform after:duration-150 after:ease-out-strong peer-checked:bg-primary"></div>
                  </label>
                </div>

                <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-4">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <Info className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    <span>Variáveis disponíveis para este modelo</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {getPlaceholdersForEvent(editingTemplate.event).map((placeholder) => (
                      <button
                        key={placeholder}
                        type="button"
                        onClick={() => setTemplateBody(templateBody + ' ' + placeholder)}
                        title="Clique para inserir no texto"
                        className="rounded-md border border-input bg-card px-2 py-1 font-mono text-xs font-medium text-primary hover:border-primary/40 hover:bg-accent/40 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
                      >
                        {placeholder}
                      </button>
                    ))}
                  </div>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                    Dica: Clique no botão da variável acima para inseri-la automaticamente no final do seu texto.
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-border pt-5">
              <button
                type="button"
                onClick={() => setEditingTemplate(null)}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-4 text-sm font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveTemplate}
                disabled={isSavingTemplate}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
              >
                {isSavingTemplate ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Salvar Modelo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
