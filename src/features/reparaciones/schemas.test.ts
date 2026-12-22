import { describe, expect, it } from 'vitest';
import { valoresDeAlta } from './reparacionForm';
import { reparacionFormSchema } from './schemas';

const warrantyErrors = (garantiaDias: number) => {
  const result = reparacionFormSchema.safeParse({ ...valoresDeAlta(), garantiaDias });
  return result.success ? [] : result.error.issues.filter((issue) => issue.path[0] === 'garantiaDias').map((issue) => issue.message);
};

describe('warranty length', () => {
  it('accepts up to ten years and explains the limit before sending', () => {
    expect(warrantyErrors(3650)).toEqual([]);
    expect(warrantyErrors(3651)).toEqual(['Máx. 3650 días (10 años)']);
    expect(warrantyErrors(0)).toEqual(['Mín. 1']);
  });

  it('rejects decimals instead of letting the server cut them', () => {
    expect(warrantyErrors(30.5)).toEqual(['Ingresá días enteros']);
  });
});
