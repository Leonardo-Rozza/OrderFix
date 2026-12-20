import { useState } from 'react';
import { Link } from 'react-router';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { UsuarioFormModal } from '../components/UsuarioFormModal';
import { UsuarioEditModal } from '../components/UsuarioEditModal';
import { PageToolbar } from '../components/PageToolbar';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { btnPrimary } from '../components/ui';
import { BotonConMotivo, MotivoVisible } from '../components/BotonConMotivo';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { nombreDeRol } from '../utils/roles';
import type { Usuario } from '../types';
import { usePerfilQuery } from '../api/queries/perfil.queries';
import { iniciales } from '../utils/format';
import { useUsuariosQuery } from '../api/queries/usuarios.queries';
import { useFunciones } from '../api/queries/suscripcion.queries';
import { useReenviarInvitacionMutation, useUpdateUsuarioMutation } from '../api/mutations/usuarios.mutations';
import { useAuth } from '../store/auth.store';

// Encabezado y filas usan las mismas clases: así las columnas quedan siempre alineadas.
const COLUMNAS = {
  nombre: 'sm:flex-[3]',
  rol: 'sm:flex-[1] sm:min-w-[120px]',
  estado: 'sm:flex-[2] sm:min-w-[260px] sm:text-right',
} as const;

