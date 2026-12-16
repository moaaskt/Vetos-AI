import * as express from 'express';
import { Readable } from 'stream';

/**
 * Envia uma imagem autenticada (logo/foto) com cache privado curto e ETag.
 * A URL é estável (troca de imagem mantém a rota), por isso o cache é
 * curto e revalidável: se o ETag mudou, o cliente recebe a nova imagem.
 */
export function sendAuthenticatedImage(
  req: express.Request,
  res: express.Response,
  image: { stream: Readable; contentType: string; etag: string },
): void {
  res.set({
    'Content-Type': image.contentType,
    'Cache-Control': 'private, max-age=300, must-revalidate',
    ETag: image.etag,
    'Content-Disposition': 'inline',
  });
  if (req.headers['if-none-match'] === image.etag) {
    image.stream.destroy();
    res.status(304).end();
    return;
  }
  image.stream.pipe(res);
}
