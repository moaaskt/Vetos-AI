import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Building2, ImagePlus, Loader2, Save, Trash2 } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import { Button } from '../../components/ui/button'
import { Skeleton } from '../../components/ui/skeleton'
import { Toast, type ToastMessage } from '../../components/ui/toast'
import { useAuth } from '../../context/AuthContext'
import {
  DAY_KEYS,
  DAY_LABELS,
  defaultOpeningHours,
  extractApiErrorMessage,
  normalizeOpeningHours,
  serializeOpeningHours,
  settingsApi,
  validateImageFile,
  type ClinicProfile,
  type DayKey,
  type OpeningHours,
} from '../../api/settings'
import { cacheDisplayPreferences, type DateFormatPreference } from '../../lib/datePreferences'
import {
  ReadOnlyNotice,
  SettingsBackLink,
  SettingsField,
  SettingsSection,
  SettingsToggle,
} from './settings-shared'

type ProfileForm = {
  name: string
  email: string
  phone: string
  website: string
  address: string
  postalCode: string
  street: string
  number: string
  complement: string
  neighborhood: string
  city: string
  state: string
}

const EMPTY_FORM: ProfileForm = {
  name: '',
  email: '',
  phone: '',
  website: '',
  address: '',
  postalCode: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
}

function formFromProfile(profile: ClinicProfile): ProfileForm {
  return {
    name: profile.name ?? '',
    email: profile.email ?? '',
    phone: profile.phone ?? '',
    website: profile.website ?? '',
    address: profile.address ?? '',
    postalCode: profile.postalCode ?? '',
    street: profile.street ?? '',
    number: profile.number ?? '',
    complement: profile.complement ?? '',
    neighborhood: profile.neighborhood ?? '',
    city: profile.city ?? '',
    state: profile.state ?? '',
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function ClinicProfilePage() {
  const { user, updateClinic } = useAuth()
  // PATCH é só ADMIN; STAFF vê a página em somente leitura.
  const canEdit =
    user?.role === 'ADMIN' || (user?.role === 'SUPERADMIN' && user?.isImpersonating)

  const [form, setForm] = useState<ProfileForm>(EMPTY_FORM)
  const [openingHours, setOpeningHours] = useState<OpeningHours>(defaultOpeningHours)
  const [rawOpeningHours, setRawOpeningHours] = useState<unknown>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof ProfileForm, string>>>({})
  const [hoursError, setHoursError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const [hasLogo, setHasLogo] = useState(false)
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null)
  const [logoProgress, setLogoProgress] = useState<number | null>(null)
  const [isRemovingLogo, setIsRemovingLogo] = useState(false)
  const logoInputRef = useRef<HTMLInputElement>(null)
  // Endereço livre como veio do servidor: se o usuário não mexer nele,
  // ele não vai no PATCH e o backend recompõe `address` a partir dos
  // campos estruturados (senão o texto antigo congelaria o endereço).
  const loadedAddressRef = useRef<string | null>(null)

  function showToast(type: ToastMessage['type'], message: string) {
    setToast({ id: `${Date.now()}`, type, message })
  }

  function applyProfile(profile: ClinicProfile) {
    loadedAddressRef.current = profile.address ?? null
    setForm(formFromProfile(profile))
    setOpeningHours(normalizeOpeningHours(profile.openingHours))
    setRawOpeningHours(profile.openingHours ?? null)
    setHasLogo(Boolean(profile.hasLogo || profile.logoKey))
    if (profile.timezone || profile.dateFormat) {
      cacheDisplayPreferences({
        timezone: profile.timezone ?? undefined,
        dateFormat: (profile.dateFormat as DateFormatPreference) ?? undefined,
      })
    }
    // Sem flag explícita, tenta buscar: se não houver logo, o 404 é silencioso.
    const shouldFetchLogo =
      profile.hasLogo === true ||
      Boolean(profile.logoKey) ||
      (profile.hasLogo === undefined && profile.logoKey === undefined)
    if (shouldFetchLogo) {
      settingsApi
        .fetchLogoObjectUrl()
        .then((objectUrl) => {
          setLogoUrl(objectUrl)
          setHasLogo(true)
        })
        .catch(() => undefined)
    }
  }

  async function loadProfile() {
    setIsLoading(true)
    setLoadError('')
    try {
      applyProfile(await settingsApi.getProfile())
    } catch (error) {
      setLoadError(
        extractApiErrorMessage(error, 'Não foi possível carregar o perfil da clínica.'),
      )
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let isMounted = true
    async function loadInitialProfile() {
      try {
        const profile = await settingsApi.getProfile()
        if (isMounted) applyProfile(profile)
      } catch (error) {
        if (isMounted) {
          setLoadError(
            extractApiErrorMessage(error, 'Não foi possível carregar o perfil da clínica.'),
          )
        }
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }
    loadInitialProfile()
    return () => {
      isMounted = false
    }
  }, [])

  // Revoga as objectURLs da logo ao sair da página.
  const logoUrlsRef = useRef<{ logoUrl: string | null; logoPreviewUrl: string | null }>({
    logoUrl: null,
    logoPreviewUrl: null,
  })
  useEffect(() => {
    logoUrlsRef.current = { logoUrl, logoPreviewUrl }
  }, [logoUrl, logoPreviewUrl])
  useEffect(() => {
    return () => {
      const { logoUrl: url, logoPreviewUrl: preview } = logoUrlsRef.current
      if (url) URL.revokeObjectURL(url)
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [])

  function updateField(field: keyof ProfileForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  function updateDay(day: DayKey, patch: Partial<OpeningHours[DayKey]>) {
    setOpeningHours((current) => ({ ...current, [day]: { ...current[day], ...patch } }))
    setHoursError('')
  }

  function validate(): boolean {
    const errors: Partial<Record<keyof ProfileForm, string>> = {}
    if (!form.name.trim()) errors.name = 'Informe o nome da clínica.'
    if (form.email.trim() && !EMAIL_PATTERN.test(form.email.trim())) {
      errors.email = 'Informe um e-mail válido, ex.: contato@clinica.com.br.'
    }
    if (form.website.trim()) {
      try {
        new URL(form.website.trim().startsWith('http') ? form.website.trim() : `https://${form.website.trim()}`)
      } catch {
        errors.website = 'Informe um site válido, ex.: www.clinica.com.br.'
      }
    }
    if (form.postalCode.trim() && form.postalCode.replace(/\D/g, '').length !== 8) {
      errors.postalCode = 'O CEP precisa ter 8 dígitos.'
    }
    setFieldErrors(errors)

    const invalidDay = DAY_KEYS.find(
      (day) => openingHours[day].open && openingHours[day].opensAt >= openingHours[day].closesAt,
    )
    setHoursError(
      invalidDay
        ? `${DAY_LABELS[invalidDay]}: o horário de fechamento precisa ser depois do de abertura.`
        : '',
    )
    return Object.keys(errors).length === 0 && !invalidDay
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canEdit || !validate()) return
    setIsSaving(true)
    try {
      const optional = (value: string) => value.trim() || null
      const updated = await settingsApi.updateProfile({
        name: form.name.trim(),
        email: optional(form.email),
        phone: optional(form.phone),
        website: optional(form.website),
        ...(optional(form.address) !== loadedAddressRef.current
          ? { address: optional(form.address) }
          : {}),
        postalCode: optional(form.postalCode),
        street: optional(form.street),
        number: optional(form.number),
        complement: optional(form.complement),
        neighborhood: optional(form.neighborhood),
        city: optional(form.city),
        state: optional(form.state),
        openingHours: serializeOpeningHours(rawOpeningHours, openingHours),
      })
      if (updated && typeof updated === 'object' && 'name' in updated) {
        loadedAddressRef.current = updated.address ?? null
        setForm(formFromProfile(updated))
        setOpeningHours(normalizeOpeningHours(updated.openingHours ?? openingHours))
        setRawOpeningHours(updated.openingHours ?? rawOpeningHours)
      }
      updateClinic({ name: form.name.trim() })
      window.dispatchEvent(new Event('vetos:clinic-profile-changed'))
      showToast('success', 'Perfil da clínica salvo com sucesso.')
    } catch (error) {
      showToast(
        'error',
        extractApiErrorMessage(error, 'Não foi possível salvar o perfil da clínica.'),
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function handleLogoSelected(file: File | undefined) {
    if (!file || !canEdit) return
    const validationError = validateImageFile(file)
    if (validationError) {
      showToast('error', validationError)
      return
    }
    const previewUrl = URL.createObjectURL(file)
    setLogoPreviewUrl(previewUrl)
    setLogoProgress(0)
    try {
      await settingsApi.uploadLogo(file, { onProgress: setLogoProgress })
      setHasLogo(true)
      window.dispatchEvent(new Event('vetos:clinic-profile-changed'))
      showToast('success', 'Logo da clínica atualizada.')
    } catch (error) {
      URL.revokeObjectURL(previewUrl)
      setLogoPreviewUrl(null)
      showToast('error', extractApiErrorMessage(error, 'Não foi possível enviar a logo.'))
    } finally {
      setLogoProgress(null)
      if (logoInputRef.current) logoInputRef.current.value = ''
    }
  }

  async function handleRemoveLogo() {
    if (!canEdit) return
    if (!confirm('Remover a logo da clínica?')) return
    setIsRemovingLogo(true)
    try {
      await settingsApi.deleteLogo()
      if (logoUrl) URL.revokeObjectURL(logoUrl)
      if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl)
      setLogoUrl(null)
      setLogoPreviewUrl(null)
      setHasLogo(false)
      window.dispatchEvent(new Event('vetos:clinic-profile-changed'))
      showToast('success', 'Logo removida.')
    } catch (error) {
      showToast('error', extractApiErrorMessage(error, 'Não foi possível remover a logo.'))
    } finally {
      setIsRemovingLogo(false)
    }
  }

  const displayedLogo = logoPreviewUrl ?? logoUrl
  const isUploadingLogo = logoProgress !== null

  return (
    <div className="space-y-6">
      <SettingsBackLink />
      <PageHeader
        title="Perfil da Clínica"
        description="Informações gerais, contato, endereço, logo e horários de funcionamento exibidos para a equipe e os tutores."
      />

      {!canEdit && !isLoading && (
        <ReadOnlyNotice message="Seu papel (equipe) pode consultar o perfil, mas só administradores podem editar estas informações." />
      )}

      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-lg border alert-danger px-4 py-3 text-sm font-medium text-foreground"
        >
          <span className="min-w-0 flex-1">{loadError}</span>
          <Button type="button" variant="outline" size="sm" onClick={loadProfile}>
            Tentar novamente
          </Button>
        </div>
      ) : isLoading ? (
        <div className="space-y-4" aria-hidden="true">
          <Skeleton className="h-40 rounded-lg bg-muted" />
          <Skeleton className="h-64 rounded-lg bg-muted" />
          <Skeleton className="h-64 rounded-lg bg-muted" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          <SettingsSection
            title="Logo da clínica"
            description="Imagem JPEG, PNG ou WebP de até 5 MB. Aparece nos documentos e no portal do tutor."
          >
            <div className="flex flex-wrap items-center gap-4">
              {displayedLogo ? (
                <img
                  src={displayedLogo}
                  alt={`Logo de ${form.name || 'clínica'}`}
                  className="h-20 w-20 rounded-lg border border-border object-cover"
                />
              ) : (
                <span className="flex h-20 w-20 items-center justify-center rounded-lg icon-primary">
                  <Building2 className="h-9 w-9" aria-hidden="true" />
                </span>
              )}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 gap-2"
                    disabled={!canEdit || isUploadingLogo}
                    onClick={() => logoInputRef.current?.click()}
                  >
                    {isUploadingLogo ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    )}
                    {hasLogo ? 'Trocar logo' : 'Enviar logo'}
                  </Button>
                  {hasLogo && (
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-9 gap-2 text-destructive hover:text-destructive"
                      disabled={!canEdit || isRemovingLogo || isUploadingLogo}
                      onClick={handleRemoveLogo}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      {isRemovingLogo ? 'Removendo...' : 'Remover'}
                    </Button>
                  )}
                </div>
                {isUploadingLogo ? (
                  <div className="w-56 space-y-1" role="status" aria-live="polite">
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full solid-primary transition-[width] duration-150 ease-out-strong"
                        style={{ width: `${logoProgress}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Enviando logo... {logoProgress}%
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {hasLogo ? 'Logo atual da clínica.' : 'Nenhuma logo enviada ainda.'}
                  </p>
                )}
              </div>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                aria-label="Selecionar arquivo da logo"
                onChange={(event) => handleLogoSelected(event.target.files?.[0])}
              />
            </div>
          </SettingsSection>

          <SettingsSection title="Informações gerais e contato">
            <div className="grid gap-4 sm:grid-cols-2">
              <SettingsField
                label="Nome da clínica"
                value={form.name}
                onChange={(value) => updateField('name', value)}
                placeholder="Ex.: Clínica Veterinária Alfa"
                required
                disabled={!canEdit}
                error={fieldErrors.name}
                className="sm:col-span-2"
              />
              <SettingsField
                label="E-mail de contato"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={form.email}
                onChange={(value) => updateField('email', value)}
                placeholder="contato@clinica.com.br"
                disabled={!canEdit}
                error={fieldErrors.email}
              />
              <SettingsField
                label="Telefone / WhatsApp"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={(value) => updateField('phone', value)}
                placeholder="(11) 98888-0123"
                disabled={!canEdit}
              />
              <SettingsField
                label="Site"
                type="url"
                inputMode="url"
                value={form.website}
                onChange={(value) => updateField('website', value)}
                placeholder="www.clinica.com.br"
                disabled={!canEdit}
                error={fieldErrors.website}
                className="sm:col-span-2"
              />
            </div>
          </SettingsSection>

          <SettingsSection title="Endereço">
            <div className="grid gap-4 sm:grid-cols-2">
              <SettingsField
                label="CEP"
                inputMode="numeric"
                autoComplete="postal-code"
                value={form.postalCode}
                onChange={(value) => updateField('postalCode', value)}
                placeholder="01310-100"
                disabled={!canEdit}
                error={fieldErrors.postalCode}
              />
              <SettingsField
                label="Rua / Avenida"
                autoComplete="street-address"
                value={form.street}
                onChange={(value) => updateField('street', value)}
                placeholder="Av. Paulista"
                disabled={!canEdit}
              />
              <SettingsField
                label="Número"
                value={form.number}
                onChange={(value) => updateField('number', value)}
                placeholder="1000"
                disabled={!canEdit}
              />
              <SettingsField
                label="Complemento"
                value={form.complement}
                onChange={(value) => updateField('complement', value)}
                placeholder="Sala 12, bloco B..."
                disabled={!canEdit}
              />
              <SettingsField
                label="Bairro"
                value={form.neighborhood}
                onChange={(value) => updateField('neighborhood', value)}
                placeholder="Bela Vista"
                disabled={!canEdit}
              />
              <div className="grid grid-cols-[1fr_88px] gap-4">
                <SettingsField
                  label="Cidade"
                  autoComplete="address-level2"
                  value={form.city}
                  onChange={(value) => updateField('city', value)}
                  placeholder="São Paulo"
                  disabled={!canEdit}
                />
                <SettingsField
                  label="UF"
                  autoComplete="address-level1"
                  value={form.state}
                  onChange={(value) => updateField('state', value.toUpperCase().slice(0, 2))}
                  placeholder="SP"
                  disabled={!canEdit}
                />
              </div>
              <SettingsField
                label="Endereço completo (texto livre)"
                value={form.address}
                onChange={(value) => updateField('address', value)}
                placeholder="Como o endereço deve aparecer em documentos e mensagens"
                hint="Opcional: usado quando o endereço estruturado não basta."
                disabled={!canEdit}
                className="sm:col-span-2"
              />
            </div>
          </SettingsSection>

          <SettingsSection
            title="Horários de funcionamento"
            description="Dias e horários em que a clínica atende. Usado na agenda e nas mensagens aos tutores."
          >
            <ul className="divide-y divide-border">
              {DAY_KEYS.map((day) => {
                const hours = openingHours[day]
                return (
                  <li
                    key={day}
                    className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="sm:w-64">
                      <SettingsToggle
                        label={DAY_LABELS[day]}
                        description={hours.open ? 'Aberto' : 'Fechado'}
                        checked={hours.open}
                        disabled={!canEdit}
                        onChange={(open) => updateDay(day, { open })}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span className="sr-only">{`Abertura de ${DAY_LABELS[day]}`}</span>
                        <input
                          type="time"
                          value={hours.opensAt}
                          disabled={!canEdit || !hours.open}
                          onChange={(event) => updateDay(day, { opensAt: event.target.value })}
                          className="h-10 rounded-lg border border-input bg-card px-3 text-sm text-foreground tabular-nums transition-[border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:cursor-not-allowed disabled:opacity-50"
                        />
                      </label>
                      <span aria-hidden="true" className="text-sm text-muted-foreground">
                        até
                      </span>
                      <label className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span className="sr-only">{`Fechamento de ${DAY_LABELS[day]}`}</span>
                        <input
                          type="time"
                          value={hours.closesAt}
                          disabled={!canEdit || !hours.open}
                          onChange={(event) => updateDay(day, { closesAt: event.target.value })}
                          className="h-10 rounded-lg border border-input bg-card px-3 text-sm text-foreground tabular-nums transition-[border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:cursor-not-allowed disabled:opacity-50"
                        />
                      </label>
                    </div>
                  </li>
                )
              })}
            </ul>
            {hoursError && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {hoursError}
              </p>
            )}
          </SettingsSection>

          {canEdit && (
            <div className="flex items-center justify-end gap-2">
              <Button type="submit" className="h-10 gap-2" disabled={isSaving}>
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-4 w-4" aria-hidden="true" />
                )}
                {isSaving ? 'Salvando...' : 'Salvar perfil'}
              </Button>
            </div>
          )}
        </form>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
