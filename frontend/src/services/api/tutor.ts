import { api } from '../../lib/api';

/**
 * Contrato real do backend do tutor (whitelist explícita no
 * TutorPetsService): photoKey/logoKey NUNCA saem da API — foto e logo são
 * expostos só como hasPhoto/hasLogo + stream autenticado (blob Bearer).
 */

export interface TimelineEvent {
  /**
   * Id do registro de origem. Para ATTACHMENT é o id do anexo
   * (AttachmentsProvider: id = clinicalAttachment.id, subtitle =
   * originalFileName) — é o attachmentId do download autenticado.
   */
  id: string;
  type: 'APPOINTMENT' | 'VACCINE' | 'WEIGHT' | 'PRESCRIPTION' | 'ATTACHMENT' | 'CONSENT';
  occurredAt: string;
  title: string;
  subtitle?: string;
  description?: string;
  icon: string;
  tone?: 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'neutral';
  action?: {
    label: string;
    href: string;
  };
}

export interface TutorProfile {
  id: string;
  name: string;
  primaryEmail?: string;
  primaryWhatsapp?: string;
  preferredChannel: string;
  locale: string;
  timezone: string;
  cpf?: string;
}

/** Clínica como vem na listagem (GET /tutor/pets). */
export interface TutorClinicSummary {
  id: string;
  name: string;
  hasLogo: boolean;
}

/** Clínica como vem no detalhe (GET /tutor/pets/:id), sem reminderPreferences. */
export interface TutorClinicDetails extends TutorClinicSummary {
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  openingHours?: unknown;
  timezone: string;
  dateFormat: string;
}

export interface TutorPet {
  id: string;
  name: string;
  species: string;
  breed?: string | null;
  age?: number | null;
  hasPhoto: boolean;
  clinic: TutorClinicSummary;
}

export interface TutorPetDetails extends Omit<TutorPet, 'clinic'> {
  createdAt: string;
  clinic: TutorClinicDetails;
  client?: { name: string } | null;
  allergies?: { id: string; name: string }[];
  weightRecords?: { id: string; weight: number; date: string }[];
  appointments?: {
    id: string;
    date: string;
    reason?: string | null;
    status: string;
  }[];
}

function filenameFromContentDisposition(header: unknown): string | null {
  if (typeof header !== 'string') return null;
  const match = header.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export interface TutorSessionResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tutor: { id: string; publicId: string };
}

export const tutorApi = {
  /**
   * Acesso rápido de demonstração: o backend emite a sessão do tutor demo
   * designado (sem parâmetros — não dá para escolher outro tutor/clínica).
   */
  demoSession: async (): Promise<TutorSessionResponse> => {
    const response = await api.post('/tutor/auth/demo-session');
    return response.data;
  },

  getProfile: async (): Promise<TutorProfile> => {
    const response = await api.get('/tutor/me');
    return response.data;
  },

  getPets: async (): Promise<TutorPet[]> => {
    const response = await api.get('/tutor/pets');
    return response.data;
  },

  getPetDetails: async (id: string): Promise<TutorPetDetails> => {
    const response = await api.get(`/tutor/pets/${id}`);
    return response.data;
  },

  getPetTimeline: async (id: string): Promise<TimelineEvent[]> => {
    const response = await api.get(`/tutor/pets/${id}/timeline`);
    return response.data;
  },

  /**
   * Stream da foto do animal acessível ao tutor (Bearer do tutor, escopado
   * aos pets permitidos; 404 sem foto). Só chamar quando hasPhoto — o
   * PetAvatar já garante isso na fonte 'tutor'.
   */
  fetchPetPhotoObjectUrl: async (petId: string): Promise<string> => {
    const response = await api.get(`/tutor/pets/${petId}/photo`, { responseType: 'blob' });
    return URL.createObjectURL(response.data as Blob);
  },

  /**
   * Stream da logo da clínica acessível ao tutor (Bearer do tutor, só
   * clínicas vinculadas; 404 sem logo). Só chamar quando hasLogo.
   */
  fetchClinicLogoObjectUrl: async (clinicId: string): Promise<string> => {
    const response = await api.get(`/tutor/clinics/${clinicId}/logo`, {
      responseType: 'blob',
    });
    return URL.createObjectURL(response.data as Blob);
  },

  /**
   * Download de exame/anexo visível ao tutor. Âncora simples não manda o
   * Bearer, então busca o blob autenticado e devolve com o nome do arquivo
   * (Content-Disposition; o chamador pode cair para o subtitle do evento).
   */
  downloadAttachment: async (
    petId: string,
    attachmentId: string,
  ): Promise<{ blob: Blob; filename: string | null }> => {
    const response = await api.get(
      `/tutor/pets/${petId}/attachments/${attachmentId}/download`,
      { responseType: 'blob' },
    );
    return {
      blob: response.data as Blob,
      filename: filenameFromContentDisposition(response.headers['content-disposition']),
    };
  },

  /** Revoga a sessão no backend (idempotente). Best-effort no logout. */
  logout: async (refreshToken: string): Promise<void> => {
    await api.post('/tutor/auth/logout', { refreshToken });
  },
};
