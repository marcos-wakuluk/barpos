import { useState } from 'react';
import type { ProductSummaryDto } from '@contracts/dto/catalog.dto.js';
import { IpcCallError } from '@contracts/ipc/error.js';
import { invoke } from '../../shared/lib/ipc.js';
import type { ProductFormValues } from './components/ProductFormModal.js';

const describe = (cause: unknown, fallback: string): string =>
  cause instanceof IpcCallError ? cause.message : fallback;

interface ProductFormState {
  opened: boolean;
  editTarget: ProductSummaryDto | null;
  formError: string | null;
  saving: boolean;
  save: (values: ProductFormValues) => void;
  closeForm: () => void;
  openForm: () => void;
  openEdit: (product: ProductSummaryDto) => void;
  setFormError: (error: string | null) => void;
}

/** Crear y editar comparten un solo modal; el estado de ambos vive junto. */
const useProductForm = (refetch: () => void): ProductFormState => {
  const [opened, setOpened] = useState(false);
  const [editTarget, setEditTarget] = useState<ProductSummaryDto | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const create = (values: ProductFormValues): void => {
    invoke('catalog.products.create', values)
      .then(() => {
        setOpened(false);
        refetch();
      })
      .catch((cause: unknown) => {
        setFormError(describe(cause, 'No se pudo crear el producto'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  const update = (target: ProductSummaryDto, values: ProductFormValues): void => {
    invoke('catalog.products.update', {
      productId: target.id,
      categoryId: values.categoryId,
      name: values.name,
      trackStock: values.trackStock,
    })
      .then(async () => {
        if (values.priceCents !== target.priceCents) {
          await invoke('catalog.products.changePrice', {
            productId: target.id,
            priceCents: values.priceCents,
          });
        }
      })
      .then(() => {
        setOpened(false);
        setEditTarget(null);
        refetch();
      })
      .catch((cause: unknown) => {
        setFormError(describe(cause, 'No se pudo guardar el producto'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  const save = (values: ProductFormValues): void => {
    setSaving(true);
    setFormError(null);
    if (editTarget !== null) {
      update(editTarget, values);
      return;
    }
    create(values);
  };

  return {
    opened,
    editTarget,
    formError,
    saving,
    save,
    closeForm: () => {
      setOpened(false);
      setEditTarget(null);
    },
    openForm: () => {
      setFormError(null);
      setEditTarget(null);
      setOpened(true);
    },
    openEdit: (product) => {
      setFormError(null);
      setEditTarget(product);
      setOpened(true);
    },
    setFormError,
  };
};

interface ProductLifecycleState {
  stockTarget: ProductSummaryDto | null;
  actionError: string | null;
  saving: boolean;
  toggleActive: (product: ProductSummaryDto) => void;
  archive: (product: ProductSummaryDto) => void;
  openStock: (product: ProductSummaryDto) => void;
  updateStock: (productId: string, stockQty: number) => void;
  closeStock: () => void;
}

/** Activar/archivar y el ajuste de stock, aparte del alta y edicion. */
const useProductLifecycle = (refetch: () => void): ProductLifecycleState => {
  const [stockTarget, setStockTarget] = useState<ProductSummaryDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const toggleActive = (product: ProductSummaryDto): void => {
    setActionError(null);
    invoke('catalog.products.update', { productId: product.id, isActive: !product.isActive })
      .then(() => {
        refetch();
      })
      .catch((cause: unknown) => {
        setActionError(describe(cause, 'No se pudo actualizar el producto'));
      });
  };

  const archive = (product: ProductSummaryDto): void => {
    setActionError(null);
    invoke('catalog.products.archive', { productId: product.id })
      .then(() => {
        refetch();
      })
      .catch((cause: unknown) => {
        setActionError(describe(cause, 'No se pudo archivar el producto'));
      });
  };

  const updateStock = (productId: string, stockQty: number): void => {
    setSaving(true);
    setActionError(null);
    invoke('catalog.products.updateStock', { productId, stockQty })
      .then(() => {
        setStockTarget(null);
        refetch();
      })
      .catch((cause: unknown) => {
        setActionError(describe(cause, 'No se pudo actualizar el stock'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  return {
    stockTarget,
    actionError,
    saving,
    toggleActive,
    archive,
    openStock: (product) => {
      setActionError(null);
      setStockTarget(product);
    },
    updateStock,
    closeStock: () => {
      setStockTarget(null);
    },
  };
};

export interface ProductsPageState {
  opened: boolean;
  editTarget: ProductSummaryDto | null;
  stockTarget: ProductSummaryDto | null;
  formError: string | null;
  actionError: string | null;
  saving: boolean;
  save: (values: ProductFormValues) => void;
  closeForm: () => void;
  openForm: () => void;
  openEdit: (product: ProductSummaryDto) => void;
  toggleActive: (product: ProductSummaryDto) => void;
  archive: (product: ProductSummaryDto) => void;
  openStock: (product: ProductSummaryDto) => void;
  updateStock: (productId: string, stockQty: number) => void;
  closeStock: () => void;
}

/**
 * `refetchProducts` viene de afuera (la misma instancia que pinta la tabla en
 * `ProductsPage`) a proposito: `useIpcQuery` no comparte cache entre llamadas,
 * asi que una segunda instancia aca adentro refrescaria una lista que nadie
 * mira, y la tabla en pantalla quedaria vieja despues de crear/editar.
 */
export const useProductsPage = (refetchProducts: () => void): ProductsPageState => {
  const form = useProductForm(refetchProducts);
  const lifecycle = useProductLifecycle(refetchProducts);

  return {
    opened: form.opened,
    editTarget: form.editTarget,
    stockTarget: lifecycle.stockTarget,
    formError: form.formError,
    actionError: lifecycle.actionError,
    saving: form.saving || lifecycle.saving,
    save: form.save,
    closeForm: form.closeForm,
    openForm: form.openForm,
    openEdit: form.openEdit,
    toggleActive: lifecycle.toggleActive,
    archive: lifecycle.archive,
    openStock: lifecycle.openStock,
    updateStock: lifecycle.updateStock,
    closeStock: lifecycle.closeStock,
  };
};
