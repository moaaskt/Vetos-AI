/**
 * Lê um segredo obrigatório do ambiente.
 *
 * Sem fallback literal: se a variável faltar (ou estiver com o placeholder
 * do .env.example), o backend falha na subida com mensagem clara em vez de
 * operar com um segredo conhecido/publicado no repositório.
 */
const PLACEHOLDER_PREFIXES = ['troque-', 'change-me', 'placeholder'];

export function requiredSecret(name: string): string {
  const value = process.env[name]?.trim();

  if (
    !value ||
    PLACEHOLDER_PREFIXES.some((prefix) =>
      value.toLowerCase().startsWith(prefix),
    )
  ) {
    throw new Error(
      `${name} não definida (ou ainda com placeholder). ` +
        `Gere um valor novo com "openssl rand -hex 32" e defina ${name} no .env ` +
        `antes de subir o backend. Não existe valor padrão seguro para segredo.`,
    );
  }

  return value;
}
