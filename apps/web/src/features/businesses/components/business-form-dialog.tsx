'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  BusinessCategoryDto,
  BusinessDetail,
  BusinessSummary,
} from '@smartlead/shared-types';
import { Alert, Spinner } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import {
  createBusiness,
  updateBusiness,
} from '@/services/businesses.service';
import { getErrorMessage } from '@/services/api';

interface BusinessFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  business: BusinessSummary | null;
  categories: BusinessCategoryDto[];
  onSaved?: (business: BusinessDetail) => void;
}

interface FormState {
  name: string;
  description: string;
  website: string;
  categoryId: string;
  internalNotes: string;
  addressLine: string;
  city: string;
  department: string;
  country: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
}

function initialState(business: BusinessSummary | null): FormState {
  const primary = business?.locations?.find((location) => location.isPrimary)
    ?? business?.locations?.[0];
  return {
    name: business?.name ?? '',
    description: business?.description ?? '',
    website: business?.website ?? '',
    categoryId: business?.categoryId ?? '',
    internalNotes: business?.internalNotes ?? '',
    addressLine: primary?.addressLine ?? '',
    city: primary?.city ?? '',
    department: primary?.department ?? '',
    country: primary?.country ?? 'Colombia',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
  };
}

export function BusinessFormDialog(props: BusinessFormDialogProps) {
  const { open, onOpenChange } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <BusinessFormContent
          key={props.business?.id ?? 'new'}
          onOpenChange={onOpenChange}
          business={props.business}
          categories={props.categories}
          onSaved={props.onSaved}
        />
      ) : null}
    </Dialog>
  );
}

function BusinessFormContent({
  onOpenChange,
  business,
  categories,
  onSaved,
}: Omit<BusinessFormDialogProps, 'open'>) {
  const queryClient = useQueryClient();
  const [form, setForm] = React.useState<FormState>(() => initialState(business));
  const [localError, setLocalError] = React.useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const name = form.name.trim();
      if (name.length < 2) {
        throw new Error('El nombre debe tener al menos 2 caracteres.');
      }
      if (business) {
        return updateBusiness(business.id, {
          name,
          description: form.description.trim() || null,
          website: form.website.trim() || null,
          categoryId: form.categoryId || null,
          internalNotes: form.internalNotes.trim() || null,
        });
      }
      const location =
        form.addressLine.trim() ||
        form.city.trim() ||
        form.department.trim() ||
        form.country.trim()
          ? {
              addressLine: form.addressLine.trim() || null,
              city: form.city.trim() || null,
              department: form.department.trim() || null,
              country: form.country.trim() || 'Colombia',
              isPrimary: true,
            }
          : null;
      const contact =
        form.contactName.trim() || form.contactEmail.trim() || form.contactPhone.trim()
          ? {
              name: form.contactName.trim() || null,
              email: form.contactEmail.trim() || null,
              phone: form.contactPhone.trim() || null,
            }
          : null;
      return createBusiness({
        name,
        description: form.description.trim() || null,
        website: form.website.trim() || null,
        categoryId: form.categoryId || null,
        internalNotes: form.internalNotes.trim() || null,
        location,
        contact,
        source: {
          sourceType: 'MANUAL',
          provider: 'Registro manual',
        },
      });
    },
    onSuccess: async (saved) => {
      setLocalError(null);
      await queryClient.invalidateQueries({ queryKey: ['businesses'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['business', saved.id] });
      onOpenChange(false);
      onSaved?.(saved);
    },
    onError: (error) => setLocalError(getErrorMessage(error)),
  });

  return (
    <DialogContent
      title={business ? 'Editar prospecto' : 'Registrar negocio manualmente'}
        description={
          business
            ? 'Actualiza los datos comerciales básicos del negocio. Los cambios quedan auditados.'
            : 'Registra un negocio con su fuente y, opcionalmente, ubicación y contacto inicial. Se verifica duplicidad antes de crear.'
        }
        size="lg"
      >
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            setLocalError(null);
            mutation.mutate();
          }}
        >
          {localError ? <Alert variant="error">{localError}</Alert> : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre del negocio" required className="sm:col-span-2">
              <Input
                required
                minLength={2}
                maxLength={200}
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                placeholder="Panadería La Espiga"
              />
            </Field>
            <Field label="Sitio web" hint="Debe ser una URL http(s) válida. Se usa para análisis de presencia digital.">
              <Input
                type="url"
                maxLength={500}
                value={form.website}
                onChange={(event) => update('website', event.target.value)}
                placeholder="https://laespiga.co"
              />
            </Field>
            <Field label="Categoría">
              <Select
                value={form.categoryId}
                onChange={(event) => update('categoryId', event.target.value)}
              >
                <option value="">Sin categoría</option>
                {categories
                  .filter((category) => category.isActive || category.id === form.categoryId)
                  .map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="Descripción" className="sm:col-span-2">
              <Textarea
                rows={2}
                maxLength={2000}
                value={form.description}
                onChange={(event) => update('description', event.target.value)}
                placeholder="Qué hace el negocio, a quién atiende, contexto útil."
              />
            </Field>
            <Field label="Notas internas" className="sm:col-span-2">
              <Textarea
                rows={2}
                maxLength={4000}
                value={form.internalNotes}
                onChange={(event) => update('internalNotes', event.target.value)}
                placeholder="Observaciones del equipo (no se incluyen en propuestas)."
              />
            </Field>
          </div>

          {!business ? (
            <>
              <fieldset className="space-y-4 rounded-xl border border-white/[0.06] p-4">
                <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-400">
                  Ubicación principal (opcional)
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Dirección" className="sm:col-span-2">
                    <Input
                      maxLength={250}
                      value={form.addressLine}
                      onChange={(event) => update('addressLine', event.target.value)}
                      placeholder="Calle 10 # 20-30"
                    />
                  </Field>
                  <Field label="Ciudad">
                    <Input
                      maxLength={120}
                      value={form.city}
                      onChange={(event) => update('city', event.target.value)}
                      placeholder="Medellín"
                    />
                  </Field>
                  <Field label="Departamento">
                    <Input
                      maxLength={120}
                      value={form.department}
                      onChange={(event) => update('department', event.target.value)}
                      placeholder="Antioquia"
                    />
                  </Field>
                  <Field label="País">
                    <Input
                      maxLength={80}
                      value={form.country}
                      onChange={(event) => update('country', event.target.value)}
                    />
                  </Field>
                </div>
              </fieldset>

              <fieldset className="space-y-4 rounded-xl border border-white/[0.06] p-4">
                <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-400">
                  Contacto inicial (opcional)
                </legend>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Nombre">
                    <Input
                      maxLength={160}
                      value={form.contactName}
                      onChange={(event) => update('contactName', event.target.value)}
                    />
                  </Field>
                  <Field label="Correo">
                    <Input
                      type="email"
                      maxLength={254}
                      value={form.contactEmail}
                      onChange={(event) => update('contactEmail', event.target.value)}
                    />
                  </Field>
                  <Field label="Teléfono">
                    <Input
                      maxLength={60}
                      value={form.contactPhone}
                      onChange={(event) => update('contactPhone', event.target.value)}
                    />
                  </Field>
                </div>
                <p className="text-xs leading-relaxed text-ink-500">
                  La fuente del registro será «Carga manual». Los contactos creados
                  aquí son editables y verificables después.
                </p>
              </fieldset>
            </>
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
              {business ? 'Guardar cambios' : 'Registrar negocio'}
            </Button>
          </div>
      </form>
    </DialogContent>
  );
}