export const UsuariosPage = () => {
  const { isAdmin, email } = useAuth();
  const { empleadosMultiples } = useFunciones();
  const { data: usuarios = [], isLoading, isError, refetch } = useUsuariosQuery(isAdmin);
  const updateUsuario = useUpdateUsuarioMutation();
  const reenviar = useReenviarInvitacionMutation();
  const perfil = usePerfilQuery();
  const [formOpen, setFormOpen] = useState(false);
  const [aDesactivar, setADesactivar] = useState<Usuario | null>(null);
  const [aEditar, setAEditar] = useState<Usuario | null>(null);
  const [motivoTocado, setMotivoTocado] = useState<{ id: number; motivo: string } | null>(null);
  const miId = perfil.data?.usuario.id;
  const miEmail = email?.trim().toLowerCase();

  if (!isAdmin) {
    return (
      <DashboardLayout title="Empleados">
        <div className="ofx-in mx-auto max-w-md py-20 text-center">
          <div className="text-[16px] font-extrabold">Solo para administradores</div>
          <div className="mt-1 text-[13px] text-text-3">No tenés permisos para gestionar empleados.</div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Empleados" ownHeading>
      <div className="space-y-4">
        <PageToolbar
          title="Empleados"
          action={empleadosMultiples ? (
            <button type="button" className={btnPrimary} onClick={() => setFormOpen(true)}>
              <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Nuevo empleado
            </button>
          ) : undefined}
        >
          <p className="min-w-0 flex-1 text-[13.5px] text-text-2">
            Gestioná los empleados de tu taller. Solo el titular puede invitar o desactivar empleados.
          </p>
        </PageToolbar>
        {!empleadosMultiples && (
          <p className="max-w-3xl rounded-lg bg-surface-3 px-3 py-2 text-[12.5px] font-semibold text-text-2">
            El plan gratis incluye 1 usuario: el titular. Con PRO sumás empleados, y los empleados que ya cargaste vuelven a entrar al activar PRO.{' '}
            <Link to="/planes" className="font-bold text-primary">
              Ver planes
            </Link>
          </p>
        )}

        <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
          <div className="hidden items-center gap-3 border-b border-border px-4 py-3 text-[11.5px] font-extrabold uppercase tracking-wide text-text-3 sm:flex">
            <div className={`min-w-0 ${COLUMNAS.nombre}`}>Nombre</div>
            <div className={COLUMNAS.rol}>Rol</div>
            <div className={COLUMNAS.estado}>Estado</div>
          </div>

          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-0">
                <div className="ofx-skel h-9 w-9 rounded-full" />
                <div className="ofx-skel h-4 flex-1 rounded" />
              </div>
            ))
          ) : isError ? (
            <ErrorState onRetry={() => refetch()} message="No pudimos cargar los empleados." />
          ) : usuarios.length === 0 ? (
            <EmptyState title="No hay empleados" hint="Invitá al primer empleado de tu taller." />
          ) : (
            usuarios.map((u) => {
              // El id es lo seguro; el email solo sirve mientras el perfil todavía no cargó.
              const esYo = miId !== undefined ? u.id === miId : u.email.trim().toLowerCase() === miEmail;
              const guardando = updateUsuario.isPending && updateUsuario.variables?.id === u.id;
              const reenviando = reenviar.isPending && reenviar.variables?.id === u.id;
              const accion = u.active ? 'Desactivar' : 'Activar';
              return (
                <div key={u.id} data-usuario-id={u.id} className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 last:border-0 sm:flex-nowrap">
                  <div className={`flex min-w-0 basis-full items-center gap-3 ${COLUMNAS.nombre}`}>
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary-soft text-[13px] font-extrabold text-primary-soft-fg">
                      {iniciales(u.username)}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-[14px] font-bold">
                        {u.username}
                        {esYo && <span className="ml-2 text-[11px] font-bold text-text-3">(vos)</span>}
                      </div>
                      <div className="truncate text-[12.5px] text-text-3">{u.email}</div>
                      {u.emailVerificado === true && (
                        <div className="mt-1 break-words text-[12px] leading-5 text-text-2">Email verificado</div>
                      )}
                      {u.emailVerificado === false && (
                        <div className="mt-1 break-words text-[12px] leading-5 text-text-2">
                          <span className="font-bold">Invitación pendiente</span>
                          <span className="block text-text-3">Todavía no abrió el link del email para crear su contraseña.</span>
                          <BotonConMotivo
                            aria-label={`Reenviar invitación a ${u.username}`}
                            disabled={reenviando}
                            motivo={u.active ? null : 'Está desactivado: activalo primero para reenviarle la invitación.'}
                            onMotivo={(motivo) => setMotivoTocado(motivo ? { id: u.id, motivo } : null)}
                            onClick={() => reenviar.mutate({ id: u.id, email: u.email })}
                            className="mt-1 min-h-11 rounded-full border border-border bg-surface px-3 py-2 text-[12px] font-bold text-text-2 transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:opacity-60 aria-disabled:opacity-60 sm:min-h-0 sm:py-1"
                          >
                            {reenviando ? 'Enviando…' : 'Reenviar invitación'}
                          </BotonConMotivo>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className={`shrink-0 ${COLUMNAS.rol}`}>
                    <span className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full bg-surface-2 px-3 text-[12.5px] font-bold text-text-2 sm:min-h-0 sm:py-1">
                      {nombreDeRol(u.role)}
                    </span>
                  </div>

                  <div className={`contents sm:flex sm:flex-wrap sm:items-center sm:justify-end sm:gap-2 ${COLUMNAS.estado}`}>
                    <span
                      className={`inline-flex items-center rounded-full px-3 py-1 text-[12px] font-bold ${
                        u.active ? 'bg-st-completado-bg text-st-completado' : 'bg-danger-soft text-danger-fg'
                      }`}
                    >
                      {u.active ? 'Activo' : 'Inactivo'}
                    </span>
                    {/* On phones the badges share one line and the actions start the next one. */}
                    <span aria-hidden="true" className="basis-full sm:hidden" />
                    <BotonConMotivo
                      aria-label={`Editar a ${u.username}`}
                      motivo={esYo ? 'Tu nombre lo cambiás desde Cuenta.' : null}
                      onMotivo={(motivo) => setMotivoTocado(motivo ? { id: u.id, motivo } : null)}
                      onClick={() => setAEditar(u)}
                      className="min-h-11 rounded-full border border-border bg-surface px-4 py-2 text-[12px] font-bold text-text-2 transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] aria-disabled:opacity-60 sm:min-h-0 sm:px-3 sm:py-1"
                    >
                      Editar
                    </BotonConMotivo>
                    <BotonConMotivo
                      aria-label={`${accion} a ${u.username}`}
                      disabled={guardando}
                      motivo={esYo ? 'No podés desactivar tu propia cuenta.' : null}
                      onMotivo={(motivo) => setMotivoTocado(motivo ? { id: u.id, motivo } : null)}
                      onClick={() => {
                        if (u.active) setADesactivar(u);
                        else updateUsuario.mutate({ id: u.id, active: true });
                      }}
                      className="min-h-11 rounded-full border border-border bg-surface px-4 py-2 text-[12px] font-bold text-text-2 transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:opacity-60 aria-disabled:opacity-60 sm:min-h-0 sm:px-3 sm:py-1"
                    >
                      {guardando ? 'Guardando…' : accion}
                    </BotonConMotivo>
                  </div>
                  {motivoTocado?.id === u.id && <MotivoVisible motivo={motivoTocado.motivo} className="basis-full" />}
                </div>
              );
            })
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={aDesactivar !== null}
        title={`¿Desactivar a ${aDesactivar?.username ?? ''}?`}
        message="No va a poder entrar al sistema. Sus reparaciones y cobros quedan como están. Podés volver a activarlo cuando quieras."
        confirmLabel="Desactivar"
        onClose={() => setADesactivar(null)}
        onConfirm={() => {
          if (aDesactivar) updateUsuario.mutate({ id: aDesactivar.id, active: false });
          setADesactivar(null);
        }}
      />
      {aEditar && <UsuarioEditModal usuario={aEditar} onClose={() => setAEditar(null)} />}
      <UsuarioFormModal isOpen={formOpen} onClose={() => setFormOpen(false)} />
    </DashboardLayout>
  );
};
