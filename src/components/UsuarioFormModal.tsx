import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FormActions, Modal } from './Modal';
import { FormField } from './FormField';
import { inputClass, btnGhost, btnPrimary } from './ui';
import { useCreateUsuarioMutation } from '../api/mutations/usuarios.mutations';
import type { UsuarioCreate } from '../types';
import { UnsavedChangesGuard } from './UnsavedChangesGuard';
import { getApiErrorBody, mensajeDeCodigo } from '../api/errors';
import { limpiarTexto, texto } from '../utils/texto';

const schema = z.object({
  username: texto(50, 'Máximo 50').min(1, 'El nombre es requerido'),
  email: z.string().overwrite(limpiarTexto).min(1, 'El email es requerido').email('Email inválido').max(120, 'Máximo 120 caracteres'),
});

type FormData = z.infer<typeof schema>;

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const defaults: FormData = { username: '', email: '' };

export const UsuarioFormModal = ({ isOpen, onClose }: Props) => {
  const createMutation = useCreateUsuarioMutation();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<FormData>({ resolver: zodResolver(schema), defaultValues: defaults });

  useEffect(() => {
    if (isOpen) reset(defaults);
  }, [isOpen, reset]);

  const clearAndClose = () => {
    reset(defaults);
    onClose();
  };

  const onSubmit = async (data: FormData, commitAndClose: () => void) => {
    const payload: UsuarioCreate = {
      username: data.username.trim(),
      email: data.email.trim(),
    };
    try {
      await createMutation.mutateAsync(payload);
    } catch (error) {
      // Algunos códigos se muestran junto al campo; el resto, en el aviso de la mutación.
      const code = getApiErrorBody(error)?.code;
      if (code === 'EMAIL_EN_USO') setError('email', { type: 'server', message: mensajeDeCodigo(code) });
      // El formulario y su guard quedan activos.
      return;
    }
    commitAndClose();
  };

  return (
    <UnsavedChangesGuard
      isOpen={isOpen}
      isDirty={isDirty}
      isBusy={createMutation.isPending}
      onClose={clearAndClose}
    >
      {({ requestClose, commitAndClose, isSuspended }) => (
        <Modal
          isOpen
          onClose={requestClose}
          title="Nuevo empleado"
          size="md"
          preventClose={createMutation.isPending}
          suspended={isSuspended}
          footer={(
            <FormActions>
              <button type="button" className={btnGhost} onClick={requestClose} disabled={createMutation.isPending}>
                Cancelar
              </button>
              <button type="submit" form="usuario-form" className={btnPrimary} disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Enviando…' : 'Enviar invitación'}
              </button>
            </FormActions>
          )}
        >
          <form
            id="usuario-form"
            noValidate
            onSubmit={handleSubmit((data) => onSubmit(data, commitAndClose))}
          >
            <fieldset
              disabled={createMutation.isPending}
              aria-busy={createMutation.isPending}
              className="m-0 min-w-0 space-y-4 border-0 p-0"
            >
            <FormField label="Nombre" required error={errors.username?.message} htmlFor="username">
              <input id="username" type="text" {...register('username')} className={inputClass(!!errors.username)} placeholder="Ej: Juan Pérez" />
            </FormField>
            <FormField label="Email" required error={errors.email?.message} htmlFor="email">
              <input id="email" type="email" {...register('email')} className={inputClass(!!errors.email)} placeholder="juan@taller.com" />
            </FormField>
            <p className="text-[13px] leading-5 text-text-2">
              Le mandamos un email con un link para que cree su contraseña y entre.
            </p>
            </fieldset>
          </form>
        </Modal>
      )}
    </UnsavedChangesGuard>
  );
};
