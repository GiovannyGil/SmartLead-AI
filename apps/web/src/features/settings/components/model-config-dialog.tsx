'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ModelConfigurationDto } from '@smartlead/shared-types';
import { Alert, Spinner } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { CheckboxField, Field, Input } from '@/components/ui/form';
import { getErrorMessage } from '@/services/api';
import {
  createModelConfig,
  updateModelConfig,
} from '@/services/ai.service';

interface ModelConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  config: ModelConfigurationDto | null;
  installedModels: string[];
}

interface FormState {
  name: string;
  baseUrl: string;
  model: string;
  temperature: string;
  maxTokens: string;
  timeoutMs: string;
  isActive: boolean;
  isDefault: boolean;
}

function initialState(config: ModelConfigurationDto | null): FormState {
  return {
    name: config?.name ?? '',
    baseUrl: config?.baseUrl ?? '',
    model: config?.model ?? '',
    temperature: String(config?.temperature ?? 0.2),
    maxTokens: config?.maxTokens != null ? String(config.maxTokens) : '',
    timeoutMs: String(config?.timeoutMs ?? 60000),
    isActive: config?.isActive ?? true,
    isDefault: config?.isDefault ?? false,
  };
}

export function ModelConfigDialog(props: ModelConfigDialogProps) {
  const { open, onOpenChange, config, installedModels } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <ModelConfigDialogContent
          key={config?.id ?? 'new'}
          onOpenChange={onOpenChange}
          config={config}
          installedModels={installedModels}
        />
      ) : null}
    </Dialog>
  );
}

function ModelConfigDialogContent({
  onOpenChange,
  config,
  installedModels,
}: Omit<ModelConfigDialogProps, 'open'>) {
  const queryClient = useQueryClient();
  const [form, setForm] = React.useState<FormState>(() => initialState(config));
  const [localError, setLocalError] = React.useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const name = form.name.trim();
      const model = form.model.trim();
      if (name.length < 2) throw new Error('El nombre debe tener al menos 2 caracteres.');
      if (!model) throw new Error('Indica el modelo de Ollama a usar.');
      const temperature = Number(form.temperature);
      if (!Number.isFinite(temperature) || temperature < 0 || temperature > 2) {
        throw new Error('La temperatura debe estar entre 0 y 2.');
      }
      const timeoutMs = Number(form.timeoutMs);
      if (!Number.isFinite(timeoutMs) || timeoutMs < 1000 || timeoutMs > 600000) {
        throw new Error('El timeout debe estar entre 1000 y 600000 ms.');
      }
      let maxTokens: number | null = null;
      if (form.maxTokens.trim()) {
        const parsed = Number(form.maxTokens);
        if (!Number.isFinite(parsed) || parsed < 1 || parsed > 32768) {
          throw new Error('maxTokens debe estar entre 1 y 32768.');
        }
        maxTokens = Math.round(parsed);
      }
      const baseUrl = form.baseUrl.trim() || undefined;
      const payload = {
        name,
        ...(baseUrl ? { baseUrl } : {}),
        model,
        temperature,
        maxTokens,
        timeoutMs: Math.round(timeoutMs),
        isActive: form.isActive,
        isDefault: form.isDefault,
      };
      if (config) return updateModelConfig(config.id, payload);
      return createModelConfig(payload);
    },
    onSuccess: async () => {
      setLocalError(null);
      await queryClient.invalidateQueries({ queryKey: ['ai', 'models'] });
      await queryClient.invalidateQueries({ queryKey: ['ai', 'status'] });
      onOpenChange(false);
    },
    onError: (error) => setLocalError(getErrorMessage(error)),
  });

  return (
    <DialogContent
      title={config ? 'Editar configuración de modelo' : 'Nueva configuración de modelo'}
        description="Define qué modelo de Ollama se usa para diagnóstico y borradores. Solo debe haber una configuración predeterminada activa."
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

          <Field label="Nombre de la configuración" required>
            <Input
              required
              minLength={2}
              maxLength={120}
              value={form.name}
              onChange={(event) => update('name', event.target.value)}
              placeholder="Diagnóstico comercial — local"
            />
          </Field>

          <Field
            label="Modelo de Ollama"
            required
            hint="Escribe o elige uno de los modelos instalados en tu servidor Ollama."
          >
            <Input
              required
              list="installed-ollama-models"
              maxLength={160}
              value={form.model}
              onChange={(event) => update('model', event.target.value)}
              placeholder="qwen3:4b"
            />
            <datalist id="installed-ollama-models">
              {installedModels.map((model) => (
                <option key={model} value={model} />
              ))}
            </datalist>
          </Field>

          <Field
            label="URL base de Ollama"
            hint="Opcional. Si se deja vacío se usa OLLAMA_BASE_URL del entorno (por defecto http://127.0.0.1:11434)."
          >
            <Input
              type="url"
              maxLength={500}
              value={form.baseUrl}
              onChange={(event) => update('baseUrl', event.target.value)}
              placeholder="http://127.0.0.1:11434"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Temperatura" hint="0 a 2">
              <Input
                type="number"
                step="0.1"
                min={0}
                max={2}
                value={form.temperature}
                onChange={(event) => update('temperature', event.target.value)}
              />
            </Field>
            <Field label="Máx. tokens" hint="Opcional (1-32768)">
              <Input
                type="number"
                min={1}
                max={32768}
                value={form.maxTokens}
                onChange={(event) => update('maxTokens', event.target.value)}
                placeholder="2048"
              />
            </Field>
            <Field label="Timeout (ms)" hint="1000 a 600000">
              <Input
                type="number"
                min={1000}
                max={600000}
                value={form.timeoutMs}
                onChange={(event) => update('timeoutMs', event.target.value)}
              />
            </Field>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <CheckboxField
              label="Activa"
              description="Puede usarse para análisis."
              checked={form.isActive}
              onChange={(event) => update('isActive', event.target.checked)}
            />
            <CheckboxField
              label="Predeterminada"
              description="Se elige primero al analizar."
              checked={form.isDefault}
              onChange={(event) => update('isDefault', event.target.checked)}
            />
          </div>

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
              {config ? 'Guardar cambios' : 'Crear configuración'}
            </Button>
          </div>
      </form>
    </DialogContent>
  );
}
