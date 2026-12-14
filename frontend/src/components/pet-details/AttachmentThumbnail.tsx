import { useState, useEffect } from 'react';
import { FileText, Loader2, ImageIcon } from 'lucide-react';
import { api, type ClinicalAttachment } from '../../lib/api';

export function AttachmentThumbnail({ att }: { att: ClinicalAttachment }) {
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    const isImage = att.mimeType.startsWith('image/');

    if (!isImage) return;

    async function fetchThumbnail() {
      setLoading(true);
      setError(false);
      try {
        const response = await api.get(`/attachments/${att.id}/download`, {
          responseType: 'blob',
        });
        if (!active) return;
        const blob = new Blob([response.data], { type: att.mimeType });
        createdUrl = window.URL.createObjectURL(blob);
        setThumbUrl(createdUrl);
      } catch (err) {
        if (active) {
          setError(true);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchThumbnail();

    return () => {
      active = false;
      if (createdUrl) {
        window.URL.revokeObjectURL(createdUrl);
      }
    };
  }, [att.id, att.mimeType]);

  const isImage = att.mimeType.startsWith('image/');

  if (!isImage) {
    return (
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-destructive/20 bg-destructive/10 text-destructive">
        <FileText className="h-6 w-6" aria-hidden="true" />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-border bg-muted">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />
      </div>
    );
  }

  if (error || !thumbUrl) {
    return (
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
        <ImageIcon className="h-6 w-6" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={thumbUrl}
      alt={att.originalFileName}
      className="h-14 w-14 shrink-0 rounded-lg border border-border object-cover"
    />
  );
}
