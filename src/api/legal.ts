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

/** Public: an empty list means nothing is published and the app behaves as before. */
export const getPublishedDocuments = async (signal?: AbortSignal): Promise<LegalDocument[]> => {
  const { data } = await publicClient.get<unknown>('/legales/documentos', { signal, timeout: 15_000 });
  return z.array(documentSchema).parse(data);
};

/** Public: any published or historical version by id (404 when it does not exist). */
export const getLegalDocument = async (id: number, signal?: AbortSignal): Promise<LegalDocument> => {
  const { data } = await publicClient.get<unknown>(`/legales/documentos/${id}`, { signal, timeout: 15_000 });
  return documentSchema.parse(data);
};

/** Documents the signed-in user has not accepted yet. */
export const getPendingDocuments = async (signal?: AbortSignal): Promise<LegalDocument[]> => {
  const { data } = await apiClient.get<unknown>('/legales/pendientes', { signal, timeout: 15_000, errorMode: 'inline' });
  return z.array(documentSchema).parse(data);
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
