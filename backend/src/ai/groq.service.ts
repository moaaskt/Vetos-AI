import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Groq from 'groq-sdk';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../encryption/encryption.service';

export interface GroqChatCompletionParams {
  messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
  /** Override explícito de modelo. Sem ele, resolve pelo tier (configuração central). */
  model?: string;
  /** primary = qualidade (copiloto/prontuário); light = tarefas leves (mensagem/resumo). */
  tier?: 'primary' | 'light';
  temperature?: number;
  maxTokens?: number;
  responseFormat?: { type: 'json_object' };
  timeoutMs?: number;
}

@Injectable()
export class GroqService {
  private readonly logger = new Logger(GroqService.name);
  private readonly DEFAULT_TIMEOUT_MS = 15000;
  // Wave 0 da Phase 19: llama-3.1/3.3 saíram do free tier da Groq (ago/2026).
  // Substitutos oficiais: gpt-oss-120b (qualidade) e gpt-oss-20b (leve).
  // Modelo é configuração central: GROQ_MODEL_PRIMARY / GROQ_MODEL_LIGHT no .env.
  private readonly FALLBACK_MODELS = {
    primary: 'openai/gpt-oss-120b',
    light: 'openai/gpt-oss-20b',
  } as const;
  // gpt-oss é modelo de raciocínio: sem folga de max_tokens a resposta
  // visível pode vir truncada pelo raciocínio interno.
  private readonly REASONING_MIN_TOKENS = { primary: 3000, light: 1024 } as const;
  // Teto diário de chamadas de IA por clínica (protege o free tier da demo:
  // 1.000 req/dia por organização). AI_DAILY_CALL_LIMIT_PER_CLINIC=0 desliga.
  private readonly DEFAULT_DAILY_CALL_LIMIT = 200;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly encryptionService: EncryptionService,
  ) {}

  /**
   * Resolve a API Key com suporte multi-tenant:
   * 1. Chave própria da clínica configurada em NotificationConfig (descriptografada)
   * 2. Fallback para GROQ_API_KEY central do sistema no .env
   */
  async resolveApiKey(clinicId?: string): Promise<string | null> {
    if (clinicId) {
      try {
        const config = await this.prisma.notificationConfig.findUnique({
          where: { clinicId },
          select: { groqApiKeyEncrypted: true },
        });

        if (config?.groqApiKeyEncrypted) {
          return this.encryptionService.decrypt(config.groqApiKeyEncrypted);
        }
      } catch (err: any) {
        this.logger.warn(
          `Falha ao recuperar chave Groq customizada da clínica ${clinicId}. Recorrendo à chave global do sistema: ${err.message}`,
        );
      }
    }

    const globalKey = this.configService.get<string>('GROQ_API_KEY');
    return globalKey || null;
  }

  /**
   * Instancia o cliente da Groq com a credencial resolvida.
   */
  async getClient(clinicId?: string): Promise<Groq | null> {
    const apiKey = await this.resolveApiKey(clinicId);
    if (!apiKey) {
      this.logger.warn(
        'Nenhuma chave de API da Groq encontrada (nem na clínica nem nas variáveis centrais GROQ_API_KEY).',
      );
      return null;
    }

    return new Groq({ apiKey });
  }

  resolveModel(params: GroqChatCompletionParams): string {
    if (params.model) return params.model;
    const tier = params.tier ?? 'primary';
    const envKey = tier === 'light' ? 'GROQ_MODEL_LIGHT' : 'GROQ_MODEL_PRIMARY';
    return this.configService.get<string>(envKey) || this.FALLBACK_MODELS[tier];
  }

  private resolveMaxTokens(params: GroqChatCompletionParams, model: string): number {
    const requested = params.maxTokens ?? 1500;
    if (!model.includes('gpt-oss')) return requested;
    const tier = params.tier ?? 'primary';
    return Math.max(requested, this.REASONING_MIN_TOKENS[tier]);
  }

  private dailyCallLimit(): number {
    const raw = this.configService.get<string>('AI_DAILY_CALL_LIMIT_PER_CLINIC');
    const parsed = raw === undefined ? NaN : Number(raw);
    return Number.isFinite(parsed) && parsed >= 0
      ? parsed
      : this.DEFAULT_DAILY_CALL_LIMIT;
  }

  /** true se a clínica já bateu o teto diário. Falha de leitura não bloqueia (fallback gracioso). */
  private async isOverDailyLimit(clinicId?: string): Promise<boolean> {
    const limit = this.dailyCallLimit();
    if (!clinicId || limit === 0) return false;
    try {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const used = await this.prisma.aiUsageLog.count({
        where: { clinicId, createdAt: { gte: startOfDay } },
      });
      return used >= limit;
    } catch (err: any) {
      this.logger.warn(`Falha ao conferir teto diário de IA: ${err.message}`);
      return false;
    }
  }

  /** Auditoria de uso por clínica. Nunca quebra o fluxo principal. */
  private async recordUsage(entry: {
    clinicId?: string;
    model: string;
    tier: string;
    status: 'SUCCESS' | 'ERROR' | 'TIMEOUT' | 'NO_KEY' | 'DAILY_LIMIT';
    promptTokens?: number | null;
    completionTokens?: number | null;
    totalTokens?: number | null;
    latencyMs: number;
  }): Promise<void> {
    try {
      await this.prisma.aiUsageLog.create({
        data: { ...entry, clinicId: entry.clinicId ?? null },
      });
    } catch (err: any) {
      this.logger.warn(`Falha ao registrar auditoria de IA: ${err.message}`);
    }
  }

  /**
   * Executa chamada de inferência à Groq com timeout de 15s e fallback gracioso.
   * NUNCA lança exceção fatal que quebre o fluxo da aplicação.
   */
  async chatCompletion(
    params: GroqChatCompletionParams,
    clinicId?: string,
  ): Promise<string | null> {
    const timeout = params.timeoutMs ?? this.DEFAULT_TIMEOUT_MS;
    const tier = params.tier ?? 'primary';
    const model = this.resolveModel(params);
    const startedAt = Date.now();

    if (await this.isOverDailyLimit(clinicId)) {
      this.logger.warn(
        `Teto diário de IA atingido para a clínica ${clinicId}; chamada não executada.`,
      );
      await this.recordUsage({
        clinicId, model, tier, status: 'DAILY_LIMIT', latencyMs: Date.now() - startedAt,
      });
      return null;
    }

    try {
      const client = await this.getClient(clinicId);
      if (!client) {
        await this.recordUsage({
          clinicId, model, tier, status: 'NO_KEY', latencyMs: Date.now() - startedAt,
        });
        return null;
      }

      const abortController = new AbortController();
      const timeoutId = setTimeout(() => {
        abortController.abort();
      }, timeout);

      try {
        const response = await client.chat.completions.create(
          {
            model,
            messages: params.messages,
            temperature: params.temperature ?? 0.3,
            max_tokens: this.resolveMaxTokens(params, model),
            response_format: params.responseFormat,
          },
          {
            signal: abortController.signal,
          },
        );

        clearTimeout(timeoutId);

        await this.recordUsage({
          clinicId,
          model,
          tier,
          status: 'SUCCESS',
          promptTokens: response.usage?.prompt_tokens ?? null,
          completionTokens: response.usage?.completion_tokens ?? null,
          totalTokens: response.usage?.total_tokens ?? null,
          latencyMs: Date.now() - startedAt,
        });
        const choice = response.choices?.[0]?.message?.content;
        return choice ?? null;
      } catch (apiError: any) {
        clearTimeout(timeoutId);

        if (abortController.signal.aborted) {
          this.logger.error(
            `Timeout de ${timeout}ms excedido na chamada à API Groq (modelo: ${model}). Falha tratada silenciosamente.`,
          );
        } else {
          this.logger.error(
            `Erro durante inferência no Groq (${model}): ${apiError.message}`,
          );
        }

        await this.recordUsage({
          clinicId,
          model,
          tier,
          status: abortController.signal.aborted ? 'TIMEOUT' : 'ERROR',
          latencyMs: Date.now() - startedAt,
        });
        return null;
      }
    } catch (unexpectedError: any) {
      this.logger.error(
        `Erro inesperado no GroqService: ${unexpectedError.message}`,
      );
      return null;
    }
  }
}
