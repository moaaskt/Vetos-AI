import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Mail,
  Loader2,
  Lock,
  CheckCircle,
  XCircle,
  ArrowLeft,
} from 'lucide-react'
import { notificationsApi } from '../../api/notifications'
import type { NotificationConfig } from '../../api/notifications'

export function SmtpSettingsPage() {
  const [config, setConfig] = useState<NotificationConfig | null>(null)
  const [isLoadingConfig, setIsLoadingConfig] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [isSavingConfig, setIsSavingConfig] = useState(false)
  const [isTestingSmtp, setIsTestingSmtp] = useState(false)
  const [isSendingTestEmail, setIsSendingTestEmail] = useState(false)
  const [testEmailDest, setTestEmailDest] = useState('')
  const [showTestEmailModal, setShowTestEmailModal] = useState(false)

  // SMTP Form States
  const [smtpHost, setSmtpHost] = useState('')
  const [smtpPort, setSmtpPort] = useState(587)
  const [smtpUser, setSmtpUser] = useState('')
  const [smtpPassword, setSmtpPassword] = useState('')
  const [smtpFromName, setSmtpFromName] = useState('')
  const [smtpFromEmail, setSmtpFromEmail] = useState('')
  const [emailEnabled, setEmailEnabled] = useState(false)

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
      setSmtpHost(data.smtpHost || '')
      setSmtpPort(data.smtpPort || 587)
      setSmtpUser(data.smtpUser || '')
      setSmtpPassword('') // Don't show password
      setSmtpFromName(data.smtpFromName || '')
      setSmtpFromEmail(data.smtpFromEmail || '')
      setEmailEnabled(data.emailEnabled)
    } catch (err: any) {
      console.error(err)
      setLoadError(err.response?.data?.message || 'Falha ao carregar as configurações de notificação.')
    } finally {
      setIsLoadingConfig(false)
    }
  }

  useEffect(() => {
    loadConfig()
  }, [])

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSavingConfig(true)
    try {
      const payload: any = {
        emailEnabled,
        smtpHost,
        smtpPort,
        smtpUser,
        smtpFromName,
        smtpFromEmail,
      }
      if (smtpPassword) {
        payload.smtpPassword = smtpPassword
      }
      const data = await notificationsApi.updateConfig(payload)
      setConfig(data)
      setSmtpPassword('') // Clear input
      showAlert('Configurações salvas com sucesso!')
    } catch (err: any) {
      console.error(err)
      showAlert(err.response?.data?.message || 'Erro ao salvar configurações.', 'error')
    } finally {
      setIsSavingConfig(false)
    }
  }

  const handleTestConnection = async () => {
    setIsTestingSmtp(true)
    try {
      const result = await notificationsApi.testSmtpConnection()
      if (result.success) {
        showAlert('Conexão SMTP estabelecida e verificada com sucesso!')
      } else {
        showAlert(result.message || 'Falha ao testar conexão SMTP.', 'error')
      }
    } catch (err: any) {
      console.error(err)
      showAlert(err.response?.data?.message || 'Falha na conexão SMTP.', 'error')
    } finally {
      setIsTestingSmtp(false)
    }
  }

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!testEmailDest) return
    setIsSendingTestEmail(true)
    try {
      const result = await notificationsApi.sendTestEmail(testEmailDest)
      if (result.success) {
        showAlert(`E-mail de teste enviado com sucesso para ${testEmailDest}!`)
        setShowTestEmailModal(false)
        setTestEmailDest('')
      } else {
        showAlert(result.message || 'Falha ao enviar e-mail de teste.', 'error')
      }
    } catch (err: any) {
      console.error(err)
      showAlert(err.response?.data?.message || 'Falha ao enviar e-mail de teste.', 'error')
    } finally {
      setIsSendingTestEmail(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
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
            <span className="text-foreground font-medium">SMTP</span>
          </div>
          <h1 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">Servidor de E-mail (SMTP)</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Configuração de credenciais de e-mail SMTP da clínica.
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
          <span>Carregando configurações de mensageria...</span>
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
        <form onSubmit={handleSaveConfig} className="space-y-6">
          <div className="space-y-6 rounded-lg border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg icon-primary">
                  <Mail className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-foreground">Credenciais SMTP</h2>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">Insira as credenciais para disparar e-mails automáticos.</p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailEnabled}
                  onChange={(e) => setEmailEnabled(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-10 h-6 bg-muted peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring/50 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-transform after:duration-150 after:ease-out-strong peer-checked:bg-primary"></div>
                <span className="ml-2.5 text-sm font-medium text-foreground">Ativo</span>
              </label>
            </div>

            {/* Form fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 col-span-1 md:col-span-2">
                <label htmlFor="smtp-host" className="text-sm font-medium text-foreground">Servidor Host SMTP</label>
                <input
                  id="smtp-host"
                  type="text"
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  placeholder="ex: smtp.mailtrap.io ou smtp.gmail.com"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30"
                  required={emailEnabled}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="smtp-port" className="text-sm font-medium text-foreground">Porta SMTP</label>
                <input
                  id="smtp-port"
                  type="number"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(Number(e.target.value))}
                  placeholder="ex: 587 ou 465"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30"
                  required={emailEnabled}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="smtp-user" className="text-sm font-medium text-foreground">Usuário SMTP</label>
                <input
                  id="smtp-user"
                  type="text"
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                  placeholder="ex: seu-usuario@provedor.com"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30"
                  required={emailEnabled}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="smtp-password" className="text-sm font-medium text-foreground flex items-center gap-1.5">
                  Senha SMTP
                  {config?.hasSmtpPassword && (
                    <span className="rounded-full badge-primary px-2 py-0.5 text-xs font-medium">Salva</span>
                  )}
                </label>
                <div className="relative">
                  <input
                    id="smtp-password"
                    type="password"
                    value={smtpPassword}
                    onChange={(e) => setSmtpPassword(e.target.value)}
                    placeholder={config?.hasSmtpPassword ? "••••••••••••" : "Insira a senha do SMTP"}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30 pl-9"
                    required={emailEnabled && !config?.hasSmtpPassword}
                  />
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="smtp-from-email" className="text-sm font-medium text-foreground">E-mail do Remetente</label>
                <input
                  id="smtp-from-email"
                  type="email"
                  value={smtpFromEmail}
                  onChange={(e) => setSmtpFromEmail(e.target.value)}
                  placeholder="ex: notificacoes@suaclinica.com"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30"
                  required={emailEnabled}
                />
              </div>

              <div className="space-y-1.5 col-span-1 md:col-span-2">
                <label htmlFor="smtp-from-name" className="text-sm font-medium text-foreground">Nome Exibido no Remetente</label>
                <input
                  id="smtp-from-name"
                  type="text"
                  value={smtpFromName}
                  onChange={(e) => setSmtpFromName(e.target.value)}
                  placeholder="ex: Clínica VetOS"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30"
                />
              </div>
            </div>

            <div className="flex gap-3 rounded-lg border border-border bg-muted/40 p-4 text-sm leading-relaxed text-muted-foreground">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>
                As informações confidenciais como a sua <strong>Senha SMTP</strong> são criptografadas localmente com chaves criptográficas específicas por tenant e ambiente antes de serem armazenadas de forma segura.
              </span>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={isTestingSmtp || !config?.id}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-4 text-sm font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
                >
                  {isTestingSmtp ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                  Testar Conexão SMTP
                </button>
                <button
                  type="button"
                  onClick={() => setShowTestEmailModal(true)}
                  disabled={isSendingTestEmail || !config?.id}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-4 text-sm font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
                >
                  Enviar E-mail de Teste
                </button>
              </div>

              <button
                type="submit"
                disabled={isSavingConfig}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
              >
                {isSavingConfig ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Salvar Configurações
              </button>
            </div>
          </div>
        </form>
      )}

      {/* MODAL: TEST EMAIL */}
      {showTestEmailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setShowTestEmailModal(false)} />
          <form onSubmit={handleSendTestEmail} className="z-10 mx-4 w-full max-w-md rounded-lg border border-border bg-card p-6 animate-in fade-in zoom-in-95 duration-150 ease-out-strong">
            <h3 className="font-heading text-lg font-semibold tracking-[-0.02em] text-foreground">Enviar E-mail de Teste</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Certifique-se de salvar as configurações SMTP antes de enviar o teste. Insira o endereço de destino.
            </p>
            <div className="mt-4 space-y-1.5">
              <label htmlFor="test-email-dest" className="text-sm font-medium text-foreground">E-mail de Destino</label>
              <input
                id="test-email-dest"
                type="email"
                value={testEmailDest}
                onChange={(e) => setTestEmailDest(e.target.value)}
                placeholder="ex: seu-email@gmail.com"
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30"
                required
              />
            </div>
            <div className="mt-6 flex justify-end gap-2 border-t border-border pt-5">
              <button
                type="button"
                onClick={() => setShowTestEmailModal(false)}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-4 text-sm font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSendingTestEmail}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
              >
                {isSendingTestEmail ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Enviar E-mail
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
