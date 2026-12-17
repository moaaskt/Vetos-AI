import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateVaccineDto } from './dto/create-vaccine.dto';
import {
  CreateVaccineProtocolDto,
  CreateVaccineProtocolDoseDto,
} from './dto/create-vaccine-protocol.dto';
import { ApplyVaccineProtocolDto } from './dto/apply-vaccine-protocol.dto';
import { ApplyScheduledDoseDto } from './dto/apply-scheduled-dose.dto';
import PDFDocument from 'pdfkit';
import { PassThrough } from 'stream';

export function normalizeSpecies(species?: string): 'DOG' | 'CAT' | 'OTHER' {
  if (!species) return 'OTHER';
  const clean = species.trim().toLowerCase();
  if (
    [
      'cão',
      'cao',
      'canina',
      'canino',
      'dog',
      'cachorro',
      'cadela',
      'cadelas',
      'cachorros',
    ].some((term) => clean.includes(term))
  ) {
    return 'DOG';
  }
  if (
    ['gato', 'gata', 'felino', 'felina', 'cat', 'gatos', 'gatas'].some((term) =>
      clean.includes(term),
    )
  ) {
    return 'CAT';
  }
  return 'OTHER';
}

@Injectable()
export class VaccinesService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  async create(clinicId: string, data: CreateVaccineDto) {
    // Valida se o pet pertence à clínica logada
    const pet = await this.prisma.pet.findFirst({
      where: {
        id: data.petId,
        clinicId,
      },
    });

    if (!pet) {
      throw new NotFoundException('Paciente não encontrado nesta clínica.');
    }

