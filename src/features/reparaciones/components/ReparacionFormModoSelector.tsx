import { SelectorDeModo } from '../../../components/SelectorDeModo';
import type { ReparacionFormData } from '../schemas';

interface Props {
  modo: ReparacionFormData['modo'];
  blocking: boolean;
  onChange: (modo: ReparacionFormData['modo']) => void;
}

const MODOS = [
  { valor: 'nuevo', label: 'Cliente y equipo nuevos' },
  { valor: 'existente', label: 'Elegir equipo existente' },
] as const;

/** Selector de modo (sólo al crear): cliente y equipo nuevos o equipo existente. */
export const ReparacionFormModoSelector = ({ modo, blocking, onChange }: Props) => (
  <SelectorDeModo opciones={MODOS} valor={modo} onChange={onChange} disabled={blocking} />
);
