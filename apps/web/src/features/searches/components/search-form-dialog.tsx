'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  BusinessCategoryDto,
  ConnectorInfo,
  SearchDto,
  SearchFilterInput,
  SearchUpsertInput,
} from '@smartlead/shared-types';
import { Alert, Spinner } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { CheckboxField, Field, Input, Select, Textarea } from '@/components/ui/form';
import { createSearch, updateSearch } from '@/services/searches.service';
import { getErrorMessage } from '@/services/api';

interface SearchFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  search: SearchDto | null;
  connectors: ConnectorInfo[];
  categories: BusinessCategoryDto[];
}

interface FormState {
  name: string;
  description: string;
  isSaved: boolean;
  country: string;
  department: string;
  city: string;
  categoryId: string;
  keywords: string;
  establishmentType: string;
  hasWebsite: '' | 'true' | 'false';
  hasContactChannels: '' | 'true' | 'false';
  sources: string[];
  limit: string;
  manualEntries: string;
}

function initialState(search: SearchDto | null): FormState {
  const filters = search?.filters ?? {};
  return {
    name: search?.name ?? '',
    description: search?.description ?? '',
    isSaved: search?.isSaved ?? true,
    country: filters.country ?? 'Colombia',
    department: filters.department ?? '',
    city: filters.city ?? filters.municipality ?? '',
    categoryId: filters.categoryId ?? '',
    keywords: filters.keywords ?? '',
    establishmentType: filters.establishmentType ?? '',
    hasWebsite:
      filters.hasWebsite === undefined
        ? ''
        : filters.hasWebsite
          ? 'true'
          : 'false',
    hasContactChannels:
      filters.hasContactChannels === undefined
        ? ''
        : filters.hasContactChannels
          ? 'true'
          : 'false',
    sources: filters.sources ?? [],
    limit: String(filters.limit ?? 25),
    manualEntries: filters.manualEntries ?? '',
  };
}

export function SearchFormDialog(props: SearchFormDialogProps) {
  const { open, onOpenChange, search, connectors, categories } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <SearchFormContent
          key={search?.id ?? 'new'}
          onOpenChange={onOpenChange}
          search={search}
          connectors={connectors}
          categories={categories}
        />
      ) : null}
    </Dialog>
  );
}

