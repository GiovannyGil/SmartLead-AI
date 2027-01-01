'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  USER_ROLES,
  USER_ROLE_LABELS,
  type UserRole,
} from '@smartlead/shared-constants';
import type { AuthUser } from '@smartlead/shared-types';
import { Alert, Spinner } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { CheckboxField, Field, Input, Select } from '@/components/ui/form';
import { getErrorMessage } from '@/services/api';
import { createUser, updateUser } from '@/services/auth.service';

interface UserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: AuthUser | null;
  currentUserId: string;
}

interface FormState {
  email: string;
  name: string;
  password: string;
  role: UserRole;
  isActive: boolean;
}

function initialState(user: AuthUser | null): FormState {
  return {
    email: user?.email ?? '',
    name: user?.name ?? '',
    password: '',
    role: user?.role ?? 'ANALYST',
    isActive: user?.isActive ?? true,
  };
}

export function UserDialog(props: UserDialogProps) {
  const { open, onOpenChange, user, currentUserId } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <UserDialogContent
          key={user?.id ?? 'new'}
          onOpenChange={onOpenChange}
          user={user}
          currentUserId={currentUserId}
        />
      ) : null}
    </Dialog>
  );
}

function UserDialogContent({
  onOpenChange,
  user,
  currentUserId,
}: Omit<UserDialogProps, 'open'>) {
  const queryClient = useQueryClient();
  const [form, setForm] = React.useState<FormState>(() => initialState(user));
  const [localError, setLocalError] = React.useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const mutation = useMutation({
    mutationFn: async () => {
      if (!user) {
        if (!form.email.trim()) throw new Error('El correo es obligatorio.');
        if (form.password.length < 8) {
          throw new Error('La contraseña debe tener al menos 8 caracteres.');
        }
        return createUser({
          email: form.email.trim(),
          name: form.name.trim() || undefined,
          password: form.password,
          role: form.role,
        });
      }
      if (form.password && form.password.length < 8) {
        throw new Error('La nueva contraseña debe tener al menos 8 caracteres.');
      }
      return updateUser(user.id, {
        name: form.name.trim() || undefined,
        role: form.role,
        ...(user.id !== currentUserId ? { isActive: form.isActive } : {}),
        ...(form.password ? { password: form.password } : {}),
      });
    },
    onSuccess: async () => {
      setLocalError(null);
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      await queryClient.invalidateQueries({ queryKey: ['audit'] });
      onOpenChange(false);
    },
    onError: (error) => setLocalError(getErrorMessage(error)),
  });

  return (
    <DialogContent
      title={user ? 'Editar usuario' : 'Nuevo usuario'}
        description="Los roles controlan el acceso: Administrador gestiona configuración y usuarios; Analista opera prospectos y análisis; Solo lectura consulta."
        size="md"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setLocalError(null);
            mutation.mutate();
          }}
        >
          {localError ? <Alert variant="error">{localError}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Correo electrónico" required={!user}>
              <Input
                type="email"
                required={!user}
                disabled={Boolean(user)}
                maxLength={254}
                value={form.email}
                onChange={(event) => update('email', event.target.value)}
                placeholder="analista@empresa.co"
              />
            </Field>
            <Field label="Nombre">
              <Input
                maxLength={120}
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
              />
            </Field>
            <Field label="Rol" required>
              <Select
                value={form.role}
                onChange={(event) => update('role', event.target.value as UserRole)}
              >
                {USER_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {USER_ROLE_LABELS[role]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label={user ? 'Nueva contraseña' : 'Contraseña'}
              required={!user}
              hint={user ? 'Déjala vacía para conservar la actual.' : 'Mínimo 8 caracteres.'}
            >
              <Input
                type="password"
                required={!user}
                minLength={8}
                autoComplete="new-password"
                maxLength={128}
                value={form.password}
                onChange={(event) => update('password', event.target.value)}
              />
            </Field>
          </div>
          {user && user.id !== currentUserId ? (
            <CheckboxField
              label="Usuario activo"
              description="Un usuario inactivo no puede iniciar sesión."
              checked={form.isActive}
              onChange={(event) => update('isActive', event.target.checked)}
            />
          ) : user ? (
            <p className="text-xs text-ink-500">
              No puedes desactivar tu propia cuenta desde aquí.
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner /> : null}
              {user ? 'Guardar cambios' : 'Crear usuario'}
            </Button>
          </div>
      </form>
    </DialogContent>
  );
}
