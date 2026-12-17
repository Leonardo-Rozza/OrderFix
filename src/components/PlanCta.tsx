import { Link } from 'react-router';
import { useAuth } from '../store/auth.store';
import { PEDIR_AL_TITULAR } from '../config/planReglas';

/**
 * Invitación a PRO según el rol: el titular puede ir a Planes; un empleado no puede
 * contratar y se le pide que hable con el titular.
 */
export const PlanCta = ({ linkClassName = 'font-bold text-primary underline', label = 'Ver planes PRO' }: {
  linkClassName?: string;
  label?: string;
}) => {
  const { isAdmin } = useAuth();
  return isAdmin
    ? <Link to="/planes" className={linkClassName}>{label}</Link>
    : <span className="font-semibold">{PEDIR_AL_TITULAR}</span>;
};
