// Estado de Ray Tracing por hardware de un perfil medido. No se deduce del
// nombre del preset: RTXDI y path tracing pueden estar apagados con RT activo.
export function profileRtMode(profile) {
  const mode = profile?.[3];
  return ['required', 'on', 'off', 'unknown'].includes(mode) ? mode : 'unknown';
}
export const profileHasRayTracing = profile => ['required', 'on'].includes(profileRtMode(profile));
export const profileHasNoRayTracing = profile => profileRtMode(profile) === 'off';
export const profileRtLabel = profile =>
  ({
    required: 'RT obligatorio',
    on: 'RT activado',
    off: 'Sin RT por hardware',
    unknown: 'RT no documentado'
  })[profileRtMode(profile)];