function SearchFormContent({
  onOpenChange,
  search,
  connectors,
  categories,
}: Omit<SearchFormDialogProps, 'open'>) {
  const queryClient = useQueryClient();
  const [form, setForm] = React.useState<FormState>(() => initialState(search));
  const [localError, setLocalError] = React.useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const mutation = useMutation({
    mutationFn: (input: SearchUpsertInput) =>
      search ? updateSearch(search.id, input) : createSearch(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['searches'] });
      onOpenChange(false);
    },
    onError: (error) => setLocalError(getErrorMessage(error)),
  });

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);
    const name = form.name.trim();
    if (name.length < 2) {
      setLocalError('El nombre debe tener al menos 2 caracteres.');
      return;
    }
    const filters: SearchFilterInput = {};
    if (form.country.trim()) filters.country = form.country.trim();
    if (form.department.trim()) filters.department = form.department.trim();
    if (form.city.trim()) filters.city = form.city.trim();
    if (form.categoryId) filters.categoryId = form.categoryId;
    if (form.keywords.trim()) filters.keywords = form.keywords.trim();
    if (form.establishmentType.trim()) {
      filters.establishmentType = form.establishmentType.trim();
    }
    if (form.hasWebsite) filters.hasWebsite = form.hasWebsite === 'true';
    if (form.hasContactChannels) {
      filters.hasContactChannels = form.hasContactChannels === 'true';
    }
    if (form.sources.length > 0) filters.sources = form.sources;
    if (form.manualEntries.trim()) {
      filters.manualEntries = form.manualEntries.trim();
    }
    const parsedLimit = Number(form.limit);
    filters.limit =
      Number.isFinite(parsedLimit) && parsedLimit >= 1
        ? Math.min(200, Math.round(parsedLimit))
        : 25;

    mutation.mutate({
      name,
      description: form.description.trim() || null,
      isSaved: form.isSaved,
      filters,
    });
  }

  function toggleSource(id: string) {
    setForm((current) => ({
      ...current,
      sources: current.sources.includes(id)
        ? current.sources.filter((item) => item !== id)
        : [...current.sources, id],
    }));
  }

  return (
    <DialogContent
      title={search ? 'Editar búsqueda' : 'Nueva búsqueda de negocios'}
        description="Combina filtros geográficos, categoría y fuentes autorizadas. Los resultados se normalizan y deduplican antes de guardarse."
        size="lg"
      >
        <form className="space-y-5" onSubmit={handleSubmit}>
          {localError ? <Alert variant="error">{localError}</Alert> : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre de la búsqueda" required className="sm:col-span-2">
              <Input
                required
                minLength={2}
                maxLength={160}
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                placeholder="Restaurantes en Medellín con sitio web"
              />
            </Field>
            <Field label="Descripción" className="sm:col-span-2">
              <Input
                maxLength={1000}
                value={form.description}
                onChange={(event) => update('description', event.target.value)}
                placeholder="Objetivo o contexto de esta búsqueda"
              />
            </Field>
          </div>

          <fieldset className="space-y-4 rounded-xl border border-white/[0.06] p-4">
            <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-400">
              Ubicación y categoría
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="País">
                <Input
                  maxLength={80}
                  value={form.country}
                  onChange={(event) => update('country', event.target.value)}
                  placeholder="Colombia"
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
              <Field label="Ciudad o municipio">
                <Input
                  maxLength={120}
                  value={form.city}
                  onChange={(event) => update('city', event.target.value)}
                  placeholder="Medellín"
                />
              </Field>
              <Field label="Categoría comercial">
                <Select
                  value={form.categoryId}
                  onChange={(event) => update('categoryId', event.target.value)}
                >
                  <option value="">Todas las categorías</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </fieldset>

          <fieldset className="space-y-4 rounded-xl border border-white/[0.06] p-4">
            <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-400">
              Criterios comerciales
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Palabras clave"
                hint="Términos para la fuente (por ejemplo: restaurante, panadería)."
              >
                <Input
                  maxLength={200}
                  value={form.keywords}
                  onChange={(event) => update('keywords', event.target.value)}
                  placeholder="restaurante"
                />
              </Field>
              <Field
                label="Tipo de establecimiento"
                hint="Se usa como categoría en OpenStreetMap cuando aplica."
              >
                <Input
                  maxLength={120}
                  value={form.establishmentType}
                  onChange={(event) => update('establishmentType', event.target.value)}
                  placeholder="restaurant"
                />
              </Field>
              <Field label="Presencia de página web">
                <Select
                  value={form.hasWebsite}
                  onChange={(event) =>
                    update('hasWebsite', event.target.value as FormState['hasWebsite'])
                  }
                >
                  <option value="">Sin filtro</option>
                  <option value="true">Con sitio web</option>
                  <option value="false">Sin sitio web</option>
                </Select>
              </Field>
              <Field label="Canales de contacto">
                <Select
                  value={form.hasContactChannels}
                  onChange={(event) =>
                    update(
                      'hasContactChannels',
                      event.target.value as FormState['hasContactChannels'],
                    )
                  }
                >
                  <option value="">Sin filtro</option>
                  <option value="true">Con canales de contacto</option>
                  <option value="false">Sin canales de contacto</option>
                </Select>
              </Field>
              <Field label="Límite de resultados" hint="Entre 1 y 200 por conector.">
                <Input
                  type="number"
                  min={1}
                  max={200}
                  value={form.limit}
                  onChange={(event) => update('limit', event.target.value)}
                />
              </Field>
            </div>
          </fieldset>

          <fieldset className="space-y-3 rounded-xl border border-white/[0.06] p-4">
            <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-400">
              Fuentes autorizadas
            </legend>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {connectors.map((connector) => (
                <CheckboxField
                  key={connector.id}
                  label={connector.name}
                  description={
                    connector.available
                      ? connector.description
                      : connector.reason ?? 'No disponible'
                  }
                  checked={form.sources.includes(connector.id)}
                  onChange={() => toggleSource(connector.id)}
                  disabled={!connector.available}
                />
              ))}
            </div>
            <p className="text-xs leading-relaxed text-ink-500">
              Si no seleccionas fuentes se usarán los conectores disponibles por defecto:
              carga manual (solo si hay líneas), OpenStreetMap y datos oficiales.
            </p>
            <Field
              label="Carga manual"
              hint="Una línea por negocio con formato: Nombre | sitio web | teléfono | correo | ciudad. Los campos son opcionales excepto el nombre."
            >
              <Textarea
                rows={4}
                maxLength={20000}
                value={form.manualEntries}
                onChange={(event) => update('manualEntries', event.target.value)}
                placeholder={'Panadería La Espiga | laespiga.co | 300 123 4567 | contacto@laespiga.co | Medellín'}
              />
            </Field>
          </fieldset>

          <CheckboxField
            label="Guardar esta búsqueda para reutilizarla"
            description="Las búsquedas guardadas aparecen en la lista y pueden ejecutarse de nuevo."
            checked={form.isSaved}
            onChange={(event) => update('isSaved', event.target.checked)}
          />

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
              {search ? 'Guardar cambios' : 'Guardar búsqueda'}
            </Button>
          </div>
      </form>
    </DialogContent>
  );
}