    return this.prisma.vaccineRecord.create({
      data: {
        name: data.name,
        date: new Date(data.date),
        nextDoseDate: data.nextDoseDate ? new Date(data.nextDoseDate) : null,
        petId: data.petId,
        clinicId,
      },
    });
  }

  async remove(clinicId: string, id: string) {
    const result = await this.prisma.vaccineRecord.deleteMany({
      where: {
        id,
        clinicId,
      },
    });

    if (result.count === 0) {
      throw new NotFoundException(
        'Registro de vacina não encontrado ou não pertencente a esta clínica.',
      );
    }

    return { success: true };
  }

  async generateCertificateStream(
    clinicId: string,
    petId: string,
  ): Promise<{ stream: NodeJS.ReadableStream; petName: string }> {
    const pet = await this.prisma.pet.findFirst({
      where: {
        id: petId,
        clinicId,
      },
      include: {
        client: true,
        vaccineRecords: {
          orderBy: {
            date: 'asc',
          },
        },
      },
    });

    if (!pet) {
      throw new NotFoundException('Paciente não encontrado nesta clínica.');
    }

    const clinic = await this.prisma.clinic.findUnique({
      where: {
        id: clinicId,
      },
    });

    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const stream = new PassThrough();
    doc.pipe(stream);

    // Cabeçalho da Clínica
    if (clinic) {
      doc.fontSize(16).text(clinic.name.toUpperCase(), { align: 'center' });
      const addressText = [
        clinic.address || '',
        clinic.phone ? `Tel: ${clinic.phone}` : '',
      ]
        .filter(Boolean)
        .join(' - ');
      if (addressText) {
        doc.fontSize(9).text(addressText, { align: 'center' });
      }
      doc.moveDown(1.5);
    }

    // Título Principal
    doc.fontSize(22).text('CERTIFICADO DE VACINAÇÃO', {
      align: 'center',
      underline: true,
    });
    doc.moveDown(2);

    // Dados do Pet e do Proprietário
    doc
      .fontSize(12)
      .text('DADOS DO PACIENTE E PROPRIETÁRIO', { underline: true });
    doc.moveDown(0.5);

    const clientName = pet.client?.name || 'Não informado';
    const clientPhone = pet.client?.phone || 'Não informado';

    doc.fontSize(10).text(`Proprietário: ${clientName}`);
    doc.text(`Telefone: ${clientPhone}`);
    doc.text(`Paciente (Pet): ${pet.name}`);
    doc.text(`Espécie: ${pet.species}`);
    if (pet.breed) {
      doc.text(`Raça: ${pet.breed}`);
    }
    if (pet.age) {
      doc.text(`Idade: ${pet.age} ano(s)`);
    }
    doc.moveDown(2);

    // Tabela de Vacinas
    doc.fontSize(12).text('HISTÓRICO VACINAL', { underline: true });
    doc.moveDown(1);

    const vaccineRecords = pet.vaccineRecords || [];

    if (vaccineRecords.length === 0) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(10)
        .text('Nenhum registro de vacinação encontrado para este paciente.');
      doc.font('Helvetica');
    } else {
      // Cabeçalho da tabela
      const startX = 50;
      let currentY = doc.y;

      doc.fontSize(10);
      doc.text('Vacina', startX, currentY);
      doc.text('Data de Aplicação', startX + 200, currentY);
      doc.text('Próxima Dose', startX + 350, currentY);

      // Linha horizontal abaixo do cabeçalho da tabela
      doc
        .moveTo(startX, currentY + 15)
        .lineTo(550, currentY + 15)
        .stroke();
      doc.moveDown(1.5);

      vaccineRecords.forEach((vac) => {
        currentY = doc.y;
        if (currentY > 700) {
          doc.addPage();
          currentY = 50;
        }

        const dateStr = new Date(vac.date).toLocaleDateString('pt-BR');
        const nextDoseStr = vac.nextDoseDate
          ? new Date(vac.nextDoseDate).toLocaleDateString('pt-BR')
          : '---';

        doc.text(vac.name, startX, currentY);
        doc.text(dateStr, startX + 200, currentY);
        doc.text(nextDoseStr, startX + 350, currentY);
        doc.moveDown(1.2);
      });
    }

    doc.moveDown(3);

    // Espaço para Assinatura do Responsável Técnico
    const endY = doc.y;
    if (endY > 700) {
      doc.addPage();
    }
    doc
      .moveTo(150, doc.y + 40)
      .lineTo(450, doc.y + 40)
      .stroke();
    doc
      .fontSize(9)
      .text(
        'Assinatura do Médico Veterinário / Responsável Técnico',
        50,
        doc.y + 45,
        { align: 'center' },
      );

    // Rodapé de geração
    const timestampStr = new Date().toLocaleString('pt-BR');
    doc
      .font('Helvetica-Oblique')
      .fontSize(8)
      .text(`Documento gerado em: ${timestampStr}`, 50, 750, {
        align: 'right',
      });
    doc.font('Helvetica');

    doc.end();

    return { stream, petName: pet.name };
  }

  // --- MÉTODOS DE PROTOCOLOS VACINAIS (Fase 14B.2) ---

  private validateProtocolData(data: CreateVaccineProtocolDto): void {
    if (!data?.name?.trim()) {
      throw new BadRequestException('Informe o nome do protocolo.');
    }
    if (!data?.species?.trim()) {
      throw new BadRequestException('Informe a espécie do protocolo.');
    }
    if (!Array.isArray(data.doses) || data.doses.length === 0) {
      throw new BadRequestException(
        'O protocolo precisa de pelo menos uma dose.',
      );
    }
    const orders = new Set<number>();
    for (const dose of data.doses) {
      if (!dose?.vaccineName?.trim()) {
        throw new BadRequestException('Informe o nome da vacina de cada dose.');
      }
      if (!Number.isInteger(dose.doseOrder) || dose.doseOrder < 1) {
        throw new BadRequestException(
          'A ordem de cada dose deve ser um número inteiro a partir de 1.',
        );
      }
      if (orders.has(dose.doseOrder)) {
        throw new BadRequestException(
          'Há doses com a mesma ordem no protocolo. Ajuste a ordem das doses.',
        );
      }
      orders.add(dose.doseOrder);
      if (
        !Number.isInteger(dose.intervalDays) ||
        dose.intervalDays < 0 ||
        dose.intervalDays > 3650
      ) {
        throw new BadRequestException(
          'O intervalo entre doses deve ser um número inteiro de dias entre 0 e 3650.',
        );
      }
    }
  }

  async createProtocol(clinicId: string, data: CreateVaccineProtocolDto) {
    this.validateProtocolData(data);
    return this.prisma.vaccineProtocol
      .create({
        data: {
          name: data.name,
          species: normalizeSpecies(data.species),
          clinicId,
          doses: {
            create: data.doses.map((dose: CreateVaccineProtocolDoseDto) => ({
              vaccineName: dose.vaccineName,
              doseOrder: dose.doseOrder,
              intervalDays: dose.intervalDays,
            })),
          },
        },
        include: {
          doses: {
            orderBy: {
              doseOrder: 'asc',
            },
          },
        },
      })
      .then((p) => ({
        ...p,
        species: normalizeSpecies(p.species),
      }));
  }

  async findAllProtocols(clinicId: string) {
    const protocols = await this.prisma.vaccineProtocol.findMany({
      where: {
        clinicId,
      },
      include: {
        doses: {
          orderBy: {
            doseOrder: 'asc',
          },
        },
      },
      orderBy: {
        name: 'asc',
      },
    });

    return protocols.map((p) => ({
      ...p,
      species: normalizeSpecies(p.species),
    }));
  }

  async findOneProtocol(clinicId: string, id: string) {
    const protocol = await this.prisma.vaccineProtocol.findFirst({
      where: {
        id,
        clinicId,
      },
      include: {
        doses: {
          orderBy: {
            doseOrder: 'asc',
          },
        },
      },
    });

    if (!protocol) {
      throw new NotFoundException('Protocolo vacinal não encontrado.');
    }

    return {
      ...protocol,
      species: normalizeSpecies(protocol.species),
    };
  }

  async updateProtocol(
    clinicId: string,
    id: string,
    data: CreateVaccineProtocolDto,
  ) {
    this.validateProtocolData(data);
    // Valida existência e isolamento por clínica
    await this.findOneProtocol(clinicId, id);

    // Recria as doses dentro de uma transação: se a atualização falhar,
    // as doses antigas não são perdidas.
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.vaccineProtocolDose.deleteMany({
        where: {
          protocolId: id,
        },
      });
      return tx.vaccineProtocol.update({
        where: {
          id,
        },
        data: {
          name: data.name,
          species: normalizeSpecies(data.species),
          doses: {
            create: data.doses.map((dose: CreateVaccineProtocolDoseDto) => ({
              vaccineName: dose.vaccineName,
              doseOrder: dose.doseOrder,
              intervalDays: dose.intervalDays,
            })),
          },
        },
        include: {
          doses: {
            orderBy: {
              doseOrder: 'asc',
            },
          },
        },
      });
    });
    return {
      ...updated,
      species: normalizeSpecies(updated.species),
    };
  }

  async removeProtocol(clinicId: string, id: string) {
    const protocol = await this.findOneProtocol(clinicId, id);

    await this.prisma.vaccineProtocol.delete({
      where: {
        id: protocol.id,
      },
    });

    return { success: true };
  }

  async applyProtocol(clinicId: string, data: ApplyVaccineProtocolDto) {
    // Valida pet
    const pet = await this.prisma.pet.findFirst({
      where: {
        id: data.petId,
        clinicId,
      },
    });

    if (!pet) {
      throw new NotFoundException('Paciente não encontrado nesta clínica.');
    }

    // Valida protocolo
    const protocol = await this.prisma.vaccineProtocol.findFirst({
      where: {
        id: data.protocolId,
        clinicId,
      },
      include: {
        doses: {
          orderBy: {
            doseOrder: 'asc',
          },
        },
      },
    });

    if (!protocol) {
      throw new NotFoundException('Protocolo vacinal não encontrado.');
    }

    if (protocol.doses.length === 0) {
      throw new NotFoundException(
        'Este protocolo não possui doses configuradas.',
      );
    }

    const createdRecords = [];
    let currentBaseDate = new Date(data.startDate);

    for (const dose of protocol.doses) {
      // Calcula a data esperada para esta dose.
      // Se for a primeira dose, ela é aplicada a partir da startDate
      // Doses seguintes são calculadas somando o intervalo à data da dose anterior.
      if (dose.doseOrder > 1) {
        const nextDate = new Date(currentBaseDate.getTime());
        nextDate.setDate(nextDate.getDate() + dose.intervalDays);
        currentBaseDate = nextDate;
      } else {
        // Primeira dose: se tiver intervalDays, soma à startDate, senão usa a startDate direta
        if (dose.intervalDays > 0) {
          const nextDate = new Date(currentBaseDate.getTime());
          nextDate.setDate(nextDate.getDate() + dose.intervalDays);
          currentBaseDate = nextDate;
        }
      }

      const record = await this.prisma.vaccineRecord.create({
        data: {
          name: dose.vaccineName,
          date: currentBaseDate,
          status: 'SCHEDULED',
          protocolId: protocol.id,
          protocolDoseId: dose.id,
          petId: pet.id,
          clinicId,
        },
      });

      createdRecords.push(record);
    }

    return createdRecords;
  }

  async applyScheduledDose(
    clinicId: string,
    vaccineRecordId: string,
    data: ApplyScheduledDoseDto,
  ) {
    const record = await this.prisma.vaccineRecord.findFirst({
      where: {
        id: vaccineRecordId,
        clinicId,
      },
    });

    if (!record) {
      throw new NotFoundException('Registro de vacina não encontrado.');
    }

    // Validação de sequência do protocolo vacinal (Phase 14B.2E)
    if (record.protocolId && record.protocolDoseId) {
      const currentDose = await this.prisma.vaccineProtocolDose.findUnique({
        where: {
          id: record.protocolDoseId,
        },
      });

      if (currentDose) {
        const siblingRecords = await this.prisma.vaccineRecord.findMany({
          where: {
            petId: record.petId,
            protocolId: record.protocolId,
          },
          include: {
            protocolDose: true,
          },
        });

        const hasPendingPreviousDose = siblingRecords.some(
          (r) =>
            r.status === 'SCHEDULED' &&
            r.protocolDose &&
            r.protocolDose.doseOrder < currentDose.doseOrder,
        );

        if (hasPendingPreviousDose) {
          throw new BadRequestException(
            'Esta dose não pode ser aplicada ainda. Existem etapas anteriores pendentes.',
          );
        }
      }
    }

    const appliedDate = new Date(data.date);

    // Atualiza a dose atual para APPLIED
    const updatedRecord = await this.prisma.vaccineRecord.update({
      where: {
        id: vaccineRecordId,
      },
      data: {
        status: 'APPLIED',
        date: appliedDate,
        lotNumber: data.lotNumber || null,
        manufacturer: data.manufacturer || null,
        appliedById: data.appliedById || null,
        notes: data.notes || null,
      },
    });

    // Se solicitado o recálculo subsequente e a dose faz parte de um protocolo
    if (
      data.recalculateSubsequent &&
      record.protocolId &&
      record.protocolDoseId
    ) {
      const currentDose = await this.prisma.vaccineProtocolDose.findUnique({
        where: {
          id: record.protocolDoseId,
        },
      });

      if (currentDose) {
        // Busca todas as vacinas futuras associadas a esse protocolo no pet
        const subsequentRecords = await this.prisma.vaccineRecord.findMany({
          where: {
            petId: record.petId,
            protocolId: record.protocolId,
            status: 'SCHEDULED',
          },
          include: {
            protocolDose: true,
          },
        });

        // Ordena as vacinas baseando-se no doseOrder da dose do protocolo
        const sortedSubsequent = subsequentRecords
          .filter(
            (rec) =>
              rec.protocolDose &&
              rec.protocolDose.doseOrder > currentDose.doseOrder,
          )
          .sort(
            (a, b) =>
              (a.protocolDose?.doseOrder || 0) -
              (b.protocolDose?.doseOrder || 0),
          );

        let lastDate = appliedDate;

        for (const subRecord of sortedSubsequent) {
          const interval = subRecord.protocolDose?.intervalDays || 0;
          const nextDate = new Date(lastDate.getTime());
          nextDate.setDate(nextDate.getDate() + interval);

          await this.prisma.vaccineRecord.update({
            where: {
              id: subRecord.id,
            },
            data: {
              date: nextDate,
            },
          });

          lastDate = nextDate;
        }
      }
    }

    return updatedRecord;
  }

  // --- FILA DE LEMBRETES E OPERAÇÃO VACINAL (Fase 14B) ---

  async getUpcomingReminders(
    clinicId: string,
    filter?: {
      window?: 'D0' | 'D-1' | 'D-7' | 'OVERDUE' | 'ALL';
      search?: string;
    },
  ) {
    const searchFilter = filter?.search?.trim()
      ? {
          OR: [
            {
              name: {
                contains: filter.search.trim(),
                mode: 'insensitive' as const,
              },
            },
            {
              pet: {
                name: {
                  contains: filter.search.trim(),
                  mode: 'insensitive' as const,
                },
              },
            },
            {
              pet: {
                client: {
                  name: {
                    contains: filter.search.trim(),
                    mode: 'insensitive' as const,
                  },
                },
              },
            },
            {
              pet: {
                client: {
                  phone: {
                    contains: filter.search.trim(),
                    mode: 'insensitive' as const,
                  },
                },
              },
            },
            {
              pet: {
                client: {
                  email: {
                    contains: filter.search.trim(),
                    mode: 'insensitive' as const,
                  },
                },
              },
            },
          ],
        }
      : {};

    const records = await this.prisma.vaccineRecord.findMany({
      where: {
        clinicId,
        OR: [
          { status: 'SCHEDULED' },
          { status: 'APPLIED', nextDoseDate: { not: null } },
        ],
        ...searchFilter,
      },
      include: {
        pet: {
          include: {
            client: true,
          },
        },
        protocol: true,
        protocolDose: true,
        notificationLogs: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 3,
        },
      },
    });

    const now = new Date();
    const utcYear = now.getUTCFullYear();
    const utcMonth = now.getUTCMonth();
    const utcDate = now.getUTCDate();

    const d0Start = new Date(Date.UTC(utcYear, utcMonth, utcDate, 0, 0, 0, 0));
    const d0End = new Date(
      Date.UTC(utcYear, utcMonth, utcDate, 23, 59, 59, 999),
    );

    const d1Start = new Date(
      Date.UTC(utcYear, utcMonth, utcDate + 1, 0, 0, 0, 0),
    );
    const d1End = new Date(
      Date.UTC(utcYear, utcMonth, utcDate + 1, 23, 59, 59, 999),
    );

    const d7Start = new Date(
      Date.UTC(utcYear, utcMonth, utcDate + 7, 0, 0, 0, 0),
    );
    const d7End = new Date(
      Date.UTC(utcYear, utcMonth, utcDate + 7, 23, 59, 59, 999),
    );

    const mapped = records.map((record) => {
      const targetDate =
        record.status === 'SCHEDULED' ? record.date : record.nextDoseDate!;
      const targetTime = targetDate.getTime();

      let windowTag: 'D0' | 'D-1' | 'D-7' | 'OVERDUE' | 'UPCOMING';
      if (targetTime < d0Start.getTime()) {
        windowTag = 'OVERDUE';
      } else if (
        targetTime >= d0Start.getTime() &&
        targetTime <= d0End.getTime()
      ) {
        windowTag = 'D0';
      } else if (
        targetTime >= d1Start.getTime() &&
        targetTime <= d1End.getTime()
      ) {
        windowTag = 'D-1';
      } else if (
        targetTime >= d7Start.getTime() &&
        targetTime <= d7End.getTime()
      ) {
        windowTag = 'D-7';
      } else {
        windowTag = 'UPCOMING';
      }

      const diffMs = targetDate.getTime() - d0Start.getTime();
      const daysUntilDue = Math.round(diffMs / (24 * 60 * 60 * 1000));

      const lastNotification = record.notificationLogs[0]
        ? {
            id: record.notificationLogs[0].id,
            channel: record.notificationLogs[0].channel,
            status: record.notificationLogs[0].status,
            sentAt: record.notificationLogs[0].sentAt,
            createdAt: record.notificationLogs[0].createdAt,
          }
        : null;

      return {
        id: record.id,
        name: record.name,
        date: record.date,
        nextDoseDate: record.nextDoseDate,
        targetDate,
        status: record.status,
        window: windowTag,
        daysUntilDue,
        lotNumber: record.lotNumber,
        manufacturer: record.manufacturer,
        pet: {
          id: record.pet.id,
          name: record.pet.name,
          species: record.pet.species,
          breed: record.pet.breed,
          client: {
            id: record.pet.client.id,
            name: record.pet.client.name,
            email: record.pet.client.email,
            phone: record.pet.client.phone,
          },
        },
        protocol: record.protocol
          ? { id: record.protocol.id, name: record.protocol.name }
          : null,
        protocolDose: record.protocolDose
          ? { doseOrder: record.protocolDose.doseOrder }
          : null,
        lastNotification,
      };
    });

    const filtered = mapped.filter((item) => {
      if (!filter?.window || filter.window === 'ALL') return true;
      if (filter.window === 'D0') return item.window === 'D0';
      if (filter.window === 'D-1') return item.window === 'D-1';
      if (filter.window === 'D-7') {
        return (
          item.window === 'D-7' ||
          (item.daysUntilDue >= 2 && item.daysUntilDue <= 7)
        );
      }
      if (filter.window === 'OVERDUE') return item.window === 'OVERDUE';
      return true;
    });

    filtered.sort(
      (a, b) =>
        new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime(),
    );

    return filtered;
  }

  async triggerManualReminder(
    clinicId: string,
    vaccineId: string,
    channels?: ('EMAIL' | 'WHATSAPP')[],
  ) {
    const vaccine = await this.prisma.vaccineRecord.findFirst({
      where: {
        id: vaccineId,
        clinicId,
      },
      include: {
        pet: {
          include: {
            client: true,
          },
        },
        clinic: true,
      },
    });

    if (!vaccine) {
      throw new NotFoundException(
        'Registro de vacina não encontrado nesta clínica.',
      );
    }

    const client = vaccine.pet?.client;
    if (!client) {
      throw new BadRequestException('Paciente não possui tutor vinculado.');
    }

    const targetDate =
      vaccine.status === 'SCHEDULED'
        ? vaccine.date
        : vaccine.nextDoseDate || vaccine.date;
    const formattedDate = targetDate.toLocaleDateString('pt-BR');

    let selectedChannels = channels;
    if (!selectedChannels || selectedChannels.length === 0) {
      selectedChannels =
        await this.notificationsService.getActiveChannelsForEvent(
          clinicId,
          'VACCINE_REMINDER_DAY',
        );
    }

    if (!selectedChannels || selectedChannels.length === 0) {
      selectedChannels = [];
      if (client.email) selectedChannels.push('EMAIL');
      if (client.phone) selectedChannels.push('WHATSAPP');
    }

    if (selectedChannels.length === 0) {
      throw new BadRequestException(
        'Nenhum canal de notificação disponível para este tutor.',
      );
    }

    const dispatched: string[] = [];
    const clientName = client.name;
    const petName = vaccine.pet.name;
    const vaccineName = vaccine.name;
    const clinicName = vaccine.clinic?.name || 'Clínica Veterinária';

    for (const channel of selectedChannels) {
      const to = channel === 'EMAIL' ? client.email : client.phone;
      if (!to) {
        continue;
      }

      const defaultBody = `Olá ${clientName}, lembramos que a vacina ${vaccineName} de ${petName} está programada para ${formattedDate}. Atenciosamente, ${clinicName}`;

      await this.notificationsService.enqueueNotification({
        clinicId,
        channel,
        to,
        event: 'VACCINE_REMINDER_DAY',
        subject: `Lembrete de Vacinação: ${vaccineName} - ${petName}`,
        body: defaultBody,
        vaccineRecordId: vaccine.id,
        petId: vaccine.petId,
        clientId: client.id,
        clientName,
        petName,
        vaccineName,
        clinicName,
        nextDoseDate: targetDate,
      });

      dispatched.push(channel);
    }

    if (dispatched.length === 0) {
      throw new BadRequestException(
        'Não foi possível disparar lembrete. Verifique se o tutor possui e-mail ou telefone cadastrado.',
      );
    }

    return {
      success: true,
      vaccineId: vaccine.id,
      channels: dispatched,
      message: `Lembrete enfileirado com sucesso para ${dispatched.join(', ')}.`,
    };
  }

  async getConversionAnalytics(clinicId: string, days = 30) {
    const periodDays = Number(days) || 30;
    const sinceDate = new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000);
    const now = new Date();
    const fifteenDaysAgo = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);

    const [
      totalNotificationsSent,
      appliedDosesCount,
      overdueCount,
      criticalOverdueCount,
      sentLogsWithRecord,
    ] = await Promise.all([
      this.prisma.notificationLog.count({
        where: {
          clinicId,
          event: {
            in: [
              'VACCINE_REMINDER_DAY',
              'VACCINE_REMINDER_1D',
              'VACCINE_REMINDER_7D',
              'VACCINE_EXPIRATION',
            ],
          },
          status: 'SENT',
          createdAt: { gte: sinceDate },
        },
      }),
      this.prisma.vaccineRecord.count({
        where: {
          clinicId,
          status: 'APPLIED',
          updatedAt: { gte: sinceDate },
        },
      }),
      this.prisma.vaccineRecord.count({
        where: {
          clinicId,
          status: 'SCHEDULED',
          date: { lt: now },
        },
      }),
      this.prisma.vaccineRecord.count({
        where: {
          clinicId,
          status: 'SCHEDULED',
          date: { lt: fifteenDaysAgo },
        },
      }),
      this.prisma.notificationLog.findMany({
        where: {
          clinicId,
          status: 'SENT',
          vaccineRecordId: { not: null },
          createdAt: { gte: sinceDate },
        },
        select: {
          vaccineRecordId: true,
          vaccineRecord: {
            select: {
              status: true,
            },
          },
        },
      }),
    ]);

    const uniqueRecords = new Map<string, string>();
    for (const log of sentLogsWithRecord) {
      if (log.vaccineRecordId && log.vaccineRecord) {
        uniqueRecords.set(log.vaccineRecordId, log.vaccineRecord.status);
      }
    }

    const notifiedVaccinesCount = uniqueRecords.size;
    let appliedAfterNotificationCount = 0;
    for (const status of uniqueRecords.values()) {
      if (status === 'APPLIED') {
        appliedAfterNotificationCount++;
      }
    }

    const conversionRate =
      notifiedVaccinesCount > 0
        ? Math.round(
            (appliedAfterNotificationCount / notifiedVaccinesCount) * 100,
          )
        : 0;

    return {
      days: periodDays,
      totalNotificationsSent,
      appliedDosesCount,
      overdueCount,
      criticalOverdueCount,
      notifiedVaccinesCount,
      appliedAfterNotificationCount,
      conversionRate,
    };
  }
}
