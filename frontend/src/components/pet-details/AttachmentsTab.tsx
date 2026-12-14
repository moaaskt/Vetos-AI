import { useState } from 'react';
import { UploadCloud, Loader2, FileText, Download, Trash2 } from 'lucide-react';
import { Button } from '../ui/button';
import { Skeleton } from '../ui/skeleton';
import { type ClinicalAttachment } from '../../lib/api';
import { AttachmentThumbnail } from './AttachmentThumbnail';

interface AttachmentsTabProps {
  attachments: ClinicalAttachment[];
  attachmentsLoading: boolean;
  uploadProgress: number | null;
  onUploadFiles: (files: FileList) => void;
  onOpenPreview: (att: ClinicalAttachment) => void;
  onDownloadAttachment: (att: ClinicalAttachment) => void;
  onDeleteAttachment: (id: string, name: string) => void;
  formatDisplayDate: (dateStr: string, includeTime?: boolean) => string;
}

export function AttachmentsTab({
  attachments,
  attachmentsLoading,
  uploadProgress,
  onUploadFiles,
  onOpenPreview,
  onDownloadAttachment,
  onDeleteAttachment,
  formatDisplayDate,
}: AttachmentsTabProps) {
  const [isDragging, setIsDragging] = useState(false);

  return (
    <div className="space-y-6">
      {/* Dropzone de Upload */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files) {
            onUploadFiles(e.dataTransfer.files);
          }
        }}
        role="button"
        tabIndex={0}
        aria-label="Enviar arquivo: arraste e solte ou pressione Enter para selecionar"
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            document.getElementById('file-upload-input')?.click();
          }
        }}
        onClick={() => document.getElementById('file-upload-input')?.click()}
        className={`relative flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed bg-card p-8 text-center transition-[transform,background-color,color,border-color,opacity] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.99] ${
          isDragging
            ? 'border-primary bg-primary/5'
            : 'border-border hover:border-primary/50 hover:bg-accent/40'
        }`}
      >
        <input
          id="file-upload-input"
          type="file"
          accept=".pdf,image/jpeg,image/png,image/webp"
          onChange={(e) => {
            if (e.target.files) {
              onUploadFiles(e.target.files);
            }
          }}
          className="hidden"
        />

        <UploadCloud className="h-10 w-10 text-primary" aria-hidden="true" />
        <h3 className="mt-4 font-heading text-base font-semibold tracking-tight text-foreground">
          Arraste e solte arquivos aqui, ou clique para fazer upload
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Apenas arquivos PDF, PNG, JPG/JPEG e WEBP até 10 MB são aceitos.
        </p>

        {uploadProgress !== null && (
          <div className="absolute inset-x-0 bottom-0 flex flex-col space-y-2 rounded-b-lg border-t border-border bg-card p-4">
            <div className="flex items-center justify-between text-sm font-medium text-foreground">
              <span className="flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                Fazendo upload do arquivo...
              </span>
              <span className="tabular-nums">{uploadProgress}%</span>
            </div>
            <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
              <div
                className="h-1.5 rounded-full bg-primary transition-[width] duration-150 ease-out-strong"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Lista de Anexos */}
      <div className="space-y-4">
        <h3 className="flex items-baseline gap-2 font-heading text-base font-semibold tracking-tight text-foreground">
          Arquivos anexados
          <span className="text-sm font-normal text-muted-foreground tabular-nums">{attachments.length}</span>
        </h3>

        {attachmentsLoading ? (
          <div className="flex flex-col gap-4">
            <Skeleton className="h-20 w-full rounded-lg bg-muted" />
            <Skeleton className="h-20 w-full rounded-lg bg-muted" />
          </div>
        ) : attachments.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card p-6 py-12 text-center">
            <FileText className="mb-2 h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <h4 className="text-sm font-semibold text-foreground">Nenhum exame ou anexo localizado</h4>
            <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Arraste e solte seus arquivos PDF ou de imagem aqui, ou clique para fazer upload do primeiro anexo deste pet.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {attachments.map((att) => {
              const isImage = att.mimeType.startsWith('image/');
              const sizeInMB = (att.fileSize / (1024 * 1024)).toFixed(2);
              const displaySize =
                att.fileSize > 1024 * 1024
                  ? `${sizeInMB} MB`
                  : `${(att.fileSize / 1024).toFixed(1)} KB`;

              return (
                <div
                  key={att.id}
                  className="group/card flex flex-col justify-between rounded-lg border border-border bg-card p-4 transition-[transform,background-color,color,border-color,opacity] duration-150 ease-out-strong hover:border-primary/40"
                >
                  <div className="flex items-start gap-4">
                    {/* Thumbnail do Anexo */}
                    <div
                      className={isImage ? 'cursor-pointer' : ''}
                      onClick={() => isImage && onOpenPreview(att)}
                    >
                      <AttachmentThumbnail att={att} />
                    </div>

                    {/* Detalhes do Anexo */}
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-col gap-0.5">
                        <h4
                          onClick={() => isImage && onOpenPreview(att)}
                          className={`truncate text-sm font-semibold leading-snug text-foreground select-none ${
                            isImage ? 'cursor-pointer hover:text-primary hover:underline' : ''
                          }`}
                          title={att.originalFileName}
                        >
                          {att.originalFileName}
                        </h4>
                        {att.notes && (
                          <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                            {att.notes}
                          </p>
                        )}
                      </div>

                      {/* Badges de Metadados */}
                      <div className="flex flex-wrap gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
                            att.mimeType === 'application/pdf'
                              ? 'border-destructive/25 bg-destructive/10 text-destructive'
                              : 'border-primary/25 bg-primary/10 text-primary'
                          }`}
                        >
                          {att.mimeType === 'application/pdf' ? 'Documento PDF' : 'Imagem'}
                        </span>

                        {att.clinicalRecordId && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-600/25 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            Vínculo clínico
                          </span>
                        )}
                      </div>

                      {/* Tamanho e Data */}
                      <div className="flex items-center gap-2.5 text-xs text-muted-foreground tabular-nums">
                        <span className="flex items-center gap-1">{displaySize}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          {att.createdAt ? formatDisplayDate(att.createdAt, false) : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Ações */}
                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                    <div className="text-xs text-muted-foreground select-none">
                      {att.mimeType.split('/')[1]?.toUpperCase()}
                    </div>
                    <div className="flex items-center gap-2">
                      {isImage && (
                        <Button
                          onClick={() => onOpenPreview(att)}
                          variant="ghost"
                          size="sm"
                          className="h-9 gap-1 rounded-lg px-3 text-sm font-medium text-primary hover:bg-primary/10 hover:text-primary"
                        >
                          Visualizar
                        </Button>
                      )}
                      <Button
                        onClick={() => onDownloadAttachment(att)}
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Baixar arquivo"
                        title="Baixar arquivo"
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                      <Button
                        onClick={() => onDeleteAttachment(att.id, att.originalFileName)}
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive" aria-label="Remover anexo"
                        title="Remover anexo"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
