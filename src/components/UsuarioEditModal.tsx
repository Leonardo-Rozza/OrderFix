import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FormActions, Modal } from './Modal';
import { FormField } from './FormField';
import { inputClass, btnGhost, btnPrimary } from './ui';
import { UnsavedChangesGuard } from './UnsavedChangesGuard';
import { useUpdateUsuarioMutation } from '../api/mutations/usuarios.mutations';
import { getApiErrorBody, mensajeDeCodigo } from '../api/errors';
import type { Usuario } from '../types';
import { limpiarTexto, texto } from '../utils/texto';

const schema = z.object({
  username: texto(50, 'Máximo 50').min(1, 'El nombre es requerido'),
  email: z.string().overwrite(limpiarTexto).min(1, 'El email es requerido').email('Email inválido').max(120, 'Máximo 120 caracteres'),
});

type FormData = z.infer<typeof schema>;

interface Props {
  usuario: Usuario;
  onClose: () => void;
}

/** El nombre se edita siempre; el email solo mientras la invitación sigue pendiente. */
export const UsuarioEditModal = ({ usuario, onClose }: Props) => {
  const updateMutation = useUpdateUsuarioMutation();
  const emailEditable = usuario.emailVerificado === false;
  const defaults: FormData = { username: usuario.username, email: usuario.email };

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<FormData>({ resolver: zodResolver(schema), defaultValues: defaults });

  const onSubmit = async (data: FormData, commitAndClose: () => void) => {
    const cambios: { username?: string; email?: string } = {};
    if (data.username !== usuario.username) cambios.username = data.username;
    if (emailEditable && data.email !== usuario.email) cambios.email = data.email;
    if (Object.keys(cambios).length > 0) {
      try {
        await updateMutation.mutateAsync({ id: usuario.id, ...cambios });
      } catch (error) {
        const code = getApiErrorBody(error)?.code;
        if (code === 'EMAIL_EN_USO' || code === 'EMAIL_NO_EDITABLE') {
          setError('email', { type: 'server', message: mensajeDeCodigo(code) });
        }
        return;
      }
    }
    commitAndClose();
  };

  return (
    <UnsavedChangesGuard isOpen isDirty={isDirty} isBusy={updateMutation.isPending} onClose={onClose}>
      {({ requestClose, commitAndClose, isSuspended }) => (
        <Modal
          isOpen
          onClose={requestClose}
          title={`Editar a ${usuario.username}`}
          size="md"
          preventClose={updateMutation.isPending}
          suspended={isSuspended}
          footer={(
            <FormActions>
              <button type="button" className={btnGhost} onClick={requestClose} disabled={updateMutation.isPending}>
                Cancelar
              </button>
              <button type="submit" form="usuario-edit-form" className={btnPrimary} disabled={updateMutation.isPending}>
                {updateMutation.isPending ? 'Guardando…' : 'Guardar'}
              </button>
            </FormActions>
          )}
        >
          <form id="usuario-edit-form" noValidate onSubmit={handleSubmit((data) => onSubmit(data, commitAndClose))}>
            <fieldset
              disabled={updateMutation.isPending}
              aria-busy={updateMutation.isPending}
              className="m-0 min-w-0 space-y-4 border-0 p-0"
            >
              <FormField label="Nombre" error={errors.username?.message} htmlFor="edit-username">
                <input id="edit-username" type="text" {...register('username')} className={inputClass(!!errors.username)} />
              </FormField>
              <FormField label="Email" error={errors.email?.message} htmlFor="edit-email">
                <input
                  id="edit-email"
                  type="email"
                  {...register('email')}
                  readOnly={!emailEditable}
                  aria-describedby="edit-email-hint"
                  className={inputClass(!!errors.email)}
                />
              </FormField>
              <p id="edit-email-hint" className="-mt-2 text-[12.5px] leading-5 text-text-3">
                {emailEditable
                  ? 'Si corregís el email, le mandamos la invitación de nuevo.'
                  : 'Ya confirmó su email'}
              </p>
            </fieldset>
          </form>
        </Modal>
      )}
    </UnsavedChangesGuard>
  );
};
