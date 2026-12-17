import { useEffect, useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  User,
  Mail,
  Phone,
  Cake,
  Tag,
  AlertCircle,
  Plus,
  Trash2,
  Calendar,
  FileText,
  Activity,
  ArrowLeft,
  RefreshCw,
  ClipboardList,
  Scale,
  Syringe,
  Image as ImageIcon,
  UploadCloud,
  X,
  Pill,
  FileSignature,
  Lock,
  Printer,
  Sparkles,
  Camera,
  Loader2,
} from 'lucide-react'
import { api, type Pet, type VaccineRecord, type ClinicalAttachment } from '../lib/api'

import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Skeleton } from '../components/ui/skeleton'
import { Modal } from '../components/Modal'
import { CreatePrescriptionModal } from '../components/CreatePrescriptionModal'
import { CreateConsentTermModal } from '../components/CreateConsentTermModal'
import { PrintPreviewModal } from '../components/PrintPreviewModal'
import { ShareDocumentModal } from '../components/ShareDocumentModal'
import { Input } from '../components/ui/input'
import { getSpeciesLabel, normalizeSpecies } from './Pets'
import { AttachmentsTab } from '../components/pet-details/AttachmentsTab'
import { AnamnesisCopilotModal } from '../components/clinical/AnamnesisCopilotModal'
import { PetAvatar } from '../components/PetAvatar'
import { invalidatePetPhotoCache } from '../lib/petPhoto'
import { extractApiErrorMessage, petPhotoApi, validateImageFile } from '../api/settings'


type TimelineItem = {
  id: string
  date: string
  type: 'APPOINTMENT' | 'NOTE' | 'PROCEDURE' | 'PRESCRIPTION' | 'CONSENT_TERM'
  title: string
  content: string
  status?: string
  original: any
}

