'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  SOURCE_TYPES,
  SOURCE_TYPE_LABELS,
  type SourceType,
} from '@smartlead/shared-constants';
import { Alert, Spinner } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { getErrorMessage } from '@/services/api';
import { addBusinessLocation, addBusinessSource } from '@/services/businesses.service';

// ---------------------------------------------------------------------------
// Alta de fuente
// ---------------------------------------------------------------------------

export function SourceDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: string;
}) {
  const { open, onOpenChange, businessId } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <SourceDialogContent onOpenChange={onOpenChange} businessId={businessId} />
      ) : null}
    </Dialog>
  );
}

function SourceDialogContent({
  onOpenChange,
  businessId,
}: {
  onOpenChange: (open: boolean) => void;
  businessId: string;
}) {
  const queryClient = useQueryClient();
  const [sourceType, setSourceType] = React.useState<SourceType>('MANUAL');
  const [provider, setProvider] = React.useState('');
  const [sourceUrl, setSourceUrl] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [localError, setLocalError] = React.useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      addBusinessSource(businessId, {
        sourceType,
        provider: provider.trim() || null,
        sourceUrl: sourceUrl.trim() || null,
        notes: notes.trim() || null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['business', businessId] });
      await queryClient.invalidateQueries({ queryKey: ['businesses'] });
      onOpenChange(false);
    },
    onError: (error) => setLocalError(getErrorMessage(error)),
  });

  return (
    <DialogContent
      title="Agregar fuente"
        description="Toda fuente queda registrada con fecha de recolección y notas de uso para mantener trazabilidad."
        size="sm"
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
          <Field label="Tipo de fuente" required>
            <Select
              value={sourceType}
              onChange={(event) => setSourceType(event.target.value as SourceType)}
            >
              {SOURCE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {SOURCE_TYPE_LABELS[type]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Proveedor o responsable">
            <Input
              maxLength={120}
              value={provider}
              onChange={(event) => setProvider(event.target.value)}
              placeholder="Ej. Cámara de comercio, sitio oficial…"
            />
          </Field>
          <Field label="URL de la fuente">
            <Input
              type="url"
              maxLength={2048}
              value={sourceUrl}
              onChange={(event) => setSourceUrl(event.target.value)}
              placeholder="https://…"
            />
          </Field>
          <Field label="Notas">
            <Textarea
              rows={2}
              maxLength={1000}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Condiciones de uso o contexto de la fuente"
            />
          </Field>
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
            Agregar fuente
          </Button>
        </div>
      </form>
    </DialogContent>
  );
}

// ---------------------------------------------------------------------------
// Alta de ubicación
// ---------------------------------------------------------------------------

export function LocationDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: string;
}) {
  const { open, onOpenChange, businessId } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <LocationDialogContent onOpenChange={onOpenChange} businessId={businessId} />
      ) : null}
    </Dialog>
  );
}

function LocationDialogContent({
  onOpenChange,
  businessId,
}: {
  onOpenChange: (open: boolean) => void;
  businessId: string;
}) {
  const queryClient = useQueryClient();
  const [label, setLabel] = React.useState('');
  const [addressLine, setAddressLine] = React.useState('');
  const [city, setCity] = React.useState('');
  const [department, setDepartment] = React.useState('');
  const [country, setCountry] = React.useState('Colombia');
  const [localError, setLocalError] = React.useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!addressLine.trim() && !city.trim() && !department.trim()) {
        throw new Error('Indica al menos dirección, ciudad o departamento.');
      }
      return addBusinessLocation(businessId, {
        label: label.trim() || null,
        addressLine: addressLine.trim() || null,
        city: city.trim() || null,
        department: department.trim() || null,
        country: country.trim() || 'Colombia',
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['business', businessId] });
      await queryClient.invalidateQueries({ queryKey: ['businesses'] });
      onOpenChange(false);
    },
    onError: (error) => setLocalError(getErrorMessage(error)),
  });

  return (
    <DialogContent
      title="Agregar ubicación"
        description="Registra una sede o ubicación adicional del negocio."
        size="sm"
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
          <Field label="Etiqueta">
            <Input
              maxLength={80}
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="Sede principal, sucursal…"
            />
          </Field>
          <Field label="Dirección">
            <Input
              maxLength={250}
              value={addressLine}
              onChange={(event) => setAddressLine(event.target.value)}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Ciudad">
              <Input
                maxLength={120}
                value={city}
                onChange={(event) => setCity(event.target.value)}
              />
            </Field>
            <Field label="Departamento">
              <Input
                maxLength={120}
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
              />
            </Field>
          </div>
          <Field label="País">
            <Input
              maxLength={80}
              value={country}
              onChange={(event) => setCountry(event.target.value)}
            />
          </Field>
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
            Agregar ubicación
          </Button>
        </div>
      </form>
    </DialogContent>
  );
}
