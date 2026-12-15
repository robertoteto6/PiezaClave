// Registro revisado por referencia y adaptadores GLB por categoría
// (Night Shift 003, biblioteca PCM-013 de Blender). Solo recursos locales
// e inmutables, cargados bajo demanda: nunca se descarga la biblioteca
// entera (19 GLB, 16,41 MB), solo los activos del montaje seleccionado.
// Véase docs/builder3d/HANDOFF-CODEX.md y ASSET-TRANSFER-REQUEST.json.
// Los modelos son recreaciones ilustrativas genéricas: el registro solo
// adjudica referencias experimentales de ejemplo cuyos parámetros
// coinciden con el activo; ninguna pieza real del catálogo queda
// adjudicada a un modelo sin productReviewed.
import * as THREE from './vendor-three.module.min.js';
import { parseGlb, validateGlbContract, MAX_BYTES } from './glb-parse.js';
import { gpuPowerPorts, fanPlacements } from './adapter.js';
import { disposeObject, wordmark, mergeStatic } from './components.js';

export const GLB_LICENSE = 'PiezaClave original geometry. Commercial use and web redistribution authorized for experimental PiezaClave integration only.';
const asset = (id, version, category, file, sha256, sourceCommit, bytes, triangles, primitives) => Object.freeze({
  id, version, category, url: './models/' + file, sha256, sourceCommit, bytes, triangles, primitives,
  license: GLB_LICENSE, commercialUse: true, redistribution: true,
});
// Catálogo PCM-013 (manifest.json de GABIDUCHE/piezaclave-media-studio,
// rama codex/pcm-013-shared-assets). La dual 1.0 queda catalogada pero no
// registrada: la 1.1 la sustituye y no se registran alternativas en la
// misma clave. El terminal cable_16pin se cataloga para el adaptador de
// cableado; su registro de uso es interno (ver tryLoadGlbAsset).
export const GLB_ASSETS = Object.freeze({
  'gpu_2fan-249__grafito@1.0': asset('gpu_2fan-249__grafito', '1.0', 'gpu', 'gpu_2fan-249__grafito__v1.0.glb', '51cf84b471092afb153b92da32cc139938e956e71884a701b69b43cab856cd88', '4e24a42b291d303d592ef5cd0a3b9d1b758ab84c', 1724544, 33996, 24),
  'gpu_3fan-316__grafito@1.0': asset('gpu_3fan-316__grafito', '1.0', 'gpu', 'gpu_3fan-316__grafito__v1.0.glb', '3c53359d068845889ef30ac5cc04953cd514cfcaebe9a38151e620cf9e6ccc2d', '1636143ea29a8896e5a7d6309baca5d940c491a2', 2297656, 45552, 27),
  'fan_120__grafito@1.0': asset('fan_120__grafito', '1.0', 'fan', 'fan_120__grafito__v1.0.glb', '01855857a93d7d5225ac07a36711d7ad95c6594b51a9a985fcc24be5583298e6', '1636143ea29a8896e5a7d6309baca5d940c491a2', 679084, 13968, 7),
  'fan_140__grafito@1.0': asset('fan_140__grafito', '1.0', 'fan', 'fan_140__grafito__v1.0.glb', '2b77c828bc5d84346fa6bf8a46d752f3dd3f15366551d48d8f0993b95f05611f', '1636143ea29a8896e5a7d6309baca5d940c491a2', 680032, 13968, 7),
  'gpu_2fan-249__grafito__lod1@1.0': asset('gpu_2fan-249__grafito__lod1', '1.0', 'gpu', 'gpu_2fan-249__grafito__lod1__v1.0.glb', 'a1b7952c4d5924a8472284ff17cfa8130875eedc093c56ae834b49c7e7333d96', '1636143ea29a8896e5a7d6309baca5d940c491a2', 690844, 13080, 24),
  'gpu_3fan-316__grafito__lod1@1.0': asset('gpu_3fan-316__grafito__lod1', '1.0', 'gpu', 'gpu_3fan-316__grafito__lod1__v1.0.glb', '6f5e81f0b1314a17e4db8b96c755ccdcbd3bd4204787d2ebe0c6fe2d0ee3b16e', '1636143ea29a8896e5a7d6309baca5d940c491a2', 849368, 16272, 27),
  'gpu_2fan-249__grafito@1.1': asset('gpu_2fan-249__grafito', '1.1', 'gpu', 'gpu_2fan-249__grafito__v1.1.glb', '067afb2b50d0ebb678b2bbd94703f755a04586cabc6a1411962ba5ea61849e13', '1636143ea29a8896e5a7d6309baca5d940c491a2', 1724896, 33996, 24),
  'ram_dimm-133__grafito@1.0': asset('ram_dimm-133__grafito', '1.0', 'ram', 'ram_dimm-133__grafito__v1.0.glb', '57d95ff64b0a7cb1d350ac4f44519148e14220ef6dac246db4642cc59bc5893a', 'ddc44d6eb7f85cf9cfe4b806f7ed55484388aeab', 295852, 5384, 7),
  'aio_pump-72__grafito@1.0': asset('aio_pump-72__grafito', '1.0', 'aio', 'aio_pump-72__grafito__v1.0.glb', '4e700d0e0f406d7839f742946fe4d93e8f02bb8af2cab47944f384e55ca87f96', 'ddc44d6eb7f85cf9cfe4b806f7ed55484388aeab', 498204, 9952, 14),
  'radiator_240__grafito@1.0': asset('radiator_240__grafito', '1.0', 'radiator', 'radiator_240__grafito__v1.0.glb', 'aa07be3f16b14be1cda0392d633ef4911b3be84482e35b435405eb426956bba2', 'ddc44d6eb7f85cf9cfe4b806f7ed55484388aeab', 313512, 6052, 10),
  'radiator_360__grafito@1.0': asset('radiator_360__grafito', '1.0', 'radiator', 'radiator_360__grafito__v1.0.glb', '46dce186162156b93339eac04aa56e3f44789e0e137e77cd6420dfd91a900c07', 'ddc44d6eb7f85cf9cfe4b806f7ed55484388aeab', 391584, 7640, 10),
  'cooler_tower-158__grafito@1.0': asset('cooler_tower-158__grafito', '1.0', 'cooler', 'cooler_tower-158__grafito__v1.0.glb', '302e4147aa03673fcdecca0b97950db412a62fe25ddcfb96505e32134a16c95d', 'ddc44d6eb7f85cf9cfe4b806f7ed55484388aeab', 607676, 12312, 12),
  'motherboard_atx__grafito@1.0': asset('motherboard_atx__grafito', '1.0', 'motherboard', 'motherboard_atx__grafito__v1.0.glb', '561d0491cca9758aaf6e5d3345ff9c33861701a6a79a846d1ea8b339859a3c0f', '77bd97c37c75e3fbda952706a7844cfd5f3a88dc', 1206704, 22596, 7),
  'case_mid__grafito@1.0': asset('case_mid__grafito', '1.0', 'case', 'case_mid__grafito__v1.0.glb', '07727db05b372a0b6a352914d9862623d93b150ba6687a4152e695053437b460', '77bd97c37c75e3fbda952706a7844cfd5f3a88dc', 624636, 11396, 15),
  'psu_150__grafito@1.0': asset('psu_150__grafito', '1.0', 'psu', 'psu_150__grafito__v1.0.glb', 'd8bb3e796b9be3d4796e01d09fb2a9b501831990787f827ad2daf46e3d46e3f9', '77bd97c37c75e3fbda952706a7844cfd5f3a88dc', 515492, 10096, 10),
  'ssd_m2-2280__grafito@1.0': asset('ssd_m2-2280__grafito', '1.0', 'ssd', 'ssd_m2-2280__grafito__v1.0.glb', 'f45b36a43db72bf556c4201ec0bd0470df02b1363d3927daeb7883fcf1790c8e', '77bd97c37c75e3fbda952706a7844cfd5f3a88dc', 80764, 1416, 5),
  'cable_16pin__grafito@1.0': asset('cable_16pin__grafito', '1.0', 'cable', 'cable_16pin__grafito__v1.0.glb', '2c0bfbd06a20a026a2e31a2bd45b301f3b2ab30cb3c1bf469529eba2135a5d73', '77bd97c37c75e3fbda952706a7844cfd5f3a88dc', 84856, 1644, 6),
  'gpu_3fan-330__blanco@1.0': asset('gpu_3fan-330__blanco', '1.0', 'gpu', 'gpu_3fan-330__blanco__v1.0.glb', 'c6af7ef3e3b51c33ccc8fac3259de806473a9036d2dc35dbb9b557de65b34692', '60c79f8cea5403ffd234735f93ea83911f95ba03', 2292292, 45888, 27),
  'gpu_3fan-330__blanco__lod1@1.0': asset('gpu_3fan-330__blanco__lod1', '1.0', 'gpu', 'gpu_3fan-330__blanco__lod1__v1.0.glb', '57d68c8a47b2c09aa927646b7a44d9833eda2b7ffb5ab8bf8427da9871dd3e8f', '60c79f8cea5403ffd234735f93ea83911f95ba03', 853344, 16444, 27),
  // PCM-014 (Codex PR #11, e4ac620): LOD1 secundarios; binarios
  // pendientes de transferencia, con caída procedural si faltan.
  'fan_120__grafito__lod1@1.0': asset('fan_120__grafito__lod1', '1.0', 'fan', 'fan_120__grafito__lod1__v1.0.glb', 'c08aea83bffa61bc4d502fcca5cc5946d68cacaa4e3442464096e96446c476e5', '59c4b9f862b64c3175852f9aba5b44ef4ec96b0f', 261372, 5504, 7),
  'motherboard_atx__grafito__lod1@1.0': asset('motherboard_atx__grafito__lod1', '1.0', 'motherboard', 'motherboard_atx__grafito__lod1__v1.0.glb', '4283e182af8d9a5418df41f5cef6b4959a82eecae7689e2d87298d70d3794d29', '59c4b9f862b64c3175852f9aba5b44ef4ec96b0f', 306260, 5534, 7),
  'ram_dimm-133__grafito__lod1@1.0': asset('ram_dimm-133__grafito__lod1', '1.0', 'ram', 'ram_dimm-133__grafito__lod1__v1.0.glb', 'eeba3699c8685035ef39d1774193485adadb2676219da35d0adf8e31ff24d433', '59c4b9f862b64c3175852f9aba5b44ef4ec96b0f', 71884, 1220, 7),
  'case_mid__grafito__lod1@1.0': asset('case_mid__grafito__lod1', '1.0', 'case', 'case_mid__grafito__lod1__v1.0.glb', 'df1845c1c685144a43fb44cb84f931c4c84e4f06a44fb8fc9585a379ed246f3b', '59c4b9f862b64c3175852f9aba5b44ef4ec96b0f', 166264, 2820, 15),
  'cooler_tower-158__grafito__lod1@1.0': asset('cooler_tower-158__grafito__lod1', '1.0', 'cooler', 'cooler_tower-158__grafito__lod1__v1.0.glb', '020cda3d2cd33f8e16401522c0257661ef3a4cbcd52eba47e9fe16be432076af', '59c4b9f862b64c3175852f9aba5b44ef4ec96b0f', 229856, 4716, 12),
  'psu_150__grafito__lod1@1.0': asset('psu_150__grafito__lod1', '1.0', 'psu', 'psu_150__grafito__lod1__v1.0.glb', 'a335e5998e28c1635c8c34905eb03f70c5ea03f2bae10fc0df77bc40abb34cbd', '59c4b9f862b64c3175852f9aba5b44ef4ec96b0f', 212848, 4240, 10),
  'aio_pump-72__grafito__lod1@1.0': asset('aio_pump-72__grafito__lod1', '1.0', 'aio', 'aio_pump-72__grafito__lod1__v1.0.glb', '4f5061c11eca3266848bb526e89655e3fa945d111c13dadb1a2b236195f60994', '59c4b9f862b64c3175852f9aba5b44ef4ec96b0f', 178916, 3648, 14),
  'radiator_360__grafito__lod1@1.0': asset('radiator_360__grafito__lod1', '1.0', 'radiator', 'radiator_360__grafito__lod1__v1.0.glb', 'b7e953a8fd09cb43a4d4d72dc6188c5b1e3687e46b05be62a362ae6e2e87f4c5', '59c4b9f862b64c3175852f9aba5b44ef4ec96b0f', 157792, 3004, 10),
  'fan_140__grafito__lod1@1.0': asset('fan_140__grafito__lod1', '1.0', 'fan', 'fan_140__grafito__lod1__v1.0.glb', '75749395b287600ecc591a429d1ab90e4cf7f91f7c623dc41710fc2fac29ca69', '59c4b9f862b64c3175852f9aba5b44ef4ec96b0f', 262608, 5552, 7),
  'radiator_240__grafito__lod1@1.0': asset('radiator_240__grafito__lod1', '1.0', 'radiator', 'radiator_240__grafito__lod1__v1.0.glb', '914ada0b44b6e4130db39e71a78a5e2ff9c1f9a38c0cebc644427b9ce97c1d30', '59c4b9f862b64c3175852f9aba5b44ef4ec96b0f', 123052, 2304, 10),
  'ssd_m2-2280__grafito__lod1@1.0': asset('ssd_m2-2280__grafito__lod1', '1.0', 'ssd', 'ssd_m2-2280__grafito__lod1__v1.0.glb', '6ab64e6fcecea77645a600477662f31e4a27f83af38bba0fa7e75cb61a7b2d83', '59c4b9f862b64c3175852f9aba5b44ef4ec96b0f', 26352, 392, 5),
  // PCM-015 (Codex PR #12, 012e28d): seis chasis modulares LOD0+LOD1;
  // binarios pendientes de transferencia, perfiles individuales abajo.
  'case_air__black@1.0': asset('case_air__black', '1.0', 'case', 'case_air__black__v1.0.glb', 'be3e19c90f62f860c1553ff55a084346fc6be08a25402af5566f602f911ce910', '012e28df8381e99304eadbd5993091e7528dd3ae', 828468, 15340, 29),
  'case_air__black__lod1@1.0': asset('case_air__black__lod1', '1.0', 'case', 'case_air__black__lod1__v1.0.glb', 'd365cb85d85d97f31270161c39cc0f965191c2b55946e1e7e14e3a17d01dc949', '012e28df8381e99304eadbd5993091e7528dd3ae', 265880, 4700, 29),
  'case_vista__white@1.0': asset('case_vista__white', '1.0', 'case', 'case_vista__white__v1.0.glb', '0f18018ad391fbf425ff0a23cef9df1e18c72eecd8afa93d85e72dbc74f05fa6', '012e28df8381e99304eadbd5993091e7528dd3ae', 942556, 17544, 27),
  'case_vista__white__lod1@1.0': asset('case_vista__white__lod1', '1.0', 'case', 'case_vista__white__lod1__v1.0.glb', '0d0d36986624f785ef5df6407ca28ab1964b739ed58513f0f238ff054d174418', '012e28df8381e99304eadbd5993091e7528dd3ae', 337924, 6040, 27),
  'case_nano__black@1.0': asset('case_nano__black', '1.0', 'case', 'case_nano__black__v1.0.glb', '35cb1d0f3f2e3757393a381bc542558db79cf809787181546cf68061cb69b18f', '012e28df8381e99304eadbd5993091e7528dd3ae', 691160, 12784, 23),
  'case_nano__black__lod1@1.0': asset('case_nano__black__lod1', '1.0', 'case', 'case_nano__black__lod1__v1.0.glb', '404c05160f79435270585349051689d72c84a27ffac3626d182dd8e1fe3c774f', '012e28df8381e99304eadbd5993091e7528dd3ae', 259928, 4640, 23),
  'case_line__black@1.0': asset('case_line__black', '1.0', 'case', 'case_line__black__v1.0.glb', 'fd51185b0926af1ef7d401a3a89f2e8d8f23e9308f2cdca39f7264fa4dbf191a', '012e28df8381e99304eadbd5993091e7528dd3ae', 888880, 16424, 30),
  'case_line__black__lod1@1.0': asset('case_line__black__lod1', '1.0', 'case', 'case_line__black__lod1__v1.0.glb', '40901295ff5a32c7d90fefed8c60604b0c3fd6edd2e874062bcf13b910efd840', '012e28df8381e99304eadbd5993091e7528dd3ae', 247368, 4344, 30),
  'case_max__black@1.0': asset('case_max__black', '1.0', 'case', 'case_max__black__v1.0.glb', '5830634633da3c5cf7eac7604404e98e663f4805c5265c38cc325a3a9fdab108', '012e28df8381e99304eadbd5993091e7528dd3ae', 1084076, 20132, 36),
  'case_max__black__lod1@1.0': asset('case_max__black__lod1', '1.0', 'case', 'case_max__black__lod1__v1.0.glb', '5c2bd459d8f80a9631980d2c39354cccd9c9fa878cd9c234062b6160597bc043', '012e28df8381e99304eadbd5993091e7528dd3ae', 336744, 5972, 36),
  'case_core__white@1.0': asset('case_core__white', '1.0', 'case', 'case_core__white__v1.0.glb', '150d887cbe646abc0960bc440f7f5fcdb9e071d206adde1f4d31aaf4a9ba691d', '012e28df8381e99304eadbd5993091e7528dd3ae', 813388, 15020, 31),
  'case_core__white__lod1@1.0': asset('case_core__white__lod1', '1.0', 'case', 'case_core__white__lod1__v1.0.glb', '63459fa33a8f9df00fdf52157fb32de19ffef47af335daefd7efff928e31eae6', '012e28df8381e99304eadbd5993091e7528dd3ae', 260000, 4572, 31),
});
const A = key => GLB_ASSETS[key];
// Registro por referencia experimental. `assets` lista los GLB que el
// adaptador de la categoría monta (p. ej. AIO = bomba + radiador +
// ventiladores); `lod1` es la variante reducida cuando PCM-013 la
// entrega. La entrada principal conserva los campos históricos.
const reg = (main, extra = {}) => Object.freeze({ ...A(main), ...extra });
export const GLB_REGISTRY = Object.freeze({
  'ejemplo-gpu-249-glb': reg('gpu_2fan-249__grafito@1.1', { lod1: A('gpu_2fan-249__grafito__lod1@1.0') }),
  'ejemplo-gpu-316-glb': reg('gpu_3fan-316__grafito@1.0', { lod1: A('gpu_3fan-316__grafito__lod1@1.0') }),
  'ejemplo-gpu-330-glb': reg('gpu_3fan-330__blanco@1.0', { lod1: A('gpu_3fan-330__blanco__lod1@1.0') }),
  'ejemplo-ram-2-glb': reg('ram_dimm-133__grafito@1.0', { lod1: A('ram_dimm-133__grafito__lod1@1.0') }),
  'ejemplo-ram-4-glb': reg('ram_dimm-133__grafito@1.0', { lod1: A('ram_dimm-133__grafito__lod1@1.0') }),
  'ejemplo-torre-glb': reg('cooler_tower-158__grafito@1.0', { lod1: A('cooler_tower-158__grafito__lod1@1.0') }),
  'ejemplo-aio240-glb': reg('aio_pump-72__grafito@1.0', {
    assets: [A('aio_pump-72__grafito@1.0'), A('radiator_240__grafito@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-aio360-glb': reg('aio_pump-72__grafito@1.0', {
    assets: [A('aio_pump-72__grafito@1.0'), A('radiator_360__grafito@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-placa-atx-glb': reg('motherboard_atx__grafito@1.0', { lod1: A('motherboard_atx__grafito__lod1@1.0') }),
  'ejemplo-caja-glb': reg('case_mid__grafito@1.0', { lod1: A('case_mid__grafito__lod1@1.0'),
    assets: [A('case_mid__grafito@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-fuente-150-glb': reg('psu_150__grafito@1.0', { lod1: A('psu_150__grafito__lod1@1.0') }),
  'ejemplo-caja-air-glb': reg('case_air__black@1.0', { lod1: A('case_air__black__lod1@1.0'),
    assets: [A('case_air__black@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-caja-vista-glb': reg('case_vista__white@1.0', { lod1: A('case_vista__white__lod1@1.0'),
    assets: [A('case_vista__white@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-caja-nano-glb': reg('case_nano__black@1.0', { lod1: A('case_nano__black__lod1@1.0'),
    assets: [A('case_nano__black@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-caja-line-glb': reg('case_line__black@1.0', { lod1: A('case_line__black__lod1@1.0'),
    assets: [A('case_line__black@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-caja-max-glb': reg('case_max__black@1.0', { lod1: A('case_max__black__lod1@1.0'),
    assets: [A('case_max__black@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-caja-core-glb': reg('case_core__white@1.0', { lod1: A('case_core__white__lod1@1.0'),
    assets: [A('case_core__white@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-ssd-2280-glb': reg('ssd_m2-2280__grafito@1.0', { lod1: A('ssd_m2-2280__grafito__lod1@1.0') }),
});
export function glbEntryFor(partId, registry = GLB_REGISTRY) {
  const entry = registry?.[partId];
  return entry && typeof entry.url === 'string' && entry.url ? entry : null;
}
// Calidad gráfica (Night Shift 004): ULTRA/ALTA = activo completo;
// MEDIA/BAJA = LOD1 si existe. La distancia solo degrada, nunca mejora
// sobre la calidad elegida. En auto manda el nivel efectivo medido.
export const QUALITY_LEVELS = Object.freeze(['ultra', 'alta', 'media', 'baja']);
export function lodForQuality(quality, { mobile = false, distanceM = 0 } = {}) {
  if (quality === 'baja' || quality === 'media') return 1;
  if (quality === 'alta' || quality === 'ultra') return 0;
  return (mobile || distanceM > 1.35) ? 1 : 0; // auto sin nivel efectivo
}
// Auto con histéresis: baja un nivel solo con FPS sostenidos bajos y sube
// solo con margen amplio, para no oscilar entre niveles cada segundo.
// Devuelve el nivel efectivo siguiente (nunca salta más de un nivel).
export function nextAutoQuality(current, fps, { mobile = false, software = false } = {}) {
  const levels = software || mobile ? ['alta', 'media', 'baja'] : QUALITY_LEVELS;
  const index = Math.max(0, levels.indexOf(current));
  if (!Number.isFinite(fps) || fps <= 0) return levels[index];
  if (fps < 26 && index < levels.length - 1) return levels[index + 1];
  if (fps > 57 && index > 0) return levels[index - 1];
  return levels[index];
}
export function initialAutoQuality({ mobile = false, software = false, cores = 8 } = {}) {
  if (software) return 'media';
  if (mobile || cores <= 4) return 'media';
  return 'alta';
}
// LOD1 PCM-014 por activo: secundarios de compuestos incluidos
// (ventiladores de caja; bomba, radiador y ventiladores AIO).
export const GLB_LOD1 = Object.freeze(Object.fromEntries([
  'fan_120__grafito', 'fan_140__grafito', 'motherboard_atx__grafito',
  'ram_dimm-133__grafito', 'case_mid__grafito', 'cooler_tower-158__grafito',
  'psu_150__grafito', 'aio_pump-72__grafito', 'radiator_240__grafito',
  'radiator_360__grafito', 'ssd_m2-2280__grafito',
  'case_air__black', 'case_vista__white', 'case_nano__black',
  'case_line__black', 'case_max__black', 'case_core__white',
].map(id => [id + '@1.0', GLB_ASSETS[id + '__lod1@1.0']])));
export function lodVariant(asset, lod = 0) {
  if (lod < 1 || !asset) return asset;
  return GLB_LOD1[asset.id + '@' + asset.version] ?? asset;
}
// Perfiles individuales PCM-015: cada chasis usa su layout propio
// (bandeja, origen de placa, fuente, bancos y límites); nunca se
// reutilizan los offsets de la caja PCM-013 ni se escala entre familias.
export const CHASSIS_PROFILES = Object.freeze({
  "air": {
    "id": "air",
    "size": [
      246,
      498,
      482
    ],
    "tray": 84,
    "board": [
      120,
      -235
    ],
    "psu": [
      0,
      65,
      -164,
      150,
      86,
      150
    ],
    "psuType": "ATX",
    "form": "ATX",
    "finish": "black",
    "slot": 260,
    "slots": 7,
    "shroud": 112,
    "backGap": 35,
    "limits": {
      "gpu": 370,
      "cooler": 170
    },
    "banks": [
      {
        "face": "front",
        "n": 3,
        "d": 120,
        "depth": 23,
        "radiator": 360,
        "runCenter": 255,
        "crossCenter": -9,
        "filterInset": 5,
        "mountGauge": 2
      },
      {
        "face": "top",
        "n": 2,
        "d": 140,
        "depth": 14,
        "radiator": 0,
        "runCenter": 0,
        "crossCenter": -9,
        "filterInset": 5,
        "mountGauge": 2
      }
    ],
    "boardSize": [
      244,
      305
    ],
    "boardSpacer": 6,
    "design": "mesh",
    "example": {
      "gpu": "gpu_2fan-249__grafito",
      "cooling": "tower",
      "ram": 2
    }
  },
  "vista": {
    "id": "vista",
    "size": [
      322,
      502,
      520
    ],
    "tray": 52,
    "board": [
      105,
      -254
    ],
    "psu": [
      102,
      154,
      -183,
      86,
      150,
      150
    ],
    "psuType": "ATX",
    "form": "ATX",
    "finish": "white",
    "slot": 245,
    "slots": 7,
    "shroud": 0,
    "backGap": 105,
    "limits": {
      "gpu": 390,
      "cooler": 161
    },
    "banks": [
      {
        "face": "side",
        "n": 3,
        "d": 120,
        "depth": 18,
        "radiator": 0,
        "runCenter": 257,
        "crossCenter": 148,
        "filterInset": 5,
        "mountGauge": 2
      },
      {
        "face": "floor",
        "n": 3,
        "d": 120,
        "depth": 12,
        "radiator": 0,
        "runCenter": 0,
        "crossCenter": -38,
        "filterInset": 5,
        "mountGauge": 2
      },
      {
        "face": "top",
        "n": 3,
        "d": 120,
        "depth": 16,
        "radiator": 360,
        "runCenter": 0,
        "crossCenter": -38,
        "filterInset": 5,
        "mountGauge": 2
      }
    ],
    "boardSize": [
      244,
      305
    ],
    "boardSpacer": 6,
    "design": "panorama",
    "example": {
      "gpu": "gpu_3fan-330__blanco",
      "cooling": "aio360",
      "ram": 4
    }
  },
  "nano": {
    "id": "nano",
    "size": [
      202,
      306,
      388
    ],
    "tray": 75,
    "board": [
      51,
      -188
    ],
    "psu": [
      4,
      167,
      139,
      125,
      100,
      63.5
    ],
    "psuType": "SFX",
    "form": "Mini-ITX",
    "finish": "black",
    "slot": 71,
    "slots": 3,
    "shroud": 0,
    "backGap": 22,
    "limits": {
      "gpu": 259,
      "cooler": 128
    },
    "banks": [
      {
        "face": "top",
        "n": 2,
        "d": 120,
        "depth": 11,
        "radiator": 0,
        "runCenter": 0,
        "crossCenter": -9,
        "filterInset": 5,
        "mountGauge": 2
      }
    ],
    "boardSize": [
      170,
      170
    ],
    "boardSpacer": 6,
    "design": "sfx",
    "example": {
      "gpu": "gpu_2fan-249__grafito",
      "cooling": "low",
      "ram": 2
    }
  },
  "line": {
    "id": "line",
    "size": [
      248,
      496,
      490
    ],
    "tray": 85,
    "board": [
      122,
      -239
    ],
    "psu": [
      0,
      65,
      -168,
      150,
      86,
      150
    ],
    "psuType": "ATX",
    "form": "ATX",
    "finish": "black",
    "slot": 262,
    "slots": 7,
    "shroud": 112,
    "backGap": 35,
    "limits": {
      "gpu": 378,
      "cooler": 173
    },
    "banks": [
      {
        "face": "front",
        "n": 2,
        "d": 140,
        "depth": 32,
        "runCenter": 271,
        "crossCenter": 0,
        "radiator": 0,
        "mountGauge": 2,
        "filterInset": 17
      },
      {
        "face": "top",
        "n": 2,
        "d": 120,
        "depth": 15,
        "runCenter": 0,
        "crossCenter": -13,
        "radiator": 0,
        "mountGauge": 2,
        "filterInset": 5
      }
    ],
    "boardSize": [
      244,
      305
    ],
    "boardSpacer": 6,
    "design": "line",
    "example": {
      "gpu": "gpu_2fan-249__grafito",
      "cooling": "tower",
      "ram": 2
    }
  },
  "max": {
    "id": "max",
    "size": [
      280,
      584,
      594
    ],
    "tray": 95,
    "board": [
      148,
      -291
    ],
    "psu": [
      0,
      65,
      -220,
      150,
      86,
      150
    ],
    "psuType": "ATX",
    "form": "ATX",
    "finish": "black",
    "slot": 288,
    "slots": 7,
    "shroud": 120,
    "backGap": 41,
    "limits": {
      "gpu": 482,
      "cooler": 199
    },
    "banks": [
      {
        "face": "front",
        "n": 3,
        "d": 140,
        "depth": 31,
        "runCenter": 297,
        "crossCenter": 0,
        "radiator": 0,
        "mountGauge": 2,
        "filterInset": 5
      },
      {
        "face": "top",
        "n": 3,
        "d": 120,
        "depth": 20,
        "runCenter": 0,
        "crossCenter": -22,
        "radiator": 360,
        "mountGauge": 2,
        "filterInset": 5
      },
      {
        "face": "rear",
        "n": 1,
        "d": 140,
        "depth": 17,
        "runCenter": 383,
        "crossCenter": -48,
        "radiator": 0,
        "mountGauge": 2,
        "filterInset": 5
      }
    ],
    "boardSize": [
      244,
      305
    ],
    "boardSpacer": 6,
    "design": "performance",
    "example": {
      "gpu": "gpu_3fan-316__grafito",
      "cooling": "aio360",
      "ram": 4
    }
  },
  "core": {
    "id": "core",
    "size": [
      236,
      410,
      428
    ],
    "tray": 82,
    "board": [
      117,
      -208
    ],
    "psu": [
      0,
      65,
      -137,
      150,
      86,
      150
    ],
    "psuType": "ATX",
    "form": "mATX",
    "finish": "white",
    "slot": 198,
    "slots": 4,
    "shroud": 112,
    "backGap": 32,
    "limits": {
      "gpu": 316,
      "cooler": 164
    },
    "banks": [
      {
        "face": "front",
        "n": 2,
        "d": 120,
        "depth": 19,
        "runCenter": 238,
        "crossCenter": 0,
        "radiator": 0,
        "mountGauge": 2,
        "filterInset": 5
      },
      {
        "face": "top",
        "n": 2,
        "d": 120,
        "depth": 13,
        "runCenter": 0,
        "crossCenter": -18,
        "radiator": 0,
        "mountGauge": 2,
        "filterInset": 5
      }
    ],
    "boardSize": [
      244,
      244
    ],
    "boardSpacer": 6,
    "design": "compact",
    "example": {
      "gpu": "gpu_2fan-249__grafito",
      "cooling": "tower",
      "ram": 2
    }
  }
});
export function chassisProfile(id) { return CHASSIS_PROFILES[id] ?? null; }
// Compatibilidad dimensional sin deformaciones: solo compara límites
// declarados del perfil; nunca escala caja ni componente para encajar.
export function checkChassisFit(profile, { gpuMm = null, coolerMm = null,
  boardForm = null, psuType = null } = {}) {
  if (!profile) return { ok: false, issues: ['perfil desconocido'] };
  const issues = [];
  if (gpuMm != null && gpuMm > profile.limits.gpu)
    issues.push('GPU ' + gpuMm + ' mm supera límite ' + profile.limits.gpu + ' mm');
  if (coolerMm != null && coolerMm > profile.limits.cooler)
    issues.push('disipador ' + coolerMm + ' mm supera límite ' + profile.limits.cooler + ' mm');
  const forms = { ATX: ['ATX','mATX','Mini-ITX'], mATX: ['mATX','Mini-ITX'], 'Mini-ITX': ['Mini-ITX'] };
  if (boardForm && !(forms[profile.form] ?? []).includes(boardForm))
    issues.push('placa ' + boardForm + ' no admitida en chasis ' + profile.form);
  if (psuType && psuType !== profile.psuType)
    issues.push('fuente ' + psuType + ' distinta de ' + profile.psuType);
  return { ok: issues.length === 0, issues };
}
// Asociación fabricante/MPN: solo entradas revisadas con fuente; vacío
// hasta productReviewed. Los ejemplos ilustrativos no son MPN reales.
export const MPN_REGISTRY = Object.freeze({});
export function mpnEntry(mpn) { return MPN_REGISTRY[mpn] ?? null; }
export function entryAssets(entry, lod = 0) {
  if (!entry) return [];
  const main = lod >= 1 && entry.lod1 ? entry.lod1 : lodVariant(entry, lod);
  if (!entry.assets) return [main];
  return entry.assets.map(a =>
    (a.id === entry.id && a.version === entry.version) ? main : lodVariant(a, lod));
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

/* Caché acotada de GLB parseados (LRU por bytes): reutilizar entre
 * instancias sin retener la biblioteca. Los bytes crudos se liberan tras
 * parsear; las geometrías comparten los arrays parseados y se liberan
 * con disposeObject al sustituir la pieza. */
const CACHE_MAX_BYTES = 6_000_000;
const parsedCache = new Map();
let parsedCacheBytes = 0;
export function glbCacheStats() {
  return { entries: parsedCache.size, bytes: parsedCacheBytes, maxBytes: CACHE_MAX_BYTES };
}
export function clearGlbCache() { parsedCache.clear(); parsedCacheBytes = 0; }

async function boundedBody(response) {
  check(response.ok && !response.redirected && Number(response.headers.get('content-length') ?? 0) <= MAX_BYTES,
    'Respuesta GLB inválida');
  const reader = response.body.getReader(), chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) { await reader.cancel(); throw new Error('Presupuesto GLB excedido'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes.buffer;
}

async function readEntry(entry, fetchImpl, signal) {
  check(/^.\/models\/[a-z0-9][a-z0-9_.-]*\.glb$/.test(entry.url) && /^[a-f0-9]{64}$/.test(entry.sha256) &&
    entry.commercialUse === true && entry.redistribution === true && entry.license && entry.sourceCommit &&
    /^[a-f0-9]{40}$/.test(entry.sourceCommit), 'Registro local sin autorización completa');
  const hit = parsedCache.get(entry.sha256);
  if (hit) { parsedCache.delete(entry.sha256); parsedCache.set(entry.sha256, hit); return hit.parsed; }
  const bytes = await boundedBody(await fetchImpl(new URL(entry.url, import.meta.url), {
    signal, redirect: 'error', credentials: 'omit', mode: 'same-origin',
  }));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  check(Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') === entry.sha256, 'SHA-256 incorrecto');
  const parsed = parseGlb(bytes);
  parsedCache.set(entry.sha256, { parsed, bytes: bytes.byteLength });
  parsedCacheBytes += bytes.byteLength;
  while (parsedCacheBytes > CACHE_MAX_BYTES && parsedCache.size > 1) {
    const [key, old] = parsedCache.entries().next().value;
    parsedCache.delete(key); parsedCacheBytes -= old.bytes;
  }
  return parsed;
}

const near = (a, b, tol = 1.00001) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const validPoint = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);

// Construye el grupo local (sin colocar) desde el GLB parseado y valida
// identidad, licencia, envolvente centrada y rotores.
function localFromGlb(parsed, entry, expectedCategory) {
  const { ok, meta } = validateGlbContract(parsed, expectedCategory);
  check(ok && meta.schema === 1 && meta.id === entry.id && meta.version === entry.version &&
    meta.source?.repo === 'GABIDUCHE/piezaclave-media-studio' && meta.source.commit === entry.sourceCommit &&
    meta.license === entry.license && ['generic-illustrative', 'dimensional', 'product-accurate'].includes(meta.fidelity),
    'Identidad, licencia o procedencia incompatible');
  check(meta.fidelity !== 'product-accurate' || entry.productReviewed === true, 'Falta revisión del producto');
  const local = new THREE.Group(), nodes = new Map();
  try {
    for (const { index, parent, transform, name } of parsed.nodes) {
      const node = new THREE.Group();
      node.name = name;
      node.position.fromArray(transform.translation);
      node.quaternion.fromArray(transform.rotation).normalize();
      if (parent === null) check(node.position.length() < 1e-6 && Math.abs(node.quaternion.w) > .999999, 'Raíz sin hornear');
      nodes.set(index, node);
      (parent === null ? local : nodes.get(parent)).add(node);
    }
    for (const mesh of parsed.meshes) {
      const geometry = new THREE.BufferGeometry(), m = mesh.material;
      geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions.array, 3));
      if (mesh.indices) geometry.setIndex(new THREE.BufferAttribute(mesh.indices.array, 1));
      if (mesh.normals) geometry.setAttribute('normal', new THREE.BufferAttribute(mesh.normals.array, 3));
      else geometry.computeVertexNormals();
      const color = m?.baseColor ?? [1, 1, 1, 1];
      const object = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
        color: new THREE.Color(...color.slice(0, 3)), metalness: m?.metallic ?? 1, roughness: m?.roughness ?? 1,
        transparent: !!m?.blend, opacity: m?.blend ? color[3] : 1, side: m?.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
        emissive: new THREE.Color(...(m?.emissive ?? [0, 0, 0])),
      }));
      object.castShadow = true; object.receiveShadow = true;
      if (mesh.name === 'case_glass') {
        object.name = 'glass';
        // Presentación del visor: el cristal GLB (alpha 0,17 a doble cara)
        // velaba el interior; mismo criterio que el cristal procedural.
        object.material.opacity = Math.min(object.material.opacity, .08);
        object.material.depthWrite = false;
        object.castShadow = false; object.receiveShadow = false;
        object.renderOrder = 10;
      }
      if (mesh.name === 'case_psu_shroud') object.name = 'psu-shroud';
      nodes.get(mesh.node).add(object);
    }
    // Rotores: pivote centrado, eje local +Z; se renombran a 'rotor' para
    // que el visor los anime igual que los procedurales.
    const fans = meta.fans ?? { count: 0, rotor_nodes: [] };
    check(Number.isInteger(fans.count) && fans.count >= 0 && (fans.rotor_nodes?.length ?? 0) === fans.count &&
      new Set(fans.rotor_nodes).size === fans.count, 'Ventiladores sin verificar');
    local.updateMatrixWorld(true);
    for (const name of fans.rotor_nodes) {
      const matches = [...nodes.values()].filter(o => o.name === name);
      check(/^fan_rotor_\d+$/.test(name) && matches.length === 1, 'Rotor ausente o duplicado');
      const rotor = matches[0], pivot = rotor.getWorldPosition(new THREE.Vector3());
      const axis = rotor.getWorldDirection(new THREE.Vector3());
      const envelope = new THREE.Box3().setFromObject(rotor, true);
      const hub = envelope.getCenter(new THREE.Vector3());
      check(!envelope.isEmpty() && Math.abs(axis.z) > .999 &&
        Math.hypot(pivot.x - hub.x, pivot.y - hub.y) <= .002, 'Pivote descentrado o eje de giro incorrecto');
      rotor.name = 'rotor';
    }
    const dims = meta.dimensions_mm;
    const mm = meta.category === 'gpu' ? [dims.length, dims.height, dims.thickness]
      : [dims.width, dims.height, dims.depth];
    const bounds = new THREE.Box3().setFromObject(local, true);
    const extent = bounds.getSize(new THREE.Vector3()).multiplyScalar(1000).toArray();
    const center = bounds.getCenter(new THREE.Vector3()).multiplyScalar(1000).toArray();
    // La caja tiene origen en el centro del suelo (layout.origin), el
    // resto de activos están centrados en el origen.
    const floorOrigin = meta.layout?.origin === 'floor-center';
    check(mm.every((v, k) => near(v, extent[k], 1.6) &&
      near(center[k], floorOrigin && k === 1 ? mm[1] / 2 : 0, 1.6)), 'Escala, ejes u origen incompatibles');
    check(Array.isArray(meta.connectors) && meta.connectors.every(c => validPoint(c.position_m)),
      'Anclajes inválidos');
    return { local, meta, mm };
  } catch (error) {
    disposeObject(local);
    throw error;
  }
}

// Coloca un grupo local con una base ortonormal dextrógira (columnas =
// imagen de X/Y/Z locales) y posición en mm. Devuelve el envoltorio.
function place(local, basis, posMm) {
  const m = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(...basis[0]), new THREE.Vector3(...basis[1]), new THREE.Vector3(...basis[2]));
  check(Math.abs(m.determinant() - 1) < 1e-6, 'Base no dextrógira');
  local.rotation.setFromRotationMatrix(m);
  local.position.set(posMm[0] / 1000, posMm[1] / 1000, posMm[2] / 1000);
  local.updateMatrixWorld(true);
  return local;
}
const anchorWorld = (local, positionM) =>
  local.localToWorld(new THREE.Vector3(...positionM)).multiplyScalar(1000).toArray();
const connectorsOf = (meta, type) => meta.connectors.filter(c => c.type === type);

/* ---------- Adaptadores por categoría ----------
 * Cada adaptador recibe los activos ya cargados ({entry, local, meta, mm})
 * y los parámetros del configurador + layout, valida que los parámetros
 * coinciden con el activo y coloca las piezas en los mismos anclajes que
 * usa el procedural (única fuente de verdad: adapter.js). Si algo no
 * coincide, lanza y el visor conserva el procedural (fallback). */
const ADAPTERS = {
  gpu([gpu], params, layout) {
    const [len, height, thick] = gpu.mm;
    check(near(len, params.dims.lengthMm) && near(height, params.dims.heightMm) &&
      near(thick, params.dims.thicknessMm), 'Medidas GPU incompatibles');
    check(gpu.meta.fans.count === (params.fansDocumented ?? params.fansFromName), 'Ventiladores GPU incompatibles');
    // Base X→+Z, Y→−X, Z→−Y: bracket trasero, inserción a la placa,
    // ventiladores hacia abajo como en el procedural.
    place(gpu.local, [[0, 0, 1], [-1, 0, 0], [0, -1, 0]],
      [layout.boardFaceXMm - height / 2, layout.gpuSlotYMm - thick / 2,
       layout.rearZMmm + 18 + len / 2]);
    const edge = connectorsOf(gpu.meta, 'pcie-16x');
    check(edge.length === 1 && near(edge[0].position_m[1] * 1000, -height / 2), 'Inserción PCIe incorrecta');
    const sockets = connectorsOf(gpu.meta, '16-pin').concat(connectorsOf(gpu.meta, '8-pin'));
    const ports = gpuPowerPorts(params, layout);
    check(params.connector && sockets.length === ports.length, 'Número de conectores incorrecto');
    for (const port of ports) {
      const i = sockets.findIndex(c => {
        const p = anchorWorld(gpu.local, c.position_m);
        return c.type === port.kind && near(p[0], port.centerMm[0]) &&
          near(p[1], layout.gpuSlotYMm) && near(p[2], port.centerMm[2]);
      });
      check(i >= 0, 'Toma de alimentación desalineada');
      sockets.splice(i, 1);
    }
    return { anchorMm: [layout.boardFaceXMm - height / 2, layout.gpuSlotYMm + 28,
      layout.rearZMmm + 18 + len / 2] };
  },
  ram([dimm], params, layout, model, load) {
    const height = params.dims.heightMm ?? 40;
    check(near(dimm.mm[1], height) && near(dimm.mm[0], 133, 1), 'Módulo DIMM incompatible');
    const count = params.moduleCount ?? 2;
    const start = count === 1 ? 1 : 0, step = count === 2 ? 2 : 1;
    const group = new THREE.Group();
    // Local: X longitud 133 (vertical en escena), Y alto 40 (hacia el
    // cristal, contactos −Y contra la placa), Z grosor 8.
    for (let i = 0; i < count; i++) {
      const slot = Math.min(3, start + i * step);
      const z = layout.ramSlotsZMmm + slot * 17;
      const copy = i === 0 ? dimm.local : load.clone(dimm);
      place(copy, [[0, 1, 0], [-1, 0, 0], [0, 0, 1]],
        [layout.boardFaceXMm - height / 2, layout.cpu.yMm - 6, z]);
      const contact = anchorWorld(copy, connectorsOf(dimm.meta, 'dimm')[0].position_m);
      check(near(contact[0], layout.boardFaceXMm), 'Contactos DIMM fuera de la ranura');
      group.add(copy);
    }
    return { group, anchorMm: [layout.boardFaceXMm - height, layout.cpu.yMm + 86, layout.ramSlotsZMmm + 26] };
  },
  cooler(assets, params, layout, model, load) {
    if (params.kind === 'aio') return adaptAio(assets, params, layout, model, load);
    const [tower] = assets;
    check(near(tower.mm[1], params.dims.heightMm), 'Altura de torre incompatible');
    // Local: X ancho 126 (eje Z escena), Y alto 158 (hacia el cristal),
    // Z fondo 88 (vertical escena), base −Y sobre la CPU, rotor +Z.
    const bx = layout.cpu.xMm;
    place(tower.local, [[0, 1, 0], [-1, 0, 0], [0, 0, 1]],
      [bx - tower.mm[1] / 2 - 8, layout.cpu.yMm, layout.cpu.zMm]);
    const cold = anchorWorld(tower.local, connectorsOf(tower.meta, 'cold-plate')[0].position_m);
    check(Math.abs(cold[0] - (bx - 8)) <= 2 && near(cold[1], layout.cpu.yMm, 16) &&
      near(cold[2], layout.cpu.zMm, 16), 'Base de torre fuera del socket');
    return { anchorMm: [bx - tower.mm[1] - 8, layout.cpu.yMm + 100, layout.cpu.zMm] };
  },
  board([board], params, layout) {
    check(params.form === 'ATX' && near(board.mm[0], params.dims.widthMm) &&
      near(board.mm[1], params.dims.heightMm), 'Placa incompatible');
    // Local: X ancho 244 (hacia el frontal), Y alto 305, Z fondo 36
    // (componentes +Z hacia el cristal). Cara de componentes en
    // boardFaceXMm y borde trasero en boardRearZMmm, como el procedural.
    place(board.local, [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
      [layout.boardFaceXMm - 10,
       layout.boardBottomMm + board.mm[1] / 2,
       layout.boardRearZMmm + board.mm[0] / 2]);
    const cpu = anchorWorld(board.local, connectorsOf(board.meta, 'cpu')[0].position_m);
    check(near(cpu[1], layout.cpu.yMm, 12) && near(cpu[2], layout.cpu.zMm, 40),
      'Socket de la placa desalineado con el layout');
    return { anchorMm: [layout.boardFaceXMm - 10, layout.boardBottomMm + board.mm[1] + 8,
      layout.boardRearZMmm + 10] };
  },
  case(assets, params, layout, model, load) {
    const [box, fan] = assets;
    const { widthMm: W, heightMm: H, depthMm: D } = layout.shell;
    check(near(box.mm[0], W) && near(box.mm[1], H) && near(box.mm[2], D),
      'Envolvente de caja incompatible con el layout');
    // Local ya en ejes de escena: cristal −X, frontal +Z, origen suelo.
    place(box.local, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0, 0, 0]);
    const group = new THREE.Group(); group.add(box.local);
    // Ventiladores frontales GLB en los anclajes del activo, visibles tras
    // la malla frontal; el trasero conserva el procedural de la caja.
    const anchors = connectorsOf(box.meta, 'front-fan');
    check(fan && anchors.length >= 2, 'Ventiladores frontales sin anclaje');
    // Posiciones validadas de fanPlacements (separación real del panel),
    // no pegadas al anclaje del activo: panel → filtro → soporte → fan.
    const fronts = fanPlacements(model, layout).filter(p => p.id.startsWith('case-front'));
    check(fronts.length === anchors.length, 'Ventiladores frontales incompatibles');
    fronts.forEach((placement, i) => {
      const copy = i === 0 ? fan.local : load.clone(fan);
      place(copy, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], placement.centerMm);
      group.add(copy);
    });
    const stackMat = new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: .55, metalness: .65 });
    const filterMat = new THREE.MeshStandardMaterial({ color: 0x171c21, roughness: .9, metalness: .1,
      transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false });
    const addBox = (size, pos, mat, name, explodeZ) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0] / 1000, size[1] / 1000, size[2] / 1000), mat);
      mesh.position.set(pos[0] / 1000, pos[1] / 1000, pos[2] / 1000);
      mesh.name = name; mesh.userData.explodeDir = [0, 0, explodeZ];
      mesh.castShadow = true; mesh.receiveShadow = true;
      group.add(mesh); return mesh;
    };
    addBox([W - 36, H - 52, 2], [0, H / 2, D / 2 - 24], filterMat, 'front-filter', .11);
    for (const sx of [-1, 1])
      addBox([7, H - 64, 2.5], [sx * 52, H / 2, D / 2 - 29], stackMat, 'front-bracket', .06);
    const screwMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ae, roughness: .35, metalness: .85 });
    for (const placement of fronts) for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(.0032, .0032, .004, 12), screwMat);
      screw.position.set(sx * .052, (placement.centerMm[1] + sy * 52) / 1000, (D / 2 - 27.5) / 1000);
      screw.rotation.x = Math.PI / 2; screw.name = 'front-bracket';
      screw.userData.explodeDir = [0, 0, .06];
      group.add(screw);
    }
    const rear = fanPlacements(model, layout).find(p => p.id === 'case-rear');
    if (rear) {
      const copy = load.clone(fan);
      place(copy, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], rear.centerMm);
      group.add(copy);
    }
    // Logo exacto sobre el cubrefuente, como en la caja procedural.
    if (typeof document !== 'undefined') {
      const mark = wordmark(group, 190, [-106, 56, 62]);
      mark.name = 'psu-shroud'; mark.renderOrder = 5;
    }
    return { group, anchorMm: [-W / 2, H + 10, D * .32] };
  },
  psu([psu], params, layout) {
    check(near(psu.mm[0], params.dims.lengthMm) && near(psu.mm[2], params.dims.heightMm ?? 86) &&
      near(psu.mm[1], params.dims.widthMm ?? 150), 'Fuente incompatible');
    // Local: X/Y 150×150, Z 86, ventilador +Z (arriba en escena),
    // modular −Y (hacia el frontal). Misma posición que el procedural.
    const cx = layout.shell.widthMm / 2 - psu.mm[1] / 2 - 12;
    const cz = layout.rearZMmm + 14 + psu.mm[0] / 2;
    place(psu.local, [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [cx, 16 + psu.mm[2] / 2, cz]);
    const modular = connectorsOf(psu.meta, 'modular').map(c => anchorWorld(psu.local, c.position_m));
    check(modular.length === 10 && modular.every(p => near(p[2], cz + psu.mm[0] / 2)),
      'Sockets modulares fuera del frontal de la fuente');
    return { anchorMm: [cx - psu.mm[1] / 2, 34, cz - psu.mm[0] / 2] };
  },
  ssd([ssd], params, layout, model) {
    check(params.kind === 'm2' && near(ssd.mm[1], params.dims.lengthMm ?? 80) &&
      near(ssd.mm[0], params.dims.widthMm ?? 22), 'SSD incompatible');
    const boardW = model?.parts.board?.dims.widthMm ?? 244;
    const len = ssd.mm[1];
    const z = layout.boardRearZMmm + boardW - 58 - len / 2;
    const y = layout.gpuSlotYMm - 58;
    // Local: X 22 (vertical escena), Y 80 (hacia el frontal, inserción
    // −Y en el conector trasero), Z 4 (hacia el cristal).
    place(ssd.local, [[0, -1, 0], [0, 0, 1], [-1, 0, 0]],
      [layout.boardFaceXMm - 7, y, z]);
    const m2 = anchorWorld(ssd.local, connectorsOf(ssd.meta, 'm2')[0].position_m);
    check(near(m2[2], z - len / 2, 2), 'Conector M.2 desalineado');
    return { anchorMm: [layout.boardFaceXMm - 24, y + 26, z] };
  },
};

function adaptAio(assets, params, layout, model, load) {
  const [pump, radiator, fan] = assets;
  const len = params.dims.lengthMm ?? params.radiatorClass + 32;
  check(near(radiator.mm[0], len) && near(radiator.mm[1], params.dims.widthMm ?? 120) &&
    near(radiator.mm[2], params.dims.thicknessMm ?? 27), 'Radiador incompatible');
  check(fan && near(fan.mm[0], params.fanSizeMm), 'Ventilador AIO incompatible');
  const group = new THREE.Group();
  const { xMm: bx, yMm: cy, zMm: cz } = layout.cpu;
  // Bomba: placa fría −Z local contra la CPU; racores +X local hacia el
  // frontal/superior. Base X→+Z, Y→+Y, Z→−X (cara +Z local al cristal).
  place(pump.local, [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], [bx - 38, cy, cz]);
  const cold = anchorWorld(pump.local, connectorsOf(pump.meta, 'cold-plate')[0].position_m);
  check(near(cold[0], bx - 14, 2) && near(cold[1], cy, 2) && near(cold[2], cz, 16),
    'Placa fría fuera del socket');
  group.add(pump.local);
  // Radiador y ventiladores en las posiciones con holgura de
  // fanPlacements (misma fuente que el procedural y los tests).
  const placements = fanPlacements(model, layout).filter(p => p.id.startsWith('aio-'));
  check(placements.length === params.fans, 'Colocaciones AIO incompatibles');
  const rad = placements[0].radiator;
  if (rad.horizontal) {
    // Superior: X local (longitud) → Z escena, salidas +Z local hacia abajo.
    place(radiator.local, [[0, 0, -1], [1, 0, 0], [0, -1, 0]], rad.centerMm);
  } else {
    // Frontal: longitud vertical, salidas +Z local hacia el interior.
    place(radiator.local, [[0, 1, 0], [1, 0, 0], [0, 0, -1]], rad.centerMm);
  }
  group.add(radiator.local);
  placements.forEach((placement, i) => {
    const copy = i === 0 ? fan.local : load.clone(fan);
    const c = placement.centerMm;
    if (placement.axis === 'y') place(copy, [[1, 0, 0], [0, 0, -1], [0, 1, 0]], c);
    else place(copy, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], c);
    group.add(copy);
  });
  // Tubos: única fuente validada, las rutas hose-* de adapter.js.
  // Aquí solo se exponen los racores reales para diagnóstico.
  const pumpPorts = connectorsOf(pump.meta, 'hose').map(c => anchorWorld(pump.local, c.position_m));
  const radPorts = connectorsOf(radiator.meta, 'hose').map(c => anchorWorld(radiator.local, c.position_m));
  check(pumpPorts.length === 2 && radPorts.length === 2, 'Racores AIO incompletos');
  return { group, anchorMm: [rad.centerMm[0] - radiator.mm[1] / 2, rad.centerMm[1] + 32, rad.centerMm[2]],
    hosePortsMm: { pump: pumpPorts, radiator: radPorts } };
}

// Ventilador suelto (adaptador independiente reutilizable): coloca un
// fan_120/140 en un centro/eje de fanPlacements.
export async function tryLoadGlbFan(sizeMm, placement, { fetchImpl = fetch, signal, onReject, lod = 0 } = {}) {
  const base = A(sizeMm === 140 ? 'fan_140__grafito@1.0' : 'fan_120__grafito@1.0');
  const entry = lodVariant(base, lod);
  try {
    check(sizeMm === 120 || sizeMm === 140, 'Tamaño de ventilador no catalogado');
    const parsed = await readEntry(entry, fetchImpl, signal);
    const loaded = localFromGlb(parsed, entry, 'fan');
    check(near(loaded.mm[0], sizeMm) && near(loaded.mm[1], sizeMm) && near(loaded.mm[2], 25) &&
      loaded.meta.fans.count === 1, 'Marco/grosor/rotor de ventilador incompatible');
    const c = placement.centerMm;
    if (placement.axis === 'y') place(loaded.local, [[1, 0, 0], [0, 0, -1], [0, 1, 0]], c);
    else if (placement.axis === 'x') place(loaded.local, [[0, 0, -1], [0, 1, 0], [1, 0, 0]], c);
    else place(loaded.local, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], c);
    loaded.local.userData = { glb: true, assetId: entry.id, version: entry.version, lod: entry.id.includes('__lod1') ? 1 : 0 };
    return loaded.local;
  } catch (error) {
    if (!signal?.aborted) onReject?.(error.message);
    return null;
  }
}


// Terminal 16-pin PCM-013 sobre la GPU: base del conector en gpuTop,
// mazo hacia arriba; el procedural queda oculto solo si este carga.
export async function tryLoadGlbCable16(portMm, gpuTopYMm,
    { fetchImpl = fetch, signal, onReject } = {}) {
  const entry = A('cable_16pin__grafito@1.0');
  try {
    const parsed = await readEntry(entry, fetchImpl, signal);
    const loaded = localFromGlb(parsed, entry, 'cable');
    check(near(loaded.mm[0], 26) && near(loaded.mm[1], 32) && near(loaded.mm[2], 15),
      'Terminal 16-pin incompatible');
    const plug = connectorsOf(loaded.meta, '16-pin')[0];
    const bundle = connectorsOf(loaded.meta, 'bundle')[0];
    check(plug && bundle, 'Terminal 16-pin sin anclajes');
    place(loaded.local, [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
      [portMm[0], gpuTopYMm + loaded.mm[1] / 2, portMm[2]]);
    const plugWorld = anchorWorld(loaded.local, plug.position_m);
    check(near(plugWorld[1], gpuTopYMm, 2) && near(plugWorld[2], portMm[2], 2),
      'Terminal 16-pin desalineado');
    loaded.local.name = 'gpu-terminal-16pin-glb';
    loaded.local.userData = { glb: true, assetId: entry.id, version: entry.version };
    return loaded.local;
  } catch (error) {
    if (!signal?.aborted) onReject?.(error.message);
    return null;
  }
}

const CATEGORY_OF = { gpu: 'gpu', ram: 'ram', cooler: null, board: 'motherboard',
  case: 'case', psu: 'psu', ssd: 'ssd' };

export async function tryLoadGlb(params, { layout, model = null, registry = GLB_REGISTRY,
    fetchImpl = fetch, signal, onReject, lod = 0 } = {}) {
  const entry = glbEntryFor(params?.id, registry);
  if (!entry || !layout || !ADAPTERS[params.type]) return null;
  const assets = entryAssets(entry, lod);
  const loaded = [];
  try {
    for (const assetEntry of assets) {
      const parsed = await readEntry(assetEntry, fetchImpl, signal);
      if (signal?.aborted) throw new Error('abortado');
      const expected = assetEntry.category ?? CATEGORY_OF[params.type];
      loaded.push({ entry: assetEntry, ...localFromGlb(parsed, assetEntry, expected) });
    }
    const load = {
      clone: item => localFromGlb(parsedCache.get(item.entry.sha256)?.parsed ??
        (() => { throw new Error('Activo no cacheado para clonar'); })(), item.entry, item.meta.category).local,
    };
    const result = ADAPTERS[params.type](loaded, params, layout, model, load);
    const outer = new THREE.Group();
    outer.add(result.group ?? loaded[0].local);
    const fidelity = loaded[0].meta.fidelity === 'product-accurate' ? 'exacta-glb'
      : loaded[0].meta.fidelity === 'dimensional' ? 'parametrizada' : 'ilustrativa';
    outer.userData = { id: params.type, label: params.label, fidelity, params, glb: true,
      anchor: result.anchorMm.map(v => v / 1000),
      assets: assets.map(a => ({ id: a.id, version: a.version, bytes: a.bytes ?? null,
        triangles: a.triangles ?? null, lod: a.id.includes('__lod1') ? 1 : 0 })),
      hosePortsMm: result.hosePortsMm ?? null,
      disclaimer: fidelity === 'exacta-glb' ? ''
        : 'Recreación ilustrativa. Consulta la ficha del fabricante para comprobar medidas.' };
    outer.traverse(o => { o.userData.componentId = params.type; });
    mergeStatic(outer);
    outer.traverse(o => { o.userData.componentId = params.type; });
    return outer;
  } catch (error) {
    for (const item of loaded) disposeObject(item.local);
    if (!signal?.aborted) onReject?.(error.message);
    return null;
  }
}