export function PetDetails() {
  const { id } = useParams<{ id: string }>()
  const [pet, setPet] = useState<Pet | null>(null)

  // Foto do animal (cabeçalho do prontuário)
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null)
  const [photoProgress, setPhotoProgress] = useState<number | null>(null)
  const [isRemovingPhoto, setIsRemovingPhoto] = useState(false)
  const photoInputRef = useRef<HTMLInputElement>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Abas
  const [activeTab, setActiveTab] = useState<'timeline' | 'attachments'>('timeline')

  // Modais de Receitas, Termos e Impressão (Fase 16B)
  const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState(false)
  const [isConsentTermModalOpen, setIsConsentTermModalOpen] = useState(false)
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false)
  const [isPrintDropdownOpen, setIsPrintDropdownOpen] = useState(false)
  const [selectedDocForPrint, setSelectedDocForPrint] = useState<any>(null)
  const [printDocType, setPrintDocType] = useState<'prescription' | 'consentTerm' | 'prontuario'>('prontuario')

  // Compartilhamento com Tutor (Fase 16B.1)
  const [isShareModalOpen, setIsShareModalOpen] = useState(false)
  const [shareDocId, setShareDocId] = useState('')
  const [shareDocType, setShareDocType] = useState<'prescription' | 'consent-term'>('prescription')

  function handleOpenShareModal(id: string, type: 'prescription' | 'consent-term') {
    setShareDocId(id)
    setShareDocType(type)
    setIsShareModalOpen(true)
  }

  // Anexos Clínicos
  const [attachments, setAttachments] = useState<ClinicalAttachment[]>([])
  const [attachmentsLoading, setAttachmentsLoading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [lightboxName, setLightboxName] = useState<string>('')

  // Anexo temporário para novas evoluções
  const [selectedFileForRecord, setSelectedFileForRecord] = useState<File | null>(null)

  async function loadAttachments() {
    if (!id) return
    setAttachmentsLoading(true)
    try {
      const response = await api.get<ClinicalAttachment[]>(`/pets/${id}/attachments`)
      setAttachments(response.data)
    } catch {
      setError('Falha ao carregar exames e anexos.')
    } finally {
      setAttachmentsLoading(false)
    }
  }

  useEffect(() => {
    if (id) {
      loadAttachments()
    }
  }, [id])

  async function handleUploadFiles(files: FileList) {
    if (!id || files.length === 0) return
    const file = files[0]

    // Validações no frontend
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
    if (!allowedTypes.includes(file.type)) {
      setError('Formato de arquivo inválido. Apenas PDF, JPEG, PNG e WEBP são permitidos.')
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('Arquivo muito pesado. O limite máximo é de 10 MB.')
      return
    }

    const formData = new FormData()
    formData.append('file', file)

    setUploadProgress(10)
    try {
      await api.post(`/pets/${id}/attachments`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total)
            setUploadProgress(percent)
          }
        },
      })
      setUploadProgress(100)
      setTimeout(() => setUploadProgress(null), 1000)
      await loadAttachments()
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Falha ao enviar arquivo.'
      setError(msg)
      setUploadProgress(null)
    }
  }

  async function handleDownloadAttachment(att: ClinicalAttachment) {
    try {
      const response = await api.get(`/attachments/${att.id}/download`, {
        responseType: 'blob',
      })
      const blob = new Blob([response.data], { type: att.mimeType })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', att.originalFileName)
      document.body.appendChild(link)
      link.click()
      link.parentNode?.removeChild(link)
      window.URL.revokeObjectURL(url)
    } catch {
      setError('Falha ao baixar o arquivo.')
    }
  }

  async function handleOpenPreview(att: ClinicalAttachment) {
    if (!att.mimeType.startsWith('image/')) return
    try {
      const response = await api.get(`/attachments/${att.id}/download`, {
        responseType: 'blob',
      })
      const blob = new Blob([response.data], { type: att.mimeType })
      const url = window.URL.createObjectURL(blob)
      setLightboxUrl(url)
      setLightboxName(att.originalFileName)
    } catch {
      setError('Falha ao carregar preview da imagem.')
    }
  }

  async function handleDeleteAttachment(attId: string, name: string) {
    if (!confirm(`Tem certeza que deseja remover permanentemente o anexo "${name}"? Esta ação não pode ser desfeita.`)) return
    try {
      await api.delete(`/attachments/${attId}`)
      await loadAttachments()
    } catch {
      setError('Falha ao remover anexo.')
    }
  }


  async function handlePetPhotoSelected(file: File | undefined) {
    if (!id || !file) return
    const validationError = validateImageFile(file)
    if (validationError) {
      setError(validationError)
      return
    }
    const previewUrl = URL.createObjectURL(file)
    setPhotoPreviewUrl(previewUrl)
    setPhotoProgress(0)
    setError('')
    try {
      const result = (await petPhotoApi.upload(id, file, {
        onProgress: setPhotoProgress,
      })) as { photoKey?: string; hasPhoto?: boolean; pet?: Pet } | null
      invalidatePetPhotoCache(id)
      setPet((current) =>
        current
          ? {
              ...current,
              hasPhoto: true,
              photoKey: result?.photoKey ?? result?.pet?.photoKey ?? current.photoKey,
            }
          : current,
      )
    } catch (uploadError) {
      URL.revokeObjectURL(previewUrl)
      setPhotoPreviewUrl(null)
      setError(
        extractApiErrorMessage(uploadError, 'Não foi possível enviar a foto do animal.'),
      )
    } finally {
      setPhotoProgress(null)
      if (photoInputRef.current) photoInputRef.current.value = ''
    }
  }

  async function handleRemovePetPhoto() {
    if (!id) return
    if (!confirm('Remover a foto deste animal?')) return
    setIsRemovingPhoto(true)
    setError('')
    try {
      await petPhotoApi.remove(id)
      invalidatePetPhotoCache(id)
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl)
      setPhotoPreviewUrl(null)
      setPet((current) =>
        current ? { ...current, hasPhoto: false, photoKey: null } : current,
      )
    } catch (removeError) {
      setError(
        extractApiErrorMessage(removeError, 'Não foi possível remover a foto do animal.'),
      )
    } finally {
      setIsRemovingPhoto(false)
    }
  }

  // Modais
  const [isAllergyModalOpen, setIsAllergyModalOpen] = useState(false)
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false)
  const [isCopilotOpen, setIsCopilotOpen] = useState(false)
  const [isVaccineModalOpen, setIsVaccineModalOpen] = useState(false)

  const [isWeightModalOpen, setIsWeightModalOpen] = useState(false)

  // Form states
  const [allergyName, setAllergyName] = useState('')
  const [recordType, setRecordType] = useState<'NOTE' | 'PROCEDURE'>('NOTE')
  const [recordTitle, setRecordTitle] = useState('')
  const [recordContent, setRecordContent] = useState('')

  // Form states Wave 2
  const [vaccineName, setVaccineName] = useState('')
  const [vaccineDate, setVaccineDate] = useState(new Date().toISOString().split('T')[0])
  const [vaccineNextDoseDate, setVaccineNextDoseDate] = useState('')
  const [isExporting, setIsExporting] = useState(false)

  const [weightValue, setWeightValue] = useState('')
  const [weightDate, setWeightDate] = useState(new Date().toISOString().split('T')[0])

  // --- Estados de Protocolos (Fase 14B.2) ---
  const [isApplyProtocolModalOpen, setIsApplyProtocolModalOpen] = useState(false)
  const [protocols, setProtocols] = useState<any[]>([])
  const [selectedProtocolId, setSelectedProtocolId] = useState('')
  const [protocolStartDate, setProtocolStartDate] = useState(new Date().toISOString().split('T')[0])
  const [protocolPreview, setProtocolPreview] = useState<any[]>([])

  // --- Estados para Aplicação de Dose Agendada (Fase 14B.2) ---
  const [isConfirmApplyModalOpen, setIsConfirmApplyModalOpen] = useState(false)
  const [confirmingVaccineId, setConfirmingVaccineId] = useState('')
  const [confirmingVaccineName, setConfirmingVaccineName] = useState('')
  const [applyDate, setApplyDate] = useState(new Date().toISOString().split('T')[0])
  const [lotNumber, setLotNumber] = useState('')
  const [manufacturer, setManufacturer] = useState('')
  const [notes, setNotes] = useState('')
  const [recalculateSubsequent, setRecalculateSubsequent] = useState(true)

  async function loadProtocolsForApply() {
    try {
      const response = await api.get('/vaccines/protocols')
      const normalizedPetSpecies = normalizeSpecies(pet?.species)
      const filtered = response.data.filter((p: any) => {
        const normalizedProtoSpecies = normalizeSpecies(p.species)
        return normalizedProtoSpecies === normalizedPetSpecies || normalizedProtoSpecies === 'OTHER'
      })
      setProtocols(filtered)
      if (filtered.length > 0) {
        setSelectedProtocolId(filtered[0].id)
      }
    } catch {
      setError('Falha ao carregar protocolos disponíveis.')
    }
  }

  useEffect(() => {
    if (!selectedProtocolId || !protocolStartDate) {
      setProtocolPreview([])
      return
    }

    const selected = protocols.find(p => p.id === selectedProtocolId)
    if (!selected || !selected.doses) {
      setProtocolPreview([])
      return
    }

    const preview = []
    let current = new Date(protocolStartDate)
    for (const dose of selected.doses) {
      if (dose.doseOrder > 1) {
        const next = new Date(current.getTime())
        next.setDate(next.getDate() + dose.intervalDays)
        current = next
      } else {
        if (dose.intervalDays > 0) {
          const next = new Date(current.getTime())
          next.setDate(next.getDate() + dose.intervalDays)
          current = next
        }
      }
      preview.push({
        name: dose.vaccineName,
        date: current.toLocaleDateString('pt-BR'),
        intervalDays: dose.intervalDays,
        doseOrder: dose.doseOrder
      })
    }
    setProtocolPreview(preview)
  }, [selectedProtocolId, protocolStartDate, protocols])

  async function handleApplyProtocol(e: React.FormEvent) {
    e.preventDefault()
    if (!id || !selectedProtocolId || !protocolStartDate) return
    setIsSubmitting(true)
    try {
      await api.post('/vaccines/apply-protocol', {
        petId: id,
        protocolId: selectedProtocolId,
        startDate: protocolStartDate
      })
      setIsApplyProtocolModalOpen(false)
      await loadPetData()
    } catch (err: any) {
      const serverMessage = err.response?.data?.message
      setError(serverMessage || 'Falha ao aplicar protocolo vacinal.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleConfirmApplyDose(e: React.FormEvent) {
    e.preventDefault()
    if (!confirmingVaccineId || !applyDate) return
    setIsSubmitting(true)
    try {
      await api.post(`/vaccines/${confirmingVaccineId}/apply`, {
        date: applyDate,
        lotNumber: lotNumber.trim() || undefined,
        manufacturer: manufacturer.trim() || undefined,
        notes: notes.trim() || undefined,
        recalculateSubsequent
      })
      setIsConfirmApplyModalOpen(false)
      setLotNumber('')
      setManufacturer('')
      setNotes('')
      await loadPetData()
    } catch (err: any) {
      const serverMessage = err.response?.data?.message
      setError(serverMessage || 'Falha ao registrar aplicação da vacina.')
    } finally {
      setIsSubmitting(false)
    }
  }

  function openApplyDoseModal(vaccineId: string, name: string) {
    setConfirmingVaccineId(vaccineId)
    setConfirmingVaccineName(name)
    setApplyDate(new Date().toISOString().split('T')[0])
    setIsConfirmApplyModalOpen(true)
  }

  function isDoseAvailable(vac: VaccineRecord, vaccineRecords: VaccineRecord[]): boolean {
    if (!vac.protocolId || !vac.protocolDoseId || !vac.protocolDose) {
      return true
    }

    const currentOrder = vac.protocolDose.doseOrder

    const siblings = vaccineRecords.filter(
      (r) => r.protocolId === vac.protocolId && r.id !== vac.id
    )

    const hasPendingPrevious = siblings.some((sibling) => {
      if (!sibling.protocolDose) return false
      return sibling.protocolDose.doseOrder < currentOrder && sibling.status === 'SCHEDULED'
    })

    return !hasPendingPrevious
  }

  async function loadPetData() {
    if (!id) return
    setIsLoading(true)
    try {
      const response = await api.get<Pet>(`/pets/${id}`)
      setPet(response.data)
      setError('')
    } catch {
      setError('Não foi possível carregar o prontuário deste paciente.')
    } finally {
      setIsLoading(false)
    }
  }

  async function refreshPetDataSilently() {
    if (!id) return
    try {
      const response = await api.get<Pet>(`/pets/${id}`)
      setPet(response.data)
    } catch {
      // Falha silenciosa: dados da timeline serão atualizados na próxima navegação
    }
  }

  useEffect(() => {
    loadPetData()
  }, [id])

  async function handleAddAllergy(e: React.FormEvent) {
    e.preventDefault()
    if (!id || !allergyName.trim()) return
    setIsSubmitting(true)
    try {
      await api.post('/allergies', {
        name: allergyName,
        petId: id,
      })
      setAllergyName('')
      setIsAllergyModalOpen(false)
      await loadPetData()
    } catch {
      setError('Falha ao adicionar alergia.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDeleteAllergy(allergyId: string) {
    if (!confirm('Deseja realmente remover esta alergia do prontuário?')) return
    try {
      await api.delete(`/allergies/${allergyId}`)
      await loadPetData()
    } catch {
      setError('Falha ao remover alergia.')
    }
  }

  async function handleAddRecord(e: React.FormEvent) {
    e.preventDefault()
    if (!id || !recordContent.trim()) return
    setIsSubmitting(true)
    try {
      const response = await api.post('/clinical-records', {
        type: recordType,
        title: recordTitle.trim() || undefined,
        content: recordContent,
        petId: id,
      })

      if (selectedFileForRecord) {
        const formData = new FormData()
        formData.append('file', selectedFileForRecord)
        formData.append('clinicalRecordId', response.data.id)

        await api.post(`/pets/${id}/attachments`, formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        })
      }

      setRecordTitle('')
      setRecordContent('')
      setSelectedFileForRecord(null)
      setIsRecordModalOpen(false)
      await loadPetData()
    } catch {
      setError('Falha ao registrar evolução clínica.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDeleteRecord(recordId: string) {
    if (!confirm('Deseja realmente excluir este registro clínico? A exclusão é permanente.')) return
    try {
      await api.delete(`/clinical-records/${recordId}`)
      await loadPetData()
    } catch {
      setError('Falha ao excluir registro clínico.')
    }
  }

  async function handleDeletePrescription(prescriptionId: string) {
    if (!confirm('Tem certeza de que deseja remover permanentemente este rascunho de receita?')) return
    try {
      await api.delete(`/prescriptions/${prescriptionId}`)
      await loadPetData()
    } catch {
      setError('Falha ao remover rascunho de receita.')
    }
  }

  async function handleDeleteConsentTerm(termId: string) {
    if (!confirm('Tem certeza de que deseja remover permanentemente este rascunho de termo?')) return
    try {
      await api.delete(`/consent-terms/${termId}`)
      await loadPetData()
    } catch {
      setError('Falha ao remover rascunho de termo.')
    }
  }

  function handleOpenPrintPreview(doc: any, type: 'prescription' | 'consentTerm' | 'prontuario') {
    setSelectedDocForPrint(doc)
    setPrintDocType(type)
    setIsPrintPreviewOpen(true)
  }

  // Wave 2 Actions
  async function handleAddVaccine(e: React.FormEvent) {
    e.preventDefault()
    if (!id || !vaccineName.trim() || !vaccineDate) return
    setIsSubmitting(true)
    try {
      await api.post('/vaccines', {
        name: vaccineName,
        date: vaccineDate,
        nextDoseDate: vaccineNextDoseDate.trim() || undefined,
        petId: id,
      })
      setVaccineName('')
      setVaccineDate(new Date().toISOString().split('T')[0])
      setVaccineNextDoseDate('')
      setIsVaccineModalOpen(false)
      await loadPetData()
    } catch {
      setError('Falha ao registrar vacinação.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDeleteVaccine(vaccineId: string) {
    if (!confirm('Deseja realmente remover esta vacinação?')) return
    try {
      await api.delete(`/vaccines/${vaccineId}`)
      await loadPetData()
    } catch {
      setError('Falha ao remover vacinação.')
    }
  }

  async function handleExportCertificate() {
    if (!id) return
    setIsExporting(true)
    try {
      const response = await api.get(`/vaccines/pet/${id}/certificate`, {
        responseType: 'blob',
      })
      const blob = new Blob([response.data], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(blob)
      window.open(url, '_blank')
      setTimeout(() => window.URL.revokeObjectURL(url), 100)
    } catch {
      setError('Falha ao exportar certificado de vacinação.')
    } finally {
      setIsExporting(false)
    }
  }

  async function handleAddWeight(e: React.FormEvent) {
    e.preventDefault()
    if (!id || !weightValue || !weightDate) return
    setIsSubmitting(true)
    try {
      await api.post('/weight-records', {
        weight: Number(weightValue),
        date: weightDate,
        petId: id,
      })
      setWeightValue('')
      setWeightDate(new Date().toISOString().split('T')[0])
      setIsWeightModalOpen(false)
      await loadPetData()
    } catch {
      setError('Falha ao registrar peso.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDeleteWeight(weightId: string) {
    if (!confirm('Deseja realmente remover esta medição de peso?')) return
    try {
      await api.delete(`/weight-records/${weightId}`)
      await loadPetData()
    } catch {
      setError('Falha ao remover medição de peso.')
    }
  }

  // Combina consultas, registros clínicos, receitas e termos em ordem cronológica reversa
  const timelineItems: TimelineItem[] = []
  if (pet) {
    if (pet.appointments) {
      pet.appointments.forEach((app) => {
        timelineItems.push({
          id: app.id,
          date: app.date || app.scheduledAt,
          type: 'APPOINTMENT',
          title: `Consulta Agendada`,
          content: app.reason || 'Nenhum motivo fornecido.',
          status: app.status,
          original: app,
        })
      })
    }

    if (pet.clinicalRecords) {
      pet.clinicalRecords.forEach((rec) => {
        timelineItems.push({
          id: rec.id,
          date: rec.date,
          type: rec.type,
          title: rec.title || (rec.type === 'NOTE' ? 'Evolução Clínica' : 'Procedimento Realizado'),
          content: rec.content,
          original: rec,
        })
      })
    }

    if (pet.prescriptions) {
      pet.prescriptions.forEach((presc) => {
        timelineItems.push({
          id: presc.id,
          date: presc.createdAt || '',
          type: 'PRESCRIPTION',
          title: 'Receita Médica',
          content: `${presc.medicamento} - ${presc.dosagem} (${presc.frequencia})`,
          status: presc.status,
          original: presc,
        })
      })
    }

    if (pet.consentTerms) {
      pet.consentTerms.forEach((term) => {
        timelineItems.push({
          id: term.id,
          date: term.createdAt || '',
          type: 'CONSENT_TERM',
          title: 'Termo de Consentimento',
          content: term.finalText,
          status: term.status,
          original: term,
        })
      })
    }
  }

  timelineItems.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  function formatDisplayDate(dateString: string, includeTime = true) {
    try {
      const date = new Date(dateString)
      const options: Intl.DateTimeFormatOptions = includeTime 
        ? { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }
        : { day: '2-digit', month: '2-digit', year: 'numeric' }
      return date.toLocaleDateString('pt-BR', options)
    } catch {
      return dateString
    }
  }

  function getStatusLabel(status?: string) {
    switch (status) {
      case 'SCHEDULED':
        return { text: 'Agendada', class: 'badge-primary' }
      case 'COMPLETED':
        return { text: 'Realizada', class: 'badge-success' }
      case 'CANCELLED':
        return { text: 'Cancelada', class: 'badge-danger' }
      default:
        return { text: 'Pendente', class: 'badge-neutral' }
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-44 rounded-lg bg-muted" />
        <Skeleton className="h-44 w-full rounded-lg bg-muted" />
        <div className="grid gap-6 md:grid-cols-3">
          <Skeleton className="h-96 md:col-span-2 rounded-lg bg-muted" />
          <Skeleton className="h-96 rounded-lg bg-muted" />
        </div>
      </div>
    )
  }

  if (!pet) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card px-6 py-16 text-center">
        <AlertCircle className="h-10 w-10 text-destructive" aria-hidden="true" />
        <h2 className="mt-4 font-heading text-lg font-semibold tracking-tight text-foreground">Paciente não localizado</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">O prontuário pode ter sido removido ou pertence a outro tenant.</p>
        <Link to="/pets">
          <Button className="mt-5 h-10">Voltar para pacientes</Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6 text-foreground">
      {/* Botão de Voltar */}
      <div className="flex items-center justify-between">
        <Link to="/pets" className="-ml-2 inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm font-medium text-muted-foreground transition-[transform,background-color,color,border-color,opacity] duration-150 ease-out-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para pacientes
        </Link>
        <div className="flex items-center gap-2">
          {/* Dropdown de Impressão Centralizado */}
          <div className="relative">
            <Button
              onClick={() => setIsPrintDropdownOpen(!isPrintDropdownOpen)}
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 text-sm font-medium" aria-expanded={isPrintDropdownOpen}
            >
              <Printer className="h-4 w-4 text-primary" aria-hidden="true" />
              Imprimir
            </Button>
            {isPrintDropdownOpen && (
              <div className="absolute right-0 z-50 mt-1.5 w-64 rounded-lg border border-border bg-popover p-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => {
                    setIsPrintDropdownOpen(false)
                    handleOpenPrintPreview(pet, 'prontuario')
                  }}
                  className="flex min-h-9 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium text-foreground transition-[background-color,color] duration-150 ease-out-strong hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                >
                  <ClipboardList className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  Prontuário Completo
                </button>
                
                <div className="my-1 h-px bg-border" />
                <div className="px-3 py-1.5 text-xs font-medium text-muted-foreground">Receitas</div>
                {(!pet?.prescriptions || pet.prescriptions.length === 0) ? (
                  <div className="px-3 py-1.5 text-xs text-muted-foreground">Nenhuma receita emitida</div>
                ) : (
                  pet.prescriptions.map((presc) => (
                    <button
                      type="button"
                      key={presc.id}
                      onClick={() => {
                        setIsPrintDropdownOpen(false)
                        handleOpenPrintPreview(presc, 'prescription')
                      }}
                      className="flex min-h-9 w-full items-center gap-2 truncate rounded-md px-3 py-1.5 text-left text-sm text-foreground transition-[background-color,color] duration-150 ease-out-strong hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                    >
                      <Pill className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="truncate">{presc.medicamento} ({presc.status === 'SIGNED' ? 'Assinada' : 'Rascunho'})</span>
                    </button>
                  ))
                )}

                <div className="my-1 h-px bg-border" />
                <div className="px-3 py-1.5 text-xs font-medium text-muted-foreground">Termos</div>
                {(!pet?.consentTerms || pet.consentTerms.length === 0) ? (
                  <div className="px-3 py-1.5 text-xs text-muted-foreground">Nenhum termo assinado</div>
                ) : (
                  pet.consentTerms.map((term) => (
                    <button
                      type="button"
                      key={term.id}
                      onClick={() => {
                        setIsPrintDropdownOpen(false)
                        handleOpenPrintPreview(term, 'consentTerm')
                      }}
                      className="flex min-h-9 w-full items-center gap-2 truncate rounded-md px-3 py-1.5 text-left text-sm text-foreground transition-[background-color,color] duration-150 ease-out-strong hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                    >
                      <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="truncate">{term.finalText.substring(0, 25)}... ({term.status === 'SIGNED' ? 'Assinado' : 'Rascunho'})</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <Button onClick={loadPetData} variant="ghost" size="icon" title="Atualizar dados" aria-label="Atualizar dados" className="h-9 w-9 text-muted-foreground hover:text-foreground">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-3 rounded-lg border alert-danger px-4 py-3 text-sm font-medium text-foreground">
          <AlertCircle className="h-5 w-5 shrink-0 text-destructive" />
          <span>{error}</span>
        </div>
      )}

      {/* Cabeçalho do paciente */}
      <div className="rounded-lg border border-border bg-card">
        <div className="flex flex-col items-center gap-5 p-5 sm:p-6 md:flex-row md:items-start">
          <div className="flex shrink-0 flex-col items-center gap-2.5">
            <PetAvatar
              petId={pet.id}
              name={pet.name}
              photoKey={pet.photoKey}
              hasPhoto={pet.hasPhoto}
              srcOverride={photoPreviewUrl}
              className="h-24 w-24 rounded-lg"
              textClassName="text-3xl"
            />
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                disabled={photoProgress !== null}
                onClick={() => photoInputRef.current?.click()}
              >
                {photoProgress !== null ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {pet.hasPhoto || pet.photoKey || photoPreviewUrl ? 'Trocar foto' : 'Adicionar foto'}
              </Button>
              {(pet.hasPhoto || pet.photoKey || photoPreviewUrl) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 text-xs text-destructive hover:text-destructive"
                  disabled={isRemovingPhoto || photoProgress !== null}
                  onClick={handleRemovePetPhoto}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {isRemovingPhoto ? 'Removendo...' : 'Remover'}
                </Button>
              )}
            </div>
            {photoProgress !== null && (
              <div className="w-24 space-y-1" role="status" aria-live="polite">
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full solid-primary transition-[width] duration-150 ease-out-strong"
                    style={{ width: `${photoProgress}%` }}
                  />
                </div>
                <p className="text-center text-xs text-muted-foreground tabular-nums">
                  Enviando... {photoProgress}%
                </p>
              </div>
            )}
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              aria-label={`Selecionar foto de ${pet.name}`}
              onChange={(event) => handlePetPhotoSelected(event.target.files?.[0])}
            />
          </div>

          {/* Dados do Paciente */}
          <div className="min-w-0 flex-1 space-y-4 text-center md:text-left">
            <div className="space-y-1">
              <h1 className="flex flex-col items-center justify-center gap-2 font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground md:flex-row md:justify-start md:gap-3">
                {pet.name}
                <span className="inline-flex shrink-0 items-center justify-center rounded-full badge-primary px-2.5 py-0.5 text-xs font-medium">
                  {getSpeciesLabel(pet.species)}
                </span>
              </h1>
              
              <div className="flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-sm text-muted-foreground md:justify-start">
                <span className="flex items-center gap-1.5">
                  <Tag className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  Raça: <strong className="font-semibold text-foreground tabular-nums">{pet.breed || 'Não especificada'}</strong>
                </span>
                <span className="flex items-center gap-1.5">
                  <Cake className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  Idade: <strong className="font-semibold text-foreground tabular-nums">{pet.age !== null && pet.age !== undefined ? `${pet.age} ${pet.age === 1 ? 'ano' : 'anos'}` : 'Desconhecida'}</strong>
                </span>
                {pet.weightRecords && pet.weightRecords.length > 0 && (
                  <span className="flex items-center gap-1.5">
                    <Scale className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    Peso atual: <strong className="font-semibold text-foreground tabular-nums">{pet.weightRecords[0].weight} kg</strong>
                  </span>
                )}
              </div>
            </div>

            {/* Ficha de Tutor */}
            {pet.client && (
              <div className="flex w-full max-w-2xl flex-col gap-3 rounded-lg border border-border bg-background px-4 py-3.5 text-left md:flex-row md:items-center md:gap-4">
                <div className="flex shrink-0 items-center gap-2 border-b border-border pb-2 text-sm font-medium text-muted-foreground md:border-b-0 md:border-r md:pb-0 md:pr-4">
                  <User className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  Tutor responsável
                </div>
                <div className="space-y-1 flex-1">
                  <p className="text-sm font-semibold text-foreground">{pet.client.name}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    {pet.client.email && (
                      <span className="flex items-center gap-1">
                        <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {pet.client.email}
                      </span>
                    )}
                    {pet.client.phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {pet.client.phone}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Grid Principal */}
      <div className="grid gap-6 md:grid-cols-3">
        {/* Coluna da Linha do Tempo (2/3) */}
        <div className="md:col-span-2 space-y-6">
          {/* Navegação de Abas */}
          <div className="flex border-b border-border" role="tablist" aria-label="Seções do prontuário">
            <button
              role="tab"
              aria-selected={activeTab === 'timeline'}
              onClick={() => setActiveTab('timeline')}
              className={`-mb-px flex min-h-11 cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-[transform,background-color,color,border-color,opacity] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] ${
                activeTab === 'timeline'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <ClipboardList className="h-4 w-4" />
              Histórico clínico
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'attachments'}
              onClick={() => setActiveTab('attachments')}
              className={`-mb-px flex min-h-11 cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-[transform,background-color,color,border-color,opacity] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] ${
                activeTab === 'attachments'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <FileText className="h-4 w-4" />
              Exames e anexos
            </button>
          </div>

          {activeTab === 'timeline' ? (
            <Card className="border-border bg-card">
              <CardContent className="space-y-4 p-5">
                <div className="flex flex-col items-start justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <h2 className="font-heading text-base font-semibold tracking-tight text-foreground">
                      Histórico clínico
                    </h2>
                    <p className="text-sm leading-relaxed text-muted-foreground">Consultas, evoluções e procedimentos em ordem cronológica.</p>
                  </div>
                  
                  {/* Botões de Ação Rápida */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Button onClick={() => setIsCopilotOpen(true)} variant="outline" className="h-9 gap-1.5 text-sm font-medium">
                      <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                      Sugerir diagnóstico (IA)
                    </Button>
                    <Button onClick={() => setIsRecordModalOpen(true)} className="h-9 gap-1.5 text-sm">
                      <Plus className="h-4 w-4" />
                      Registrar evolução
                    </Button>
                    <Button onClick={() => setIsPrescriptionModalOpen(true)} variant="outline" className="h-9 gap-1.5 text-sm font-medium">
                      <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
                      Nova receita
                    </Button>
                    <Button onClick={() => setIsConsentTermModalOpen(true)} variant="outline" className="h-9 gap-1.5 text-sm font-medium">
                      <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
                      Novo termo
                    </Button>
                  </div>

                </div>

                {/* Linha do Tempo Visual */}
                {timelineItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border px-6 py-12 text-center">
                    <ClipboardList className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
                    <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">Nenhum evento clínico registrado ainda para este paciente. Registre a primeira evolução para iniciar o histórico.</p>
                  </div>
                ) : (
                  <ol className="relative ml-3.5 space-y-5 border-l border-border pl-6">
                    {timelineItems.map((item) => {
                      const isApp = item.type === 'APPOINTMENT'
                      const isNote = item.type === 'NOTE'
                      const isPresc = item.type === 'PRESCRIPTION'
                      const isTerm = item.type === 'CONSENT_TERM'
                      
                      return (
                        <li key={item.id} className="relative group/item">
                          {/* Indicador na Linha do Tempo */}
                          <span aria-hidden="true" className={`absolute -left-[37px] top-4 flex h-7 w-7 items-center justify-center rounded-full border bg-card ${
                            isApp ? 'border-primary/30 text-primary' : 'border-border text-muted-foreground'
                          }`}>
                            {isApp ? (
                              <Calendar className="h-3.5 w-3.5" />
                            ) : isNote ? (
                              <FileText className="h-3.5 w-3.5" />
                            ) : isPresc ? (
                              <Pill className="h-3.5 w-3.5" />
                            ) : isTerm ? (
                              <FileSignature className="h-3.5 w-3.5" />
                            ) : (
                              <Activity className="h-3.5 w-3.5" />
                            )}
                          </span>

                          {/* Conteúdo do Evento */}
                          <div className="space-y-3 rounded-lg border border-border bg-card p-4 transition-[border-color] duration-150 ease-out-strong hover:border-primary/40 sm:p-5">
                            <div className="flex items-start justify-between gap-4">
                              <div className="space-y-1">
                                <time className="block text-xs text-muted-foreground tabular-nums">
                                  {formatDisplayDate(item.date)}
                                </time>
                                <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                                  {item.title}
                                  {isApp && (
                                    <span className={`inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-xs font-medium ${getStatusLabel(item.status).class}`}>
                                      {getStatusLabel(item.status).text}
                                    </span>
                                  )}
                                  {isPresc && (
                                    <span className={`inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-xs font-medium ${
                                      item.status === 'SIGNED'
                                        ? 'badge-success'
                                        : 'badge-warning'
                                    }`}>
                                      {item.status === 'SIGNED' ? (
                                        <span className="flex items-center gap-0.5">
                                          Assinado <Lock className="h-2.5 w-2.5" />
                                        </span>
                                      ) : 'Rascunho'}
                                    </span>
                                  )}
                                  {isTerm && (
                                    <span className={`inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-xs font-medium ${
                                      item.status === 'SIGNED'
                                        ? item.original.tutorSigned
                                          ? 'badge-success'
                                          : 'badge-primary'
                                        : 'badge-warning'
                                    }`}>
                                      {item.status === 'SIGNED' ? (
                                        item.original.tutorSigned ? (
                                          <span className="flex items-center gap-0.5">
                                            ✓ Assinado pelo Tutor <Lock className="h-2.5 w-2.5" />
                                          </span>
                                        ) : (
                                          <span className="flex items-center gap-0.5">
                                            Registrado pela Clínica <Lock className="h-2.5 w-2.5" />
                                          </span>
                                        )
                                      ) : 'Rascunho'}
                                    </span>
                                  )}
                                </h3>
                              </div>

                              {/* Ações para itens criados */}
                              {!isApp && (() => {
                                const isSigned = item.status === 'SIGNED'
                                if (isSigned) return null;

                                return (
                                  <button
                                    onClick={() => {
                                      if (isPresc) {
                                        handleDeletePrescription(item.id)
                                      } else if (isTerm) {
                                        handleDeleteConsentTerm(item.id)
                                      } else {
                                        handleDeleteRecord(item.id)
                                      }
                                    }}
                                    aria-label="Excluir rascunho" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground opacity-0 transition-[transform,background-color,color,border-color,opacity] duration-150 ease-out-strong hover:bg-accent hover:text-destructive focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] group-hover/item:opacity-100"
                                    title="Excluir Rascunho"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                )
                              })()}
                            </div>

                            {/* Detalhes específicos por tipo */}
                            {isPresc && (
                              <div className="flex flex-col gap-2">
                                <div className="flex max-w-md items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-sm text-foreground">
                                  <Pill className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                                  <div>
                                    <div className="font-semibold">{item.content}</div>
                                    <div className="text-xs text-muted-foreground mt-0.5">
                                      Via: {item.original.viaAdministracao} | Duração: {item.original.duracao}
                                    </div>
                                  </div>
                                </div>
                                {item.original.observacoes && (
                                  <p className="pl-1 text-sm text-muted-foreground">
                                    Obs: {item.original.observacoes}
                                  </p>
                                )}
                                <div className="flex items-center gap-3 mt-1.5">
                                  <Button
                                    onClick={() => handleOpenPrintPreview(item.original, 'prescription')}
                                    variant="outline"
                                    size="sm"
                                    className="h-9 gap-1 text-sm font-medium"
                                  >
                                    Visualizar Impressão
                                  </Button>
                                  {item.status === 'SIGNED' && (
                                    <Button
                                      onClick={() => handleOpenShareModal(item.original.id, 'prescription')}
                                      className="h-9 gap-1.5 text-sm"
                                    >
                                      Enviar ao tutor
                                    </Button>
                                  )}
                                  {item.status === 'SIGNED' && item.original.documentHash && (
                                    <span className="max-w-[280px] truncate rounded bg-muted px-2 py-1 font-mono text-xs text-muted-foreground" title={item.original.documentHash}>
                                      Hash: {item.original.documentHash}
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}

                            {isTerm && (
                              <div className="flex flex-col gap-2">
                                <p className="line-clamp-3 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                                  {item.content}
                                </p>
                                <div className="flex items-center gap-3 mt-1">
                                  <Button
                                    onClick={() => handleOpenPrintPreview(item.original, 'consentTerm')}
                                    variant="outline"
                                    size="sm"
                                    className="h-9 gap-1 text-sm font-medium"
                                  >
                                    Visualizar Impressão
                                  </Button>
                                  {item.status === 'SIGNED' && (
                                    <Button
                                      onClick={() => handleOpenShareModal(item.original.id, 'consent-term')}
                                      className="h-9 gap-1.5 text-sm"
                                    >
                                      Enviar ao tutor
                                    </Button>
                                  )}
                                  {item.status === 'SIGNED' && item.original.documentHash && (
                                    <span className="max-w-[280px] truncate rounded bg-muted px-2 py-1 font-mono text-xs text-muted-foreground" title={item.original.documentHash}>
                                      Hash: {item.original.documentHash}
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}

                            {!isPresc && !isTerm && (
                              <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                                {item.content}
                              </p>
                            )}

                            {isApp && (
                              <div className="w-fit rounded-md border border-border bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                                Histórico de consulta · somente leitura
                              </div>
                            )}

                            {!isApp && !isPresc && !isTerm && (() => {
                              const itemAttachments = attachments.filter(
                                (att) => att.clinicalRecordId === item.id
                              );
                              if (itemAttachments.length === 0) return null;

                              return (
                                <div className="mt-3 space-y-2 border-t border-border pt-3">
                                  <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-medium text-foreground select-none">
                                    <FileText className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                                    <span>
                                      {itemAttachments.length}{' '}
                                      {itemAttachments.length === 1 ? 'anexo' : 'anexos'}
                                    </span>
                                  </div>
                                  
                                  {itemAttachments.length <= 3 && (
                                    <ul className="space-y-1.5 pl-1 text-sm text-muted-foreground">
                                      {itemAttachments.map((att) => (
                                        <li key={att.id} className="flex items-center gap-1.5 truncate">
                                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/50" aria-hidden="true" />
                                          <span className="truncate max-w-[320px]" title={att.originalFileName}>
                                            {att.originalFileName}
                                          </span>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        </li>
                      )
                    })}
                  </ol>
                )}
              </CardContent>
            </Card>
          ) : (
            <AttachmentsTab
              attachments={attachments}
              attachmentsLoading={attachmentsLoading}
              uploadProgress={uploadProgress}
              onUploadFiles={handleUploadFiles}
              onOpenPreview={handleOpenPreview}
              onDownloadAttachment={handleDownloadAttachment}
              onDeleteAttachment={handleDeleteAttachment}
              formatDisplayDate={formatDisplayDate}
            />
          )}
        </div>

        {/* Coluna Lateral (1/3) */}
        <div className="space-y-6">
          {/* Card 1: Alergias */}
          <Card className="border-border bg-card">
            <CardContent className="space-y-4 p-5">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="flex items-center gap-2 font-heading text-base font-semibold tracking-tight text-foreground">
                  <AlertCircle className="h-4 w-4 text-destructive" aria-hidden="true" />
                  Alergias e alertas
                </h2>
                <Button
                  onClick={() => setIsAllergyModalOpen(true)}
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 rounded-lg text-primary hover:bg-accent"
                  title="Adicionar Alergia" aria-label="Adicionar Alergia"
                >
                  <Plus className="h-5 w-5" aria-hidden="true" />
                </Button>
              </div>

              {!pet.allergies || pet.allergies.length === 0 ? (
                <div className="flex flex-col items-center justify-center space-y-2 rounded-lg border border-dashed border-border px-4 py-6 text-center">
                  <AlertCircle className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
                  <p className="text-sm leading-relaxed text-muted-foreground">Nenhuma alergia ou contraindicação registrada.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {pet.allergies.map((allergy) => (
                    <div
                      key={allergy.id}
                      className="group/allergy flex items-center justify-between gap-3 rounded-lg border alert-danger px-3.5 py-1.5"
                    >
                      <span className="badge-danger truncate rounded-full px-2.5 py-0.5 text-sm font-semibold">
                        {allergy.name}
                      </span>
                      <button
                        onClick={() => handleDeleteAllergy(allergy.id)}
                        aria-label="Remover alergia" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-destructive opacity-0 transition-[transform,background-color,color,border-color,opacity] duration-150 ease-out-strong hover:bg-accent focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] group-hover/allergy:opacity-100"
                        title="Remover Alergia"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Card 2: Vacinas (Wave 2 & Fase 14B.2) */}
          <Card className="border-border bg-card">
            <CardContent className="space-y-4 p-5">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="flex items-center gap-2 font-heading text-base font-semibold tracking-tight text-foreground">
                  <Syringe className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  Vacinas
                </h2>
                <div className="flex items-center gap-1">
                  <Button
                    onClick={handleExportCertificate}
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 rounded-lg text-primary hover:bg-accent"
                    title="Exportar Certificado" aria-label="Exportar Certificado"
                    disabled={isExporting}
                  >
                    <FileText className="h-5 w-5" aria-hidden="true" />
                  </Button>
                  <Button
                    onClick={() => {
                      loadProtocolsForApply()
                      setIsApplyProtocolModalOpen(true)
                    }}
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 rounded-lg text-primary hover:bg-accent"
                    title="Aplicar Protocolo" aria-label="Aplicar Protocolo"
                  >
                    <ClipboardList className="h-5 w-5" aria-hidden="true" />
                  </Button>
                  <Button
                    onClick={() => setIsVaccineModalOpen(true)}
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 rounded-lg text-primary hover:bg-accent"
                    title="Adicionar Vacina" aria-label="Adicionar Vacina"
                  >
                    <Plus className="h-5 w-5" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              {(() => {
                const vaccineRecords = pet.vaccineRecords || []
                const applied = vaccineRecords.filter(vac => vac.status === 'APPLIED' || !vac.status)
                const scheduled = vaccineRecords.filter(vac => vac.status === 'SCHEDULED')

                if (vaccineRecords.length === 0) {
                  return (
                    <div className="flex flex-col items-center justify-center space-y-2 rounded-lg border border-dashed border-border px-4 py-6 text-center">
                      <Syringe className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
                      <p className="text-sm leading-relaxed text-muted-foreground">Nenhum registro de vacinação cadastrado.</p>
                    </div>
                  )
                }

                return (
                  <div className="space-y-6">
                    {/* Vacinas Agendadas */}
                    {scheduled.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="flex items-center gap-1.5 text-sm font-semibold text-amber-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                          Próximas doses agendadas
                        </h4>
                        <div className="flex flex-col gap-2">
                          {scheduled.map((vac) => {
                            const isAvailable = isDoseAvailable(vac, vaccineRecords)

                            return (
                              <div
                                key={vac.id}
                                className={`group/vaccine flex flex-col justify-between space-y-1.5 rounded-lg px-3.5 py-2.5 transition-[background-color,border-color] duration-150 ease-out-strong ${
                                  isAvailable
                                    ? 'border alert-warning'
                                    : 'border border-border bg-muted/40'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate text-sm font-semibold text-foreground">{vac.name}</span>
                                  <div className="flex shrink-0 items-center gap-1 opacity-0 transition-[opacity] duration-150 ease-out-strong focus-within:opacity-100 group-hover/vaccine:opacity-100">
                                    <button
                                      disabled={!isAvailable}
                                      onClick={() => isAvailable && openApplyDoseModal(vac.id, vac.name)}
                                      aria-label="Registrar aplicação" className={`flex h-9 w-9 items-center justify-center rounded-lg transition-[transform,background-color,color,border-color,opacity] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] ${
                                        isAvailable
                                          ? 'cursor-pointer text-primary hover:bg-accent'
                                          : 'cursor-not-allowed text-muted-foreground/40'
                                      }`}
                                      title={isAvailable ? "Registrar Aplicação" : "Esta dose não pode ser aplicada ainda. Existem etapas anteriores pendentes."}
                                    >
                                      <Plus className="h-4 w-4" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteVaccine(vac.id)}
                                      aria-label="Remover registro de vacina" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-[transform,background-color,color,border-color,opacity] duration-150 ease-out-strong hover:bg-accent hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97]"
                                      title="Remover Agendamento"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                                
                                <div className="flex flex-col space-y-1 text-xs text-muted-foreground tabular-nums">
                                  <span>Previsão: <strong className="font-semibold text-amber-700">{formatDisplayDate(vac.date, false)}</strong></span>
                                  {isAvailable ? (
                                    <span className="flex items-center gap-1.5 font-medium text-emerald-700">
                                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" /> Disponível para aplicação
                                    </span>
                                  ) : (
                                    <span className="flex items-center gap-1.5 font-medium text-amber-700">
                                      <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Aguardando etapas anteriores
                                    </span>
                                  )}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {/* Vacinas Aplicadas */}
                    {applied.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                          Histórico de aplicações
                        </h4>
                        <div className="flex flex-col gap-2">
                          {applied.map((vac) => (
                            <div
                              key={vac.id}
                              className="group/vaccine flex flex-col justify-between space-y-1.5 rounded-lg border border-border bg-card px-3.5 py-2.5 transition-[border-color] duration-150 ease-out-strong hover:border-primary/40"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-sm font-semibold text-foreground">{vac.name}</span>
                                <button
                                  onClick={() => handleDeleteVaccine(vac.id)}
                                  aria-label="Remover registro de vacina" className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground opacity-0 transition-[transform,background-color,color,border-color,opacity] duration-150 ease-out-strong hover:bg-accent hover:text-destructive focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] group-hover/vaccine:opacity-100"
                                  title="Remover Registro"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              
                              <div className="flex flex-col space-y-0.5 text-xs text-muted-foreground tabular-nums">
                                <span>Aplicação: <strong className="font-semibold text-foreground">{formatDisplayDate(vac.date, false)}</strong></span>
                                {vac.nextDoseDate && (
                                  <span className="font-medium text-primary">
                                    Próxima dose: {formatDisplayDate(vac.nextDoseDate, false)}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })()}
            </CardContent>
          </Card>

          {/* Card 3: Histórico de Peso (Wave 2) */}
          <Card className="border-border bg-card">
            <CardContent className="space-y-4 p-5">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="flex items-center gap-2 font-heading text-base font-semibold tracking-tight text-foreground">
                  <Scale className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  Histórico de peso
                </h2>
                <Button
                  onClick={() => setIsWeightModalOpen(true)}
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 rounded-lg text-primary hover:bg-accent"
                  title="Adicionar Peso" aria-label="Adicionar Peso"
                >
                  <Plus className="h-5 w-5" aria-hidden="true" />
                </Button>
              </div>

              {!pet.weightRecords || pet.weightRecords.length === 0 ? (
                <div className="flex flex-col items-center justify-center space-y-2 rounded-lg border border-dashed border-border px-4 py-6 text-center">
                  <Scale className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
                  <p className="text-sm leading-relaxed text-muted-foreground">Nenhuma medição de peso registrada.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto pr-1">
                  {pet.weightRecords.map((w) => (
                    <div
                      key={w.id}
                      className="group/weight flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-1.5 transition-[border-color] duration-150 ease-out-strong hover:border-primary/40"
                    >
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm font-semibold text-foreground tabular-nums">{w.weight}</span>
                        <span className="text-xs text-muted-foreground">kg</span>
                      </div>
                      
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {formatDisplayDate(w.date, false)}
                        </span>
                        <button
                          onClick={() => handleDeleteWeight(w.id)}
                          aria-label="Remover medição de peso" className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground opacity-0 transition-[transform,background-color,color,border-color,opacity] duration-150 ease-out-strong hover:bg-accent hover:text-destructive focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] group-hover/weight:opacity-100"
                          title="Remover Medição"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modal - Cadastrar Alergia */}
      {isAllergyModalOpen && (
        <Modal title="Adicionar Alergia ou Alerta" onClose={() => setIsAllergyModalOpen(false)}>
          <form onSubmit={handleAddAllergy} className="space-y-4 pt-1">
            <label className="block space-y-2">
              <span className="block text-sm font-medium text-foreground">Nome da Alergia / Alerta</span>
              <Input
                type="text"
                placeholder="Ex: Alergia a Penicilina, Diabético"
                value={allergyName}
                onChange={(e) => setAllergyName(e.target.value)}
                required
                className="h-10 bg-card"
              />
            </label>

            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="ghost" onClick={() => setIsAllergyModalOpen(false)} className="font-semibold">
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-9"
              >
                {isSubmitting ? 'Salvando...' : 'Adicionar Alerta'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal - Registrar evolução Clínica / Procedimento */}
      {isCopilotOpen && pet && (
        <AnamnesisCopilotModal
          isOpen={isCopilotOpen}
          onClose={() => setIsCopilotOpen(false)}
          petId={pet.id}
          petName={pet.name}
          currentContent={recordContent}
          onApplyToRecord={(formattedText) => {
            setRecordContent((prev) =>
              prev.trim()
                ? `${prev}\n\n--- SUGESTÃO DO COPILOT IA ---\n${formattedText}`
                : formattedText
            );
            setIsRecordModalOpen(true);
          }}
        />
      )}

      {isRecordModalOpen && (

        <Modal title="Registrar evolução Clínica" onClose={() => setIsRecordModalOpen(false)}>
          <form onSubmit={handleAddRecord} className="space-y-4 pt-1">
            <label className="block space-y-2">
              <span className="block text-sm font-medium text-foreground">Tipo de Registro</span>
              <select
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground transition-[border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
                value={recordType}
                onChange={(e) => setRecordType(e.target.value as 'NOTE' | 'PROCEDURE')}
                required
              >
                <option value="NOTE">Evolução Clínica / Anotação Geral</option>
                <option value="PROCEDURE">Procedimento Ambulatorial / Cirúrgico</option>
              </select>
            </label>

            <label className="block space-y-2">
              <span className="block text-sm font-medium text-foreground">Título (Opcional)</span>
              <Input
                type="text"
                placeholder="Ex: Retirada de Pontos, Evolução Pós-Operatória"
                value={recordTitle}
                onChange={(e) => setRecordTitle(e.target.value)}
                className="h-10 bg-card"
              />
            </label>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="block text-sm font-medium text-foreground">Descrição Clínica</span>
                <button
                  type="button"
                  onClick={() => setIsCopilotOpen(true)}
                  className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-primary transition-[transform,background-color,color,border-color,opacity] duration-150 ease-out-strong hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Copilot de anamnese (IA)
                </button>
              </div>
              <textarea
                className="flex min-h-[140px] w-full rounded-lg border border-input bg-card px-3 py-2 text-sm leading-relaxed text-foreground transition-[border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
                placeholder="Descreva detalhadamente a evolução clínica do paciente, medicamentos aplicados, ou o procedimento executado..."
                value={recordContent}
                onChange={(e) => setRecordContent(e.target.value)}
                required
              />
            </div>


            <div className="space-y-2">
              <span className="block text-sm font-medium text-foreground">Anexo Opcional (PDF, Imagem - Máx 10MB)</span>
              {!selectedFileForRecord ? (
                <div className="relative cursor-pointer rounded-lg border border-dashed border-border bg-card p-4 text-center transition-[border-color,background-color] duration-150 ease-out-strong hover:border-primary/50 hover:bg-accent/40">
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
                      if (!allowedTypes.includes(file.type)) {
                        setError('Apenas arquivos PDF, JPEG, PNG e WEBP são permitidos.')
                        e.target.value = ''
                        return
                      }
                      if (file.size > 10 * 1024 * 1024) {
                        setError('O tamanho do arquivo não pode exceder 10MB.')
                        e.target.value = ''
                        return
                      }
                      setError('')
                      setSelectedFileForRecord(file)
                    }}
                  />
                  <div className="flex flex-col items-center justify-center gap-1.5 text-muted-foreground">
                    <UploadCloud className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                    <span className="text-sm font-medium text-foreground">Clique para selecionar um arquivo</span>
                    <span className="text-xs text-muted-foreground">PDF, JPEG, PNG ou WEBP até 10 MB</span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-lg border alert-primary p-3 text-sm">
                  <div className="flex items-center gap-2 text-foreground font-medium truncate">
                    {selectedFileForRecord.type.startsWith('image/') ? (
                      <ImageIcon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    ) : (
                      <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    )}
                    <span className="max-w-[240px] truncate text-sm font-medium">{selectedFileForRecord.name}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      ({(selectedFileForRecord.size / (1024 * 1024)).toFixed(2)} MB)
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label="Remover arquivo selecionado" className="h-9 w-9 rounded-lg p-0 text-muted-foreground hover:bg-accent hover:text-destructive"
                    onClick={() => setSelectedFileForRecord(null)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="ghost" onClick={() => setIsRecordModalOpen(false)} className="font-semibold">
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-9"
              >
                {isSubmitting ? 'Salvando...' : 'Salvar Registro'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal - Cadastrar Vacina (Wave 2) */}
      {isVaccineModalOpen && (
        <Modal title="Registrar Aplicação de Vacina" onClose={() => setIsVaccineModalOpen(false)}>
          <form onSubmit={handleAddVaccine} className="space-y-4 pt-1">
            <label className="block space-y-2">
              <span className="block text-sm font-medium text-foreground">Nome da Vacina</span>
              <Input
                type="text"
                placeholder="Ex: Vacina V10, Antirrábica"
                value={vaccineName}
                onChange={(e) => setVaccineName(e.target.value)}
                required
                className="h-10 bg-card"
              />
            </label>

            <label className="block space-y-2">
              <span className="block text-sm font-medium text-foreground">Data de Aplicação</span>
              <Input
                type="date"
                value={vaccineDate}
                onChange={(e) => setVaccineDate(e.target.value)}
                required
                className="h-10 bg-card"
              />
            </label>

            <label className="block space-y-2">
              <span className="block text-sm font-medium text-foreground">Próxima Dose (Opcional)</span>
              <Input
                type="date"
                value={vaccineNextDoseDate}
                onChange={(e) => setVaccineNextDoseDate(e.target.value)}
                className="h-10 bg-card"
              />
            </label>

            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="ghost" onClick={() => setIsVaccineModalOpen(false)} className="font-semibold">
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-9"
              >
                {isSubmitting ? 'Salvando...' : 'Registrar Vacina'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal - Cadastrar Medição de Peso (Wave 2) */}
      {isWeightModalOpen && (
        <Modal title="Registrar Medição de Peso" onClose={() => setIsWeightModalOpen(false)}>
          <form onSubmit={handleAddWeight} className="space-y-4 pt-1">
            <label className="block space-y-2">
              <span className="block text-sm font-medium text-foreground">Peso (kg)</span>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="Ex: 12.45"
                value={weightValue}
                onChange={(e) => setWeightValue(e.target.value)}
                required
                className="h-10 bg-card"
              />
            </label>

            <label className="block space-y-2">
              <span className="block text-sm font-medium text-foreground">Data da Medição</span>
              <Input
                type="date"
                value={weightDate}
                onChange={(e) => setWeightDate(e.target.value)}
                required
                className="h-10 bg-card"
              />
            </label>

            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="ghost" onClick={() => setIsWeightModalOpen(false)} className="font-semibold">
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-9"
              >
                {isSubmitting ? 'Salvando...' : 'Registrar Peso'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal - Aplicar Protocolo Vacinal */}
      {isApplyProtocolModalOpen && (
        <Modal title="Aplicar Protocolo Vacinal" onClose={() => setIsApplyProtocolModalOpen(false)}>
          <form onSubmit={handleApplyProtocol} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1 pt-1">
            <label className="block space-y-2">
              <span className="block text-sm font-medium text-foreground">Escolher Protocolo</span>
              {protocols.length === 0 ? (
                <div className="rounded-lg border alert-warning px-3 py-2.5 text-sm font-medium">
                  Nenhum protocolo compatível com a espécie "{pet.species}" encontrado. Configure novos protocolos nas Configurações da Clínica.
                </div>
              ) : (
                <select
                  className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground transition-[border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
                  value={selectedProtocolId}
                  onChange={(e) => setSelectedProtocolId(e.target.value)}
                  required
                >
                  {protocols.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              )}
            </label>

            <label className="block space-y-2">
              <span className="block text-sm font-medium text-foreground">Data de Início do Protocolo</span>
              <Input
                type="date"
                value={protocolStartDate}
                onChange={(e) => setProtocolStartDate(e.target.value)}
                required
                className="h-10 bg-card"
              />
            </label>

            {/* Preview of doses */}
            {protocolPreview.length > 0 && (
              <div className="space-y-2.5 border-t border-border pt-4">
                <span className="block text-sm font-medium text-foreground">Pré-visualização das doses geradas</span>
                <div className="max-h-[200px] space-y-1 overflow-y-auto rounded-lg border border-border bg-card p-2">
                  {protocolPreview.map((d, index) => (
                    <div key={index} className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm">
                      <span className="text-foreground">
                        <strong className="mr-1.5 font-semibold text-primary tabular-nums">#{d.doseOrder}</strong>
                        {d.name}
                      </span>
                      <span className="text-muted-foreground tabular-nums">
                        {d.date}
                        {d.doseOrder > 1 && ` (+${d.intervalDays}d)`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="ghost" onClick={() => setIsApplyProtocolModalOpen(false)} className="font-semibold">
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || protocols.length === 0}
                className="h-9"
              >
                {isSubmitting ? 'Aplicando...' : 'Aplicar Protocolo'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal - Confirmar Aplicação de Dose Agendada */}
      {isConfirmApplyModalOpen && (
        <Modal title={`Aplicar Vacina: ${confirmingVaccineName}`} onClose={() => setIsConfirmApplyModalOpen(false)}>
          <form onSubmit={handleConfirmApplyDose} className="space-y-4 pt-1">
            <label className="block space-y-2">
              <span className="block text-sm font-medium text-foreground">Data de Aplicação</span>
              <Input
                type="date"
                value={applyDate}
                onChange={(e) => setApplyDate(e.target.value)}
                required
                className="h-10 bg-card"
              />
            </label>

            <div className="grid grid-cols-2 gap-4">
              <label className="block space-y-2">
                <span className="block text-sm font-medium text-foreground">Lote (Opcional)</span>
                <Input
                  type="text"
                  placeholder="Ex: ABC1234"
                  value={lotNumber}
                  onChange={(e) => setLotNumber(e.target.value)}
                  className="h-10 bg-card"
                />
              </label>

              <label className="block space-y-2">
                <span className="block text-sm font-medium text-foreground">Fabricante (Opcional)</span>
                <Input
                  type="text"
                  placeholder="Ex: Zoetis, Boehringer"
                  value={manufacturer}
                  onChange={(e) => setManufacturer(e.target.value)}
                  className="h-10 bg-card"
                />
              </label>
            </div>

            <label className="block space-y-2">
              <span className="block text-sm font-medium text-foreground">Observações Clínicas (Opcional)</span>
              <textarea
                className="flex min-h-[90px] w-full rounded-lg border border-input bg-card px-3 py-2 text-sm leading-relaxed text-foreground transition-[border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
                placeholder="Insira detalhes adicionais sobre a aplicação (membro aplicado, reações rápidas, etc)..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>

            <div className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/40 px-4 py-3">
              <input
                type="checkbox"
                id="recalculate"
                checked={recalculateSubsequent}
                onChange={(e) => setRecalculateSubsequent(e.target.checked)}
                className="h-4 w-4 shrink-0 rounded border-input bg-card accent-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
              />
              <label htmlFor="recalculate" className="cursor-pointer text-sm text-foreground select-none">
                Recalcular automaticamente as datas das próximas doses deste protocolo
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="ghost" onClick={() => setIsConfirmApplyModalOpen(false)} className="font-semibold">
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-9"
              >
                {isSubmitting ? 'Registrando...' : 'Confirmar Aplicação'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Lightbox para Preview de Imagens */}
      {lightboxUrl && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-foreground/85" role="dialog" aria-modal="true" aria-label={lightboxName}>
          <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
            <span className="max-w-[60vw] truncate rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground select-none">
              {lightboxName}
            </span>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Fechar visualização" className="h-9 w-9 rounded-full border border-border bg-card p-0 text-foreground hover:bg-accent"
              onClick={() => {
                window.URL.revokeObjectURL(lightboxUrl)
                setLightboxUrl(null)
                setLightboxName('')
              }}
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
          <div className="max-w-[90vw] max-h-[85vh] p-2 relative flex items-center justify-center">
            <img
              src={lightboxUrl}
              alt={lightboxName}
              className="max-h-[80vh] max-w-full rounded-lg border border-border bg-card object-contain shadow-sm"
            />
          </div>
        </div>
      )}

      {/* Modais da Wave 3 e 4 (Fase 16B) */}
      {isPrescriptionModalOpen && (
        <CreatePrescriptionModal
          petId={pet.id}
          onClose={() => setIsPrescriptionModalOpen(false)}
          onCreated={async () => {
            setIsPrescriptionModalOpen(false)
            await loadPetData()
          }}
        />
      )}

      {isConsentTermModalOpen && (
        <CreateConsentTermModal
          pet={pet}
          onClose={() => setIsConsentTermModalOpen(false)}
          onCreated={async () => {
            setIsConsentTermModalOpen(false)
            await loadPetData()
          }}
        />
      )}

      {isPrintPreviewOpen && (
        <PrintPreviewModal
          document={selectedDocForPrint}
          type={printDocType}
          onClose={() => {
            setIsPrintPreviewOpen(false)
            setSelectedDocForPrint(null)
          }}
          onSigned={(signedDoc) => {
            setSelectedDocForPrint(signedDoc)
            refreshPetDataSilently()
          }}
          tutorName={pet.client?.name}
          tutorEmail={pet.client?.email}
          tutorPhone={pet.client?.phone}
          petName={pet.name}
          onShareSuccess={() => {
            refreshPetDataSilently()
          }}
        />
      )}

      {/* Modal de Compartilhamento Standalone a partir da Timeline */}
      {isShareModalOpen && pet.client && (
        <ShareDocumentModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          documentId={shareDocId}
          documentType={shareDocType}
          tutorName={pet.client.name}
          tutorEmail={pet.client.email}
          tutorPhone={pet.client.phone}
          petName={pet.name}
          onShareSuccess={() => {
            refreshPetDataSilently()
          }}
        />
      )}
    </div>
  )
}
