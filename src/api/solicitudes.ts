import { z } from 'zod';
import { publicClient } from './axios';

export type ConsumerRequestType = 'BAJA_PLAN' | 'BAJA_CUENTA' | 'ARREPENTIMIENTO';

export interface ConsumerRequest {
  tipo: ConsumerRequestType;
  email: string;
  motivo?: string;
  /** Hidden field: a person leaves it empty. */
  sitioWeb: string;
}

const receiptSchema = z.object({
  codigo: z.string().regex(/^(?:BAJ|ARR)-[0-9A-Z-]+$/),
  recibidaEn: z.iso.datetime({ offset: true }),
});

export type ConsumerRequestReceipt = z.infer<typeof receiptSchema>;

/** Public, without the session on purpose: asking to leave never depends on being signed in. */
export const sendConsumerRequest = async (request: ConsumerRequest): Promise<ConsumerRequestReceipt> => {
  const { data } = await publicClient.post<unknown>('/solicitudes', request, { timeout: 20_000 });
  return receiptSchema.parse(data);
};
