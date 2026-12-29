/** Ready issues in the backend: the likely problems that the GPM enters for each kind of thing in a tent. */
import { AuthApiError } from '../auth/types';
import type { ReadyIssue } from '../scan/ready';
import { create, remove, update } from './client';
import { unlessGone } from './problems';

/** The things of the equipment list, as the backend calls them. */
const ITEM = {
  ac_package_60000btu: 'ac_unit', water_dispenser: 'water_point', sockets_220v_usb: 'power_socket', led_panels_600: 'ceiling_light', fire_extinguishers: 'fire_extinguisher', smoke_detectors: 'smoke_detector',
  bunk_beds: 'bunk_bed', sofa_beds: 'sofa_bed', pillow_blanket_sets: 'bedding', carpet_m2: 'carpet', shoe_shelf_pairs: 'shoe_shelf', electric_fans: 'fan', screen_65in: 'screen', speakers: 'speaker', mosquito_traps: 'mosquito_trap',
  bins_10l: 'small_bin', bins_50l: 'large_bin', door: 'door', shell: 'tent_cover', wc_cabins: 'toilet', showers: 'shower', basins: 'basin', fridge: 'fridge',
} as const;
const SEVERITY = { critical: 'critical', high: 'high', medium: 'normal' } as const;

/** `x.id` is chosen by the form and stays the same when it is sent again, so a lost answer never makes the issue twice. */
export async function createReadyIssue(kind: string, x: ReadyIssue): Promise<void> {
  try { await create('/api/v1/qms/ready-issues', { id: x.id, item: ITEM[kind as keyof typeof ITEM], name: x.name[0], name_ar: x.name[1], icon: x.icon, severity: SEVERITY[x.priority] }); } catch (e) {
    if (!(e instanceof AuthApiError) || e.serverCode !== 'qms_ready_issue_exists') throw e;
  }
}

/** The samples that the lists start with are not in the backend, so these change and go in this browser only. */
export const isKept = (id: string) => /^[\da-f]{8}-/.test(id);
export const changeReadyIssue = (x: ReadyIssue) => update('/api/v1/qms/ready-issues/{id}', { name: x.name[0], name_ar: x.name[1], icon: x.icon, severity: SEVERITY[x.priority] }, { id: x.id });
export const removeReadyIssue = (id: string) => unlessGone(remove('/api/v1/qms/ready-issues/{id}', { id }));
