'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { BusinessCategoryDto } from '@smartlead/shared-types';
import { Alert, Spinner } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { CheckboxField, Field, Input, Select, Textarea } from '@/components/ui/form';
import { getErrorMessage } from '@/services/api';
import {
  createCategory,
  updateCategory,
} from '@/services/businesses.service';

interface CategoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: BusinessCategoryDto | null;
  categories: BusinessCategoryDto[];
}

interface FormState {
  name: string;
  slug: string;
  description: string;
  parentId: string;
  isActive: boolean;
}

function initialState(category: BusinessCategoryDto | null): FormState {
  return {
    name: category?.name ?? '',
    slug: category?.slug ?? '',
    description: category?.description ?? '',
    parentId: category?.parentId ?? '',
    isActive: category?.isActive ?? true,
  };
}

export function CategoryDialog(props: CategoryDialogProps) {
  const { open, onOpenChange, category, categories } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <CategoryDialogContent
          key={category?.id ?? 'new'}
          onOpenChange={onOpenChange}
          category={category}
          categories={categories}
        />
      ) : null}
    </Dialog>
  );
}

function CategoryDialogContent({
  onOpenChange,
  category,
  categories,
}: Omit<CategoryDialogProps, 'open'>) {
  const queryClient = useQueryClient();
  const [form, setForm] = React.useState<FormState>(() => initialState(category));
  const [localError, setLocalError] = React.useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const name = form.name.trim();
      if (name.length < 2) throw new Error('El nombre debe tener al menos 2 caracteres.');
      const slug = form.slug.trim();
      if (slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        throw new Error('El slug solo permite minúsculas, números y guiones.');
      }
      if (category) {
        return updateCategory(category.id, {
          name,
          slug: slug || undefined,
          description: form.description.trim() || null,
          parentId: form.parentId || null,
          isActive: form.isActive,
        });
      }
      return createCategory({
        name,
        ...(slug ? { slug } : {}),
        description: form.description.trim() || undefined,
        parentId: form.parentId || undefined,
        isActive: form.isActive,
      });
    },
    onSuccess: async () => {
      setLocalError(null);
      await queryClient.invalidateQueries({ queryKey: ['categories'] });
      onOpenChange(false);
    },
    onError: (error) => setLocalError(getErrorMessage(error)),
  });

  const parentOptions = categories.filter((item) => item.id !== category?.id);

  return (
    <DialogContent
      title={category ? 'Editar categoría' : 'Nueva categoría'}
        description="Las categorías organizan los negocios y alimentan filtros de búsqueda y compatibilidad de servicios."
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
            <Field label="Nombre" required>
              <Input
                required
                minLength={2}
                maxLength={120}
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                placeholder="Restaurantes y cafeterías"
              />
            </Field>
            <Field label="Slug" hint="Opcional. Solo minúsculas, números y guiones.">
              <Input
                maxLength={140}
                value={form.slug}
                onChange={(event) => update('slug', event.target.value)}
                placeholder="restaurantes-cafeterias"
              />
            </Field>
          </div>
          <Field label="Categoría padre">
            <Select
              value={form.parentId}
              onChange={(event) => update('parentId', event.target.value)}
            >
              <option value="">Sin categoría padre</option>
              {parentOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Descripción">
            <Textarea
              rows={2}
              maxLength={500}
              value={form.description}
              onChange={(event) => update('description', event.target.value)}
            />
          </Field>
          <CheckboxField
            label="Categoría activa"
            description="Las categorías inactivas no se ofrecen al registrar o filtrar negocios."
            checked={form.isActive}
            onChange={(event) => update('isActive', event.target.checked)}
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
              {category ? 'Guardar cambios' : 'Crear categoría'}
            </Button>
          </div>
      </form>
    </DialogContent>
  );
}
