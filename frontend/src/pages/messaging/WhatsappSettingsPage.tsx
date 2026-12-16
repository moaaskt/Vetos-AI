import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Loader2,
  Lock,
  CheckCircle,
  XCircle,
  RefreshCw,
  ArrowLeft,
  Send,
  Edit2,
  Globe,
  KeyRound,
  ShieldCheck,
} from 'lucide-react'
import { notificationsApi } from '../../api/notifications'
import type { NotificationConfig } from '../../api/notifications'

export function WhatsappSettingsPage() {
  const [config, setConfig] = useState<NotificationConfig | null>(null)
  const [isLoadingConfig, setIsLoadingConfig] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [isSavingConfig, setIsSavingConfig] = useState(false)
  const [isEditing, setIsEditing] = useState(false)

  // Meta WhatsApp Cloud API Form
  const [metaPhoneNumberId, setMetaPhoneNumberId] = useState('')
  const [metaWabaId, setMetaWabaId] = useState('')
  const [metaAccessToken, setMetaAccessToken] = useState('')
  const [whatsappEnabled, setWhatsappEnabled] = useState(false)

  // Test & Operations States
  const [isTestingConnection, setIsTestingConnection] = useState(false)
  const [isSendingTest, setIsSendingTest] = useState(false)

  // Test Modal
  const [showTestModal, setShowTestModal] = useState(false)
  const [testDest, setTestDest] = useState('')

  // Global Alert
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const showAlert = (message: string, type: 'success' | 'error' = 'success') => {
    setAlert({ message, type })
    setTimeout(() => setAlert(null), 5000)
  }

  const loadConfig = async () => {
    setIsLoadingConfig(true)
    setLoadError('')
    try {
      const data = await notificationsApi.getConfig()
      setConfig(data)
      setMetaPhoneNumberId(data.metaPhoneNumberId || '')
      setMetaWabaId(data.metaWabaId || '')
      setMetaAccessToken('') // Don't show Access Token
      setWhatsappEnabled(data.whatsappEnabled)
    } catch (err: any) {
      console.error(err)
      setLoadError('Falha ao carregar as configurações do WhatsApp.')
    } finally {
      setIsLoadingConfig(false)
    }
  }

  const handleTestConnection = async () => {
    setIsTestingConnection(true)
    try {
      const result = await notificationsApi.testWhatsappConnection()
      if (result.success) {
        showAlert(result.message || 'Conexão com a Meta Cloud API verificada com sucesso!')
      } else {
        showAlert(result.message || 'Falha ao verificar credenciais com a Graph API da Meta.', 'error')
      }
    } catch (err: any) {
      console.error(err)
      showAlert(err.response?.data?.message || 'Falha na conexão com a Meta Cloud API.', 'error')
    } finally {
      setIsTestingConnection(false)
    }
  }

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSavingConfig(true)
    try {
      const sanitizedPhoneId = metaPhoneNumberId.trim()
      const sanitizedWabaId = metaWabaId.trim()

      const payload: any = {
        whatsappEnabled,
        whatsappProvider: 'META_CLOUD_API',
        metaPhoneNumberId: sanitizedPhoneId || undefined,
        metaWabaId: sanitizedWabaId || undefined,
      }
      if (metaAccessToken.trim()) {
        payload.metaAccessToken = metaAccessToken.trim()
      }
      const data = await notificationsApi.updateConfig(payload)
      setConfig(data)
      setMetaPhoneNumberId(data.metaPhoneNumberId || '')
      setMetaWabaId(data.metaWabaId || '')
      setMetaAccessToken('')
      setIsEditing(false)
      showAlert('Configurações da Meta WhatsApp Cloud API salvas!')
    } catch (err: any) {
      console.error(err)
      showAlert(err.response?.data?.message || 'Erro ao salvar credenciais.', 'error')
    } finally {
      setIsSavingConfig(false)
    }
  }

  const handleSendTestWhatsapp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!testDest) return
    setIsSendingTest(true)
    try {
      const result = await notificationsApi.sendTestWhatsapp(testDest)
      if (result.success) {
        showAlert(`Mensagem enviada com sucesso para ${testDest}!`)
        setShowTestModal(false)
        setTestDest('')
      } else {
        showAlert(result.message || 'Falha ao enviar WhatsApp de teste.', 'error')
      }
    } catch (err: any) {
      console.error(err)
      showAlert(err.response?.data?.message || 'Falha ao enviar WhatsApp de teste.', 'error')
    } finally {
      setIsSendingTest(false)
    }
  }

  useEffect(() => {
    loadConfig()
  }, [])

  const hasClinicCustomCredentials = !!(config?.metaPhoneNumberId && config?.hasMetaAccessToken)
  const isChannelEnabled = !!config?.whatsappEnabled

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Alerta Global */}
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
            <span className="text-foreground font-medium">WhatsApp</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">
              Meta WhatsApp Cloud API (Oficial)
            </h1>
            {isChannelEnabled ? (
              <span className="inline-flex items-center gap-1.5 rounded-full badge-primary px-2.5 py-0.5 text-xs font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                Ativo
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full badge-warning px-2.5 py-0.5 text-xs font-medium">
                Modo Simulação (Mock)
              </span>
            )}
          </div>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Conexão direta com a Graph API v20.0 da Meta sem risco de banimentos.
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

      {isLoadingConfig ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border bg-card px-6 py-12 text-sm text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
          <span>Carregando configurações da Meta Cloud API...</span>
        </div>
      ) : loadError ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border alert-danger px-4 py-3 text-sm font-medium text-foreground">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={loadConfig}
            className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-input bg-card px-4 text-sm font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Informação sobre Fallback Centralizado */}
          <div className="space-y-3 rounded-lg border border-border bg-card p-5 sm:p-6">
            <div className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
              <ShieldCheck className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <span>Hierarquia de Credenciais e Multi-Tenant</span>
            </div>
            <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
              O VetOS AI opera com <strong>fallback inteligente</strong>: se a sua clínica preencher suas credenciais próprias abaixo (Phone Number ID e Token permanente), todas as mensagens serão enviadas sob o seu número da Meta. Se este formulário for mantido vazio, o sistema utilizará automaticamente as credenciais centrais do provedor VetOS AI.
            </p>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium text-foreground">Provedor ativo no momento:</span>
              {hasClinicCustomCredentials ? (
                <span className="rounded-full badge-primary px-2.5 py-0.5 text-xs font-medium">
                  Número Exclusivo da Clínica
                </span>
              ) : (
                <span className="rounded-full badge-neutral px-2.5 py-0.5 text-xs font-medium">
                  Credencial Central do Sistema (VetOS AI)
                </span>
              )}
            </div>
          </div>

          {/* Configuração de Credenciais */}
          <div className="space-y-5 rounded-lg border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg icon-primary">
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-base font-semibold tracking-tight text-foreground">
                    Credenciais Meta WhatsApp Cloud API
                  </h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                    Preencha caso sua clínica possua conta Business própria no Meta for Developers.
                  </p>
                </div>
              </div>

              {!isEditing && (
                <button
                  onClick={() => setIsEditing(true)}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-4 text-sm font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
                >
                  <Edit2 className="h-4 w-4" aria-hidden="true" />
                  Editar Credenciais
                </button>
              )}
            </div>

            {isEditing ? (
              <form onSubmit={handleSaveConfig} className="max-w-2xl space-y-5 animate-in fade-in slide-in-from-top-2 duration-150 ease-out-strong">
                <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-muted/40 px-4 py-3">
                  <span className="text-sm font-medium text-foreground">Habilitar canal real de WhatsApp</span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={whatsappEnabled}
                      onChange={(e) => setWhatsappEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-6 bg-muted peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring/50 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-transform after:duration-150 after:ease-out-strong peer-checked:bg-primary"></div>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="meta-phone-number-id" className="text-sm font-medium text-foreground">Phone Number ID (Meta)</label>
                    <input
                      id="meta-phone-number-id"
                      type="text"
                      value={metaPhoneNumberId}
                      onChange={(e) => setMetaPhoneNumberId(e.target.value)}
                      placeholder="ex: 109876543210987"
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30 font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="meta-waba-id" className="text-sm font-medium text-foreground">WhatsApp Business Account ID (WABA ID)</label>
                    <input
                      id="meta-waba-id"
                      type="text"
                      value={metaWabaId}
                      onChange={(e) => setMetaWabaId(e.target.value)}
                      placeholder="ex: 987654321098765"
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30 font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="meta-access-token" className="text-sm font-medium text-foreground flex items-center gap-1.5">
                    Access Token de Usuário do Sistema (System User Token)
                    {config?.hasMetaAccessToken && (
                      <span className="rounded-full badge-primary px-2 py-0.5 text-xs font-medium">Salvo com Criptografia</span>
                    )}
                  </label>
                  <div className="relative">
                    <input
                      id="meta-access-token"
                      type="password"
                      value={metaAccessToken}
                      onChange={(e) => setMetaAccessToken(e.target.value)}
                      placeholder={config?.hasMetaAccessToken ? "•••••••••••• (Inalterado)" : "EAAG... (Token permanente gerado no Meta Business)"}
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30 pl-9 font-mono"
                    />
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  </div>
                  <span className="block text-xs leading-relaxed text-muted-foreground">
                    Importante: Utilize um token permanente de <em>System User</em> com permissões <code>whatsapp_business_messaging</code>.
                  </span>
                </div>

                <div className="flex justify-end gap-2 border-t border-border pt-5">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-4 text-sm font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingConfig}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
                  >
                    {isSavingConfig && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    Salvar Configurações
                  </button>
                </div>
              </form>
            ) : (
              <dl className="grid divide-y divide-border rounded-lg border border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="space-y-1 p-4">
                  <dt className="text-xs font-medium text-muted-foreground">Phone Number ID:</dt>
                  <dd className="break-all font-mono text-sm font-semibold text-foreground">
                    {config?.metaPhoneNumberId || <em className="font-normal text-muted-foreground">Padrão Central</em>}
                  </dd>
                </div>
                <div className="space-y-1 p-4">
                  <dt className="text-xs font-medium text-muted-foreground">WABA ID:</dt>
                  <dd className="break-all font-mono text-sm font-semibold text-foreground">
                    {config?.metaWabaId || <em className="font-normal text-muted-foreground">Padrão Central</em>}
                  </dd>
                </div>
                <div className="space-y-1 p-4">
                  <dt className="text-xs font-medium text-muted-foreground">Status do Canal:</dt>
                  <dd className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    {config?.whatsappEnabled ? (
                      <>
                        <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
                        Habilitado (Envio Real)
                      </>
                    ) : (
                      <>
                        <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                        Desabilitado (Simulação)
                      </>
                    )}
                  </dd>
                </div>
              </dl>
            )}
          </div>

          {/* Testes de Conectividade e Disparo */}
          <div className="space-y-5 rounded-lg border border-border bg-card p-5 sm:p-6">
            <h3 className="flex items-center gap-2 border-b border-border pb-4 text-base font-semibold tracking-tight text-foreground">
              <RefreshCw className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Diagnóstico e Teste de Mensagem
            </h3>
            <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
              Realize uma verificação de status na Graph API v20.0 da Meta ou envie uma mensagem direta de teste para o seu número de celular.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={handleTestConnection}
                disabled={isTestingConnection}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-4 text-sm font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
              >
                {isTestingConnection ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
                Testar Conexão com a Meta
              </button>

              <button
                onClick={() => setShowTestModal(true)}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Disparar WhatsApp de Teste
              </button>
            </div>
          </div>

          {/* Instruções para Webhook da Meta */}
          <div className="space-y-3 rounded-lg border border-border bg-card p-5 sm:p-6">
            <div className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
              <Globe className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <span>Configuração do Webhook da Meta</span>
            </div>
            <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
              Para receber os status de entrega (<code>sent</code>, <code>delivered</code>, <code>read</code>, <code>failed</code>) em tempo real, cadastre o webhook público do VetOS AI no painel da Meta for Developers:
            </p>
            <div className="select-all break-all rounded-lg border border-border bg-muted/40 p-4 font-mono text-xs leading-relaxed text-foreground">
              {window.location.origin}/api/webhooks/meta-whatsapp
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Token de verificação exigido pela Meta: configurado via <code>META_WEBHOOK_VERIFY_TOKEN</code> nas variáveis de ambiente.
            </p>
          </div>
        </div>
      )}

      {/* Modal de Disparo de Teste */}
      {showTestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setShowTestModal(false)} />
          <div className="z-10 mx-4 w-full max-w-md space-y-5 rounded-lg border border-border bg-card p-6 animate-in fade-in zoom-in-95 duration-150 ease-out-strong">
            <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
              <h3 className="flex items-center gap-2 font-heading text-lg font-semibold tracking-[-0.02em] text-foreground">
                <Send className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                Enviar WhatsApp de Teste
              </h3>
              <button
                onClick={() => setShowTestModal(false)}
                className="rounded-md px-2 py-1 text-sm font-medium text-muted-foreground underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
              >
                Fechar
              </button>
            </div>

            <form onSubmit={handleSendTestWhatsapp} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="test-whatsapp-dest" className="text-sm font-medium text-foreground">Número de WhatsApp (com DDD)</label>
                <input
                  id="test-whatsapp-dest"
                  type="text"
                  value={testDest}
                  onChange={(e) => setTestDest(e.target.value)}
                  placeholder="ex: (11) 99999-9999"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30 font-mono"
                  required
                />
                <span className="block text-xs leading-relaxed text-muted-foreground">
                  A mensagem será disparada via Meta Cloud API e gravada no Histórico de Envios.
                </span>
              </div>

              <div className="flex justify-end gap-2 border-t border-border pt-5">
                <button
                  type="button"
                  onClick={() => setShowTestModal(false)}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-4 text-sm font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSendingTest}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
                >
                  {isSendingTest && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Enviar Agora
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
