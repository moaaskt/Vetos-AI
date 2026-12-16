import { BadRequestException } from '@nestjs/common';

/**
 * Upload/servimento de imagens (logo da clínica e foto do animal).
 *
 * Regras de segurança:
 * - Só JPEG/PNG/WebP, validados por MIME declarado E por magic bytes
 *   (o cliente pode mentir o Content-Type da parte multipart).
 * - A extensão da chave gravada deriva do MIME validado, nunca do nome
 *   do arquivo enviado.
 * - A chave de storage é sempre gerada no servidor; ao servir/apagar,
 *   a chave persistida é conferida contra o prefixo esperado da clínica
 *   (defesa contra path traversal se o banco for adulterado).
 */

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB (logo e foto)

export const IMAGE_MIME_TO_EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const EXTENSION_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export interface UploadedImageFile {
  originalname?: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

function matchesMagicBytes(mimetype: string, buffer: Buffer): boolean {
  if (buffer.length < 12) return false;
  switch (mimetype) {
    case 'image/jpeg':
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/png':
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case 'image/webp':
      return (
        buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP'
      );
    default:
      return false;
  }
}

/**
 * Valida o arquivo recebido e devolve a extensão segura para a chave.
 * Lança BadRequestException com mensagem em pt-BR em qualquer problema.
 */
export function assertValidImage(
  file: UploadedImageFile | undefined | null,
  maxBytes: number = MAX_IMAGE_BYTES,
): { extension: string; mimetype: string } {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new BadRequestException('Nenhuma imagem foi enviada.');
  }
  const extension = IMAGE_MIME_TO_EXTENSION[file.mimetype];
  if (!extension) {
    throw new BadRequestException(
      'Formato de imagem inválido. Envie uma imagem JPEG, PNG ou WebP.',
    );
  }
  const size = file.size ?? file.buffer.length;
  if (size > maxBytes || file.buffer.length > maxBytes) {
    throw new BadRequestException(
      `Imagem muito pesada. O limite é de ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    );
  }
  if (!matchesMagicBytes(file.mimetype, file.buffer)) {
    throw new BadRequestException(
      'O conteúdo do arquivo não corresponde a uma imagem JPEG, PNG ou WebP válida.',
    );
  }
  return { extension, mimetype: file.mimetype };
}

/** Opções do FileInterceptor (multer) para imagens: limite + filtro de MIME. */
export function imageUploadOptions(maxBytes: number = MAX_IMAGE_BYTES) {
  return {
    limits: { fileSize: maxBytes },
    fileFilter: (
      _req: unknown,
      file: { mimetype: string },
      callback: (error: Error | null, acceptFile: boolean) => void,
    ) => {
      if (!IMAGE_MIME_TO_EXTENSION[file.mimetype]) {
        return callback(
          new BadRequestException(
            'Formato de imagem inválido. Envie uma imagem JPEG, PNG ou WebP.',
          ),
          false,
        );
      }
      callback(null, true);
    },
  };
}

/** Content-Type a partir da extensão da chave gravada no servidor. */
export function contentTypeForKey(key: string): string {
  const extension = key.split('.').pop()?.toLowerCase() ?? '';
  return EXTENSION_TO_MIME[extension] ?? 'application/octet-stream';
}

/**
 * Confere que a chave persistida está dentro do prefixo esperado
 * (ex.: `clinics/<clinicId>/branding/`) e não contém traversal.
 */
export function isKeyWithinPrefix(
  key: string | null | undefined,
  prefix: string,
): key is string {
  if (!key || typeof key !== 'string') return false;
  if (key.includes('..') || key.includes('\\') || key.startsWith('/')) {
    return false;
  }
  return key.startsWith(prefix) && key.length > prefix.length;
}
