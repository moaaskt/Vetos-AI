import { useState } from 'react'
import { X, Printer, ShieldCheck, Loader2, CheckCircle2 } from 'lucide-react'
import { Button } from './ui/button'
import { PrintProntuario } from './print/PrintProntuario'
import { PrintReceita } from './print/PrintReceita'
import { PrintTermo } from './print/PrintTermo'
import { api } from '../lib/api'
import { ShareDocumentModal } from './ShareDocumentModal'

type PrintPreviewModalProps = {
  document: any
  type: 'prescription' | 'consentTerm' | 'prontuario'
  onClose: () => void
  onSigned?: (signedDocument: any) => void
  tutorName?: string
  tutorEmail?: string | null
  tutorPhone?: string | null
  petName?: string
  onShareSuccess?: () => void
}

export function PrintPreviewModal({
  document,
  type,
  onClose,
  onSigned,
  tutorName,
  tutorEmail,
  tutorPhone,
  petName,
  onShareSuccess,
}: PrintPreviewModalProps) {
  const [currentDoc, setCurrentDoc] = useState(document)
  const [isSigning, setIsSigning] = useState(false)
  const [justSigned, setJustSigned] = useState(false)
  const [error, setError] = useState('')
  const [isShareOpen, setIsShareOpen] = useState(false)

  const isSigned = type === 'prontuario' || currentDoc?.status === 'SIGNED'

  async function handleSign() {
    setIsSigning(true)
    setError('')
    try {
      const endpoint =
        type === 'prescription'
          ? `/prescriptions/${currentDoc.id}/sign`
          : `/consent-terms/${currentDoc.id}/sign`
          
      const response = await api.post(endpoint)
      setCurrentDoc(response.data)
      setJustSigned(true)
      if (onSigned) {
        onSigned(response.data)
      }
    } catch (err) {
      setError('Falha ao assinar o documento. Por favor, verifique a conexão e tente novamente.')
    } finally {
      setIsSigning(false)
    }
  }

  function handlePrint() {
    window.print()
  }

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-slate-950 animate-in fade-in-0 duration-200">
      {/* Barra de Ferramentas Superior Fixa (Não imprimível via CSS) */}
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-6 py-4 print:hidden">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
            <Printer className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-heading text-sm font-semibold tracking-[-0.02em] text-slate-50">Visualização de Impressão</h2>
            <p className="text-xs text-slate-400">
              {type === 'prontuario' ? 'Prontuário Consolidado' : type === 'prescription' ? 'Receita Médica' : 'Termo de Consentimento'}
            </p>
          </div>
        </div>

        {error && (
          <div className="hidden max-w-sm truncate rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 md:block" role="alert">
            {error}
          </div>
        )}

        {justSigned && (
          <div className="hidden items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 animate-in fade-in-0 duration-200 md:flex">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Documento assinado com sucesso
          </div>
        )}

        <div className="flex items-center gap-3">
          {/* Botão de Assinar Documento */}
          {!isSigned && (
            <Button
              onClick={handleSign}
              disabled={isSigning}
              className="h-9 gap-1.5"
            >
              {isSigning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              {isSigning ? 'Assinando...' : 'Assinar Documento'}
            </Button>
          )}

          {/* Botão de Imprimir */}
          <Button
            onClick={handlePrint}
            disabled={!isSigned}
            className="h-9 gap-1.5"
            title={!isSigned ? 'Assine o documento para liberar a impressão' : 'Imprimir'}
          >
            <Printer className="h-4 w-4" />
            Imprimir
          </Button>

          {/* Botão de Compartilhar / Enviar ao Tutor */}
          {isSigned && type !== 'prontuario' && tutorName && (
            <Button
              onClick={() => setIsShareOpen(true)}
              variant="outline"
              className="h-9 gap-1.5"
            >
              ✉ Enviar ao Tutor
            </Button>
          )}

          {/* Botão Fechar */}
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 text-slate-400 transition-[transform,background-color,color] duration-150 ease-out-strong hover:bg-slate-800 hover:text-slate-50 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
            title="Fechar Visualização (Cancelar Emissão)"
            aria-label="Fechar Visualização (Cancelar Emissão)"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {error && (
        <div className="mx-6 mt-4 block rounded-lg border border-rose-500/25 bg-rose-500/10 p-3 text-xs font-medium text-rose-300 md:hidden" role="alert">
          {error}
        </div>
      )}

      {justSigned && (
        <div className="mx-6 mt-4 flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-300 animate-in fade-in-0 duration-200 md:hidden">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Documento assinado com sucesso
        </div>
      )}

      {/* Visualizador do Layout do Documento */}
      <div className="flex flex-1 justify-center overflow-y-auto p-8 print:p-0 print:bg-white">
        <div className="overflow-hidden rounded-lg border border-slate-800 shadow-sm printable-container print:shadow-none print:border-none print:rounded-none">
          {type === 'prontuario' && <PrintProntuario pet={currentDoc} />}
          {type === 'prescription' && <PrintReceita prescription={currentDoc} />}
          {type === 'consentTerm' && <PrintTermo consentTerm={currentDoc} />}
        </div>
      </div>

      {/* Modal de Compartilhamento Standalone */}
      {tutorName && (
        <ShareDocumentModal
          isOpen={isShareOpen}
          onClose={() => setIsShareOpen(false)}
          documentId={currentDoc.id}
          documentType={type === 'prescription' ? 'prescription' : 'consent-term'}
          tutorName={tutorName}
          tutorEmail={tutorEmail}
          tutorPhone={tutorPhone}
          petName={petName || ''}
          onShareSuccess={onShareSuccess}
        />
      )}
    </div>
  )
}
