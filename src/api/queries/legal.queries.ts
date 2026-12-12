import { useQuery } from '@tanstack/react-query';
import {
  getAcceptances, getLegalDocument, getPendingDocuments, getPublishedDocuments,
} from '../legal';
import { queryKeys } from '../queryKeys';

/** Published documents; [] means nothing is published and no consent UI should appear. */
export const useLegalDocumentsQuery = () => useQuery({
  queryKey: queryKeys.legal.documents,
  queryFn: ({ signal }) => getPublishedDocuments(signal),
});

export const useLegalDocumentQuery = (id: number | undefined) => useQuery({
  queryKey: queryKeys.legal.document(id ?? 0),
  queryFn: ({ signal }) => getLegalDocument(id!, signal),
  enabled: id !== undefined,
});

/** The gate fails open: callers must treat an error like "nothing pending". */
export const usePendingDocumentsQuery = (enabled: boolean) => useQuery({
  queryKey: queryKeys.legal.pending,
  queryFn: ({ signal }) => getPendingDocuments(signal),
  enabled,
  retry: false,
  staleTime: 0,
});

export const useAcceptancesQuery = () => useQuery({
  queryKey: queryKeys.legal.acceptances,
  queryFn: ({ signal }) => getAcceptances(signal),
  retry: false,
  staleTime: 0,
});
