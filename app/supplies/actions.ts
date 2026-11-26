'use server';

import { revalidatePath } from 'next/cache';
import { requireWorkspaceAccess } from '@/lib/session';
import {
  createCatalogItem,
  updateB2BSupplyOrderStatus,
  type B2BSupplyOrder,
  type CatalogCategory,
} from '@/lib/ecosystem';

export async function createCatalogItemAction(formData: FormData) {
  await requireWorkspaceAccess('/supplies');

  const nameAr = String(formData.get('name_ar') ?? '').trim();
  const sku = String(formData.get('sku') ?? '').trim();
  const category = String(formData.get('category') ?? 'medical_device') as CatalogCategory;
  const descriptionAr = String(formData.get('description_ar') ?? '').trim();
  const unit = String(formData.get('unit') ?? 'قطعة').trim();
  const unitPriceEgp = Number(formData.get('unit_price_egp') ?? 0);
  const minOrderQty = Number(formData.get('min_order_qty') ?? 1);
  const stockQty = Number(formData.get('stock_qty') ?? 10);
  const targetAudience = String(formData.get('target_audience') ?? 'all') as 'b2b' | 'patient' | 'all';

  if (!nameAr || !Number.isFinite(unitPriceEgp)) return;

  await createCatalogItem({
    nameAr,
    sku,
    category,
    descriptionAr,
    unit,
    unitPriceEgp,
    minOrderQty: Math.max(1, minOrderQty || 1),
    stockQty: Math.max(0, stockQty || 0),
    targetAudience,
  });

  revalidatePath('/supplies');
  revalidatePath('/network');
  revalidatePath('/portal');
}

export async function updateSupplyOrderStatusAction(formData: FormData) {
  await requireWorkspaceAccess('/supplies');

  const orderId = String(formData.get('order_id') ?? '');
  const status = String(formData.get('status') ?? 'confirmed') as B2BSupplyOrder['status'];
  if (!orderId) return;

  await updateB2BSupplyOrderStatus(orderId, status);
  revalidatePath('/supplies');
  revalidatePath('/network');
}
