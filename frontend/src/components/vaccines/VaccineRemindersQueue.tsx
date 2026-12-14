import { useState, useEffect, type FormEvent } from 'react';
import { vaccinesApi } from '../../api/vaccines';
import type {
  UpcomingVaccineReminder,
  VaccineWindow,
} from '../../api/vaccines';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Modal } from '../Modal';
import { EmptyState } from '../EmptyState';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Filter,
  Loader2,
  Mail,
  MessageSquare,
  PawPrint,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Syringe,
  User,
  XCircle,
} from 'lucide-react';

interface VaccineRemindersQueueProps {
  onRefreshStats?: () => void;
}

export function VaccineRemindersQueue({ onRefreshStats }: VaccineRemindersQueueProps) {
  const [reminders, setReminders] = useState<UpcomingVaccineReminder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [activeWindow, setActiveWindow] = useState<'ALL' | VaccineWindow>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Manual Trigger Modal
  const [selectedReminder, setSelectedReminder] = useState<UpcomingVaccineReminder | null>(null);
  const [sendViaEmail, setSendViaEmail] = useState(true);
  const [sendViaWhatsapp, setSendViaWhatsapp] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  async function loadReminders() {
    setIsLoading(true);
    setError(null);
    try {
      const data = await vaccinesApi.getUpcomingReminders({
        window: activeWindow === 'ALL' ? undefined : (activeWindow as any),
        search: searchQuery.trim() || undefined,
      });
      setReminders(data);
    } catch {
      setError('Não foi possível carregar a fila de vacinas.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadReminders();
  }, [activeWindow]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    loadReminders();
  }

  function openTriggerModal(reminder: UpcomingVaccineReminder) {
    setSelectedReminder(reminder);
    setSendViaEmail(Boolean(reminder.pet.client.email));
    setSendViaWhatsapp(Boolean(reminder.pet.client.phone));
    setFeedbackMessage(null);
  }

  function closeTriggerModal() {
    setSelectedReminder(null);
    setIsSubmitting(false);
  }

  async function handleConfirmTrigger() {
    if (!selectedReminder) return;

    const channels: ('EMAIL' | 'WHATSAPP')[] = [];
    if (sendViaEmail && selectedReminder.pet.client.email) channels.push('EMAIL');
    if (sendViaWhatsapp && selectedReminder.pet.client.phone) channels.push('WHATSAPP');

    if (channels.length === 0) {
      setFeedbackMessage({
        type: 'error',
        text: 'Selecione pelo menos um canal de envio ativo com contato cadastrado.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await vaccinesApi.triggerReminder(selectedReminder.id, channels);
      setFeedbackMessage({
        type: 'success',
        text: res.message || 'Lembrete enviado com sucesso!',
      });
      setTimeout(() => {
        closeTriggerModal();
        loadReminders();
        if (onRefreshStats) onRefreshStats();
      }, 1200);
    } catch (err: any) {
      const message =
        err.response?.data?.message || 'Falha ao enfileirar notificação manual.';
      setFeedbackMessage({
        type: 'error',
        text: message,
      });
      setIsSubmitting(false);
    }
  }

  function getWindowBadge(window: VaccineWindow, daysUntilDue: number) {
    switch (window) {
      case 'OVERDUE':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold leading-none text-rose-700 dark:text-rose-300">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            Atrasada ({Math.abs(daysUntilDue)}d)
          </span>
        );
      case 'D0':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold leading-none text-amber-700 dark:text-amber-300">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            Vence Hoje
          </span>
        );
      case 'D-1':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-semibold leading-none text-primary">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            Vence Amanhã
          </span>
        );
      case 'D-7':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 text-xs font-medium leading-none text-secondary-foreground">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Em {daysUntilDue} dias
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 text-xs font-medium leading-none text-secondary-foreground">
            {daysUntilDue > 0 ? `Em ${daysUntilDue} dias` : 'Agendada'}
          </span>
        );
    }
  }

  function formatDate(dateStr: string) {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  return (
    <div className="space-y-4">
      {/* Top Filter and Search Bar */}
      <div className="flex flex-col items-stretch justify-between gap-3 rounded-lg border border-border bg-card p-3.5 md:flex-row md:items-center">
        {/* Quick Window Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant={activeWindow === 'ALL' ? 'default' : 'outline'}
            aria-pressed={activeWindow === 'ALL'}
            onClick={() => setActiveWindow('ALL')}
            className="h-9 px-3 text-xs"
          >
            Todas
          </Button>
          <Button
            size="sm"
            variant={activeWindow === 'D0' ? 'default' : 'outline'}
            aria-pressed={activeWindow === 'D0'}
            onClick={() => setActiveWindow('D0')}
className="h-9 px-3 text-xs"
          >
            D0 - Hoje
          </Button>
          <Button
            size="sm"
            variant={activeWindow === 'D-1' ? 'default' : 'outline'}
            aria-pressed={activeWindow === 'D-1'}
            onClick={() => setActiveWindow('D-1')}
            className="h-9 px-3 text-xs"
          >
            D-1 - Amanhã
          </Button>
          <Button
            size="sm"
            variant={activeWindow === 'D-7' ? 'default' : 'outline'}
            aria-pressed={activeWindow === 'D-7'}
            onClick={() => setActiveWindow('D-7')}
            className="h-9 px-3 text-xs"
          >
            D-7 - Próx. 7 dias
          </Button>
          <Button
            size="sm"
            variant={activeWindow === 'OVERDUE' ? 'default' : 'outline'}
            aria-pressed={activeWindow === 'OVERDUE'}
            onClick={() => setActiveWindow('OVERDUE')}
            className="h-9 px-3 text-xs"
          >
            Atrasadas
          </Button>
        </div>

        {/* Search input */}
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 max-w-sm w-full">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <label className="sr-only" htmlFor="vaccine-queue-search">
              Buscar pet, tutor ou telefone
            </label>
            <Input
              id="vaccine-queue-search"
              type="search"
              placeholder="Buscar pet, tutor ou telefone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 rounded-lg bg-background pl-9 text-sm shadow-none"
            />
          </div>
          <Button type="submit" size="sm" variant="secondary" className="h-9 px-3 text-xs">
            <Filter className="mr-1 h-3.5 w-3.5" aria-hidden="true" /> Filtrar
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={loadReminders}
            title="Recarregar fila"
            aria-label="Recarregar fila"
            className="h-9 w-9 px-0"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </Button>
        </form>
      </div>

      {/* Main Table / State View */}
      {isLoading ? (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-5 py-8">
          <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">Carregando fila de vacinas e lembretes...</p>
        </div>
      ) : error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-foreground">
          <span>{error}</span>
          <Button size="sm" variant="outline" className="h-9" onClick={loadReminders}>
            Tentar Novamente
          </Button>
        </div>
      ) : reminders.length === 0 ? (
        <EmptyState
          title="Nenhuma vacina nesta janela"
          description="Não encontramos doses agendadas ou em atraso para o filtro selecionado."
          icon={Syringe}
          actionLabel="Ver Todas as Doses"
          onAction={() => {
            setActiveWindow('ALL');
            setSearchQuery('');
          }}
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Paciente (Pet)</th>
                  <th scope="col" className="px-4 py-3 font-medium">Tutor & Contato</th>
                  <th scope="col" className="px-4 py-3 font-medium">Vacina & Protocolo</th>
                  <th scope="col" className="px-4 py-3 font-medium">Vencimento / Janela</th>
                  <th scope="col" className="px-4 py-3 font-medium">Última Notificação</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {reminders.map((reminder) => (
                  <tr
                    key={reminder.id}
                    className="transition-[background-color] duration-150 ease-out-strong hover:bg-accent/40"
                  >
                    {/* Pet */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <PawPrint className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-foreground leading-tight">
                            {reminder.pet.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {reminder.pet.species === 'DOG'
                              ? 'Cão'
                              : reminder.pet.species === 'CAT'
                              ? 'Gato'
                              : 'Outro'}
                            {reminder.pet.breed ? ` • ${reminder.pet.breed}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Tutor */}
                    <td className="px-4 py-3.5">
                      <div className="space-y-0.5">
                        <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                          <User className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                          {reminder.pet.client.name}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          {reminder.pet.client.phone ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                              <MessageSquare className="h-3 w-3" aria-hidden="true" />
                              {reminder.pet.client.phone}
                            </span>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">Sem tel.</span>
                          )}
                          {reminder.pet.client.email && (
                            <span className="inline-flex max-w-[140px] items-center gap-1 truncate text-[11px] text-muted-foreground">
                              <Mail className="h-3 w-3 shrink-0" aria-hidden="true" />
                              {reminder.pet.client.email}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Vacina & Protocolo */}
                    <td className="px-4 py-3.5">
                      <div>
                        <p className="flex items-center gap-1.5 font-medium text-foreground">
                          <Syringe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          {reminder.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {reminder.protocol
                            ? `${reminder.protocol.name}${
                                reminder.protocolDose
                                  ? ` (Dose ${reminder.protocolDose.doseOrder})`
                                  : ''
                              }`
                            : 'Dose Isolada'}
                        </p>
                      </div>
                    </td>

                    {/* Vencimento / Janela */}
                    <td className="px-4 py-3.5">
                      <div className="space-y-1">
                        <div className="text-xs font-medium text-foreground tabular-nums">
                          {formatDate(reminder.targetDate)}
                        </div>
                        <div>
                          {getWindowBadge(reminder.window, reminder.daysUntilDue)}
                        </div>
                      </div>
                    </td>

                    {/* Último Lembrete */}
                    <td className="px-4 py-3.5">
                      {reminder.lastNotification ? (
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1 text-xs">
                            {reminder.lastNotification.status === 'SENT' ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                            ) : reminder.lastNotification.status === 'FAILED' ? (
                              <XCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                            ) : (
                              <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                            )}
                            <span className="text-xs font-medium text-foreground">
                              {reminder.lastNotification.channel === 'WHATSAPP'
                                ? 'WhatsApp'
                                : 'E-mail'}
                              {' · '}
                              {reminder.lastNotification.status === 'SENT'
                                ? 'Enviado'
                                : reminder.lastNotification.status === 'FAILED'
                                ? 'Falhou'
                                : 'Pendente'}
                            </span>
                          </div>
                          <p className="text-[11px] text-muted-foreground tabular-nums">
                            {formatDate(
                              reminder.lastNotification.sentAt ||
                                reminder.lastNotification.createdAt,
                            )}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Nunca enviado
                        </span>
                      )}
                    </td>

                    {/* Ação: Disparar */}
                    <td className="px-4 py-3.5 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openTriggerModal(reminder)}
                        className="h-9 px-3 text-xs"
                      >
                        <Send className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        Disparar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de Disparo Manual de Lembrete */}
      {selectedReminder && (
        <Modal
          title="Disparo Manual de Lembrete Vacinal"
          onClose={closeTriggerModal}
        >
          <div className="space-y-4">
            {/* Resumo do Destinatário */}
            <dl className="divide-y divide-border rounded-lg border border-border bg-background px-3.5">
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-xs text-muted-foreground">Paciente:</dt>
                <dd className="text-xs font-semibold text-foreground">
                  {selectedReminder.pet.name} (
                  {selectedReminder.pet.species === 'DOG' ? 'Cão' : 'Gato'})
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-xs text-muted-foreground">Tutor:</dt>
                <dd className="text-xs font-medium text-foreground">
                  {selectedReminder.pet.client.name}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-xs text-muted-foreground">Vacina:</dt>
                <dd className="text-xs font-medium text-primary">
                  {selectedReminder.name}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-xs text-muted-foreground">Vencimento:</dt>
                <dd className="text-xs font-semibold text-foreground tabular-nums">
                  {formatDate(selectedReminder.targetDate)}
                </dd>
              </div>
            </dl>

            {/* Seleção de Canais */}
            <div className="space-y-2.5">
              <p className="text-sm font-medium text-foreground">
                Selecione os canais de envio:
              </p>

              {/* WhatsApp Meta Cloud API */}
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-[background-color,border-color] duration-150 ease-out-strong has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/60 ${
                  sendViaWhatsapp
                    ? 'border-primary/50 bg-primary/5'
                    : 'border-border bg-background hover:border-primary/30'
                } ${!selectedReminder.pet.client.phone ? 'cursor-not-allowed opacity-50' : ''}`}
              >
                <input
                  type="checkbox"
                  disabled={!selectedReminder.pet.client.phone}
                  checked={sendViaWhatsapp && Boolean(selectedReminder.pet.client.phone)}
                  onChange={(e) => setSendViaWhatsapp(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary focus-visible:outline-none"
                />
                <div className="flex-1">
                  <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                    <MessageSquare className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    WhatsApp Oficial (Meta Cloud API v20.0)
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    {selectedReminder.pet.client.phone
                      ? `Destinatário: ${selectedReminder.pet.client.phone}`
                      : 'Nenhum telefone cadastrado na ficha do tutor'}
                  </p>
                </div>
              </label>

              {/* Email SMTP */}
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-[background-color,border-color] duration-150 ease-out-strong has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/60 ${
                  sendViaEmail
                    ? 'border-primary/50 bg-primary/5'
                    : 'border-border bg-background hover:border-primary/30'
                } ${!selectedReminder.pet.client.email ? 'cursor-not-allowed opacity-50' : ''}`}
              >
                <input
                  type="checkbox"
                  disabled={!selectedReminder.pet.client.email}
                  checked={sendViaEmail && Boolean(selectedReminder.pet.client.email)}
                  onChange={(e) => setSendViaEmail(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary focus-visible:outline-none"
                />
                <div className="flex-1">
                  <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                    <Mail className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    E-mail (SMTP)
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    {selectedReminder.pet.client.email
                      ? `Destinatário: ${selectedReminder.pet.client.email}`
                      : 'Nenhum e-mail cadastrado na ficha do tutor'}
                  </p>
                </div>
              </label>
            </div>

            {/* Feedback messages */}
            {feedbackMessage && (
              <div
                role={feedbackMessage.type === 'error' ? 'alert' : 'status'}
                className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm font-medium text-foreground ${
                  feedbackMessage.type === 'success'
                    ? 'border-emerald-500/30 bg-emerald-500/10'
                    : 'border-destructive/40 bg-destructive/10'
                }`}
              >
                {feedbackMessage.type === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
                )}
                <span>{feedbackMessage.text}</span>
              </div>
            )}

            {/* Ações */}
            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                className="h-10"
                onClick={closeTriggerModal}
                disabled={isSubmitting}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={handleConfirmTrigger}
                disabled={isSubmitting || (!sendViaEmail && !sendViaWhatsapp)}
                className="h-10"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                    Enfileirando...
                  </>
                ) : (
                  <>
                    <Send className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    Enviar Lembrete Agora
                  </>
                )}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
