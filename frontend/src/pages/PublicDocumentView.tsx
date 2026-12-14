import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { PrintReceita } from '../components/print/PrintReceita'
import { PrintTermo } from '../components/print/PrintTermo'
import type { Prescription, ConsentTerm } from '../lib/api'
import { AlertTriangle, Check, Printer, ShieldCheck } from 'lucide-react'

type DocumentPayload = {
  documentType: 'RECEITA_MEDICA' | 'TERMO_DE_CONSENTIMENTO'
  document: any
}

export function PublicDocumentView() {
  const { hash } = useParams<{ hash: string }>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<DocumentPayload | null>(null)

  const [tutorName, setTutorName] = useState('')
  const [tutorCpf, setTutorCpf] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const formatCpf = (value: string) => {
    const cleanValue = value.replace(/\D/g, '').slice(0, 11)
    return cleanValue
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})/, '$1-$2')
      .replace(/(-\d{2})\d+?$/, '$1')
  }

  const isValidCpf = (cpf: string): boolean => {
    const cleanCpf = cpf.replace(/\D/g, '')
    if (cleanCpf.length !== 11) return false
    if (/^(\d)\1{10}$/.test(cleanCpf)) return false

    let sum = 0
    let remainder

    for (let i = 1; i <= 9; i++) {
      sum += parseInt(cleanCpf.substring(i - 1, i), 10) * (11 - i)
    }
    remainder = (sum * 10) % 11
    if (remainder === 10 || remainder === 11) remainder = 0
    if (remainder !== parseInt(cleanCpf.substring(9, 10), 10)) return false

    sum = 0
    for (let i = 1; i <= 10; i++) {
      sum += parseInt(cleanCpf.substring(i - 1, i), 10) * (12 - i)
    }
    remainder = (sum * 10) % 11
    if (remainder === 10 || remainder === 11) remainder = 0
    if (remainder !== parseInt(cleanCpf.substring(10, 11), 10)) return false

    return true
  }

  const handleTutorSign = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!agreed) {
      setSubmitError('Você deve concordar com os termos para continuar.')
      return
    }
    if (!tutorName.trim() || !tutorCpf.trim()) {
      setSubmitError('Por favor, preencha todos os campos.')
      return
    }

    if (!isValidCpf(tutorCpf)) {
      setSubmitError('Por favor, informe um CPF válido.')
      return
    }

    try {
      setSubmitting(true)
      setSubmitError(null)
      const response = await api.post(`/verify/${hash}/tutor-sign`, {
        name: tutorName,
        cpf: tutorCpf,
      })
      setData((prev) => prev ? { ...prev, document: response.data } : null)
    } catch (err: any) {
      console.error('Erro ao assinar termo:', err)
      setSubmitError(
        err.response?.data?.message || 'Ocorreu um erro ao registrar sua assinatura.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  useEffect(() => {
    async function loadDocument() {
      try {
        setLoading(true)
        setError(null)
        // Chamada ao novo endpoint público do backend
        const response = await api.get(`/verify/${hash}/details`)
        setData(response.data)
      } catch (err: any) {
        console.error('Erro ao carregar documento:', err)
        setError(
          err.response?.data?.message ||
            'Não foi possível encontrar ou validar o documento solicitado.'
        )
      } finally {
        setLoading(false)
      }
    }

    if (hash) {
      loadDocument()
    }
  }, [hash])

  const handlePrint = () => {
    window.print()
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6 font-sans text-foreground">
        <div className="flex flex-col items-center space-y-4" aria-busy="true">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-muted border-t-primary" aria-hidden="true"></div>
          <p className="text-sm text-muted-foreground">
            Verificando e carregando assinatura digital...
          </p>
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6 font-sans text-foreground">
        <div role="alert" className="w-full max-w-md space-y-6 rounded-lg border border-border bg-card p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="font-heading text-xl font-semibold tracking-[-0.02em] text-foreground">Documento Inválido</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {error || 'O link acessado é inválido ou o documento não está mais ativo.'}
            </p>
          </div>
          <div className="border-t border-border pt-4 text-sm text-muted-foreground">
            Em caso de dúvidas, entre em contato com a clínica emitente.
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen select-none flex-col items-center justify-start bg-background p-4 font-sans text-foreground md:p-8">
      {/* Barra de Ações Standalone - Ocultada na Impressão */}
      <div className="mb-6 flex w-full max-w-[21cm] flex-col items-center justify-between gap-4 rounded-lg border border-border bg-card p-4 print:hidden sm:flex-row">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Check className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="text-left">
            <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Documento Autenticado
            </p>
            <h2 className="mt-0.5 text-base font-semibold leading-tight text-foreground">
              {data.documentType === 'RECEITA_MEDICA' ? 'Receita Médica Veterinária' : 'Termo de Consentimento Livre'}
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Documento válido e registrado digitalmente
            </p>
          </div>
        </div>
        <button
          onClick={handlePrint}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-5 sm:w-auto text-sm font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Imprimir Documento
        </button>
      </div>

      {/* Conteúdo do Documento Reutilizando as Telas de Impressão */}
      <div className="flex w-full max-w-[21cm] justify-center overflow-hidden rounded-lg border border-border bg-white">
        {data.documentType === 'RECEITA_MEDICA' ? (
          <PrintReceita prescription={data.document as Prescription} />
        ) : (
          <PrintTermo consentTerm={data.document as ConsentTerm} />
        )}
      </div>

      {data.documentType === 'TERMO_DE_CONSENTIMENTO' && (
        <div className="w-full max-w-[21cm] mt-6 print:hidden">
          {!data.document.tutorSigned ? (
            <div className="rounded-lg border border-border bg-card p-6">
              <h3 className="mb-1.5 font-heading text-base font-semibold tracking-[-0.02em] text-foreground">Assinatura Eletrônica do Tutor</h3>
              <p className="mb-5 text-sm leading-relaxed text-muted-foreground">
                Por favor, preencha os dados abaixo para confirmar seu consentimento e registrar a assinatura eletrônica do documento.
              </p>
              
              <form onSubmit={handleTutorSign} className="space-y-4 text-left">
                {submitError && (
                  <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
                    {submitError}
                  </div>
                )}
                
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    id="agree-checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-input accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
                  />
                  <label htmlFor="agree-checkbox" className="cursor-pointer select-none text-sm font-medium leading-relaxed text-foreground">
                    Declaro que li e concordo com os termos descritos acima.
                  </label>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="tutor-name" className="mb-1.5 block text-sm font-medium text-foreground">
                      Nome Completo
                    </label>
                    <input
                      type="text"
                      id="tutor-name"
                      value={tutorName}
                      onChange={(e) => setTutorName(e.target.value)}
                      placeholder="Seu nome completo"
                      disabled={submitting}
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30"
                    />
                  </div>
                  <div>
                    <label htmlFor="tutor-cpf" className="mb-1.5 block text-sm font-medium text-foreground">
                      CPF do Tutor
                    </label>
                    <input
                      type="text"
                      id="tutor-cpf"
                      value={tutorCpf}
                      onChange={(e) => setTutorCpf(formatCpf(e.target.value))}
                      placeholder="000.000.000-00"
                      disabled={submitting}
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30"
                    />
                  </div>
                </div>
                
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
                >
                  {!submitting && <Check className="h-4 w-4" aria-hidden="true" />}
                  {submitting ? 'Registrando Assinatura...' : 'Aceitar e Assinar Termo'}
                </button>
              </form>
            </div>
          ) : (
            <div className="rounded-lg border border-primary/30 bg-primary/10 p-5 text-left">
              <div className="mb-3 flex items-center gap-2.5 text-primary">
                <Check className="h-5 w-5" aria-hidden="true" />
                <h3 className="text-base font-semibold text-foreground">Termo Assinado Eletronicamente pelo Tutor</h3>
              </div>
              <div className="grid grid-cols-1 gap-3 text-sm text-foreground md:grid-cols-2">
                <div>
                  <span className="font-semibold">Assinante:</span> {data.document.tutorSignatureName}
                </div>
                <div>
                  <span className="font-semibold">CPF:</span> {data.document.tutorSignatureCpf}
                </div>
                <div>
                  <span className="font-semibold">Data/Hora:</span> {data.document.tutorSignedAt ? new Date(data.document.tutorSignedAt).toLocaleString('pt-BR') : ''}
                </div>
                <div>
                  <span className="font-semibold">Endereço IP:</span> {data.document.tutorSignatureIp}
                </div>
                <div className="mt-1 break-all text-xs leading-relaxed text-muted-foreground md:col-span-2">
                  <span className="font-semibold text-foreground">Dispositivo/Navegador:</span> {data.document.tutorSignatureUserAgent}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CSS Vanilla Embutido para Ocultar Barra de Ações e Forçar Layout na Impressão */}
      <style>{`
        @media print {
          body {
            background: white !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .print\\:hidden {
            display: none !important;
          }
          div.min-h-screen {
            background: white !important;
            padding: 0 !important;
            margin: 0 !important;
            min-height: auto !important;
            box-shadow: none !important;
          }
          div.max-w-\\[21cm\\] {
            max-width: 100% !important;
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
          }
        }
      `}</style>
    </div>
  )
}
