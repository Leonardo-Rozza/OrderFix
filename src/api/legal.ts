import { isAxiosError } from 'axios';
import { z } from 'zod';
import { apiClient, publicClient } from './axios';

/** Error code the backend answers when a submitted document id is no longer the current one. */
export const LEGAL_OUTDATED_CODE = 'DOCUMENTOS_LEGALES_DESACTUALIZADOS';

const instant = z.iso.datetime({ offset: true });
const documentType = z.enum(['TERMINOS', 'PRIVACIDAD']);

const documentSchema = z.object({
  id: z.number().int().positive(),
  tipo: documentType,
  version: z.string().min(1),
  titulo: z.string().min(1),
  sha256: z.string().min(1),
  publicadoEn: instant,
  contenido: z.string(),
});

const acceptanceSchema = z.object({
  id: z.number().int().positive(),
  documentoId: z.number().int().positive(),
  tipo: documentType,
  version: z.string().min(1),
  titulo: z.string().min(1),
  sha256: z.string().min(1),
  contexto: z.enum(['REGISTRO', 'REACEPTACION']),
  aceptadoEn: instant,
});

export type LegalDocument = z.infer<typeof documentSchema>;
export type LegalDocumentType = LegalDocument['tipo'];
export type LegalAcceptance = z.infer<typeof acceptanceSchema>;

/** Public reader route of the current document of a type. */
export const legalPath = (tipo: LegalDocumentType) => (tipo === 'TERMINOS' ? '/terminos' : '/privacidad');

/** Identifies an exact set of versions, so consent given to one set never carries over to another. */
export const documentSetKey = (documents: LegalDocument[]) => documents.map(({ id }) => id).sort((a, b) => a - b).join(',');

/** Terms first everywhere: the server answers in alphabetical order. */
const parseDocuments = (data: unknown): LegalDocument[] =>
  z.array(documentSchema).parse(data).sort((a, b) => Number(b.tipo === 'TERMINOS') - Number(a.tipo === 'TERMINOS'));

/**
 * Public: an empty list means nothing is published and the app behaves as before.
 * A backend without this endpoint answers 403 or 404, which means the same. This is safe:
 * the backend rejects any registration that lacks the published documents.
 */
export const getPublishedDocuments = async (signal?: AbortSignal): Promise<LegalDocument[]> => {
  try {
    const { data } = await publicClient.get<unknown>('/legales/documentos', { signal, timeout: 15_000 });
    return parseDocuments(data);
  } catch (error) {
    if (isAxiosError(error) && [403, 404].includes(error.response?.status ?? 0)) return [];
    throw error;
  }
};

/** Public: any published or historical version by id (404 when it does not exist). */
export const getLegalDocument = async (id: number, signal?: AbortSignal): Promise<LegalDocument> => {
  const { data } = await publicClient.get<unknown>(`/legales/documentos/${id}`, { signal, timeout: 15_000 });
  return documentSchema.parse(data);
};

/** Documents the signed-in user has not accepted yet. */
export const getPendingDocuments = async (signal?: AbortSignal): Promise<LegalDocument[]> => {
  const { data } = await apiClient.get<unknown>('/legales/pendientes', { signal, timeout: 15_000, errorMode: 'inline' });
  return parseDocuments(data);
};

/** Acceptance history of the signed-in user, newest first. */
export const getAcceptances = async (signal?: AbortSignal): Promise<LegalAcceptance[]> => {
  const { data } = await apiClient.get<unknown>('/legales/aceptaciones', { signal, timeout: 15_000, errorMode: 'inline' });
  return z.array(acceptanceSchema).parse(data);
};

/** Idempotent: accepting an already accepted document is not an error. */
export const acceptLegalDocuments = async (ids: number[]): Promise<LegalAcceptance[]> => {
  const { data } = await apiClient.post<unknown>('/legales/aceptaciones', { documentos: ids }, { timeout: 15_000 });
  return z.array(acceptanceSchema).parse(data);
};
