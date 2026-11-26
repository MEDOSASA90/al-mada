'use server';

import { revalidatePath } from 'next/cache';
import { requireWorkspaceAccess } from '@/lib/session';
import { logEquipmentMaintenance, type EquipmentMaintenanceLog } from '@/lib/operations-extended';

export async function logMaintenanceAction(formData: FormData) {
  await requireWorkspaceAccess('/lab');

  const deviceName = String(formData.get('device_name') ?? '').trim();
  const serialNumber = String(formData.get('serial_number') ?? '').trim();
  const maintenanceType = String(formData.get('maintenance_type') ?? 'calibration') as EquipmentMaintenanceLog['maintenance_type'];
  const nextDueDate = String(formData.get('next_due_date') ?? '2027-01-15');
  const technicianName = String(formData.get('technician_name') ?? '').trim();
  const status = String(formData.get('status') ?? 'passed') as EquipmentMaintenanceLog['status'];
  const notes = String(formData.get('notes') ?? '').trim();

  if (!deviceName) return;

  await logEquipmentMaintenance({
    deviceName,
    serialNumber,
    maintenanceType,
    nextDueDate,
    technicianName: technicianName || 'فني الصيانة الطبية',
    status,
    notes,
  });

  revalidatePath('/lab/devices');
}
