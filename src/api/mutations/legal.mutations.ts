import { useMutation, useQueryClient } from '@tanstack/react-query';
import { acceptLegalDocuments } from '../legal';
import { queryKeys } from '../queryKeys';

export const useAcceptLegalMutation = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: acceptLegalDocuments,
    retry: false,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.legal.acceptances });
    },
  });
};
