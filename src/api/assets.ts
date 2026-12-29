/** The things of a tent in the backend, by the letters in their code. Also read by api-check/qr.mjs. */
export const ASSET_KIND = {
  AC: 'ac_unit', WP: 'water_point', FE: 'fire_extinguisher', WC: 'restroom_fixture', SHW: 'restroom_fixture', BS: 'restroom_fixture', SK: 'power_socket', LED: 'ceiling_light',
  SD: 'smoke_detector', SCR: 'screen', SPK: 'speaker', FAN: 'fan', MT: 'mosquito_trap', FR: 'fridge', CK: 'cooker',
} as const;
