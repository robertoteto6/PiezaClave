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
import { gpuPowerPorts, fanPlacements, shroudSlots, cableGrommets, CABLE_SPECS, CONNECTOR_ASSET_BY_SPEC, rearIoSlotLayout } from './adapter.js';
import { disposeObject, wordmark, mergeStatic, meshPanel, markAccessory, placePlacement } from './components.js';
import { ownGlbRights, assertAssetUsable, deploymentGate } from './rights.js';
import { LAB_ASSETS, labAsset } from './lab-assets.js';
import { noctuaRights, rightsEntry } from './rights.js';

// NS022: ceder el hilo principal entre parseos GLB para que la carga
// progresiva no encadene long tasks (TBT PageSpeed NS017: 31,5 s).
export const yieldToMain = () => globalThis.scheduler?.yield
  ? globalThis.scheduler.yield()
  : new Promise(resolve => setTimeout(resolve, 0));
export const GLB_LICENSE = 'PiezaClave original geometry. Commercial use and web redistribution authorized for experimental PiezaClave integration only.';
const asset = (id, version, category, file, sha256, sourceCommit, bytes, triangles, primitives) => Object.freeze({
  id, version, category, url: './models/' + file, sha256, sourceCommit, bytes, triangles, primitives,
  license: GLB_LICENSE, commercialUse: true, redistribution: true,
  // NS011: cada activo lleva su entrada de derechos; el cargador exige
  // autorización explícita del modo antes de descargar. GLB propios:
  // experimental autorizado, comercial bloqueado hasta autorización.
  rights: ownGlbRights({ id, version, sha256 }),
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
  'case_air__black@1.0': asset('case_air__black', '1.0', 'case', 'case_air__black__v1.0.glb', 'be3e19c90f62f860c1553ff55a084346fc6be08a25402af5566f602f911ce910', '3d352897c07b64da41521c88a191768ee01ce611', 828468, 15340, 29),
  'case_air__black__lod1@1.0': asset('case_air__black__lod1', '1.0', 'case', 'case_air__black__lod1__v1.0.glb', 'd365cb85d85d97f31270161c39cc0f965191c2b55946e1e7e14e3a17d01dc949', '3d352897c07b64da41521c88a191768ee01ce611', 265880, 4700, 29),
  'case_vista__white@1.0': asset('case_vista__white', '1.0', 'case', 'case_vista__white__v1.0.glb', '0f18018ad391fbf425ff0a23cef9df1e18c72eecd8afa93d85e72dbc74f05fa6', '3d352897c07b64da41521c88a191768ee01ce611', 942556, 17544, 27),
  'case_vista__white__lod1@1.0': asset('case_vista__white__lod1', '1.0', 'case', 'case_vista__white__lod1__v1.0.glb', '0d0d36986624f785ef5df6407ca28ab1964b739ed58513f0f238ff054d174418', '3d352897c07b64da41521c88a191768ee01ce611', 337924, 6040, 27),
  'case_nano__black@1.0': asset('case_nano__black', '1.0', 'case', 'case_nano__black__v1.0.glb', '35cb1d0f3f2e3757393a381bc542558db79cf809787181546cf68061cb69b18f', '3d352897c07b64da41521c88a191768ee01ce611', 691160, 12784, 23),
  'case_nano__black__lod1@1.0': asset('case_nano__black__lod1', '1.0', 'case', 'case_nano__black__lod1__v1.0.glb', '404c05160f79435270585349051689d72c84a27ffac3626d182dd8e1fe3c774f', '3d352897c07b64da41521c88a191768ee01ce611', 259928, 4640, 23),
  'case_line__black@1.0': asset('case_line__black', '1.0', 'case', 'case_line__black__v1.0.glb', 'fd51185b0926af1ef7d401a3a89f2e8d8f23e9308f2cdca39f7264fa4dbf191a', 'b44c39941de63e804ec641e895b02bde08b9ecdf', 888880, 16424, 30),
  'case_line__black__lod1@1.0': asset('case_line__black__lod1', '1.0', 'case', 'case_line__black__lod1__v1.0.glb', '40901295ff5a32c7d90fefed8c60604b0c3fd6edd2e874062bcf13b910efd840', 'b44c39941de63e804ec641e895b02bde08b9ecdf', 247368, 4344, 30),
  'case_max__black@1.0': asset('case_max__black', '1.0', 'case', 'case_max__black__v1.0.glb', '5830634633da3c5cf7eac7604404e98e663f4805c5265c38cc325a3a9fdab108', 'b44c39941de63e804ec641e895b02bde08b9ecdf', 1084076, 20132, 36),
  'case_max__black__lod1@1.0': asset('case_max__black__lod1', '1.0', 'case', 'case_max__black__lod1__v1.0.glb', '5c2bd459d8f80a9631980d2c39354cccd9c9fa878cd9c234062b6160597bc043', 'b44c39941de63e804ec641e895b02bde08b9ecdf', 336744, 5972, 36),
  'case_core__white@1.0': asset('case_core__white', '1.0', 'case', 'case_core__white__v1.0.glb', '150d887cbe646abc0960bc440f7f5fcdb9e071d206adde1f4d31aaf4a9ba691d', 'b44c39941de63e804ec641e895b02bde08b9ecdf', 813388, 15020, 31),
  'case_core__white__lod1@1.0': asset('case_core__white__lod1', '1.0', 'case', 'case_core__white__lod1__v1.0.glb', '63459fa33a8f9df00fdf52157fb32de19ffef47af335daefd7efff928e31eae6', 'b44c39941de63e804ec641e895b02bde08b9ecdf', 260000, 4572, 31),
  // PCM-016 (PR #13, commit 759d470): 44 perfiles × LOD0/LOD1.
  'pf_itx@1.0': asset('pf_itx', '1.0', 'motherboard', 'pf_itx__v1.0.glb', '41f992978b65037cd862db21e73b6c6c9c8bab93e85c3d81b3262a991d489024', '41b0a59dec839259dd7578c167ef85296116fb61', 552868, 10308, 20),
  'pf_itx__lod1@1.0': asset('pf_itx__lod1', '1.0', 'motherboard', 'pf_itx__lod1__v1.0.glb', '9e815308dce640aaad7875af3287beaca168a15c6b2eca7811a70db493797036', '41b0a59dec839259dd7578c167ef85296116fb61', 138368, 2388, 19),
  'pf_matx@1.0': asset('pf_matx', '1.0', 'motherboard', 'pf_matx__v1.0.glb', '8398b110e9ec43bf92f0a98cabc726d120fbcd847ff81d77d967182a16882bb9', '41b0a59dec839259dd7578c167ef85296116fb61', 852676, 16160, 20),
  'pf_matx__lod1@1.0': asset('pf_matx__lod1', '1.0', 'motherboard', 'pf_matx__lod1__v1.0.glb', 'eea32b73aa2cdd45555ddc3b833839d7c1e3b6d72e4f929761792c3d10ca1223', '41b0a59dec839259dd7578c167ef85296116fb61', 241428, 4524, 19),
  'pf_sfx@1.0': asset('pf_sfx', '1.0', 'psu', 'pf_sfx__v1.0.glb', 'aaf891374e843e134f699f06662ea350ae172364a5e946d2a91da41c702b1b51', '41b0a59dec839259dd7578c167ef85296116fb61', 488296, 9704, 9),
  'pf_sfx__lod1@1.0': asset('pf_sfx__lod1', '1.0', 'psu', 'pf_sfx__lod1__v1.0.glb', 'a5f6f335de02cba79059f4386687f85e07a815568321202f0fe3030e71920305', '41b0a59dec839259dd7578c167ef85296116fb61', 133448, 2616, 9),
  'pf_low@1.0': asset('pf_low', '1.0', 'cooler', 'pf_low__v1.0.glb', '88d488eace91b1b8ced0553aa5e0a7aeda99c273106159013803bb637a5331b8', '41b0a59dec839259dd7578c167ef85296116fb61', 209504, 4336, 8),
  'pf_low__lod1@1.0': asset('pf_low__lod1', '1.0', 'cooler', 'pf_low__lod1__v1.0.glb', '9f9872a9ed655cd7de523d83016fcd05931ce85572d5dfb879fdf72d44a90735', '41b0a59dec839259dd7578c167ef85296116fb61', 85148, 1664, 8),
  'pf_am4@1.0': asset('pf_am4', '1.0', 'cpu', 'pf_am4__v1.0.glb', 'a2b4b33343770dd28c35f9c55bacecda25d38e0d6ae2e9d3a2faee03635781a4', '41b0a59dec839259dd7578c167ef85296116fb61', 30616, 476, 5),
  'pf_am4__lod1@1.0': asset('pf_am4__lod1', '1.0', 'cpu', 'pf_am4__lod1__v1.0.glb', '1e5221b8b42a706feaaedad822a8ac267997bb55cdd0c36aadaba5b8ebd1cc30', '41b0a59dec839259dd7578c167ef85296116fb61', 9852, 92, 5),
  'pf_am5@1.0': asset('pf_am5', '1.0', 'cpu', 'pf_am5__v1.0.glb', 'dd1bc901dc6fd931b413f2fc882854e3fd56c3cf4e8304a30faf0fc19164f230', '41b0a59dec839259dd7578c167ef85296116fb61', 77272, 1340, 5),
  'pf_am5__lod1@1.0': asset('pf_am5__lod1', '1.0', 'cpu', 'pf_am5__lod1__v1.0.glb', '8a2acfe63249c8eaf99dfad918620a2bac5199d791e15ca65527b8512b2e9171', '41b0a59dec839259dd7578c167ef85296116fb61', 15040, 188, 5),
  'pf_lga1700@1.0': asset('pf_lga1700', '1.0', 'cpu', 'pf_lga1700__v1.0.glb', 'deade3a1b8460878bc286efd52428581f30d90707b227b9d923b169aa2de27c7', '41b0a59dec839259dd7578c167ef85296116fb61', 30704, 476, 5),
  'pf_lga1700__lod1@1.0': asset('pf_lga1700__lod1', '1.0', 'cpu', 'pf_lga1700__lod1__v1.0.glb', '045013b6ad7d40dd3a08e4f97dbc0d550c08223f142968dc34991814aa7c535c', '41b0a59dec839259dd7578c167ef85296116fb61', 9944, 92, 5),
  'pf_lpx@1.0': asset('pf_lpx', '1.0', 'ram', 'pf_lpx__v1.0.glb', '54fff6670312102b2c5a2f6daea485ff02342256df9fda00d404369659119c4b', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 466512, 8524, 7),
  'pf_lpx__lod1@1.0': asset('pf_lpx__lod1', '1.0', 'ram', 'pf_lpx__lod1__v1.0.glb', '827bf64f72eddbd100805bacaf16e64f8ccfcb4ad1c4643e068a809d996daef3', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 28492, 428, 6),
  'pf_v5@1.0': asset('pf_v5', '1.0', 'ram', 'pf_v5__v1.0.glb', '54c027548d822fd705bb64d1598d4e86a8840c04b879b3386764975813cfabae', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 443016, 8092, 7),
  'pf_v5__lod1@1.0': asset('pf_v5__lod1', '1.0', 'ram', 'pf_v5__lod1__v1.0.glb', 'fd393f08099e9c0afd96600981a29e62da984f0e8bf80283f95fa5cdee4898a4', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 25788, 380, 6),
  'pf_vrgb@1.0': asset('pf_vrgb', '1.0', 'ram', 'pf_vrgb__v1.0.glb', '75b9e23476f8aea4a87f9caf819511d876ac3d763e218c68d53e85ebaedc84c8', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 453264, 8264, 8),
  'pf_vrgb__lod1@1.0': asset('pf_vrgb__lod1', '1.0', 'ram', 'pf_vrgb__lod1__v1.0.glb', '5bb0fbe2c60bb96474fc99489b328cefc24f4bfead5e0d0b54f27de98c92699d', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 27360, 392, 7),
  'pf_pro@1.0': asset('pf_pro', '1.0', 'ram', 'pf_pro__v1.0.glb', '91e792af39b8d6535e59e708c713f017e4d75d283ca80e25891c6ebca931b16c', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 379928, 6904, 8),
  'pf_pro__lod1@1.0': asset('pf_pro__lod1', '1.0', 'ram', 'pf_pro__lod1__v1.0.glb', '56a9a2b2f20c92763be122fda7a7396abd2a9b82dc21c4cffa8200a07ce1e8c4', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 24864, 344, 7),
  'pf_titanium@1.0': asset('pf_titanium', '1.0', 'ram', 'pf_titanium__v1.0.glb', '4cc577eb620d64908689a90c5e35950112efda56b41dfcc2b1e58692505972c9', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 610060, 11184, 9),
  'pf_titanium__lod1@1.0': asset('pf_titanium__lod1', '1.0', 'ram', 'pf_titanium__lod1__v1.0.glb', '7371996b50a696cfae89f988b76117ffdccdec4281cf8febeb8df71265786cd6', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 45768, 736, 9),
  'pf_fan120_pwm_black@1.0': asset('pf_fan120_pwm_black', '1.0', 'fan', 'pf_fan120_pwm_black__v1.0.glb', '1c2065027cef63990f9efc7418e7c71848080cffe9993ac58e8249f8ad6388cb', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 557620, 11464, 6),
  'pf_fan120_pwm_black__lod1@1.0': asset('pf_fan120_pwm_black__lod1', '1.0', 'fan', 'pf_fan120_pwm_black__lod1__v1.0.glb', '1c8c2eefe4a4adeb2c96c4c5795c09e6aa80be07004b1707567cebad1d398bce', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 132264, 2728, 5),
  'pf_fan120_pwm_white@1.0': asset('pf_fan120_pwm_white', '1.0', 'fan', 'pf_fan120_pwm_white__v1.0.glb', '4225474e6ed460d318560dc238304d7a2defeee7dd834e9ba0e932bb1e1e3a5d', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 568972, 11464, 5),
  'pf_fan120_pwm_white__lod1@1.0': asset('pf_fan120_pwm_white__lod1', '1.0', 'fan', 'pf_fan120_pwm_white__lod1__v1.0.glb', '7f8e2b99bb3a9925bbc53b73dd510164b281278ba901fc90544355e515a14e05', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 135556, 2728, 4),
  'pf_fan120_argb_black@1.0': asset('pf_fan120_argb_black', '1.0', 'fan', 'pf_fan120_argb_black__v1.0.glb', '80f75f7788b9baf58b98153e5d9d210782155b3d22735779d318fc4147c67477', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 630600, 12636, 7),
  'pf_fan120_argb_black__lod1@1.0': asset('pf_fan120_argb_black__lod1', '1.0', 'fan', 'pf_fan120_argb_black__lod1__v1.0.glb', '2e8f131eea8ea2abb91f5a7a25cfeeb00c0016f854c37545053dbf5530edb441', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 155900, 3100, 6),
  'pf_fan120_argb_white@1.0': asset('pf_fan120_argb_white', '1.0', 'fan', 'pf_fan120_argb_white__v1.0.glb', 'aef4506fc375a0519117a2c828f2267bfe1675f366afc06ce3d0aa28aeb2e221', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 630600, 12636, 7),
  'pf_fan120_argb_white__lod1@1.0': asset('pf_fan120_argb_white__lod1', '1.0', 'fan', 'pf_fan120_argb_white__lod1__v1.0.glb', 'd1c7d2bef23e635952661dcf9e850884256489a5660f306195f2d7b5b49eb3c2', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 155896, 3100, 6),
  'pf_fan120_frame_black@1.0': asset('pf_fan120_frame_black', '1.0', 'fan', 'pf_fan120_frame_black__v1.0.glb', '8f9f9c8c01094b055413f414c50d288fa285fd46e31370421b9e9bbf1f0aeb9d', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 718184, 14604, 9),
  'pf_fan120_frame_black__lod1@1.0': asset('pf_fan120_frame_black__lod1', '1.0', 'fan', 'pf_fan120_frame_black__lod1__v1.0.glb', 'e5ecf4ed79bbef2a665b24874f0cdf9dfac00996f77a523f70c31f2eced5a904', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 179920, 3660, 8),
  'pf_fan120_frame_white@1.0': asset('pf_fan120_frame_white', '1.0', 'fan', 'pf_fan120_frame_white__v1.0.glb', '4a7fdb53c201a4b43cd088034a3e9f08ff1d33650e24afddc9388f8c4c6fdbf6', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 732992, 14604, 8),
  'pf_fan120_frame_white__lod1@1.0': asset('pf_fan120_frame_white__lod1', '1.0', 'fan', 'pf_fan120_frame_white__lod1__v1.0.glb', 'd63dc35eaee5a60c096ac0af9fe4ab7762222772f2fce363db619d9e92a95c93', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 184368, 3660, 7),
  'pf_fan120_reverse_black@1.0': asset('pf_fan120_reverse_black', '1.0', 'fan', 'pf_fan120_reverse_black__v1.0.glb', '58b7b8dd33dbe3e9e34c0af2fcf35b000aa43746e277de8f9a9b43e29b45ac97', 'b6d56f4a52ecf9ecfeb8fd0b7b68d811b4fad90a', 630608, 12636, 7),
  'pf_fan120_reverse_black__lod1@1.0': asset('pf_fan120_reverse_black__lod1', '1.0', 'fan', 'pf_fan120_reverse_black__lod1__v1.0.glb', 'c7318e0b4bcc846e37c2198354228b120b5fe18cdac2f50c7bfffbaf74f11a02', 'b6d56f4a52ecf9ecfeb8fd0b7b68d811b4fad90a', 155904, 3100, 6),
  'pf_fan120_reverse_white@1.0': asset('pf_fan120_reverse_white', '1.0', 'fan', 'pf_fan120_reverse_white__v1.0.glb', '0d85749a4564212f81ffa1f8a74e8fc331446167c185234ab11818a26d75d083', 'b6d56f4a52ecf9ecfeb8fd0b7b68d811b4fad90a', 630608, 12636, 7),
  'pf_fan120_reverse_white__lod1@1.0': asset('pf_fan120_reverse_white__lod1', '1.0', 'fan', 'pf_fan120_reverse_white__lod1__v1.0.glb', '5f7cbfb948d0e3683e41367210d2beb9eeed162f34dbec0a02dbfb8f6f0498f9', 'b6d56f4a52ecf9ecfeb8fd0b7b68d811b4fad90a', 155904, 3100, 6),
  'pf_fan120_mirror_black@1.0': asset('pf_fan120_mirror_black', '1.0', 'fan', 'pf_fan120_mirror_black__v1.0.glb', '6ad6d0d2a9ed22b4b322e4f13aea7b2f69433e4dbd95e8e734a53601ae19cbe7', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 782560, 15944, 10),
  'pf_fan120_mirror_black__lod1@1.0': asset('pf_fan120_mirror_black__lod1', '1.0', 'fan', 'pf_fan120_mirror_black__lod1__v1.0.glb', 'c2e88f58ca7b0da97912f58890f62089635cc4dfe4b8335755b41509b1d2aab0', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 214248, 4360, 9),
  'pf_fan120_lcd_black@1.0': asset('pf_fan120_lcd_black', '1.0', 'fan', 'pf_fan120_lcd_black__v1.0.glb', '959f807b5e15fccd0763073ef327432a57d022e342b50a0bc3ee45b55b8a25ec', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 627692, 12788, 9),
  'pf_fan120_lcd_black__lod1@1.0': asset('pf_fan120_lcd_black__lod1', '1.0', 'fan', 'pf_fan120_lcd_black__lod1__v1.0.glb', '0adfb328f5af4d487b87fb0bb785f276705c62b955848044019a57163cf3d2d3', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 187024, 3796, 9),
  'pf_fan120_modular_black@1.0': asset('pf_fan120_modular_black', '1.0', 'fan', 'pf_fan120_modular_black__v1.0.glb', '8ec8214236c61944b10a39714ce64104ea36e6534cfcb34b707ab821f425649a', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 719612, 14616, 10),
  'pf_fan120_modular_black__lod1@1.0': asset('pf_fan120_modular_black__lod1', '1.0', 'fan', 'pf_fan120_modular_black__lod1__v1.0.glb', '194dfa07b725ee36d62bff4f13fbdb22d7ab825547c5db7abd80129a2ee7d614', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 186532, 3768, 9),
  'pf_fan120_slim_black@1.0': asset('pf_fan120_slim_black', '1.0', 'fan', 'pf_fan120_slim_black__v1.0.glb', '5cebf03eaa586945a65e8680dcf2b54b36806b932892d8c2fe3d69f59511d134', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 565548, 11760, 6),
  'pf_fan120_slim_black__lod1@1.0': asset('pf_fan120_slim_black__lod1', '1.0', 'fan', 'pf_fan120_slim_black__lod1__v1.0.glb', 'a477aa103d54b5439f0730d39afdddf037cd2cf8f0a4efe9161f9fe03e8eeb59', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 135676, 2832, 5),
  'pf_fan120_thick_black@1.0': asset('pf_fan120_thick_black', '1.0', 'fan', 'pf_fan120_thick_black__v1.0.glb', '6949bab2f49f9f567eac9d56354ed650e7aaaacb9e7a11fa56ed49d5b31989cb', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 582448, 11760, 6),
  'pf_fan120_thick_black__lod1@1.0': asset('pf_fan120_thick_black__lod1', '1.0', 'fan', 'pf_fan120_thick_black__lod1__v1.0.glb', '97e2b2e2d18f41142dd72ed0f6980b1ee12e13df4bc6bc64c2de3453148ac856', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 142596, 2832, 5),
  'pf_fan140_pwm_black@1.0': asset('pf_fan140_pwm_black', '1.0', 'fan', 'pf_fan140_pwm_black__v1.0.glb', 'f255b8f1e94594d4eaf2ac594c97a168ffb70c75692aea9e84dea2b6ea0dc82a', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 552628, 11464, 6),
  'pf_fan140_pwm_black__lod1@1.0': asset('pf_fan140_pwm_black__lod1', '1.0', 'fan', 'pf_fan140_pwm_black__lod1__v1.0.glb', '19566dd4b7004b0883f31bb9b40bcfb43736c0aec19830460ef9dcf8d4af3c94', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 131104, 2728, 5),
  'pf_fan140_pwm_white@1.0': asset('pf_fan140_pwm_white', '1.0', 'fan', 'pf_fan140_pwm_white__v1.0.glb', '73300a2269019c6b2f906b377573efe05dc69a035462959db99b4d1399310419', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 563976, 11464, 5),
  'pf_fan140_pwm_white__lod1@1.0': asset('pf_fan140_pwm_white__lod1', '1.0', 'fan', 'pf_fan140_pwm_white__lod1__v1.0.glb', '5897e5bdb408cd80a5f73e558634788c12e2bf879f3eac4b9fee8e33ca154ff9', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 134400, 2728, 4),
  'pf_fan140_argb_black@1.0': asset('pf_fan140_argb_black', '1.0', 'fan', 'pf_fan140_argb_black__v1.0.glb', '9555c21cb2d611b37d6a5a790241f89a9a15592bf8743d5864b8bf90051c4231', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 626756, 12636, 7),
  'pf_fan140_argb_black__lod1@1.0': asset('pf_fan140_argb_black__lod1', '1.0', 'fan', 'pf_fan140_argb_black__lod1__v1.0.glb', '1952a7673bfed53ac67f4d07a878da786218b740337671294c6108d76c6bba90', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 155408, 3100, 6),
  'pf_fan140_argb_white@1.0': asset('pf_fan140_argb_white', '1.0', 'fan', 'pf_fan140_argb_white__v1.0.glb', '4a8d2e67b75dff26b7fb1f97bc6d56ecea062ba5e362831d1d67faa3fdb20010', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 626756, 12636, 7),
  'pf_fan140_argb_white__lod1@1.0': asset('pf_fan140_argb_white__lod1', '1.0', 'fan', 'pf_fan140_argb_white__lod1__v1.0.glb', '6640e05b0ff4f6f557cd742b87bffef589f8c3ede5f50977b718e97c7a750b8c', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 155408, 3100, 6),
  'pf_fan140_frame_black@1.0': asset('pf_fan140_frame_black', '1.0', 'fan', 'pf_fan140_frame_black__v1.0.glb', '5de3e41e3b1bec22017e1ca1ddfd24eae96cca3f853a0abbd8a597bb95ccaf83', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 712072, 14604, 9),
  'pf_fan140_frame_black__lod1@1.0': asset('pf_fan140_frame_black__lod1', '1.0', 'fan', 'pf_fan140_frame_black__lod1__v1.0.glb', 'e1a88f19d5cb418daa6cba31181576358d9d515ce4da826ac34165556f1929b8', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 180332, 3660, 8),
  'pf_fan140_frame_white@1.0': asset('pf_fan140_frame_white', '1.0', 'fan', 'pf_fan140_frame_white__v1.0.glb', '5a55e01f7be2a5288e3a72e6ec7a1649edfd05598c2b0f86398b411da9fbf130', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 726880, 14604, 8),
  'pf_fan140_frame_white__lod1@1.0': asset('pf_fan140_frame_white__lod1', '1.0', 'fan', 'pf_fan140_frame_white__lod1__v1.0.glb', '706a8d968717282857c14a57c019982a689f28fade0cac94fb96906d13bb28ed', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 184780, 3660, 7),
  'pf_fan140_reverse_black@1.0': asset('pf_fan140_reverse_black', '1.0', 'fan', 'pf_fan140_reverse_black__v1.0.glb', 'ee71392a157ad2c5cf5cc748be547b267c3911376b241a71dee832ae98322215', 'b6d56f4a52ecf9ecfeb8fd0b7b68d811b4fad90a', 626764, 12636, 7),
  'pf_fan140_reverse_black__lod1@1.0': asset('pf_fan140_reverse_black__lod1', '1.0', 'fan', 'pf_fan140_reverse_black__lod1__v1.0.glb', 'c42e57e5a5a0eda2b8a1705bc217907bf9abe91c6e52dd2c923803d842023e87', 'b6d56f4a52ecf9ecfeb8fd0b7b68d811b4fad90a', 155416, 3100, 6),
  'pf_fan140_reverse_white@1.0': asset('pf_fan140_reverse_white', '1.0', 'fan', 'pf_fan140_reverse_white__v1.0.glb', '231268863218f2e1cf062559ecb3cf06655078b0d14f541efca7e234a3d04ff2', 'b6d56f4a52ecf9ecfeb8fd0b7b68d811b4fad90a', 626764, 12636, 7),
  'pf_fan140_reverse_white__lod1@1.0': asset('pf_fan140_reverse_white__lod1', '1.0', 'fan', 'pf_fan140_reverse_white__lod1__v1.0.glb', '38b68beb2a97734c6cfd260fc09cea1da818df6c43293a5d8b5022fd92884906', 'b6d56f4a52ecf9ecfeb8fd0b7b68d811b4fad90a', 155416, 3100, 6),
  'pf_fan140_mirror_black@1.0': asset('pf_fan140_mirror_black', '1.0', 'fan', 'pf_fan140_mirror_black__v1.0.glb', 'dc3c79d3e625bbf444d83fbd8a9d3c3ad964501ab4c709e15eb60c3cc277ffd0', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 777504, 15944, 10),
  'pf_fan140_mirror_black__lod1@1.0': asset('pf_fan140_mirror_black__lod1', '1.0', 'fan', 'pf_fan140_mirror_black__lod1__v1.0.glb', '6d74123acf7276eb1529e14d2a67f336e7fe82272f5c0c11d6d2a7a7e4f6c4c1', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 214756, 4360, 9),
  'pf_fan140_lcd_black@1.0': asset('pf_fan140_lcd_black', '1.0', 'fan', 'pf_fan140_lcd_black__v1.0.glb', 'b2098c5341b6ad4bfd051f12749b9d1a11f30a7af7e309f11491e9d0e7c23720', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 623016, 12788, 9),
  'pf_fan140_lcd_black__lod1@1.0': asset('pf_fan140_lcd_black__lod1', '1.0', 'fan', 'pf_fan140_lcd_black__lod1__v1.0.glb', '3559c027c749728a3575359fc6fd27854c628476548f8a6b45ad4e95f7fbee0f', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 187436, 3796, 9),
  'pf_fan140_modular_black@1.0': asset('pf_fan140_modular_black', '1.0', 'fan', 'pf_fan140_modular_black__v1.0.glb', 'd2d508864af7750f8612a93ca0ae60721a50da1fe073a0db7ec66086ad8eaf06', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 713500, 14616, 10),
  'pf_fan140_modular_black__lod1@1.0': asset('pf_fan140_modular_black__lod1', '1.0', 'fan', 'pf_fan140_modular_black__lod1__v1.0.glb', '86d75deceb1c7788a5b8bde15b6618896b482876a164e2c460c8430ced4419c8', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 186944, 3768, 9),
  'pf_fan140_slim_black@1.0': asset('pf_fan140_slim_black', '1.0', 'fan', 'pf_fan140_slim_black__v1.0.glb', '09e4ac79c987388ddf98ec649713163c70dd23b09dc07922904de4a04e3e361b', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 563720, 11760, 6),
  'pf_fan140_slim_black__lod1@1.0': asset('pf_fan140_slim_black__lod1', '1.0', 'fan', 'pf_fan140_slim_black__lod1__v1.0.glb', '5a0646d38f3b5131aa92e51d36cbc1231d1972fdd13dfdbe535f71867fdb63b3', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 134228, 2832, 5),
  'pf_fan140_thick_black@1.0': asset('pf_fan140_thick_black', '1.0', 'fan', 'pf_fan140_thick_black__v1.0.glb', '16f6005f9e0f410cf9e3ae6b537cf84f1e93c30e2c891fff4c7299ff634c1867', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 580332, 11760, 6),
  'pf_fan140_thick_black__lod1@1.0': asset('pf_fan140_thick_black__lod1', '1.0', 'fan', 'pf_fan140_thick_black__lod1__v1.0.glb', '937c51535881a7179bb8055491caf63d5d945e544b95caa5971f0151d23e87f7', '9915eb1338d58777d3bd8a8cf8d1713beeb86e1b', 139324, 2832, 5),
  'pf_platinum@1.0': asset('pf_platinum', '1.0', 'ram', 'pf_platinum__v1.0.glb', '506fe3da0708622799432d6e6106e9500becb80e55f16441ef83bd1fb99a0906', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 668200, 12264, 9),
  'pf_platinum__lod1@1.0': asset('pf_platinum__lod1', '1.0', 'ram', 'pf_platinum__lod1__v1.0.glb', '2a0dcdd6ff38dc14c944c462a3973c1f968846e943bdf641b1681cebde75180b', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 52068, 856, 9),
  'pf_beast@1.0': asset('pf_beast', '1.0', 'ram', 'pf_beast__v1.0.glb', 'ea1569534bc5970f838dee0d400fed4906d2ae016fa0741e1dda5e4dd7caf04c', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 474600, 8676, 7),
  'pf_beast__lod1@1.0': asset('pf_beast__lod1', '1.0', 'ram', 'pf_beast__lod1__v1.0.glb', 'e0127e65ce8d8c35689e4694815059d0d60fd8e4e94317a5a3f4fd07a3f05ad6', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 30336, 452, 7),
  'pf_flare@1.0': asset('pf_flare', '1.0', 'ram', 'pf_flare__v1.0.glb', '28214a993898cd012305afd885dbcb22c2126cbea209e5f5cc5caa5cf9b4c162', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 451224, 8244, 7),
  'pf_flare__lod1@1.0': asset('pf_flare__lod1', '1.0', 'ram', 'pf_flare__lod1__v1.0.glb', 'ca0753597242f9c9fd1c335539bd653a08972221a7bccb498602b5fcb4ec9521', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 27760, 404, 7),
  'pf_z5@1.0': asset('pf_z5', '1.0', 'ram', 'pf_z5__v1.0.glb', '2cc7f705f289bf462d95921f1bcbc62774782032d4dafd0f2e5ca57e6cd744e1', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 250260, 4520, 7),
  'pf_z5__lod1@1.0': asset('pf_z5__lod1', '1.0', 'ram', 'pf_z5__lod1__v1.0.glb', 'd4e3be4767a58714b00c79c6f6fbec78bedc694c255f98947bf2768ff34165b2', '57360ee45e51d3f06500fb4f6b125aa8a0ccb616', 18580, 232, 7),
  'pf_dual228@1.0': asset('pf_dual228', '1.0', 'gpu', 'pf_dual228__v1.0.glb', 'db7631c5a84f70299985334fddde519bae737a69d2a3fb156463eb290e88dee7', 'e1d6471fe352a48062accd946e96492da9b73cb5', 1702048, 33864, 24),
  'pf_dual228__lod1@1.0': asset('pf_dual228__lod1', '1.0', 'gpu', 'pf_dual228__lod1__v1.0.glb', 'c587a563bc65ddd08349e6775e79b3b425fdc6905b9e4b3abb942fa193544b53', 'e1d6471fe352a48062accd946e96492da9b73cb5', 544752, 10708, 24),
  'pf_triple304@1.0': asset('pf_triple304', '1.0', 'gpu', 'pf_triple304__v1.0.glb', 'd0ab409eef22553456c117af594ba388a0838eb6f1444ba18de04ff6125147d8', 'e1d6471fe352a48062accd946e96492da9b73cb5', 2263844, 45576, 27),
  'pf_triple304__lod1@1.0': asset('pf_triple304__lod1', '1.0', 'gpu', 'pf_triple304__lod1__v1.0.glb', '8d755947798847b2efbaae9b577148e6846f6b2e3afa2c5a026d4d37b4acc679', 'e1d6471fe352a48062accd946e96492da9b73cb5', 694724, 13808, 27),
  'pro_axis@1.0': asset('pro_axis', '1.0', 'fan', 'pro_axis__v1.0.glb', '015b8bed37eb82c3a012834a28381c02553a44adc90a02a2d6c095aa08a4b990', 'ba095d2ccdd6dbbb9eb126b5051f1082937b4b90', 359044, 12620, 10),
  'pro_axis__lod1@1.0': asset('pro_axis__lod1', '1.0', 'fan', 'pro_axis__lod1__v1.0.glb', 'ccbcd592c9f3cc3af34342a97a3f63a33adb837970fde9634d1bbeb746b7d543', 'ba095d2ccdd6dbbb9eb126b5051f1082937b4b90', 123248, 4148, 10),
  'pro_force@1.0': asset('pro_force', '1.0', 'fan', 'pro_force__v1.0.glb', '55539325b9fd573b8abea02064a669ce749d53224fec908bbc5ef3bfebe94573', 'ba095d2ccdd6dbbb9eb126b5051f1082937b4b90', 349588, 12096, 10),
  'pro_force__lod1@1.0': asset('pro_force__lod1', '1.0', 'fan', 'pro_force__lod1__v1.0.glb', 'a208545a69b691bab90a7d48bd87305b77628d6d28144d4ca42bcf32affd0451', 'ba095d2ccdd6dbbb9eb126b5051f1082937b4b90', 116876, 3796, 10),
  'pro_prism@1.0': asset('pro_prism', '1.0', 'fan', 'pro_prism__v1.0.glb', '128aedad9ae2093075ae813e7c7072457abc40d498f652ed864b351ed719cca8', 'ba095d2ccdd6dbbb9eb126b5051f1082937b4b90', 419772, 14992, 12),
  'pro_prism__lod1@1.0': asset('pro_prism__lod1', '1.0', 'fan', 'pro_prism__lod1__v1.0.glb', '8ff9b24087ad990cd79d3210f97d39cd39331d4c78fedffa4b0d2abdcbae12d6', 'ba095d2ccdd6dbbb9eb126b5051f1082937b4b90', 149788, 5144, 12),
  'pro_vault@1.0': asset('pro_vault', '1.0', 'fan', 'pro_vault__v1.0.glb', 'a95e5793f1a4bb2d8a91cf52c066052f47bc1a29c17af900a2bf952422bd32ae', 'ba095d2ccdd6dbbb9eb126b5051f1082937b4b90', 390700, 13412, 14),
  'pro_vault__lod1@1.0': asset('pro_vault__lod1', '1.0', 'fan', 'pro_vault__lod1__v1.0.glb', 'c05b3edca04528c32015764e418521fa5b67883c0a8f27937e8f77884347c7ab', 'ba095d2ccdd6dbbb9eb126b5051f1082937b4b90', 154948, 4828, 14),
  'pro_wide@1.0': asset('pro_wide', '1.0', 'fan', 'pro_wide__v1.0.glb', 'fc0beaf49b095f1f18e65bc6e84d1585fee161dfb831d7412526174b74a42d81', '37eef9d5794874afb3a1a7a7d3eecb8305bf6b04', 359036, 12620, 10),
  'pro_wide__lod1@1.0': asset('pro_wide__lod1', '1.0', 'fan', 'pro_wide__lod1__v1.0.glb', 'eb7aa5555f60f96a2325e31612921d6235dda0dd0e683bda2b0dfdb2f4e86cfd', '37eef9d5794874afb3a1a7a7d3eecb8305bf6b04', 123436, 4148, 10),
  'pro_snow@1.0': asset('pro_snow', '1.0', 'fan', 'pro_snow__v1.0.glb', 'd813b3c8ac22181dd39338aa322597f80cb629001d6de84c3384aeca129e22f6', '37eef9d5794874afb3a1a7a7d3eecb8305bf6b04', 359040, 12620, 10),
  'pro_snow__lod1@1.0': asset('pro_snow__lod1', '1.0', 'fan', 'pro_snow__lod1__v1.0.glb', 'e1e512817e33ef94cdefc6d350d3ca619d0ab01922fd1340fafeaf6646fd36d5', '37eef9d5794874afb3a1a7a7d3eecb8305bf6b04', 123248, 4148, 10),
  'pro_reverse@1.0': asset('pro_reverse', '1.0', 'fan', 'pro_reverse__v1.0.glb', '50fe3996af705c79a51c61673f957fd42eaffbcc5bcdd69efe5dbe0b14dd51c2', '37eef9d5794874afb3a1a7a7d3eecb8305bf6b04', 419776, 14992, 12),
  'pro_reverse__lod1@1.0': asset('pro_reverse__lod1', '1.0', 'fan', 'pro_reverse__lod1__v1.0.glb', '2d27e4aac8a2bd2ab640c788eff5c119ef6b8b0a535d90234b7a9afbac59389e', '37eef9d5794874afb3a1a7a7d3eecb8305bf6b04', 149792, 5144, 12),
  'pro_slim@1.0': asset('pro_slim', '1.0', 'fan', 'pro_slim__v1.0.glb', '666a51c14b9b3c2a8a98e3057113ae679463a04cc1dca1de5e4b4064155375e1', '37eef9d5794874afb3a1a7a7d3eecb8305bf6b04', 359052, 12620, 10),
  'pro_slim__lod1@1.0': asset('pro_slim__lod1', '1.0', 'fan', 'pro_slim__lod1__v1.0.glb', 'd5c1574b66fcaef61e4f768378a358222a8bb1687777dcf6dd20f95f26181fe9', '37eef9d5794874afb3a1a7a7d3eecb8305bf6b04', 123256, 4148, 10),
  'pro_thick@1.0': asset('pro_thick', '1.0', 'fan', 'pro_thick__v1.0.glb', 'a581a1c3d0c187455f5c8be31fa94e7adab4369907bd91946c36bdb5c246a713', '37eef9d5794874afb3a1a7a7d3eecb8305bf6b04', 349584, 12096, 10),
  'pro_thick__lod1@1.0': asset('pro_thick__lod1', '1.0', 'fan', 'pro_thick__lod1__v1.0.glb', 'a1bfca95d29511417f48ad8d5a3cd7054d5047e70a6c3da25184a26268149b6a', '37eef9d5794874afb3a1a7a7d3eecb8305bf6b04', 116872, 3796, 10),
  'pro_lcd@1.0': asset('pro_lcd', '1.0', 'fan', 'pro_lcd__v1.0.glb', 'c33637895ca41b745056dab762f285b002ad0c16acd93a4f5e625316cfdcff88', '37eef9d5794874afb3a1a7a7d3eecb8305bf6b04', 388952, 13120, 16),
  'pro_lcd__lod1@1.0': asset('pro_lcd__lod1', '1.0', 'fan', 'pro_lcd__lod1__v1.0.glb', '43a6f4d501139957bedaca84645c579dcf41599dedcb8c72747882180ee84ff9', '37eef9d5794874afb3a1a7a7d3eecb8305bf6b04', 163748, 4952, 16),
  'pro_dual249@1.0': asset('pro_dual249', '1.0', 'gpu', 'pro_dual249__v1.0.glb', '4b25bb9a16b1293d64761ec0e422171a0ec9f0ef1862b22ac949df513bfc887d', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 660176, 20008, 25),
  'pro_dual249__lod1@1.0': asset('pro_dual249__lod1', '1.0', 'gpu', 'pro_dual249__lod1__v1.0.glb', '0cf278b372ddbbd9f36ab0af3479514c4be533c67e5c030440bb63caa6d97896', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 398592, 10888, 25),
  'pro_triple316@1.0': asset('pro_triple316', '1.0', 'gpu', 'pro_triple316__v1.0.glb', '9dc68aaaf6fcf5708802a8ea9c263be6dd84c3864aef0a06b70c9cb39e557130', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 831352, 26816, 28),
  'pro_triple316__lod1@1.0': asset('pro_triple316__lod1', '1.0', 'gpu', 'pro_triple316__lod1__v1.0.glb', '9166227fb19cfeaa326f7b78b8ea8d0c02387c70111385e2e0f3e855f2bae4b7', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 476084, 14004, 28),
  'pro_ice330@1.0': asset('pro_ice330', '1.0', 'gpu', 'pro_ice330__v1.0.glb', '52ec905f42810c3e8c2e0b5495bb95814ce6bd8df9ef0889d8f0670a000fa126', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 845592, 27024, 32),
  'pro_ice330__lod1@1.0': asset('pro_ice330__lod1', '1.0', 'gpu', 'pro_ice330__lod1__v1.0.glb', 'fb60fd6ddd3b99a78d6fa298a67ae75278cecfd5198d8f1e883b3276c94d4760', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 484480, 14112, 32),
  'pro_dimm@1.0': asset('pro_dimm', '1.0', 'ram', 'pro_dimm__v1.0.glb', '7faeb46272ce0a51e78957453228b220d68528c1d0ca4e8e51e26328e6b6bd95', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 223096, 3992, 6),
  'pro_dimm__lod1@1.0': asset('pro_dimm__lod1', '1.0', 'ram', 'pro_dimm__lod1__v1.0.glb', 'aaeeb80a23624ff967a9e24bbf0db6bb455bbd9b7e1b8d1fed9e5c992ab1ba62', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 194284, 3512, 6),
  'pro_pump@1.0': asset('pro_pump', '1.0', 'aio', 'pro_pump__v1.0.glb', '8dc74f78986954ed9069660e8b64ce80566d3bc88cc8603385a3795789c0338d', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 317996, 8532, 14),
  'pro_pump__lod1@1.0': asset('pro_pump__lod1', '1.0', 'aio', 'pro_pump__lod1__v1.0.glb', 'f58cd5558a704509d8df52b0c8b464edcf9b935969713097db1ce3e5c7977d41', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 213236, 6692, 14),
  'pro_rad240@1.0': asset('pro_rad240', '1.0', 'radiator', 'pro_rad240__v1.0.glb', '450eb568b9f400d9875d56d99f9e030fbe9d5e6e6928da40c2fb0e1e9d6e3617', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 232620, 5532, 9),
  'pro_rad240__lod1@1.0': asset('pro_rad240__lod1', '1.0', 'radiator', 'pro_rad240__lod1__v1.0.glb', '7e4ab4cf4e1aa5a50f4dd18cec175eb71290bd1f8b199cc545a6f34d1a800af6', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 130920, 3164, 9),
  'pro_rad360@1.0': asset('pro_rad360', '1.0', 'radiator', 'pro_rad360__v1.0.glb', '355e86fbec17b540faff25e6088586bab0bf6e691c656b6ded0e3ec4fb170ff7', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 310552, 7544, 9),
  'pro_rad360__lod1@1.0': asset('pro_rad360__lod1', '1.0', 'radiator', 'pro_rad360__lod1__v1.0.glb', '6861ad8be6d8290db6636ac71ad51e023e5cf3a460782f038eb8e9f657a67daa', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 176688, 4296, 9),
  'pro_tower@1.0': asset('pro_tower', '1.0', 'cooler', 'pro_tower__v1.0.glb', '78db99ff22f73bc7e1093724723e0be68c76b1b9e3720f73a022b823d9b811e5', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 281176, 9056, 12),
  'pro_tower__lod1@1.0': asset('pro_tower__lod1', '1.0', 'cooler', 'pro_tower__lod1__v1.0.glb', '88bdaaf25b3d35e66702f0b8be4167e5a04c4dfb5b557de48b1f7dbfb0f1e896', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 170472, 5456, 12),
  'pro_atx@1.0': asset('pro_atx', '1.0', 'motherboard', 'pro_atx__v1.0.glb', 'f7497a10e900a0049948d17a0a73367fb1bb7debae6928f98b67a0c1e9e4168f', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 833932, 15812, 6),
  'pro_atx__lod1@1.0': asset('pro_atx__lod1', '1.0', 'motherboard', 'pro_atx__lod1__v1.0.glb', 'ce789bef25e0f40cda8d358732fb0e7c0c339819c19ec283681c0487c32e7022', 'bd7305033c0afa7a898f2934c1e587c997ad68f8', 630408, 12420, 6),
  'pro_atx24@1.0': asset('pro_atx24', '1.0', 'cable', 'pro_atx24__v1.0.glb', '59af6aeef5904d0d366a885d5dcb2f3d9f8ee8d569e33bc3f893ff6b5f5e8b83', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 179240, 4088, 7),
  'pro_atx24__lod1@1.0': asset('pro_atx24__lod1', '1.0', 'cable', 'pro_atx24__lod1__v1.0.glb', '064ceb5e3336ff389216b55b6897279707296a1fd6933afc3eaa46b9ae0b7465', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 91896, 1824, 7),
  'pro_eps@1.0': asset('pro_eps', '1.0', 'cable', 'pro_eps__v1.0.glb', '973286f15d32c533f9328d1ce1f84e45a00d09d5d86ae904b903929b814c3c27', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 89368, 1788, 7),
  'pro_eps__lod1@1.0': asset('pro_eps__lod1', '1.0', 'cable', 'pro_eps__lod1__v1.0.glb', '6adb6a092f8aee6e5679f8737fe1d34b862b6b782a5943c0ab597e1697034818', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 40820, 708, 7),
  'pro_pcie@1.0': asset('pro_pcie', '1.0', 'cable', 'pro_pcie__v1.0.glb', 'ba510c64540fe2b66938609762b646fd6c9c54713f0d336b51ccc5d1df055e85', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 89372, 1788, 7),
  'pro_pcie__lod1@1.0': asset('pro_pcie__lod1', '1.0', 'cable', 'pro_pcie__lod1__v1.0.glb', 'fe5d5a6c09edea0d1720daf593786b4985f2e9433ab53c04cab8447de5a59572', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 40824, 708, 7),
  'pro_gpu16@1.0': asset('pro_gpu16', '1.0', 'cable', 'pro_gpu16__v1.0.glb', '6cdf4b905c098f4c56a504021100aac4fe6f4bceac3766b163999e69c0a98389', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 111968, 2360, 8),
  'pro_gpu16__lod1@1.0': asset('pro_gpu16__lod1', '1.0', 'cable', 'pro_gpu16__lod1__v1.0.glb', '0b422eee97e9085805347c5beebaf1a904024002fdab67a7d582b9e91af231c3', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 58036, 1056, 8),
  'pro_satap@1.0': asset('pro_satap', '1.0', 'cable', 'pro_satap__v1.0.glb', '6801e083cc2e39305e2e09d886c2a3e245ae4a911dab1a698fe4fc352ba9aca8', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 45184, 676, 6),
  'pro_satap__lod1@1.0': asset('pro_satap__lod1', '1.0', 'cable', 'pro_satap__lod1__v1.0.glb', 'ed3daa5b3cbef33484a5688a570f322ff32be76c381918c482b3823b905bf394', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 22748, 300, 6),
  'pro_satad@1.0': asset('pro_satad', '1.0', 'cable', 'pro_satad__v1.0.glb', 'cf144b1829f7c266ac741845152e44bc92120216ff5e3268020dadb7eb097be0', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 40020, 580, 6),
  'pro_satad__lod1@1.0': asset('pro_satad__lod1', '1.0', 'cable', 'pro_satad__lod1__v1.0.glb', '122c000f0369f5d4de859b5c5c3ce3914a63bbacd21094db1691061656751081', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 17580, 204, 6),
  'pro_pwm@1.0': asset('pro_pwm', '1.0', 'cable', 'pro_pwm__v1.0.glb', '247823ed2f57a18b692893d4d0a780930f4eab5a545d16ee9446c114720fd614', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 57332, 1048, 7),
  'pro_pwm__lod1@1.0': asset('pro_pwm__lod1', '1.0', 'cable', 'pro_pwm__lod1__v1.0.glb', '003ae6c5c67c0c89d7cf3c27385795223429637572f127b9a9097195431de81c', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 25672, 384, 7),
  'pro_argb@1.0': asset('pro_argb', '1.0', 'cable', 'pro_argb__v1.0.glb', '5e42de0aa885df9f4d3d3ace9e3cb1a8551c693c60bfa43d6f59207fbe0f0638', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 51216, 896, 7),
  'pro_argb__lod1@1.0': asset('pro_argb__lod1', '1.0', 'cable', 'pro_argb__lod1__v1.0.glb', '2a885c2db12b9717f9b32c18d0460430c550d957f3d47335e9924f3dac92f964', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 22344, 312, 7),
  'pro_rgb@1.0': asset('pro_rgb', '1.0', 'cable', 'pro_rgb__v1.0.glb', 'a2af1b2fa68a58fa590509c0a10bde04ad5d115ea48b04c385fe39febadf1276', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 57284, 1048, 7),
  'pro_rgb__lod1@1.0': asset('pro_rgb__lod1', '1.0', 'cable', 'pro_rgb__lod1__v1.0.glb', 'fcf3e9e59194569d4d3c8614eca0862aad289eb74c6a3e368df4669eac1a0dc3', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 25624, 384, 7),
  'pro_usb@1.0': asset('pro_usb', '1.0', 'cable', 'pro_usb__v1.0.glb', 'b19da62532c8024cc170c3e81e138b8441f9ace9224660f52cb1289c64e38a55', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 87788, 1808, 7),
  'pro_usb__lod1@1.0': asset('pro_usb__lod1', '1.0', 'cable', 'pro_usb__lod1__v1.0.glb', '3d3f479dc83c5aea0340ac594e0d0ff2d56f4051c643d7ec8361573bf8bc32f1', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 42208, 744, 7),
  'pro_audio@1.0': asset('pro_audio', '1.0', 'cable', 'pro_audio__v1.0.glb', 'ab6112f30c13c721ffe5287301d9cba4cfd6847085eddec3c2e8a7adf31aaebd', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 87796, 1808, 7),
  'pro_audio__lod1@1.0': asset('pro_audio__lod1', '1.0', 'cable', 'pro_audio__lod1__v1.0.glb', 'f314d13857a0feff2c7d688defa844b11c7363937aa1fd6756f96bb6498809c3', 'eef1200cc31aecb0bdfdcfa4e90183966a78b64c', 42220, 744, 7),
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
    assets: [A('case_mid__grafito@1.0'), A('pro_axis@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-fuente-150-glb': reg('psu_150__grafito@1.0', { lod1: A('psu_150__grafito__lod1@1.0') }),
  'ejemplo-caja-air-glb': reg('case_air__black@1.0', { lod1: A('case_air__black__lod1@1.0'),
    assets: [A('case_air__black@1.0'), A('pro_axis@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-caja-vista-glb': reg('case_vista__white@1.0', { lod1: A('case_vista__white__lod1@1.0'),
    assets: [A('case_vista__white@1.0'), A('pro_axis@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-caja-nano-glb': reg('case_nano__black@1.0', { lod1: A('case_nano__black__lod1@1.0'),
    assets: [A('case_nano__black@1.0'), A('pro_axis@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-caja-line-glb': reg('case_line__black@1.0', { lod1: A('case_line__black__lod1@1.0'),
    assets: [A('case_line__black@1.0'), A('pro_axis@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-caja-max-glb': reg('case_max__black@1.0', { lod1: A('case_max__black__lod1@1.0'),
    assets: [A('case_max__black@1.0'), A('pro_axis@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-caja-core-glb': reg('case_core__white@1.0', { lod1: A('case_core__white__lod1@1.0'),
    assets: [A('case_core__white@1.0'), A('pro_axis@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-ssd-2280-glb': reg('ssd_m2-2280__grafito@1.0', { lod1: A('ssd_m2-2280__grafito__lod1@1.0') }),
  'ejemplo-cpu-am4-glb': reg('pf_am4@1.0', { lod1: A('pf_am4__lod1@1.0') }),
  'ejemplo-cpu-am5-glb': reg('pf_am5@1.0', { lod1: A('pf_am5__lod1@1.0') }),
  'ejemplo-cpu-lga1700-glb': reg('pf_lga1700@1.0', { lod1: A('pf_lga1700__lod1@1.0') }),
  'ejemplo-placa-itx-glb': reg('pf_itx@1.0', { lod1: A('pf_itx__lod1@1.0') }),
  'ejemplo-placa-matx-glb': reg('pf_matx@1.0', { lod1: A('pf_matx__lod1@1.0') }),
  'ejemplo-fuente-sfx-glb': reg('pf_sfx@1.0', { lod1: A('pf_sfx__lod1@1.0') }),
  'ejemplo-bajo-glb': reg('pf_low@1.0', { lod1: A('pf_low__lod1@1.0') }),
  'ejemplo-gpu-228-glb': reg('pf_dual228@1.0', { lod1: A('pf_dual228__lod1@1.0') }),
  'ejemplo-gpu-304-glb': reg('pf_triple304@1.0', { lod1: A('pf_triple304__lod1@1.0') }),
  'ejemplo-ram-lpx-glb': reg('pf_lpx@1.0', { lod1: A('pf_lpx__lod1@1.0') }),
  'ejemplo-ram-v5-glb': reg('pf_v5@1.0', { lod1: A('pf_v5__lod1@1.0') }),
  'ejemplo-ram-vrgb-glb': reg('pf_vrgb@1.0', { lod1: A('pf_vrgb__lod1@1.0') }),
  'ejemplo-ram-pro-glb': reg('pf_pro@1.0', { lod1: A('pf_pro__lod1@1.0') }),
  'ejemplo-ram-titanium-glb': reg('pf_titanium@1.0', { lod1: A('pf_titanium__lod1@1.0') }),
  'ejemplo-ram-platinum-glb': reg('pf_platinum@1.0', { lod1: A('pf_platinum__lod1@1.0') }),
  'ejemplo-ram-beast-glb': reg('pf_beast@1.0', { lod1: A('pf_beast__lod1@1.0') }),
  'ejemplo-ram-flare-glb': reg('pf_flare@1.0', { lod1: A('pf_flare__lod1@1.0') }),
  'ejemplo-ram-z5-glb': reg('pf_z5@1.0', { lod1: A('pf_z5__lod1@1.0') }),
  'ejemplo-gpu-249-pro-glb': reg('pro_dual249@1.0', { lod1: A('pro_dual249__lod1@1.0') }),
  'ejemplo-gpu-316-pro-glb': reg('pro_triple316@1.0', { lod1: A('pro_triple316__lod1@1.0') }),
  'ejemplo-gpu-330-pro-glb': reg('pro_ice330@1.0', { lod1: A('pro_ice330__lod1@1.0') }),
  'ejemplo-ram-pro017-glb': reg('pro_dimm@1.0', { lod1: A('pro_dimm__lod1@1.0') }),
  'ejemplo-torre-pro-glb': reg('pro_tower@1.0', { lod1: A('pro_tower__lod1@1.0') }),
  'ejemplo-placa-atx-pro-glb': reg('pro_atx@1.0', { lod1: A('pro_atx__lod1@1.0') }),
  'ejemplo-aio240-pro-glb': reg('pro_pump@1.0', {
    assets: [A('pro_pump@1.0'), A('pro_rad240@1.0'), A('pro_axis@1.0'), A('fan_120__grafito@1.0')] }),
  'ejemplo-aio360-pro-glb': reg('pro_pump@1.0', {
    assets: [A('pro_pump@1.0'), A('pro_rad360@1.0'), A('pro_axis@1.0'), A('fan_120__grafito@1.0')] }),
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
  if (software) return 'baja'; // NS022: WebGL software arranca en baja (LOD1, sin sombras) en vez de degradar a los 6 s reconstruyendo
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
  'pf_itx', 'pf_matx', 'pf_sfx', 'pf_low', 'pf_am4', 'pf_am5', 'pf_lga1700', 'pf_lpx', 'pf_v5', 'pf_vrgb', 'pf_pro', 'pf_titanium', 'pf_fan120_pwm_black', 'pf_fan120_pwm_white', 'pf_fan120_argb_black', 'pf_fan120_argb_white', 'pf_fan120_frame_black', 'pf_fan120_frame_white', 'pf_fan120_reverse_black', 'pf_fan120_reverse_white', 'pf_fan120_mirror_black', 'pf_fan120_lcd_black', 'pf_fan120_modular_black', 'pf_fan120_slim_black', 'pf_fan120_thick_black', 'pf_fan140_pwm_black', 'pf_fan140_pwm_white', 'pf_fan140_argb_black', 'pf_fan140_argb_white', 'pf_fan140_frame_black', 'pf_fan140_frame_white', 'pf_fan140_reverse_black', 'pf_fan140_reverse_white', 'pf_fan140_mirror_black', 'pf_fan140_lcd_black', 'pf_fan140_modular_black', 'pf_fan140_slim_black', 'pf_fan140_thick_black', 'pf_platinum', 'pf_beast', 'pf_flare', 'pf_z5', 'pf_dual228', 'pf_triple304',
  'pro_argb', 'pro_atx', 'pro_atx24', 'pro_audio', 'pro_axis', 'pro_dimm', 'pro_dual249', 'pro_eps', 'pro_force', 'pro_gpu16', 'pro_ice330', 'pro_lcd', 'pro_pcie', 'pro_prism', 'pro_pump', 'pro_pwm', 'pro_rad240', 'pro_rad360', 'pro_reverse', 'pro_rgb', 'pro_satad', 'pro_satap', 'pro_slim', 'pro_snow', 'pro_thick', 'pro_tower', 'pro_triple316', 'pro_usb', 'pro_vault', 'pro_wide',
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
// PCM-016: 26 perfiles de ventilador (flujo normal/inverso, zonas de
// iluminación, conectores PWM/ARGB/RGB/USB según tipo; sin luz por LED).
export const FAN_PROFILES = Object.freeze({
 "pf_fan120_pwm_black": {
  "mode": "pwm",
  "finish": "black",
  "size": [
   120,
   120,
   25
  ],
  "diameter": 109.4,
  "fanType": "standard",
  "blades": 7,
  "zones": {},
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan120_pwm_white": {
  "mode": "pwm",
  "finish": "white",
  "size": [
   120,
   120,
   25
  ],
  "diameter": 109.4,
  "fanType": "standard",
  "blades": 7,
  "zones": {},
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan120_argb_black": {
  "mode": "argb",
  "finish": "black",
  "size": [
   120,
   120,
   25
  ],
  "diameter": 109.4,
  "fanType": "standard",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "blades": "mat_frost"
  },
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4",
   "argb5v3"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan120_argb_white": {
  "mode": "argb",
  "finish": "white",
  "size": [
   120,
   120,
   25
  ],
  "diameter": 109.4,
  "fanType": "standard",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "blades": "mat_frost"
  },
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4",
   "argb5v3"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan120_frame_black": {
  "mode": "frame",
  "finish": "black",
  "size": [
   120,
   120,
   25
  ],
  "diameter": 109.4,
  "fanType": "standard",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "rim": "mat_diffuser",
   "side": "mat_strip"
  },
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4",
   "rgb12v4"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan120_frame_white": {
  "mode": "frame",
  "finish": "white",
  "size": [
   120,
   120,
   25
  ],
  "diameter": 109.4,
  "fanType": "standard",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "rim": "mat_diffuser",
   "side": "mat_strip"
  },
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4",
   "rgb12v4"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan120_reverse_black": {
  "mode": "reverse",
  "finish": "black",
  "size": [
   120,
   120,
   25
  ],
  "diameter": 109.4,
  "fanType": "reverse",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "blades": "mat_frost"
  },
  "flow": "+Z",
  "spin": -1,
  "connectors": [
   "pwm4",
   "argb5v3"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan120_reverse_white": {
  "mode": "reverse",
  "finish": "white",
  "size": [
   120,
   120,
   25
  ],
  "diameter": 109.4,
  "fanType": "reverse",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "blades": "mat_frost"
  },
  "flow": "+Z",
  "spin": -1,
  "connectors": [
   "pwm4",
   "argb5v3"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan120_mirror_black": {
  "mode": "mirror",
  "finish": "black",
  "size": [
   120,
   120,
   25
  ],
  "diameter": 109.4,
  "fanType": "infinity-mirror",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "rim": "mat_diffuser",
   "side": "mat_strip"
  },
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4",
   "argb5v3"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan120_lcd_black": {
  "mode": "lcd",
  "finish": "black",
  "size": [
   120,
   120,
   25
  ],
  "diameter": 109.4,
  "fanType": "lcd",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "rim": "mat_diffuser",
   "side": "mat_strip",
   "lcd": "mat_screen"
  },
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4",
   "argb5v3",
   "usb2"
  ],
  "screen": {
   "resolution": [
    240,
    240
   ],
   "node": "fan_screen"
  },
  "link": []
 },
 "pf_fan120_modular_black": {
  "mode": "modular",
  "finish": "black",
  "size": [
   120,
   120,
   25
  ],
  "diameter": 109.4,
  "fanType": "modular",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "rim": "mat_diffuser",
   "side": "mat_strip"
  },
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "proprietary"
  ],
  "screen": null,
  "link": [
   "+X",
   "-X"
  ]
 },
 "pf_fan120_slim_black": {
  "mode": "slim",
  "finish": "black",
  "size": [
   120,
   120,
   15
  ],
  "diameter": 109.4,
  "fanType": "standard",
  "blades": 9,
  "zones": {},
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan120_thick_black": {
  "mode": "thick",
  "finish": "black",
  "size": [
   120,
   120,
   30
  ],
  "diameter": 109.4,
  "fanType": "standard",
  "blades": 9,
  "zones": {},
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan140_pwm_black": {
  "mode": "pwm",
  "finish": "black",
  "size": [
   140,
   140,
   25
  ],
  "diameter": 129.4,
  "fanType": "standard",
  "blades": 7,
  "zones": {},
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan140_pwm_white": {
  "mode": "pwm",
  "finish": "white",
  "size": [
   140,
   140,
   25
  ],
  "diameter": 129.4,
  "fanType": "standard",
  "blades": 7,
  "zones": {},
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan140_argb_black": {
  "mode": "argb",
  "finish": "black",
  "size": [
   140,
   140,
   25
  ],
  "diameter": 129.4,
  "fanType": "standard",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "blades": "mat_frost"
  },
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4",
   "argb5v3"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan140_argb_white": {
  "mode": "argb",
  "finish": "white",
  "size": [
   140,
   140,
   25
  ],
  "diameter": 129.4,
  "fanType": "standard",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "blades": "mat_frost"
  },
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4",
   "argb5v3"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan140_frame_black": {
  "mode": "frame",
  "finish": "black",
  "size": [
   140,
   140,
   25
  ],
  "diameter": 129.4,
  "fanType": "standard",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "rim": "mat_diffuser",
   "side": "mat_strip"
  },
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4",
   "rgb12v4"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan140_frame_white": {
  "mode": "frame",
  "finish": "white",
  "size": [
   140,
   140,
   25
  ],
  "diameter": 129.4,
  "fanType": "standard",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "rim": "mat_diffuser",
   "side": "mat_strip"
  },
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4",
   "rgb12v4"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan140_reverse_black": {
  "mode": "reverse",
  "finish": "black",
  "size": [
   140,
   140,
   25
  ],
  "diameter": 129.4,
  "fanType": "reverse",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "blades": "mat_frost"
  },
  "flow": "+Z",
  "spin": -1,
  "connectors": [
   "pwm4",
   "argb5v3"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan140_reverse_white": {
  "mode": "reverse",
  "finish": "white",
  "size": [
   140,
   140,
   25
  ],
  "diameter": 129.4,
  "fanType": "reverse",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "blades": "mat_frost"
  },
  "flow": "+Z",
  "spin": -1,
  "connectors": [
   "pwm4",
   "argb5v3"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan140_mirror_black": {
  "mode": "mirror",
  "finish": "black",
  "size": [
   140,
   140,
   25
  ],
  "diameter": 129.4,
  "fanType": "infinity-mirror",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "rim": "mat_diffuser",
   "side": "mat_strip"
  },
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4",
   "argb5v3"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan140_lcd_black": {
  "mode": "lcd",
  "finish": "black",
  "size": [
   140,
   140,
   25
  ],
  "diameter": 129.4,
  "fanType": "lcd",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "rim": "mat_diffuser",
   "side": "mat_strip",
   "lcd": "mat_screen"
  },
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4",
   "argb5v3",
   "usb2"
  ],
  "screen": {
   "resolution": [
    240,
    240
   ],
   "node": "fan_screen"
  },
  "link": []
 },
 "pf_fan140_modular_black": {
  "mode": "modular",
  "finish": "black",
  "size": [
   140,
   140,
   25
  ],
  "diameter": 129.4,
  "fanType": "modular",
  "blades": 9,
  "zones": {
   "hub": "mat_hub",
   "rim": "mat_diffuser",
   "side": "mat_strip"
  },
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "proprietary"
  ],
  "screen": null,
  "link": [
   "+X",
   "-X"
  ]
 },
 "pf_fan140_slim_black": {
  "mode": "slim",
  "finish": "black",
  "size": [
   140,
   140,
   15
  ],
  "diameter": 129.4,
  "fanType": "standard",
  "blades": 9,
  "zones": {},
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4"
  ],
  "screen": null,
  "link": []
 },
 "pf_fan140_thick_black": {
  "mode": "thick",
  "finish": "black",
  "size": [
   140,
   140,
   30
  ],
  "diameter": 129.4,
  "fanType": "standard",
  "blades": 9,
  "zones": {},
  "flow": "-Z",
  "spin": 1,
  "connectors": [
   "pwm4"
  ],
  "screen": null,
  "link": []
 },
 "pro_axis": {"mode": "pwm", "finish": "black", "size": [120, 120, 25], "diameter": 111.4, "fanType": "standard", "blades": 7, "zones": {}, "flow": "-Z", "spin": -1, "connectors": ["pwm4"], "screen": null, "link": [], "pitchMm": 105, "reverse": false},
 "pro_force": {"mode": "pwm", "finish": "black", "size": [120, 120, 25], "diameter": 111.4, "fanType": "standard", "blades": 5, "zones": {}, "flow": "-Z", "spin": -1, "connectors": ["pwm4"], "screen": null, "link": [], "pitchMm": 105, "reverse": false},
 "pro_prism": {"mode": "argb", "finish": "black", "size": [120, 120, 25], "diameter": 111.4, "fanType": "standard", "blades": 9, "zones": {"center": "mat_led_center", "vane": "mat_led_vane"}, "flow": "-Z", "spin": -1, "connectors": ["pwm4", "argb5v3"], "screen": null, "link": [], "pitchMm": 105, "reverse": false},
 "pro_vault": {"mode": "modular", "finish": "black", "size": [120, 120, 25], "diameter": 111.4, "fanType": "modular", "blades": 7, "zones": {"center": "mat_led_center", "side": "mat_led_side", "rail": "mat_led_bar"}, "flow": "-Z", "spin": -1, "connectors": ["proprietary"], "screen": null, "link": ["+X", "-X"], "pitchMm": 105, "reverse": false},
 "pro_wide": {"mode": "pwm", "finish": "black", "size": [140, 140, 25], "diameter": 131.4, "fanType": "standard", "blades": 7, "zones": {}, "flow": "-Z", "spin": -1, "connectors": ["pwm4"], "screen": null, "link": [], "pitchMm": 125, "reverse": false},
 "pro_snow": {"mode": "pwm", "finish": "white", "size": [120, 120, 25], "diameter": 111.4, "fanType": "standard", "blades": 7, "zones": {}, "flow": "-Z", "spin": -1, "connectors": ["pwm4"], "screen": null, "link": [], "pitchMm": 105, "reverse": false},
 "pro_reverse": {"mode": "reverse", "finish": "black", "size": [120, 120, 25], "diameter": 111.4, "fanType": "reverse", "blades": 9, "zones": {"center": "mat_led_center", "vane": "mat_led_vane"}, "flow": "+Z", "spin": 1, "connectors": ["pwm4", "argb5v3"], "screen": null, "link": [], "pitchMm": 105, "reverse": true},
 "pro_slim": {"mode": "slim", "finish": "black", "size": [120, 120, 15], "diameter": 111.4, "fanType": "standard", "blades": 7, "zones": {}, "flow": "-Z", "spin": -1, "connectors": ["pwm4"], "screen": null, "link": [], "pitchMm": 105, "reverse": false},
 "pro_thick": {"mode": "thick", "finish": "black", "size": [120, 120, 30], "diameter": 111.4, "fanType": "standard", "blades": 5, "zones": {}, "flow": "-Z", "spin": -1, "connectors": ["pwm4"], "screen": null, "link": [], "pitchMm": 105, "reverse": false},
 "pro_lcd": {"mode": "lcd", "finish": "black", "size": [120, 120, 25], "diameter": 111.4, "fanType": "lcd", "blades": 7, "zones": {"center": "mat_led_center", "screen": "mat_led_screen", "side": "mat_led_side", "rail": "mat_led_bar"}, "flow": "-Z", "spin": -1, "connectors": ["pwm4", "argb5v3", "usb2"], "screen": {"resolution": [240, 240], "node": "fan_screen"}, "link": [], "pitchMm": 105, "reverse": false},
});
// Fidelidad PCM-016 por perfil: dimensional acredita envolvente;
// generic-illustrative representa familia. Ningún comercial asignado
// sin productReviewed (EQUIVALENCES: automaticMatch=false en todo).
export const PCM016_FIDELITY = Object.freeze({
 "pf_itx": "generic-illustrative",
 "pf_matx": "generic-illustrative",
 "pf_sfx": "generic-illustrative",
 "pf_low": "generic-illustrative",
 "pf_am4": "generic-illustrative",
 "pf_am5": "generic-illustrative",
 "pf_lga1700": "generic-illustrative",
 "pf_lpx": "dimensional",
 "pf_v5": "dimensional",
 "pf_vrgb": "dimensional",
 "pf_pro": "dimensional",
 "pf_titanium": "dimensional",
 "pf_fan120_pwm_black": "generic-illustrative",
 "pf_fan120_pwm_white": "generic-illustrative",
 "pf_fan120_argb_black": "generic-illustrative",
 "pf_fan120_argb_white": "generic-illustrative",
 "pf_fan120_frame_black": "generic-illustrative",
 "pf_fan120_frame_white": "generic-illustrative",
 "pf_fan120_reverse_black": "generic-illustrative",
 "pf_fan120_reverse_white": "generic-illustrative",
 "pf_fan120_mirror_black": "generic-illustrative",
 "pf_fan120_lcd_black": "generic-illustrative",
 "pf_fan120_modular_black": "generic-illustrative",
 "pf_fan120_slim_black": "generic-illustrative",
 "pf_fan120_thick_black": "generic-illustrative",
 "pf_fan140_pwm_black": "generic-illustrative",
 "pf_fan140_pwm_white": "generic-illustrative",
 "pf_fan140_argb_black": "generic-illustrative",
 "pf_fan140_argb_white": "generic-illustrative",
 "pf_fan140_frame_black": "generic-illustrative",
 "pf_fan140_frame_white": "generic-illustrative",
 "pf_fan140_reverse_black": "generic-illustrative",
 "pf_fan140_reverse_white": "generic-illustrative",
 "pf_fan140_mirror_black": "generic-illustrative",
 "pf_fan140_lcd_black": "generic-illustrative",
 "pf_fan140_modular_black": "generic-illustrative",
 "pf_fan140_slim_black": "generic-illustrative",
 "pf_fan140_thick_black": "generic-illustrative",
 "pf_platinum": "dimensional",
 "pf_beast": "dimensional",
 "pf_flare": "generic-illustrative",
 "pf_z5": "generic-illustrative",
 "pf_dual228": "dimensional",
 "pf_triple304": "dimensional"
});

/* PCM-017 (NS009): perfiles profesionales registrados, no declarados
 * integrados hasta descargar/renderizar el binario. Sustituciones
 * manuales (REPLACEMENTS automatic=false); ningún comercial asignado. */
export const PCM017 = Object.freeze({ assets: 60, bytes: 13837952,
  sourceCommit: 'a9d2017f1f3f43927b9bb922ff99a657d87df744', pr: 14 });
export const CONNECTOR_PROFILES = Object.freeze({"pro_atx24": {"key": "atx24", "title": "ATX 24", "size": [52, 15, 32], "axis": "+Z", "sectionMm": [24, 12], "keepOutMm": {"min": [-28, -9.5, -28], "max": [28, 9.5, 20]}, "spec": "atx24", "minBendMm": 20, "connectorClearanceMm": 12}, "pro_eps": {"key": "eps", "title": "EPS 4+4", "size": [19, 15, 30], "axis": "+Z", "sectionMm": [16, 9], "keepOutMm": {"min": [-11.5, -9.5, -27], "max": [11.5, 9.5, 19]}, "spec": "eps", "minBendMm": 18, "connectorClearanceMm": 12}, "pro_pcie": {"key": "pcie", "title": "PCIe 6+2", "size": [19, 15, 30], "axis": "+Z", "sectionMm": [16, 9], "keepOutMm": {"min": [-11.5, -9.5, -27], "max": [11.5, 9.5, 19]}, "spec": "pcie8", "minBendMm": 18, "connectorClearanceMm": 12}, "pro_gpu16": {"key": "gpu16", "title": "GPU 12V-2x6", "size": [23, 14, 30], "axis": "+Z", "sectionMm": [18, 9], "keepOutMm": {"min": [-13.5, -9, -50], "max": [13.5, 9, 19]}, "spec": "gpu16", "minBendMm": 35, "connectorClearanceMm": 35}, "pro_satap": {"key": "satap", "title": "SATA · alimentación", "size": [25, 8, 21], "axis": "+Z", "sectionMm": [15, 4], "keepOutMm": {"min": [-14.5, -6, -22.5], "max": [14.5, 6, 14.5]}, "spec": "sata-power", "minBendMm": 15, "connectorClearanceMm": 12}, "pro_satad": {"key": "satad", "title": "SATA · datos", "size": [15, 8, 20], "axis": "+Z", "sectionMm": [8, 2.5], "keepOutMm": {"min": [-9.5, -6, -20], "max": [9.5, 6, 14]}, "spec": "sata-data", "minBendMm": 12, "connectorClearanceMm": 10}, "pro_pwm": {"key": "pwm", "title": "PWM", "size": [11, 7, 18], "axis": "+Z", "sectionMm": [9, 3], "keepOutMm": {"min": [-7.5, -5.5, -17], "max": [7.5, 5.5, 13]}, "spec": "pwm", "minBendMm": 10, "connectorClearanceMm": 8}, "pro_argb": {"key": "argb", "title": "ARGB", "size": [11, 6, 18], "axis": "+Z", "sectionMm": [9, 3], "keepOutMm": {"min": [-7.5, -5, -17], "max": [7.5, 5, 13]}, "spec": "argb", "minBendMm": 10, "connectorClearanceMm": 8}, "pro_rgb": {"key": "rgb", "title": "RGB", "size": [11, 6, 18], "axis": "+Z", "sectionMm": [10, 3], "keepOutMm": {"min": [-7.5, -5, -17], "max": [7.5, 5, 13]}, "spec": "rgb", "minBendMm": 10, "connectorClearanceMm": 8}, "pro_usb": {"key": "usb", "title": "USB interno", "size": [14, 8, 19], "axis": "+Z", "sectionMm": [9, 3.5], "keepOutMm": {"min": [-9, -6, -17.5], "max": [9, 6, 13.5]}, "spec": "usb2", "minBendMm": 10, "connectorClearanceMm": 8}, "pro_audio": {"key": "audio", "title": "Audio frontal", "size": [14, 8, 19], "axis": "+Z", "sectionMm": [9, 3.5], "keepOutMm": {"min": [-9, -6, -17.5], "max": [9, 6, 13.5]}, "spec": "audio", "minBendMm": 10, "connectorClearanceMm": 8}});
export const CHASSIS_SUPPORTS = Object.freeze({"air": {"0": {"assetId": "case_air__black", "sha256": "be3e19c90f62f860c1553ff55a084346fc6be08a25402af5566f602f911ce910", "footprintXZmm": [[-123, -241], [123, 241]], "centersMm": [[-101, 0, -209], [-101, 0, 209], [101, 0, -209], [101, 0, 209]], "minRailGapMm": 7.5, "minPanelGapMm": 15.55}, "1": {"assetId": "case_air__black__lod1", "sha256": "d365cb85d85d97f31270161c39cc0f965191c2b55946e1e7e14e3a17d01dc949", "footprintXZmm": [[-123, -241], [123, 241]], "centersMm": [[-101, 0, -209], [-101, 0, 209], [101, 0, -209], [101, 0, 209]], "minRailGapMm": 7.5, "minPanelGapMm": 15.55}}, "vista": {"0": {"assetId": "case_vista__white", "sha256": "0f18018ad391fbf425ff0a23cef9df1e18c72eecd8afa93d85e72dbc74f05fa6", "footprintXZmm": [[-161, -260], [161, 260]], "centersMm": [[-139, 0, -228], [-139, 0, 228], [139, 0, -228], [139, 0, 228]], "minRailGapMm": 5.5, "minPanelGapMm": 49}, "1": {"assetId": "case_vista__white__lod1", "sha256": "0d0d36986624f785ef5df6407ca28ab1964b739ed58513f0f238ff054d174418", "footprintXZmm": [[-161, -260], [161, 260]], "centersMm": [[-139, 0, -228], [-139, 0, 228], [139, 0, -228], [139, 0, 228]], "minRailGapMm": 5.5, "minPanelGapMm": 49}}, "nano": {"0": {"assetId": "case_nano__black", "sha256": "35cb1d0f3f2e3757393a381bc542558db79cf809787181546cf68061cb69b18f", "footprintXZmm": [[-101, -194], [101, 194]], "centersMm": [[-79, 0, -162], [-79, 0, 162], [79, 0, -162], [79, 0, 162]], "minRailGapMm": 4.5, "minPanelGapMm": 28}, "1": {"assetId": "case_nano__black__lod1", "sha256": "404c05160f79435270585349051689d72c84a27ffac3626d182dd8e1fe3c774f", "footprintXZmm": [[-101, -194], [101, 194]], "centersMm": [[-79, 0, -162], [-79, 0, 162], [79, 0, -162], [79, 0, 162]], "minRailGapMm": 4.5, "minPanelGapMm": 28}}, "line": {"0": {"assetId": "case_line__black", "sha256": "fd51185b0926af1ef7d401a3a89f2e8d8f23e9308f2cdca39f7264fa4dbf191a", "footprintXZmm": [[-124, -245], [124, 245]], "centersMm": [[-102, 0, -213], [-102, 0, 213], [102, 0, -213], [102, 0, 213]], "minRailGapMm": 8.5, "minPanelGapMm": 17.55}, "1": {"assetId": "case_line__black__lod1", "sha256": "40901295ff5a32c7d90fefed8c60604b0c3fd6edd2e874062bcf13b910efd840", "footprintXZmm": [[-124, -245], [124, 245]], "centersMm": [[-102, 0, -213], [-102, 0, 213], [102, 0, -213], [102, 0, 213]], "minRailGapMm": 8.5, "minPanelGapMm": 17.55}}, "max": {"0": {"assetId": "case_max__black", "sha256": "5830634633da3c5cf7eac7604404e98e663f4805c5265c38cc325a3a9fdab108", "footprintXZmm": [[-140, -297], [140, 297]], "centersMm": [[-118, 0, -265], [-118, 0, 265], [118, 0, -265], [118, 0, 265]], "minRailGapMm": 10.5, "minPanelGapMm": 18}, "1": {"assetId": "case_max__black__lod1", "sha256": "5c2bd459d8f80a9631980d2c39354cccd9c9fa878cd9c234062b6160597bc043", "footprintXZmm": [[-140, -297], [140, 297]], "centersMm": [[-118, 0, -265], [-118, 0, 265], [118, 0, -265], [118, 0, 265]], "minRailGapMm": 10.5, "minPanelGapMm": 18}}, "core": {"0": {"assetId": "case_core__white", "sha256": "150d887cbe646abc0960bc440f7f5fcdb9e071d206adde1f4d31aaf4a9ba691d", "footprintXZmm": [[-118, -214], [118, 214]], "centersMm": [[-96, 0, -182], [-96, 0, 182], [96, 0, -182], [96, 0, 182]], "minRailGapMm": 6.5, "minPanelGapMm": 8.5}, "1": {"assetId": "case_core__white__lod1", "sha256": "63459fa33a8f9df00fdf52157fb32de19ffef47af335daefd7efff928e31eae6", "footprintXZmm": [[-118, -214], [118, 214]], "centersMm": [[-96, 0, -182], [-96, 0, 182], [96, 0, -182], [96, 0, 182]], "minRailGapMm": 6.5, "minPanelGapMm": 8.5}}});
export function chassisSupport(chassisId, lod = 0) {
  return CHASSIS_SUPPORTS[chassisId]?.[String(lod >= 1 ? 1 : 0)] ?? null;
}
/* Holgura real de un ventilador en un emplazamiento: marco/grosor del
 * perfil contra envolvente transversal/profundidad de fanPlacements.
 * Axis 120x120x25 no se fuerza en el marco procedural trasero de
 * 116,48 mm (radio 53): si no cabe, se conserva el activo que quepa
 * y el diagnóstico lo declara. 15/30 mm son colocaciones distintas. */
export function fanFit(profileId, placement) {
  const profile = FAN_PROFILES[profileId];
  if (!profile || !placement?.sizeMm) return { ok: false, reason: 'sin-perfil-o-emplazamiento' };
  const axis = 'xyz'.indexOf(placement.axis ?? 'z');
  const transverse = placement.sizeMm.filter((_, i) => i !== axis);
  const frameMm = profile.size[0], depthMm = profile.size[2];
  const envelopeMm = Math.min(...transverse);
  const depthEnvelopeMm = placement.sizeMm[axis];
  const ok = frameMm <= envelopeMm + .01 && depthMm <= depthEnvelopeMm + .01;
  return { ok, profileId, frameMm, depthMm, envelopeMm,
    depthEnvelopeMm, pitchMm: profile.pitchMm ?? null,
    reason: ok ? null : 'envelope:' + frameMm + 'x' + depthMm + '>' +
      envelopeMm.toFixed(2) + 'x' + depthEnvelopeMm.toFixed(2) };
}
export function selectFanProfile(placement, { preferred = null, rgb = false } = {}) {
  const depth = placement?.depthMm ?? 25;
  const frame = placement ? Math.min(...placement.sizeMm.filter((_, i) =>
    i !== 'xyz'.indexOf(placement.axis ?? 'z'))) : 120;
  const candidates = preferred ? [preferred]
    : depth <= 16 ? ['pro_slim']
    : depth >= 29 ? ['pro_thick']
    : frame >= 140 ? ['pro_wide']
    : rgb ? ['pro_prism', 'pro_axis'] : ['pro_axis', 'pro_force'];
  for (const id of candidates) if (fanFit(id, placement).ok) return id;
  return null;
}
export function fanDiagnostic({ placementId, owner = null, rendered = 'procedural',
  asset = null, requested = null, requestedLod = 0, fallbackReason = null,
  placement = null } = {}) {
  const fit = requested ? fanFit(requested, placement) : null;
  return { placementId, owner, rendered,
    state: rendered === 'glb' ? 'glb' : fallbackReason ? 'procedural-fallback' : 'procedural',
    assetId: asset?.assetId ?? asset?.id ?? null,
    version: asset?.version ?? null, sha256: asset?.sha256 ?? null,
    lod: asset ? (String(asset.assetId ?? asset.id).includes('__lod1') ? 1 : 0) : null,
    requestedAssetId: requested, requestedLod, fit, axis: placement?.axis ?? null,
    placementSizeMm: placement?.sizeMm ?? null, depthMm: placement?.depthMm ?? null,
    fallback: rendered === 'glb' ? null : classifyGlbFallback(fallbackReason) };
}
/* Once extremos PCM-017 contra CABLE_SPECS: sección/bend/holgura del
 * perfil deben coincidir con el motor; eje inserción +Z, salida -Z.
 * No se deduce pinout ni intercambiabilidad modular. */
export function validateConnectorProfile(assetId) {
  const profile = CONNECTOR_PROFILES[assetId];
  if (!profile) return { ok: false, reason: 'sin-perfil' };
  const spec = CABLE_SPECS[profile.spec];
  const ok = Boolean(spec) && profile.axis === '+Z' &&
    profile.sectionMm?.[0] === spec.sectionMm[0] &&
    profile.sectionMm?.[1] === spec.sectionMm[1] &&
    profile.minBendMm === spec.minBendMm &&
    profile.connectorClearanceMm === spec.connectorClearanceMm;
  return { ok, assetId, spec: profile.spec, profile,
    reason: ok ? null : 'spec-mismatch:' + profile.spec };
}
// Fuente única en adapter.js (rutas/terminalProfile); se reexporta
// para no duplicar el mapa spec -> perfil detallado.
export { CONNECTOR_ASSET_BY_SPEC };
/* Auditoría de orientación de conectores NS018: lista los registros
 * GLB de categoría cable sin eje/orientación suficiente en el
 * registro JS, sin inventar ejes. Los 11 perfiles PCM-017 LOD0
 * tienen eje +Z en CONNECTOR_PROFILES; el terminal heredado y las
 * variantes __lod1 no llevan eje directo en JS (su orientación solo
 * consta en los anchors del binario, que tryLoadGlbConnector valida
 * al cargar: plug +Z / exit -Z). PCM-022 contó 36 anchors heredados
 * dentro de los GLB; desde el registro JS solo son enumerables estos
 * registros, y la auditoría lo declara en vez de fabricar el resto.
 * Con `records` (metadata cargada: [{id|assetId, axis|orientation|
 * dir|connectors:[{kind,axis,...}]}]) audita esos conectores. */
export function auditConnectorOrientation(records = null) {
  const axisOf = r => r?.axis ?? r?.orientation ?? r?.dirMm ?? r?.dir ?? null;
  if (Array.isArray(records)) {
    const missing = [];
    for (const record of records) {
      const id = record?.assetId ?? record?.id ?? null;
      const connectors = Array.isArray(record?.connectors) ? record.connectors : [record];
      for (const conn of connectors) {
        if (!axisOf(conn) && !axisOf(record))
          missing.push({ assetId: id, connector: conn?.kind ?? conn?.name ?? null,
            reason: 'sin eje/orientación en metadata' });
      }
    }
    return { source: 'metadata', total: records.length, missing,
      missingCount: missing.length };
  }
  const cables = Object.values(GLB_ASSETS).filter(a => a.category === 'cable');
  const missing = cables
    .filter(a => !CONNECTOR_PROFILES[a.id])
    .map(a => ({ assetId: a.id, version: a.version, category: a.category,
      reason: a.id.endsWith('__lod1')
        ? 'variante LOD1 sin eje directo en registro JS (perfil LOD0 con eje +Z)'
        : 'terminal heredado sin perfil ni eje en registro JS' }));
  return { source: 'registry', total: cables.length,
    withAxis: cables.length - missing.length, missing,
    missingCount: missing.length,
    note: 'PCM-022: 36 anchors heredados dentro de los GLB; enumerables ' +
      'desde el registro JS solo estos registros sin eje directo. ' +
      'No se inventan ejes: al cargar, tryLoadGlbConnector exige ' +
      'anchors plug +Z / exit -Z en el binario.' };
}
export function chassisProfile(id) { return CHASSIS_PROFILES[id] ?? null; }
// Compatibilidad dimensional sin deformaciones: solo compara límites
// declarados del perfil; nunca escala caja ni componente para encajar.
export function checkChassisFit(profile, { gpuMm = null, coolerMm = null,
  boardForm = null, psuType = null, psuLengthMm = null, radiatorMm = null } = {}) {
  if (!profile) return { ok: false, issues: ['perfil desconocido'] };
  const issues = [];
  if (gpuMm != null && gpuMm > profile.limits.gpu)
    issues.push('GPU ' + gpuMm + ' mm supera límite ' + profile.limits.gpu + ' mm');
  if (coolerMm != null && coolerMm > profile.limits.cooler)
    issues.push('disipador ' + coolerMm + ' mm supera límite ' + profile.limits.cooler + ' mm');
  const forms = { ATX: ['ATX','mATX','Mini-ITX'], mATX: ['mATX','Mini-ITX'], 'Mini-ITX': ['Mini-ITX'] };
  if (boardForm && !(forms[profile.form] ?? []).includes(boardForm))
    issues.push('placa ' + boardForm + ' no admitida en chasis ' + profile.form);
  // SFX-L comparte cara SFX; en la jaula SFX frontal (Nano) su fondo
  // lo limita la longitud de la jaula, no el nombre del formato.
  if (psuType && psuType !== profile.psuType &&
      !(profile.psuType === 'SFX' && psuType === 'SFX-L'))
    issues.push('fuente ' + psuType + ' distinta de ' + profile.psuType);
  if (psuLengthMm != null && profile.psuType === 'SFX' && psuLengthMm > profile.psu[4])
    issues.push('fuente ' + psuLengthMm + ' mm supera jaula SFX de ' + profile.psu[4] + ' mm');
  if (radiatorMm != null && !profile.banks.some(bank => bank.radiator === radiatorMm))
    issues.push('radiador ' + radiatorMm + ' sin banco compatible en la caja ' +
      profile.id.charAt(0).toUpperCase() + profile.id.slice(1));
  return { ok: issues.length === 0, issues };
}
/* Montaje de referencia diagnóstico por chasis (NS007): misma base
 * ilustrativa en los seis, adaptada a lo que cada chasis admite —
 * placa de su formato, fuente de su tipo (Nano SFX de 100 mm, no
 * ATX de 150) y disipador bajo su límite (Nano 124 <= 128, no la
 * torre de 155 del resto). Antes el diagnóstico reutilizaba un
 * montaje incompatible en Nano/Core y el cableado lo disimulaba.
 * Devuelve piezas crudas {type,id,spec} para partToParams /
 * selectionToModel del adaptador; no es un producto real ni asigna
 * ningún comercial. El banco frontal sale del perfil: Vista/Nano
 * no tienen y no se inventa ninguno. */
export function referenceBuildFor(chassisId) {
  const profile = CHASSIS_PROFILES[chassisId];
  if (!profile) return null;
  const forms = { ATX: ['ATX', 'mATX', 'Mini-ITX'], mATX: ['mATX', 'Mini-ITX'],
    'Mini-ITX': ['Mini-ITX'] }[profile.form];
  const front = profile.banks.find(bank => bank.face === 'front');
  const frontFans = front ? Array.from({ length: front.n }, (_, i) => ({
    xMm: front.crossCenter ?? 0,
    yMm: front.runCenter + (i - (front.n - 1) / 2) * front.d,
    zMm: profile.size[2] / 2 - 40, radiusMm: front.d / 2 - 6 })) : [];
  const part = (type, spec) => ({ type, id: 'reference-' + chassisId + '-' + type,
    brand: 'PiezaClave', model: 'Referencia ' + chassisId, reference: '', spec });
  const coolerMm = Math.min(155, profile.limits.cooler - 4);
  const psuLengthMm = profile.psuType === 'SFX' ? profile.psu[4] : 150;
  return {
    chassisId, profile,
    summary: { boardForm: profile.form, psuType: profile.psuType, psuLengthMm,
      coolerMm, gpuMm: 249 },
    parts: {
      cpu: part('cpu', { socket: 'AM5', cores: 8, threads: 16 }),
      gpu: part('gpu', { length: 249, height: 125, thickness: 50, connector: '16-pin' }),
      board: part('board', { form: profile.form, socket: 'AM5', memory: 'DDR5',
        dimmSlots: 4, nvmeSlots: 2, sataPorts: 4 }),
      ram: part('ram', { moduleCount: 2, heightMm: 40, memory: 'DDR5' }),
      ssd: part('ssd', { storage: 'M.2 2280 NVMe', capacity: '1 TB' }),
      psu: part('psu', { form: profile.psuType, length: psuLengthMm, watts: 750,
        modular: 'totalmente modular', pcie8Count: 3 }),
      case: part('case', { forms, maxGpu: profile.limits.gpu,
        maxCooler: profile.limits.cooler,
        ...(profile.psuType === 'SFX' ? { maxPsu: profile.psu[4] } : {}),
        psuForms: [profile.psuType],
        radiatorMounts: Object.fromEntries(profile.banks
          .filter(bank => bank.radiator).map(bank => [bank.face, [bank.radiator]])),
        enclosureDims: { widthMm: profile.size[0], heightMm: profile.size[1],
          depthMm: profile.size[2],
          layout: { chassisId, trayXMm: profile.tray,
            boardBottomMm: profile.board[0], boardRearZMmm: profile.board[1],
            shroudTopMm: profile.shroud, frontFans } } }),
      cooler: part('cooler', { height: coolerMm }),
    },
  };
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


/* Diagnóstico por componente (NS008): identifica exactamente qué se
 * está viendo ante un defecto visual. No descarga nada: solo describe el
 * activo registrado/cargado y clasifica el motivo de fallback. PCM-017
 * podrá sustituir geometrías manteniendo assetId/version/LOD o subiendo
 * versión; el diagnóstico seguirá señalando el activo real renderizado. */
export function assetDiagnostic(asset) {
  if (!asset) return null;
  return {
    assetId: asset.id, version: asset.version, category: asset.category ?? null,
    lod: asset.id.includes('__lod1') ? 1 : 0,
    url: asset.url ?? null, sha256: asset.sha256 ?? null,
    sourceCommit: asset.sourceCommit ?? null,
    bytes: asset.bytes ?? null, triangles: asset.triangles ?? null,
  };
}
export function classifyGlbFallback(reason) {
  const text = String(reason ?? '');
  if (!text) return null;
  if (/404|no encontrado|not found|respuesta GLB inválida/i.test(text))
    return { code: 'asset-not-published', label: 'GLB registrado pero aún no publicado/transferido', detail: text };
  if (/sha|hash|integridad|bytes|presupuesto/i.test(text))
    return { code: 'asset-integrity', label: 'GLB rechazado por integridad/tamaño', detail: text };
  if (/incompatible|desalinead|fuera de|incorrect|sin activo|sin anclajes|incomplet/i.test(text))
    return { code: 'adapter-incompatible', label: 'GLB incompatible con parámetros/anclajes', detail: text };
  if (/derechos|rights-blocked/i.test(text))
    return { code: 'rights-blocked', label: 'GLB bloqueado por derechos/licencia', detail: text };
  if (/abort/i.test(text))
    return { code: 'load-cancelled', label: 'Carga GLB cancelada por sustitución', detail: text };
  return { code: 'load-error', label: 'Error cargando/validando GLB', detail: text };
}
export function componentDiagnostic({ type, partId = null, label = null,
  rendered = 'procedural', assets = [], requestedAssets = [], requestedLod = 0,
  pending = false, fallbackReason = null, fidelity = null } = {}) {
  const fallback = classifyGlbFallback(fallbackReason);
  const state = rendered === 'glb' ? 'glb'
    : pending ? 'procedural-pending-glb'
    : fallback ? 'procedural-fallback'
    : requestedAssets.length ? 'procedural'
    : 'procedural-no-glb-registered';
  return {
    type, partId, label, rendered, state, fidelity,
    requestedLod, lod: assets[0]?.lod ?? null,
    assetId: assets[0]?.assetId ?? requestedAssets[0]?.assetId ?? null,
    version: assets[0]?.version ?? requestedAssets[0]?.version ?? null,
    assets, requestedAssets,
    fallback: rendered === 'glb' ? null : fallback,
    fallbackReason: rendered === 'glb' ? null : (fallbackReason ?? null),
  };
}
export function requestedGlbAssets(partId, lod = 0, registry = GLB_REGISTRY) {
  const entry = glbEntryFor(partId, registry);
  return entry ? entryAssets(entry, lod).map(assetDiagnostic) : [];
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

/* Caché acotada de GLB parseados (LRU por bytes): reutilizar entre
 * instancias sin retener la biblioteca. Los bytes crudos se liberan tras
 * parsear; las geometrías comparten los arrays parseados y se liberan
 * con disposeObject al sustituir la pieza. */
const CACHE_MAX_BYTES = 14_000_000; // NS019 ciclo8: un montaje LOD0+LOD1 cabe; con 6 MB la segunda carga re-descargaba todo (thrashing LRU)
const parsedCache = new Map();
const inFlight = new Map();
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

// Contexto de derechos por defecto: preview experimental en ES. Un
// despliegue comercial debe pedir mode:'commercial' explícitamente y
// entonces ningún GLB propio (restringido) cargará.
export const DEFAULT_RIGHTS_CONTEXT = Object.freeze({ mode: 'experimental', territory: 'ES' });
export function assertEntryUsable(entry, rightsContext = DEFAULT_RIGHTS_CONTEXT) {
  check(entry?.rights, 'Derechos: activo sin entrada en el registro (procedencia desconocida)');
  // NS030/ABS-023 glb:150 · Fail-closed ante contradicción: un
  // redistribution=false explícito en la entrada bloquea la carga
  // web aunque rights autorice uso experimental (servir el GLB es
  // redistribuirlo); commercialUse=false bloquea el modo comercial.
  // Los 190 GLB propios declaran true/true acotado a integración
  // experimental (GLB_LICENSE) y su rights sigue bloqueando el uso
  // comercial: ninguna restricción se desactiva con esto.
  const mode = rightsContext?.mode ?? DEFAULT_RIGHTS_CONTEXT.mode;
  if (entry.redistribution === false
      || (mode === 'commercial' && entry.commercialUse === false)) {
    const error = new Error('Derechos: activo bloqueado en modo ' + mode
      + ' (' + (entry.id ?? 'sin registrar')
      + '): la entrada declara redistribution/commercialUse=false');
    error.code = 'rights-blocked';
    throw error;
  }
  return assertAssetUsable(entry.rights, { ...DEFAULT_RIGHTS_CONTEXT, ...rightsContext,
    asset: entry });
}
// Manifiesto de despliegue: verifica TODOS los activos registrados
// antes de publicar; en modo comercial hoy bloquea los 190 propios.
export function registeredDeploymentGate(rightsContext = DEFAULT_RIGHTS_CONTEXT) {
  return deploymentGate(Object.values(GLB_ASSETS),
    { ...DEFAULT_RIGHTS_CONTEXT, ...rightsContext });
}

async function readEntry(entry, fetchImpl, signal, rightsContext = DEFAULT_RIGHTS_CONTEXT) {
  // Puerta de derechos ANTES de caché y red: un activo restringido,
  // pendiente, caducado o sin procedencia nunca se descarga ni se
  // sirve desde caché en un modo no autorizado.
  assertEntryUsable(entry, rightsContext);
  check(/^.\/models\/[a-z0-9][a-z0-9_.-]*\.glb$/.test(entry.url) && /^[a-f0-9]{64}$/.test(entry.sha256) &&
    entry.license && entry.sourceCommit &&
    /^[a-f0-9]{40}$/.test(entry.sourceCommit), 'Registro local sin autorización completa');
  const hit = parsedCache.get(entry.sha256);
  if (hit) { parsedCache.delete(entry.sha256); parsedCache.set(entry.sha256, hit); return hit.parsed; }
  // Sustituciones rápidas/repetidas del mismo activo comparten una sola
  // descarga y un solo parseo. La cancelación es por suscriptor: solo se
  // aborta la red cuando ya nadie espera ese GLB.
  let flight = inFlight.get(entry.sha256);
  if (!flight) {
    const controller = new AbortController();
    const promise = (async () => {
      const bytes = await boundedBody(await fetchImpl(new URL(entry.url, import.meta.url), {
        signal: controller.signal, redirect: 'error', credentials: 'omit', mode: 'same-origin',
      }));
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
      check(Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') === entry.sha256, 'SHA-256 incorrecto');
      await yieldToMain();
      const parsed = parseGlb(bytes);
      parsedCache.set(entry.sha256, { parsed, bytes: bytes.byteLength });
      parsedCacheBytes += bytes.byteLength;
      while (parsedCacheBytes > CACHE_MAX_BYTES && parsedCache.size > 1) {
        const [key, old] = parsedCache.entries().next().value;
        parsedCache.delete(key); parsedCacheBytes -= old.bytes;
      }
      return parsed;
    })();
    flight = { promise, controller, refs: 0 };
    inFlight.set(entry.sha256, flight);
    promise.finally(() => { if (inFlight.get(entry.sha256) === flight) inFlight.delete(entry.sha256); })
      .catch(() => {});
  }
  flight.refs++;
  const onAbort = () => { if (--flight.refs === 0) flight.controller.abort(); };
  if (signal?.aborted) onAbort();
  else signal?.addEventListener('abort', onAbort, { once: true });
  try {
    const parsed = await flight.promise;
    if (signal?.aborted) throw new Error('abortado');
    return parsed;
  } finally {
    signal?.removeEventListener('abort', onAbort);
    if (!signal?.aborted) flight.refs--;
  }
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
      const matName = String(m?.name ?? '').toLowerCase();
      // NS019: difusor = nombre LED/difusor o emisivo GLB material;
      // antes la RAM (mat_diffuser emisivo) quedaba cian con RGB off.
      const emissiveMax = Math.max(...(m?.emissive ?? [0, 0, 0]));
      const rgbMaterial = /(^|_)(cyan|amber|led|rgb|argb|diffuser|lightbar|glow|neon|emissive|strip|screen)(_|$)/.test(matName) // ciclo28: mat_strip cian bajo RGB
        || emissiveMax > .04;
      const base = new THREE.Color(...color.slice(0, 3));
      let metalness = Math.min(m?.metallic ?? .25, .72);
      let roughness = Math.max(m?.roughness ?? .55, .38);
      if (expectedCategory === 'case' && Math.max(...color.slice(0, 3)) < .09) {
        // Chapa negra GLB legible: trasera no es losa (auditoría NS018).
        base.lerp(new THREE.Color(0x59636d),
          ['case_tray', 'case_rear', 'case_routing'].includes(mesh.name) ? .54 : .42); // ciclo89: bandeja/trasera negras Max legibles, no losa
        roughness = Math.max(roughness, .58);
      }
      if (/(accent|trim|stripe)/.test(matName) && !rgbMaterial) {
        // NS019 ciclo30: acento físico GLB desaturado (la tira cian
        // de GPU/fuente Nano leía como RGB encendido con RGB off).
        const lum = .2126 * base.r + .7152 * base.g + .0722 * base.b;
        base.lerp(new THREE.Color(lum, lum, lum), .62).multiplyScalar(.82);
      }
      if (/(mesh|grille|perforat)/.test(matName) && !m?.blend) {
        // NS019m: malla GLB oscura, no aclarada: barras claras
        // semitransparentes sobre ventiladores oscuros = frontal
        // lechoso (Core/Line). Oscura se lee como rejilla real.
        base.lerp(new THREE.Color(0x232b33), .55); roughness = Math.max(roughness, .66);
      }
      if (matName.includes('copper') || matName.includes('gold')) {
        // NS019 ciclo51: cobre/oro GLB saturados leían como franjas
        // naranjas en el lateral de la GPU blanca; metal cálido mate.
        // NS032 night3: heatpipes niquelados (como en GPU/torre reales);
        // el cobre desnudo leia como dos franjas naranjas en el lateral
        // de Gaming/Premium. Hue calido residual, sin naranja.
        base.lerp(new THREE.Color(0x4a423a), .68).multiplyScalar(.85);
        metalness = .9; roughness = .42;
      } else if (matName.includes('oak')) {
        // NS019 ciclo17: roble Line saturado/naranja y alias en
        // lamas frontales; madera mate desaturada.
        base.lerp(new THREE.Color(0x5f4632), .68); // ciclo144 roble Line menos naranja/moire
        metalness = .02; roughness = .92;
      } else if (matName.includes('pcb')) { base.setHex(0x0b0e11); metalness = .05; roughness = .62; } // NS023 solder mask semibrillo
      else if (/(silver|aluminium|aluminum|nickel|titanium|edge)/.test(matName)) {
        // NS019 ciclo112: niquel/titanio GLB (metal .8-.92, rough
        // .22-.31) quemaban como losa blanca bajo la luz interior
        // reforzada Nano; metal satinado mate, no espejo.
        metalness = .9; roughness = .35; base.multiplyScalar(.75); // NS023 metal desnudo satinado, no plástico gris
        if (expectedCategory === 'psu') base.multiplyScalar(.5); // ciclo121: cara SFX Nano sin losa blanca bajo luz cercana
      } else if (Math.max(...color.slice(0, 3)) > .62) {
        // NS019 ciclo10: chapa blanca de caja (Vista/Core) a 0,47 y
        // resto de blancos (GPU) a 0,68: a 0,58/0,74 la captura
        // Vista seguía lavada (trasera losa pálida, carcasa GPU
        // quemada) con la luz de estudio + entorno.
        base.multiplyScalar(expectedCategory === 'case' ? .34 : .5); // NS023 blanco pintado, no losa gris (gate captura GPU)
        roughness = Math.max(roughness, .58);
        metalness = Math.min(metalness, .1);
      }
      // NS009: difusor LED conserva color PBR/alpha originales con
      // emisión cero en reposo (Prism no se neutraliza a gris oscuro);
      // viewer reaplica RGB off restaurando ese material original.
      if (mesh.name === 'case_top' && expectedCategory === 'case') {
        // NS019 ciclo32: el techo recibe key+hemisferio de frente y
        // quemaba blanco aunque el resto de chapa ya iba a 0,40.
        // Rebalance solo del panel superior, sin oscurecer laterales.
        base.multiplyScalar(.8); roughness = Math.max(roughness, .92);
        metalness = Math.min(metalness, .06);
      }
      if (mesh.name === 'case_psu_shroud' && expectedCategory === 'case' &&
          Math.max(...color.slice(0, 3)) > .62) {
        // NS019 ciclo61: la tapa horizontal del cubrefuente blanco
        // (Core) recibía la key de frente y seguía lavada aunque la
        // chapa vertical ya estaba rebalanceada. Solo esa tapa.
        base.multiplyScalar(.6); roughness = Math.max(roughness, .94); // ciclo90: tapa cubrefuente blanco Core aún lavada en ax
        metalness = Math.min(metalness, .05);
      }
      if (expectedCategory === 'case' &&
          Math.max(...color.slice(0, 3)) > .62 &&
          ['case_frame', 'case_front', 'case_right', 'case_floor',
          'case_mount_front', 'case_filter_front'].includes(mesh.name)) { // ciclo88: montaje/filtro frontal blancos Core en el rebalanceo
        // NS019 ciclo65: marco/frontal/lateral/suelo blancos Core
        // seguían lavados frente al interior (captura ao2); son las
        // caras que reciben key+relleno de frente. Rebalance solo
        // de esas mallas claras, sin oscurecer bandeja ni trasera.
        // ciclo82: frontal/derecha reciben key+relleno casi de
        // frente y seguían lavados en Core (captura av2) frente a
        // marco/suelo: factor extra solo en esas dos caras.
        base.multiplyScalar(['case_front', 'case_right', 'case_mount_front',
          'case_filter_front'].includes(mesh.name) ? .34 : .78); // ciclo113: franja frontal Core aun clara en be, factor extra
        roughness = Math.max(roughness, .92);
        metalness = Math.min(metalness, .06);
      }
      // Ciclo75: el trim mat_titanium de frontal/derecha/cubrefuente
      // Core (color max .56) no entraba en el rebalanceo blanco y
      // quedaba metal .72/rough .38/env .42: era el especular que
      // lavaba el frontal derecho, no la chapa blanca ya atenuada.
      const titaniumTrim = expectedCategory === 'case' &&
        matName === 'mat_titanium' &&
        ['case_front', 'case_right', 'case_psu_shroud', 'case_mount_front',
        'case_fasteners', 'case_io'].includes(mesh.name); // ciclo88: trim titanio también en montaje frontal/tornillería/E-S (franja clara Core ax)
      if (titaniumTrim) {
        roughness = Math.max(roughness, .86); // ciclo84: trim titanio mate, sin especular blanco
        metalness = Math.min(metalness, .18);
        // ciclo132: el trim solo se mateaba, no se oscurecia: su
        // color (max .56) seguia siendo la franja clara difusa del
        // frontal Core bajo key+interior. Solo si es claro, para no
        // apagar trims oscuros de Max/Air.
        if (Math.max(...color.slice(0, 3)) > .3) base.multiplyScalar(.55);
      }
      // NS032 night3: tapa del cubrefuente un punto mas profunda que
      // la chapa (en las 3 plantillas leia como losa plana clara que
      // domina el tercio inferior; el detalle GLB de ranuras necesita
      // contraste para leerse). Solo esa malla, sin tocar envolvente.
      if (mesh.name === 'case_psu_shroud' && expectedCategory === 'case') {
        base.multiplyScalar(.8); roughness = Math.max(roughness, .9);
        metalness = Math.min(metalness, .08);
      }
      // NS032 night3: aletas anodizadas de torre con canto metalico
      // (antes mate uniforme: el lateral del disipador era una losa
      // plana en Compacto/Gaming). Marco housing mas profundo para
      // separar carcasa de aleta.
      if (expectedCategory === 'cooler' && matName === 'mat_anodized') {
        metalness = .78; roughness = .38;
      }
      if (expectedCategory === 'cooler' && matName === 'mat_housing')
        base.multiplyScalar(.72);
      const envMapIntensity = titaniumTrim ? .06 // ciclo132: trim sin velo de entorno
        : /(copper|gold)/.test(matName) ? .8 // NS023
        : /(silver|aluminium|aluminum|nickel|titanium|edge)/.test(matName) ? .9 // NS023 metal con entorno que reflejar
        : expectedCategory === 'case' &&
        Math.max(...color.slice(0, 3)) > .62
        ? (['case_top', 'case_psu_shroud', 'case_frame', 'case_front',
            'case_right', 'case_floor'].includes(mesh.name) ? .06 : .14) : .52; // NS028 reflejo de estudio en piezas, sin tocar chapa clara
      const object = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
        color: base, metalness, roughness, envMapIntensity,
        transparent: !!m?.blend, opacity: m?.blend ? color[3] : 1, side: m?.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
        emissive: new THREE.Color(0x000000),
      }));
      if (rgbMaterial) {
        object.material.userData.rgb = true;
        object.material.userData.glbBaseColor = color.slice(0, 3);
        object.material.userData.glbBaseOpacity = m?.blend ? color[3] : 1;
        object.material.userData.materialName = matName;
      }
      // NS019c15: sombra antes de los casos transparentes; después
      // pisaba el castShadow=false de malla/blend y la malla GLB
      // proyectaba sombra sólida (cristal/case_left ya corregían).
      object.castShadow = true; object.receiveShadow = true;
      if (/(mesh|grille|perforat)/.test(matName) && mesh.name !== 'case_glass') {
        // NS019c15 moiré Vista: malla GLB menos opaca y con menos
        // contraste (antes .52 brillante: suelo/lateral vibraban).
        object.material.transparent = true;
        object.material.opacity = Math.min(object.material.opacity, .24); // NS028 rejilla presente, ventilador legible tras ella
        object.material.color.lerp(new THREE.Color(0x232b33), .45);
        // NS028: mate (antes metal .35/env .35: cada lama destellaba
        // y la rejilla vibraba en moire a distancia).
        object.material.roughness = .74; object.material.metalness = .18;
        object.material.envMapIntensity = .2;
        object.material.depthWrite = false; object.renderOrder = 5;
        object.castShadow = false; object.receiveShadow = false;
      }
      if (/^case_(mount|filter)_(floor|side|top|front|rear)$/.test(mesh.name)) {
        // NS019 ciclo16 aliasing suelo Vista: las lamas de
        // case_mount_floor son titanio metálico brillante
        // (metal .81/rough .29), no malla transparente: cada lama
        // devolvía un destello especular y a distancia vibraba.
        // Mate neutro, sin sombra recibida en el suelo.
        // NS019 ciclo19: pese al velo las lamas de suelo/frontal
        // Vista seguían rayadas (captura ns019v): el gris 6a757e
        // contra huecos negros es contraste alto a frecuencia alta.
        // Convergen al tono del filtro (252d35, rough .97, metal
        // .02, env .05) y ninguna recibe sombra: la lama se lee
        // como filtro mate, no como rejilla metálica vibrante.
        object.material.color.lerp(new THREE.Color(0x1a2129), .97); // ciclo31: lama más oscura bajo velo
        object.material.roughness = .97; object.material.metalness = .02;
        object.material.envMapIntensity = .04;
        // NS019 ciclo28: lamas translúcidas sobre el velo mate: el
        // contraste lama/hueco baja sin borrar la geometría GLB.
        object.material.transparent = true;
        // NS032 night3: el filtro antipolvo frontal/superior es tela
        // oscura semiopaca tras la perforacion (antes velo .07: los
        // huecos dejaban ver interior claro y el frontal vibraba en
        // moire blanco/negro en las 3 plantillas). A .55 el patron se
        // apaga y el ventilador se intuye, como en una caja real.
        object.material.opacity = /^case_filter_(front|top)$/.test(mesh.name)
          ? .55
          : Math.min(object.material.opacity,
            mesh.name === 'case_mount_top' ? .06 : .07); // ciclo87: lamas mount a .07 (Nano seguía rayado en ax: mount interior + suelo); lamas superiores a .06 ciclo76
        object.material.depthWrite = false; object.renderOrder = 3;
        object.castShadow = false;
        object.receiveShadow = false;
        if (mesh.name === 'case_mount_floor') object.receiveShadow = false;
      }
      if (m?.blend && mesh.name !== 'case_glass') {
        // Transparencia (Prism) antes que el cristal (renderOrder 10),
        // sin escribir profundidad: orden estable tras el cristal.
        object.material.depthWrite = false;
        object.renderOrder = 6;
        object.castShadow = false;
      }
      if (expectedCategory === 'psu' && mesh.name === 'psu_shell' &&
          /(nickel|abs)/.test(matName)) {
        // ciclo119: placa frontal SFX (niquel/abs) tapaba el rotor
        // como losa blanca en Nano; rejilla translucida sobre el fan.
        object.material.transparent = true;
        object.material.opacity = Math.min(object.material.opacity, .22);
        object.material.depthWrite = false; object.renderOrder = 5;
        object.castShadow = false;
      }
      if (mesh.name === 'case_glass' || matName === 'mat_glass') {
        if (mesh.name === 'case_glass') object.name = 'glass';
        // Presentación del visor: el cristal GLB (alpha 0,17 a doble cara)
        // velaba el interior; mismo criterio que el cristal procedural.
        // NS019 ciclo 4: también el frontal panorámico Vista (mat_glass
        // en case_front), antes opaco al 17 % sobre el interior.
        object.material.transparent = true;
        // NS028 cristal templado: opacidad .07 + filo de entorno
        // fuerte y rugosidad .04 = panel presente con reflejo de
        // estudio, interior aun legible (antes .05/1.4: invisible).
        object.material.opacity = Math.min(object.material.opacity, .07);
        object.material.color.lerp(new THREE.Color(0xc8d8e2), .5);
        object.material.roughness = .04; object.material.metalness = 0;
        object.material.envMapIntensity = 1.9;
        // Una sola cara: sin doble velo ni doble coste de relleno.
        object.material.side = THREE.FrontSide;
        object.material.depthWrite = false;
        object.castShadow = false; object.receiveShadow = false;
        object.renderOrder = 10;
      }
      if (mesh.name === 'case_left') {
        // NS019 ciclo 4: Nano no trae case_glass, trae case_left (panel
        // lateral de lamas). Sin esto el interruptor de cristal no lo
        // retiraba y la malla tapaba todo el interior en la vista por
        // defecto. Es el panel lateral retirable: mismo nombre 'glass'
        // que gobierna syncPanel, semitransparente cuando está puesto
        // para que el interior se siga leyendo a través de las lamas.
        object.name = 'glass';
        object.userData.accessoryLabel = 'Panel lateral de malla';
        // NS019m: lamas oscuras y velo menor (.42 lechoso tapaba el
        // interior en la captura Nano con panel puesto).
        // ciclo83: panel Nano mate y translúcido de verdad (.14):
        // a .3 gris claro todo el interior leía radiografía rayada.
        object.material.color.lerp(new THREE.Color(0x141a20), .88);
        object.material.roughness = .95; object.material.metalness = .02;
        object.material.envMapIntensity = .05;
        object.material.transparent = true;
        object.material.opacity = Math.min(object.material.opacity, .09); // ciclo87: panel Nano casi velo, interior sin radiografía
        object.material.depthWrite = false;
        object.castShadow = false;
        object.renderOrder = 5;
      }
      if (mesh.name === 'case_psu_shroud') object.name = 'psu-shroud';
      // NS019: nombres GLB de caja = grupos retirables reales.
      // Trasera/bandeja/canal se ocultan con el panel trasero para
      // ver la gestión de cables; frontal/filtros con paneles.
      const caseGroup = {
        case_rear: ['rear-panel', 'Panel trasero', 'rear-panel'],
        case_tray: ['rear-panel', 'Bandeja de la placa', 'rear-panel'],
        case_routing: ['rear-panel', 'Canal de cables trasero', 'rear-panel'],
        case_grommets: ['anchor', 'Anclaje pasacables', 'grommet'],
        case_front: ['bracket', 'Panel frontal', 'front-panel'],
        case_filter_front: ['filter', 'Filtro frontal', 'front-filter'],
        case_filter_top: ['filter', 'Filtro superior', 'top-mesh'],
      }[mesh.name];
      if (caseGroup) {
        object.userData.accessory = caseGroup[0];
        object.userData.accessoryLabel = caseGroup[1];
        object.userData.panelRole = caseGroup[2];
        if (!object.name) object.name = caseGroup[2];
      }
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
      // Solo fan_rotor_NN gira; estator/pantalla quedan fijos. Signo
      // PCM-017 physical.profile.spin (Axis -1, Reverse +1).
      const spin = meta.physical?.profile?.spin;
      rotor.userData.spinSign = spin === 1 ? 1 : -1;
      rotor.userData.fanType = spin === 1 ? 'reverse' : 'standard';
      rotor.userData.rotorNode = name;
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
/* Etiqueta un ventilador GLB por emplazamiento: un único visible por
 * placement, diagnóstico individual con activo real renderizado. */
function tagGlbFan(copy, placement, item, requested = 'pro_axis', fallbackReason = null) {
  copy.name = 'fan:' + placement.id;
  copy.userData.fanDiagnostic = fanDiagnostic({
    placementId: placement.id, owner: placement.owner, rendered: 'glb',
    asset: assetDiagnostic(item.entry), requested,
    requestedLod: item.entry.id.includes('__lod1') ? 1 : 0,
    fallbackReason, placement });
  copy.userData.fanBoundsMm = { minMm: placement.minMm, maxMm: placement.maxMm };
  return copy;
}
function pickFan(assets, placement, load, used) {
  // assets: [preferido PCM-017, fallback publicado] o [fan_120].
  // Se elige el primero que quepa sin deformar; si el preferido no
  // cabe en la envolvente (Axis 120 en trasero 116,48) queda el que
  // quepa y el diagnóstico declara el motivo.
  const [preferred, fallback] = assets;
  const fit = preferred ? fanFit(preferred.entry.id.replace('__lod1', ''), placement) : null;
  const chosen = preferred && (!fallback || fit?.ok) ? preferred : (fallback ?? preferred);
  const key = chosen.entry.id;
  const copy = used.has(key) ? load.clone(chosen) : chosen.local;
  used.add(key);
  const reason = chosen !== preferred
    ? (fit && !fit.ok ? 'adapter-incompatible ' + fit.reason : 'asset-not-published') : null;
  return tagGlbFan(copy, placement, chosen,
    preferred?.entry.id.replace('__lod1', '') ?? null, reason);
}
/* NS030 diag11: perfil marrón/crema ilustrativo propio. El GLB oficial
 * Noctua sigue en laboratorio privado (distribución pública/monetizada
 * sin confirmar, ticket 362719), así que caja/AIO GLB dibujan el
 * ventilador procedural propio en el mismo placement (centro, eje,
 * marco y fondo de fanPlacements) en vez del GLB grafito. Rotor
 * 'rotor' animado por viewer igual que el procedural. */
const brownCreamFan = (group, placement, rot) => placePlacement(group, placement,
  new THREE.MeshStandardMaterial({ color: 0xe6d7b8 }),
  new THREE.MeshStandardMaterial({ color: 0x6b4a2f }), 'alta',
  { bladeColor: 0x8a6a4a, palette: 'brown-cream', rot });
const isBrownCream = model => model?.fanStyle === 'ventiladores-noctua';
const ADAPTERS = {
  cpu([cpu], params, layout) {
    // PCM-016: asiento ilustrativo sobre el socket, sin deformar.
    place(cpu.local, [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
      [layout.cpu.xMm - cpu.mm[2] / 2, layout.cpu.yMm, layout.cpu.zMm]);
    return { anchorMm: [layout.cpu.xMm - cpu.mm[2], layout.cpu.yMm + 30, layout.cpu.zMm] };
  },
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
    // Puertos reales del GLB renderizado: ancla de cada toma y
    // envolvente de la malla gpu_power_connector ya colocada. El
    // cableado se recalcula con estos datos (viewer.rebuildCables),
    // no con la posición genérica procedural. LOD0/LOD1 comparten
    // anclas; la envolvente se mide en el activo cargado.
    const socketNode = gpu.local.getObjectByName('gpu_power_connector');
    const socketBox = socketNode
      ? new THREE.Box3().setFromObject(socketNode, true) : null;
    const ordered = connectorsOf(gpu.meta, '16-pin')
      .concat(connectorsOf(gpu.meta, '8-pin'))
      .sort((a, b) => a.position_m[0] - b.position_m[0]);
    const renderedPorts = ordered.map(c => {
      const anchor = anchorWorld(gpu.local, c.position_m);
      const size = socketBox.getSize(new THREE.Vector3()).multiplyScalar(1000);
      return { kind: c.type, centerMm: anchor,
        socketTopMm: socketBox.max.y * 1000,
        footprintMm: [size.x, size.z / ordered.length],
        source: 'glb:' + gpu.entry.id };
    });
    // NS019 ciclo22: detalle separable sobre el backplate GLB (antes
    // losa blanca lisa en Max/Vista): ventana de escape hundida con
    // aletas, costuras longitudinales y tornillería, sin tocar
    // anclas ni tapar los conectores (quedan en el tercio frontal).
    const group = new THREE.Group(); group.add(gpu.local);
    if (typeof document !== 'undefined') {
      const cx = layout.boardFaceXMm - height / 2, topY = layout.gpuSlotYMm;
      const rearZ = layout.rearZMmm + 18, cz = rearZ + len / 2;
      // ciclo70: detalle backplate mate sin hotspot (Core: franja
      // especular blanca sobre la GPU negra).
      const dark = new THREE.MeshStandardMaterial({ color: 0x171d24,
        roughness: .9, metalness: .12, envMapIntensity: .12 });
      const fin = new THREE.MeshStandardMaterial({ color: 0x46525e,
        roughness: .78, metalness: .3, envMapIntensity: .16 });
      const addDetail = (size, pos, mat) => {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(size[0] / 1000, size[1] / 1000, size[2] / 1000), mat);
        mesh.position.set(pos[0] / 1000, pos[1] / 1000, pos[2] / 1000);
        mesh.name = 'gpu-backplate-detail';
        mesh.castShadow = false; mesh.receiveShadow = true;
        group.add(mesh); return mesh;
      };
      // Ventana trasera-media con aletas transversales.
      addDetail([height * .58, 2.2, len * .34],
        [cx + height * .06, topY + 1.1, rearZ + len * .3], dark);
      for (let i = 0; i < 9; i++)
        addDetail([height * .52, 3, 2.2],
          [cx + height * .06, topY + 1.6, rearZ + len * (.16 + i * .035)], fin);
      // Costuras que parten la losa en paneles legibles.
      for (const dx of [-height * .3, height * .36])
        addDetail([2.4, 2.6, len * .86], [cx + dx, topY + 1.3, cz], dark);
      addDetail([height * .82, 2.6, 2.4],
        [cx, topY + 1.3, rearZ + len * .52], dark);
      // Tornillería de backplate en esquinas libres.
      for (const dz of [.06, .5, .94]) for (const dx of [-height * .4, height * .4]) {
        const screw = new THREE.Mesh(
          new THREE.CylinderGeometry(.0032, .0032, .003, 12), fin);
        screw.position.set((cx + dx) / 1000, (topY + 1.8) / 1000,
          (rearZ + len * dz) / 1000);
        screw.name = 'gpu-backplate-detail';
        group.add(screw);
      }
      // NS019 ciclo81: cara lateral de la GPU GLB (hacia el cristal)
      // era losa lisa blanca/negra en Max/Core: banda longitudinal
      // hundida + ranuras de escape separables sobre esa cara, sin
      // tocar conectores (tercio frontal libre) ni anclas.
      const sideX = cx - height / 2;
      // ciclo103: ticks verticales regulares leian ventanillas; aletas
      // longitudinales paralelas al flujo, banda baja en tercio trasero.
      const band = addDetail([2, Math.max(8, thick * .22), len * .55],
        [sideX, topY - thick * .62, rearZ + len * .38], dark);
      band.name = 'gpu-side-detail';
      for (let i = 0; i < 3; i++) {
        const finLine = addDetail([2.4, 1.8, len * .5],
          [sideX - .2, topY - thick * (.52 + i * .1), rearZ + len * .38], fin);
        finLine.name = 'gpu-side-detail';
      }
      const seam = addDetail([2.2, 2.2, len * .8],
        [sideX - .1, topY - thick + 4, cz], fin);
      seam.name = 'gpu-side-detail';
      // NS019 ciclo64: soporte antisag también con GPU GLB larga.
      // El procedural ya lo traía, pero al sustituirlo por el GLB
      // desaparecía y la gráfica de Vista/Max leía flotante sobre
      // el suelo/cubrefuente. Poste separable apoyado en la tapa
      // del cubrefuente o en el suelo de la cámara (Vista, sobre
      // el velo de filtro) y zapata bajo el extremo frontal, sin
      // tocar conectores ni la ruta validada de los mazos.
      if (len >= 290) {
        const baseY = layout.hasShroud ? layout.shroudTopMm : 28;
        const underY = topY - thick;
        const sx = cx - height / 3;
        // ciclo99: en doble cámara el pie apoya en el borde del marco
        // del banco inferior (z del tercer ventilador), no en el rotor.
        const sz = layout.psuMount === 'rear-chamber' ? Math.min(rearZ + len - 30, layout.rearZMmm + 280) : rearZ + len - 30; // ciclo105: costura entre marcos del banco inferior, no sobre el rotor
        // ciclo68: poste fino grafito (r5,5 negro dominaba Vista
        // como columna); mismo apoyo/zapata, soporte en una cubeta de fusión.
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(.0032, .0032,
            Math.max(24, underY - baseY) / 1000, 14), fin);
        post.position.set(sx / 1000, ((underY + baseY) / 2) / 1000, sz / 1000);
        post.name = 'gpu-support'; post.castShadow = true;
        post.receiveShadow = true; group.add(post);
        // ciclo85: antisag telescópico legible (collar de ajuste y
        // base ancha); poste fino solo leía alambre en Vista.
        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(.0046, .0046, .02, 14), fin);
        collar.position.set(sx / 1000,
          (baseY + (underY - baseY) * .55) / 1000, sz / 1000);
        collar.name = 'gpu-support'; collar.castShadow = true;
        collar.receiveShadow = true; group.add(collar);
        const foot = addDetail([44, 6, 10], [sx, baseY + 3, sz], fin); // ciclo105: zapata estrecha en z sobre la costura, no tapa aspas
        foot.name = 'gpu-support'; foot.castShadow = true; // ciclo67: misma sombra = una cubeta
        const shoe = addDetail([34, 5, 24], [sx, underY - 2.5, sz], fin); // ciclo68
        shoe.name = 'gpu-support'; shoe.castShadow = true;
      }
    }
    return { group, anchorMm: [layout.boardFaceXMm - height / 2, layout.gpuSlotYMm + 28,
      layout.rearZMmm + 18 + len / 2], ports: renderedPorts };
  },
  ram([dimm], params, layout, model, load) {
    const height = params.dims.heightMm ?? 40;
    check(near(dimm.mm[1], height, 1.6) && near(dimm.mm[0], 133.35, 2.5), 'Módulo DIMM incompatible');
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
      // NS032 night5: barra difusora en el borde hacia el cristal de
      // cada módulo (antes canto oscuro indistinguible entre sticks).
      if (typeof document !== 'undefined') {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(.003, .118, .005),
          new THREE.MeshStandardMaterial({ color: 0xbfe6f2, emissive: 0x3d8fb0,
            emissiveIntensity: .5, roughness: .4, metalness: .05 }));
        bar.position.set((layout.boardFaceXMm - height - 1) / 1000,
          (layout.cpu.yMm - 6) / 1000, z / 1000);
        bar.name = 'ram-lightbar'; bar.castShadow = false;
        group.add(bar);
      }
    }
    return { group, anchorMm: [layout.boardFaceXMm - height, layout.cpu.yMm + 86, layout.ramSlotsZMmm + 26] };
  },
  cooler(assets, params, layout, model, load) {
    if (params.kind === 'aio') return adaptAio(assets, params, layout, model, load);
    const [tower] = assets;
    if (tower.mm[2] < 60 && near(tower.mm[2], params.dims.heightMm, 1.6)) {
      // Perfil bajo PCM-016: 88x88x44.5, ventilador horizontal sobre CPU.
      // NS019 ciclo107: la base anterior era especular (det -1) y
      // place() la rechazaba siempre: pf_low nunca asentaba GLB y
      // Nano leia procedural sin motivo visible. Base dextrogira:
      // X local->frontal, Y local->arriba, Z local (alto) -> cristal.
      place(tower.local, [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
        [layout.cpu.xMm - tower.mm[2] / 2 - 8, layout.cpu.yMm, layout.cpu.zMm]);
      return { anchorMm: [layout.cpu.xMm - tower.mm[2] - 8, layout.cpu.yMm + 60, layout.cpu.zMm] };
    }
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
    check(near(board.mm[0], params.dims.widthMm, 1.6) &&
      near(board.mm[1], params.dims.heightMm, 1.6), 'Placa incompatible');
    // Local: X ancho 244 (hacia el frontal), Y alto 305, Z fondo 36
    // (componentes +Z hacia el cristal). Cara de componentes en
    // boardFaceXMm y borde trasero en boardRearZMmm, como el procedural.
    place(board.local, [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
      [layout.boardFaceXMm - 10,
       layout.boardBottomMm + board.mm[1] / 2,
       layout.boardRearZMmm + board.mm[0] / 2]);
    const cpu = anchorWorld(board.local, (connectorsOf(board.meta, 'cpu')[0] ?? connectorsOf(board.meta, 'socket')[0]).position_m);
    check(near(cpu[1], layout.cpu.yMm, 20) && near(cpu[2], layout.cpu.zMm, 48),
      'Socket de la placa desalineado con el layout');
    return { anchorMm: [layout.boardFaceXMm - 10, layout.boardBottomMm + board.mm[1] + 8,
      layout.boardRearZMmm + 10] };
  },
  case(assets, params, layout, model, load) {
    const [box, fan, fanFallback] = assets;
    const { widthMm: W, heightMm: H, depthMm: D } = layout.shell;
    check(near(box.mm[0], W) && near(box.mm[1], H) && near(box.mm[2], D),
      'Envolvente de caja incompatible con el layout');
    // Local ya en ejes de escena: cristal −X, frontal +Z, origen suelo.
    place(box.local, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0, 0, 0]);
    const group = new THREE.Group(); group.add(box.local);
    // Ventiladores frontales GLB en los anclajes del activo, visibles tras
    // la malla frontal; el trasero conserva el procedural de la caja.
    const anchors = connectorsOf(box.meta, 'front-fan');
    // Vista (lateral/suelo) y Nano (superior) no tienen banco frontal:
    // no se inventan ventiladores frontales para esos chasis.
    check(fan, 'Ventilador de caja sin activo');
    // Posiciones validadas de fanPlacements (separación real del panel),
    // no pegadas al anclaje del activo: panel → filtro → soporte → fan.
    const placements = fanPlacements(model, layout);
    const fronts = placements.filter(p => p.id.startsWith('case-front'));
    // NS018 Air AIO frontal: el radiador ocupa el banco y fanPlacements
    // ya no emite case-front; contar solo fronts (0) contra anchors (3)
    // tumbaba toda la caja GLB a procedural. El banco está ocupado,
    // no ausente: fronts + aio-front debe igualar los anchors.
    const aioFronts = placements.filter(p => p.id.startsWith('aio-front'));
    const assetFallbacks = [];
    if (fronts.length + aioFronts.length !== anchors.length) {
      // Desajuste real: no se inventan ventiladores; la caja GLB se
      // conserva sin ventiladores frontales GLB y el diagnóstico lo
      // declara en assetFallbacks en vez de caer a procedural.
      assetFallbacks.push({ kind: 'front-fan-bank',
        reason: 'banco frontal incompatible: anchors=' + anchors.length +
          ' case-front=' + fronts.length + ' aio-front=' + aioFronts.length,
        rendered: 'case-glb-sin-ventiladores-frontales' });
      fronts.length = 0;
    }
    const usedFans = new Set();
    fronts.forEach(placement => {
      if (isBrownCream(model)) { brownCreamFan(group, placement); return; }
      const copy = pickFan([fan, fanFallback], placement, load, usedFans);
      place(copy, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], placement.centerMm);
      group.add(copy);
    });
    const stackMat = new THREE.MeshStandardMaterial({ color: 0x232a31, roughness: .78, metalness: .18, envMapIntensity: .26 }); // ciclo37: raíles frontales mate, no barras brillantes Max
    const filterMat = new THREE.MeshStandardMaterial({ color: 0x171c21, roughness: .9, metalness: .1,
      transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false }); // NS032 night5: filtro .72 velaba los ventiladores frontales tras la rejilla; .3 = malla de filtro real, aspas/anillo legibles
    const addBox = (size, pos, mat, kind, explodeZ, label = null, panelRole = null) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0] / 1000, size[1] / 1000, size[2] / 1000), mat);
      mesh.position.set(pos[0] / 1000, pos[1] / 1000, pos[2] / 1000);
      mesh.userData.explodeDir = [0, 0, explodeZ];
      mesh.castShadow = explodeZ >= 0; mesh.receiveShadow = true; // ciclo79: overlay trasero sin sombra (key frontal) y sin fragmentar cubetas por cast
      markAccessory(mesh, kind, { label, panelRole });
      group.add(mesh); return mesh;
    };
    const bankOccupied = fronts.length + aioFronts.length > 0;
    if (bankOccupied) {
      // Filtro transparente: sin sombra sólida (addBox la activa).
      const frontFilter = addBox([W - 36, H - 52, 2], [0, H / 2, D / 2 - 24], filterMat, 'filter', .11, null, 'front-filter');
      frontFilter.castShadow = false; frontFilter.receiveShadow = false;
      frontFilter.renderOrder = 4; // ciclo37: tras lamas (3) como velos Vista; antes renderOrder 0 y el frontal Max seguía ruidoso
      for (const sx of [-1, 1])
        addBox([7, H - 64, 2.5], [sx * 52, H / 2, D / 2 - 29], stackMat, 'bracket', .06,
          'Soporte frontal', 'front-bracket');
    }
    const screwMat = new THREE.MeshStandardMaterial({ color: 0x8d99a4, roughness: .46, metalness: .66, envMapIntensity: .48 });
    for (const placement of [...fronts, ...aioFronts]) for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(.0032, .0032, .004, 12), screwMat);
      screw.position.set(sx * .052, (placement.centerMm[1] + sy * 52) / 1000, (D / 2 - 27.5) / 1000);
      screw.rotation.x = Math.PI / 2;
      markAccessory(screw, 'screw', { panelRole: 'front-bracket' });
      screw.userData.explodeDir = [0, 0, .06];
      group.add(screw);
    }
    // NS032 night5: anillo difusor + buje en la cara frontal de cada
    // ventilador de admisión (mismo placement validado, +1 mm sobre su
    // cara): tras rejilla+filtro se leen los círculos de ventilador,
    // antes frontal = franja de moiré sin ventiladores visibles.
    if (typeof document !== 'undefined') {
      const diffuserMat = new THREE.MeshStandardMaterial({ color: 0x9fd8e8,
        emissive: 0x2e7d99, emissiveIntensity: .55, roughness: .42, metalness: .05 });
      const hubMat5 = new THREE.MeshStandardMaterial({ color: 0x39434d,
        roughness: .55, metalness: .3, envMapIntensity: .4 });
      for (const placement of [...fronts, ...aioFronts]) {
        const [fx, fy, fz] = placement.centerMm;
        const faceZ = fz + (placement.depthMm ?? 25) / 2 + 1;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(
          placement.radiusMm * .9 / 1000, .0022, 8, 44), diffuserMat);
        ring.position.set(fx / 1000, fy / 1000, faceZ / 1000);
        ring.name = 'front-fan-diffuser'; ring.castShadow = false;
        ring.userData.explodeDir = [0, 0, .06];
        markAccessory(ring, 'bracket', { label: 'Difusor ventilador frontal', panelRole: 'front-bracket' });
        group.add(ring);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(
          placement.radiusMm * .3 / 1000, placement.radiusMm * .3 / 1000, .003, 24), hubMat5);
        hub.rotation.x = Math.PI / 2;
        hub.position.set(fx / 1000, fy / 1000, faceZ / 1000);
        hub.name = 'front-fan-diffuser'; hub.castShadow = false;
        hub.userData.explodeDir = [0, 0, .06];
        markAccessory(hub, 'bracket', { label: 'Buje ventilador frontal', panelRole: 'front-bracket' });
        group.add(hub);
      }
    }
    const rear = fanPlacements(model, layout).find(p => p.id === 'case-rear');
    if (rear) {
      if (isBrownCream(model)) brownCreamFan(group, rear, [0, 0, Math.PI]);
      else {
        const copy = pickFan([fan, fanFallback], rear, load, usedFans);
        place(copy, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], rear.centerMm);
        group.add(copy);
      }
    }
    // NS019 ciclo99: banco inferior Vista (fanPlacements case-bottom):
    // admisión sobre el suelo de la cámara principal, eje vertical.
    for (const placement of placements.filter(p => p.id.startsWith('case-bottom'))) {
      if (isBrownCream(model)) { brownCreamFan(group, placement); continue; }
      const copy = pickFan([fan, fanFallback], placement, load, usedFans);
      place(copy, [[1, 0, 0], [0, 0, -1], [0, 1, 0]], placement.centerMm);
      group.add(copy);
    }
    if (layout.chassisId && typeof document !== 'undefined') {
      // NS019 ciclo6: la chapa trasera GLB es sólida y escondía el
      // ventilador trasero (trasera = losa lisa en los 6 chasis).
      // Hueco oscuro + barras de rejilla centrados en el placement
      // real del ventilador y costuras de panel, como accesorio
      // retirable con el panel trasero; no se modifica el activo.
      const ventMat = new THREE.MeshStandardMaterial({ color: 0x141a20,
        roughness: .92, metalness: .08, envMapIntensity: .14,
        transparent: true, opacity: .94, depthWrite: false }); // ciclo125: disco-hueco oscuro tras la rejilla, no diana translucida sobre chapa
      const barMat = new THREE.MeshStandardMaterial({ color: 0x5a6773,
        roughness: .6, metalness: .35, envMapIntensity: .36 });
      // NS019 ciclo7: rejilla circular centrada en el ventilador real
      // (antes rectángulo negro 112x126 desplazado -22 mm: losa).
      const vx = rear?.centerMm[0] ?? -W * .22,
        vy = rear?.centerMm[1] ?? H - 120;
      const ventR = (rear?.radiusMm ?? 53) - 1; // ciclo98: rejilla al radio real, no 124 fija
      const vent = new THREE.Mesh(
        new THREE.CylinderGeometry(ventR / 1000, ventR / 1000, .0025, 40), ventMat);
      vent.rotation.x = Math.PI / 2;
      vent.position.set(vx / 1000, vy / 1000, (-D / 2 - 1) / 1000);
      vent.userData.explodeDir = [0, 0, -.06];
      vent.castShadow = false; vent.receiveShadow = true;
      markAccessory(vent, 'rear-panel',
        { label: 'Rejilla trasera', panelRole: 'rear-mesh' });
      group.add(vent);
      // NS029 ciclo 04:40 (P1 Max): el recorte trasero GLB del banco
      // es cuadrado y mayor que el disco de rejilla; bajo el disco
      // quedaba un hueco abierto entre escudo E/S y tapas PCIe por
      // el que se veian bomba y mangueras. Placa de cierre interior
      // (chapa de montaje del ventilador) tras el recorte, mismo
      // tono oscuro que el hueco, retirable con el panel trasero.
      // En chasis con trasera solida queda oculta tras la chapa.
      // El recorte GLB se extiende bajo el disco (Max: hasta la
      // pila PCIe): la placa baja 24 mm mas que el centro del
      // ventilador para cerrar tambien esa franja.
      const rearPlate = addBox([ventR * 2 + 22, ventR * 2 + 70, 2],
        [vx, vy - 24, -D / 2 + 4],
        new THREE.MeshStandardMaterial({ color: 0x1a2129,
          roughness: .88, metalness: .12, envMapIntensity: .18 }),
        'rear-panel', -.06, 'Placa de montaje trasera', 'rear-mesh');
      rearPlate.castShadow = false;
      for (const rMm of [.3, .53, .76, .97].map(f => ventR * f)) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(rMm / 1000, .0016, 6, 44), barMat);
        ring.position.set(vx / 1000, vy / 1000, (-D / 2 - 2) / 1000);
        ring.userData.explodeDir = [0, 0, -.06];
        ring.castShadow = false; ring.receiveShadow = true;
        markAccessory(ring, 'rear-panel',
          { label: 'Rejilla trasera', panelRole: 'rear-mesh' });
        group.add(ring);
      }
      for (let i = 0; i < 4; i++)
        addBox([ventR * 1.92, 2.4, 3], [vx, vy, -D / 2 - 2],
          barMat, 'rear-panel', -.06, 'Rejilla trasera', 'rear-mesh')
          .rotation.z = i * Math.PI / 4;
      // NS019 ciclo10: overlay trasero completo también en chasis
      // GLB (antes solo disco: losa pálida con E/S tapado, ranuras
      // flotantes y hueco de fuente). Escudo E/S, tapas PCIe
      // enmarcadas, placa de fuente con toma/interruptor, costuras
      // de panel y tornillos, todo retirable con el panel trasero.
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x525f6b,
        roughness: .68, metalness: .32, envMapIntensity: .38 });
      // NS019 ciclo14: marco claro para E/S/fuente (antes bloque
      // oscuro sobre chapa blanca = losa) y negro solo en huecos.
      const frameMat2 = new THREE.MeshStandardMaterial({ color: 0x7c8894,
        roughness: .52, metalness: .42, envMapIntensity: .44 });
      const holeMat = new THREE.MeshStandardMaterial({ color: 0x11161c,
        roughness: .9, metalness: .05 });
      const boardTop = layout.boardBottomMm +
        (model.parts.board?.dims.heightMm ?? 305);
      // NS019c15: E/S sin solapar la pila PCIe (rearIoSlotLayout).
      const rearLayout = rearIoSlotLayout(layout,
        model.parts.board?.dims.heightMm ?? 305);
      const ioX = rearLayout.io.x;
      // NS019 ciclo16 trasera en bloques: el overlay sobresalía
      // 1-6 mm con losas planas (escudo, pila PCIe y placa de
      // fuente). Ahora todo empotrado: marco fino, fondo oscuro
      // hundido y detalle solo en huecos, como chapa plegada real.
      const tongueMat = new THREE.MeshStandardMaterial({ color: 0x2a3d47, // ciclo125 lengueta USB desaturada, no azul dibujo
        roughness: .6, metalness: .1, envMapIntensity: .3 });
      addBox([rearLayout.io.w, rearLayout.io.h, 1.6], [ioX, rearLayout.io.y, -D / 2 - .8], frameMat2,
        'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
      addBox([rearLayout.io.w - 8, rearLayout.io.h - 8, 1.6], [ioX, rearLayout.io.y, -D / 2 - 1.4], holeMat,
        'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
      for (let i = 0; i < 5; i++) {
        const ry = rearLayout.io.rows[i];
        if (i < 3) for (const px of [-8, 8]) {
          addBox([13, 9, 1.4], [ioX + px, ry, -D / 2 - 2.2], barMat,
            'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
          addBox([10, 5.5, 1.4], [ioX + px, ry, -D / 2 - 2.9], holeMat,
            'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
          addBox([8, 2, 1.2], [ioX + px, ry - 1, -D / 2 - 3.4], tongueMat,
            'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
        } else if (i === 3) {
          addBox([20, 14, 1.4], [ioX, ry, -D / 2 - 2.2], barMat,
            'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
          addBox([16, 10, 1.4], [ioX, ry, -D / 2 - 2.9], holeMat,
            'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
          for (const px of [-5, 5])
            addBox([2.4, 2.4, 1.2], [ioX + px, ry + 3.4, -D / 2 - 3.4], tongueMat,
              'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
        } else for (const px of [-11, 0, 11]) {
          const jack = new THREE.Mesh(
            new THREE.CylinderGeometry(.0034, .0034, .002, 14), holeMat);
          jack.rotation.x = Math.PI / 2;
          jack.position.set((ioX + px) / 1000, ry / 1000, (-D / 2 - 2.4) / 1000);
          jack.userData.explodeDir = [0, 0, -.06];
          markAccessory(jack, 'rear-panel',
            { label: 'Panel trasero', panelRole: 'rear-mesh' });
          group.add(jack);
        }
      }
      const slotX = rearLayout.slots.x;
      // Sin losa de fondo: hueco oscuro empotrado + tapas finas
      // separadas por la rendija real entre ranuras.
      addBox([rearLayout.slots.w, rearLayout.slots.backH, 1.4],
        [slotX, rearLayout.slots.backY, -D / 2 - .7],
        darkMat, 'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
      addBox([5, rearLayout.slots.backH, 2],
        [slotX + rearLayout.slots.w / 2 - 2, rearLayout.slots.backY, -D / 2 - 1.4],
        frameMat2, 'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
      const gpuSlots = model.parts.gpu
        ? Math.max(1, Math.ceil((model.parts.gpu.dims.thicknessMm ?? 50) / 21)) : 0;
      for (let i = 0; i < rearLayout.slots.count; i++) {
        const sy = rearLayout.slots.ys[i];
        // ciclo118: ranuras ocupadas por la GPU = bracket con puertos
        // genericos DP/HDMI, no tapas PCIe cerradas tras la grafica.
        const bracket = i < gpuSlots;
        addBox([104, 12, 1.8], [slotX - 4, sy, -D / 2 - 1.8],
          bracket ? darkMat : frameMat2, 'rear-panel', -.06,
          bracket ? 'Bracket de la grafica' : 'Panel trasero', 'rear-mesh');
        if (bracket && i === 0) {
          for (let v = 0; v < 3; v++)
            addBox([15, 5.5, 1.4], [slotX - 38 + v * 22, sy, -D / 2 - 2.9],
              holeMat, 'rear-panel', -.06, 'Puerto de video', 'rear-mesh');
          addBox([14, 4.5, 1.4], [slotX + 30, sy, -D / 2 - 2.9],
            holeMat, 'rear-panel', -.06, 'Puerto de video', 'rear-mesh');
        } else if (bracket) for (let v = 0; v < 6; v++) // ciclo125: filas ocupadas 2-3 con ventilacion del bracket, no losas lisas
          addBox([12, 3, 1.2], [slotX - 42 + v * 17, sy, -D / 2 - 2.8],
            holeMat, 'rear-panel', -.06, 'Bracket de la grafica', 'rear-mesh');
        else for (let v = 0; v < 4; v++)
          addBox([16, 3.2, 1.2], [slotX - 40 + v * 24, sy, -D / 2 - 2.8],
            holeMat, 'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
        const thumb = new THREE.Mesh(
          new THREE.CylinderGeometry(.0034, .0034, .003, 12), screwMat);
        thumb.rotation.x = Math.PI / 2;
        thumb.position.set((slotX + 54) / 1000, sy / 1000, (-D / 2 - 2.6) / 1000);
        thumb.userData.explodeDir = [0, 0, -.06];
        markAccessory(thumb, 'screw', { panelRole: 'rear-mesh' });
        group.add(thumb);
      }
      if (layout.psuMount !== 'front-top') {
        const [pcx, pcy] = layout.psuBoxMm.centerMm,
          [psx, psy] = layout.psuBoxMm.sizeMm;
        addBox([psx + 14, psy + 14, 1.6], [pcx, pcy, -D / 2 - .8], frameMat2,
          'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
        addBox([psx + 4, psy + 4, 1.6], [pcx, pcy, -D / 2 - 1.4], darkMat,
          'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
        const ventW = psx - 20, ventH = psy - 54, ventY = pcy + 17;
        addBox([ventW, ventH, 1.4], [pcx, ventY, -D / 2 - 2.1], holeMat,
          'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
        // Rejilla de barras finas sobre el hueco, no cuadrados
        // en relieve que leían como bloques pegados.
        for (let gx = -ventW / 2 + 6; gx < ventW / 2 - 3; gx += 12)
          addBox([2.2, ventH - 4, 1.2], [pcx + gx, ventY, -D / 2 - 2.9], barMat,
            'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
        // ciclo125: sin barras horizontales; la rejilla de fuente
        // con barras en dos direcciones leia como gofre.
        const iecX = pcx - psx / 2 + 28, iecY = pcy - psy / 2 + 20;
        addBox([30, 24, 2], [iecX, iecY, -D / 2 - 2.2], frameMat2,
          'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
        addBox([22, 17, 2], [iecX, iecY, -D / 2 - 3.1], holeMat,
          'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
        for (const px of [-6, 0, 6])
          addBox([2.4, 7, 1.4], [iecX + px, iecY, -D / 2 - 4], screwMat,
            'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
        const swX = pcx + psx / 2 - 24;
        addBox([20, 14, 2], [swX, iecY, -D / 2 - 2.2], frameMat2,
          'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
        addBox([14, 9, 2], [swX, iecY, -D / 2 - 3.2], holeMat,
          'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
        addBox([2.2, 6, 1.2], [swX - 3, iecY, -D / 2 - 4.2],
          new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: .5 }),
          'rear-panel', -.06, 'Panel trasero', 'rear-mesh');
      }
      if (layout.psuMount === 'rear-chamber') {
        // Cámara trasera (Vista): la mitad sin placa era chapa lisa.
        // Costura de bandeja + ventilación perforada superior y
        // tornillos: se lee como panel de cámara, no como losa.
        const seamX = layout.trayXMm + 26;
        addBox([3, H - 30, 2], [seamX, H / 2, -D / 2 - 1], darkMat,
          'rear-panel', -.06, 'Costura de la cámara trasera', 'rear-mesh');
        const chX0 = seamX + 18, chX1 = W / 2 - 22;
        for (let gx = chX0; gx <= chX1; gx += 13)
          for (let gy = H - 210; gy <= H - 46; gy += 13)
            addBox([6, 6, 1.2], [gx, gy, -D / 2 - .9], holeMat,
              'rear-panel', -.06, 'Ventilación de la cámara trasera', 'rear-mesh');
        for (const sy of [H - 34, H / 2, 34]) {
          const screw = new THREE.Mesh(
            new THREE.CylinderGeometry(.0034, .0034, .004, 12), screwMat);
          screw.rotation.x = Math.PI / 2;
          screw.position.set(seamX / 1000, sy / 1000, (-D / 2 - 2) / 1000);
          screw.userData.explodeDir = [0, 0, -.06];
          markAccessory(screw, 'screw',
            { label: 'Tornillo de la cámara trasera', panelRole: 'rear-mesh' });
          group.add(screw);
        }
      }
      for (const sx of [-1, 1]) {
        addBox([2.5, H - 24, 2], [sx * (W / 2 - 12), H / 2, -D / 2 - 1],
          darkMat, 'rear-panel', -.06, 'Costura del panel trasero', 'rear-mesh');
        for (const sy of [18, H - 18]) {
          const screw = new THREE.Mesh(
            new THREE.CylinderGeometry(.0034, .0034, .004, 12), screwMat);
          screw.rotation.x = Math.PI / 2;
          screw.position.set(sx * (W / 2 - 12) / 1000, sy / 1000, (-D / 2 - 2) / 1000);
          screw.userData.explodeDir = [0, 0, -.06];
          markAccessory(screw, 'screw',
            { label: 'Tornillo del panel trasero', panelRole: 'rear-mesh' });
          group.add(screw);
        }
      }
    }
    if (layout.psuMount === 'rear-chamber' && typeof document !== 'undefined') {
      // NS019 ciclo17: velo de filtro mate sobre las lamas del suelo
      // Vista; sin él el aliasing domina el interior aunque el
      // material sea mate. Translúcido, sin sombra, retirable.
      // NS019 ciclo19: velo pegado bajo las lamas (y15, huecos
      // rellenos sin paralaje) y más opaco (.58), más velo lateral
      // interior sobre el banco de lamas frontal (x=W/2-21, tras él
      // case_mount_side): el rayado frontal no tenía velo alguno.
      const veilMat = () => new THREE.MeshStandardMaterial({
        color: 0x1f262e, roughness: .96, metalness: .02,
        transparent: true, opacity: .96, depthWrite: false }); // ciclo48: velo sobre las lamas del suelo Vista, superficie mate lisa
      // ciclo99: velo sobre case_mount_floor (y22-25); con banco inferior
      // el velo solo cubre los márgenes
      // (lado bandeja/cámara y franja frontal); sobre los ventiladores
      // los velaba como una tapa translúcida.
      const veilParts = [
        addBox([W / 2 - 14, 1.6, D - 64], [W / 4 - 25, 26.8, 0], veilMat(),
          'filter', -.05, 'Filtro de suelo', 'floor-filter'),
        addBox([W - 64, 1.6, D / 2 - 178], [0, 26.8, D / 4 + 57], veilMat(),
          'filter', -.05, 'Filtro de suelo', 'floor-filter'),
      ];
      for (const veil of veilParts) {
        veil.castShadow = false; veil.receiveShadow = false;
        veil.renderOrder = 4; // ciclo31: tras lamas (3), antes que malla/cristal
      }
      const sideVeil = addBox([1.6, H * .8, D * .62],
        [W / 2 - 21, H * .5, D * .12],
        new THREE.MeshStandardMaterial({ color: 0x1f262e, roughness: .96,
          metalness: .02, transparent: true, opacity: .9, // ciclo48: velo lateral Vista presente
          depthWrite: false, side: THREE.DoubleSide }),
        'filter', 0, 'Filtro lateral', 'side-filter'); // ciclo23: velo lateral amplio, lamas sin rayado
      sideVeil.userData.explodeDir = [.05, 0, 0];
      sideVeil.castShadow = false; sideVeil.receiveShadow = false;
      sideVeil.renderOrder = 4;
      // NS019 ciclo26: el rayado que quedaba era el banco frontal
      // (case_mount_front), no el lateral: velo frontal mate tras el
      // cristal panorámico, sin tapar ventiladores (Vista no tiene
      // banco frontal documentado).
      const frontVeil = addBox([W * .96, H * .86, 1.6],
        [0, H * .5, D / 2 - 21],
        new THREE.MeshStandardMaterial({ color: 0x1f262e, roughness: .96,
          metalness: .02, transparent: true, opacity: .1, // NS029 04:40: a .86 el cristal panoramico frontal se leia losa negra casi opaca frente al lateral transparente; velo solo anti-moire
          depthWrite: false, side: THREE.DoubleSide }),
        'filter', 0, 'Filtro frontal', 'front-veil'); // rol propio: no lo oculta el interruptor de paneles
      frontVeil.userData.explodeDir = [0, 0, .05];
      frontVeil.castShadow = false; frontVeil.receiveShadow = false;
      frontVeil.renderOrder = 4;
    }
    if (layout.psuMount === 'front-top' && typeof document !== 'undefined') {
      // NS019 ciclo80: el techo perforado Nano vibraba (moiré en
      // captura av2) pese a lamas a .06: la geometría es case_top,
      // no case_mount_top. Filtro superior magnético mate sobre el
      // techo, retirable con el rol top-mesh, sin tapar el interior.
      const topVeil = addBox([W - 36, 1.6, D - 36], [0, H + .8, 0],
        new THREE.MeshStandardMaterial({ color: 0x232b33, roughness: .96,
          metalness: .02, transparent: true, opacity: .94, depthWrite: false }),
        'filter', 0, 'Filtro superior', 'top-mesh');
      topVeil.userData.explodeDir = [0, .05, 0];
      topVeil.castShadow = false; topVeil.receiveShadow = false;
      topVeil.renderOrder = 4;
      // NS019 ciclo91: el rayado Nano restante (captura ay) es
      // geometría opaca de suelo y pared derecha, no las lamas
      // mount ya a .07. Velos mate de filtro de suelo y pared
      // interior tras los componentes, retirables, sin sombra.
      const nanoVeilMat = opacity => new THREE.MeshStandardMaterial({
        color: 0x232b33, roughness: .96, metalness: .02,
        transparent: true, opacity, depthWrite: false,
        side: THREE.DoubleSide });
      const floorVeil = addBox([W - 28, 1.6, D - 28], [0, 9, 0],
        nanoVeilMat(.82), 'filter', 0, 'Filtro de suelo', 'floor-filter');
      floorVeil.castShadow = false; floorVeil.receiveShadow = false;
      floorVeil.renderOrder = 4;
      // ciclo92: la pared rayada de az2 es la bandeja tras la
      // placa (plano x=trayXMm), no frontal ni lateral: velo
      // mate sobre la bandeja, tras placa/GPU/RAM y cables.
      const wallVeil = addBox([1.6, H * .92, D - 24],
        [layout.trayXMm - 3, H / 2, 0],
        nanoVeilMat(.78), 'filter', 0, 'Filtro lateral interior', 'side-filter');
      wallVeil.userData.explodeDir = [.05, 0, 0];
      wallVeil.castShadow = false; wallVeil.receiveShadow = false;
      wallVeil.renderOrder = 4;
    }
    if (!layout.chassisId && typeof document !== 'undefined') {
      // case_mid GLB: panel trasero/superior legibles sobre el marco del
      // activo (los chasis PCM-015 ya traen su geometría y no se duplican).
      const rearParams = { colorName: params.colorName };
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x232a31, roughness: .62, metalness: .28, envMapIntensity: .36 });
      const addRear = (size, pos) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0] / 1000, size[1] / 1000, size[2] / 1000), frameMat);
        mesh.position.set(pos[0] / 1000, pos[1] / 1000, pos[2] / 1000);
        markAccessory(mesh, 'rear-panel', { panelRole: 'rear-mesh' });
        mesh.castShadow = true; mesh.receiveShadow = true;
        group.add(mesh); return mesh;
      };
      const fanY = rear?.centerMm[1] ?? H - 110, fanX = rear?.centerMm[0] ?? 0;
      addRear([W, 14, 8], [0, H - 7, -D / 2 + 4]);
      addRear([W, 14, 8], [0, 7, -D / 2 + 4]);
      addRear([14, H, 8], [-W / 2 + 7, H / 2, -D / 2 + 4]);
      addRear([14, H, 8], [W / 2 - 7, H / 2, -D / 2 + 4]);
      const grilleMm = Math.round((rear?.radiusMm ?? 53) * 2.34); // ciclo98: al ventilador real
      markAccessory(meshPanel(group, rearParams, grilleMm, grilleMm, [fanX, fanY, -D / 2 + 5], [0, Math.PI, 0]),
        'rear-panel', { label: 'Rejilla trasera', panelRole: 'rear-mesh' });
      for (let i = 0; i < 7; i++)
        addRear([104, 13, 5], [-8, layout.gpuSlotYMm + 34 - i * 21, -D / 2 + 5]);
      const [pcx, pcy] = layout.psuBoxMm.centerMm, [psx, psy] = layout.psuBoxMm.sizeMm;
      addRear([psx + 16, 7, 6], [pcx, pcy + psy / 2 + 4, -D / 2 + 4]);
      addRear([psx + 16, 7, 6], [pcx, pcy - psy / 2 - 4, -D / 2 + 4]);
      addRear([7, psy + 14, 6], [pcx - psx / 2 - 4, pcy, -D / 2 + 4]);
      addRear([7, psy + 14, 6], [pcx + psx / 2 + 4, pcy, -D / 2 + 4]);
      markAccessory(meshPanel(group, rearParams, W * .72, D * .62, [0, H + 1, -D * .05],
        [-Math.PI / 2, 0, 0]),
        'filter', { name: 'top-mesh', label: 'Filtro superior', panelRole: 'top-mesh' });
    }
    // NS019 ciclo13: cubierta de cámara inferior Vista (doble
    // cámara): sin ella la fuente tras la bandeja se veía como
    // caja negra suelta bajo la GPU en la cámara principal.
    // Ventilación + borde, retirable al seleccionar la fuente.
    if (typeof document !== 'undefined' && layout.psuMount === 'rear-chamber') {
      const coverMat = new THREE.MeshStandardMaterial({ color: 0x39434d,
        roughness: .72, metalness: .24, envMapIntensity: .34 });
      const ventMat2 = new THREE.MeshStandardMaterial({ color: 0x141a20,
        roughness: .9, metalness: .08 });
      const [, pcy2, pcz2] = layout.psuBoxMm.centerMm;
      const [, psy2, psz2] = layout.psuBoxMm.sizeMm;
      const coverX = layout.trayXMm - 3;
      const cover = addBox([4, psy2 + 36, psz2 + 44],
        [coverX, pcy2 + 6, pcz2 + 8], coverMat, 'anchor', 0,
        'Cubierta de la cámara de la fuente', null);
      cover.name = 'psu-shroud';
      for (let i = 0; i < 6; i++) {
        const vent = addBox([2, 4, psz2 * .62],
          [coverX - 3, pcy2 - psy2 / 2 + 18 + i * 13, pcz2 + 8],
          ventMat2, 'anchor', 0, 'Cubierta de la cámara de la fuente', null);
        vent.name = 'psu-shroud';
      }
      const lip = addBox([2, psy2 + 36, 5],
        [coverX - 3, pcy2 + 6, pcz2 + 8 + (psz2 + 44) / 2 - 3],
        coverMat, 'anchor', 0, 'Cubierta de la cámara de la fuente', null);
      lip.name = 'psu-shroud';
    }
    // NS019m: ranuras de cable sobre el cubrefuente GLB sólido:
    // hueco oscuro con marco de goma donde emergen los mazos (antes
    // atravesaban la tapa sin pasacables visible).
    if (typeof document !== 'undefined' && layout.shroudTopMm >= 40) {
      const slotMat = new THREE.MeshStandardMaterial({ color: 0x0b0e11,
        roughness: .92, metalness: .05 });
      for (const slot of shroudSlots(model, layout)) {
        const y = layout.shroudTopMm + .8;
        // NS019 ciclo13: fondo hundido + solapas inclinadas +
        // paredes: pasacables con profundidad, no placa oscura.
        const inset = addBox([slot.sizeXMm - 8, 1.6, slot.sizeZMmm - 14],
          [slot.centerXMm, y - 10, slot.centerZMmm], slotMat, 'anchor', 0,
          'Ranura de cables del cubrefuente', null);
        inset.name = 'psu-shroud';
        for (const sx of [-1, 1]) {
          const flap = addBox([9, 1.6, slot.sizeZMmm - 8],
            [slot.centerXMm + sx * (slot.sizeXMm / 2 - 4), y - 2.4, slot.centerZMmm],
            slotMat, 'anchor', 0, 'Pasacables del cubrefuente', null);
          flap.name = 'psu-shroud'; flap.rotation.z = sx * .5;
          const wall = addBox([2, 11, slot.sizeZMmm - 2],
            [slot.centerXMm + sx * (slot.sizeXMm / 2 - 1), y - 5, slot.centerZMmm],
            slotMat, 'anchor', 0, 'Pasacables del cubrefuente', null);
          wall.name = 'psu-shroud';
        }
        for (const sz of [-1, 1]) {
          const flap = addBox([slot.sizeXMm - 8, 1.6, 9],
            [slot.centerXMm, y - 2.4, slot.centerZMmm + sz * (slot.sizeZMmm / 2 - 4)],
            slotMat, 'anchor', 0, 'Pasacables del cubrefuente', null);
          flap.name = 'psu-shroud'; flap.rotation.x = -sz * .5;
          const wall = addBox([slot.sizeXMm - 2, 11, 2],
            [slot.centerXMm, y - 5, slot.centerZMmm + sz * (slot.sizeZMmm / 2 - 1)],
            slotMat, 'anchor', 0, 'Pasacables del cubrefuente', null);
          wall.name = 'psu-shroud';
        }
        for (const sx of [-1, 1]) {
          const rim = addBox([4, 1.2, slot.sizeZMmm + 4], // ciclo125 borde a ras, no marco de cuadro sobre la tapa
            [slot.centerXMm + sx * (slot.sizeXMm / 2 + 1), y - .2, slot.centerZMmm],
            slotMat, 'anchor', 0, 'Pasacables del cubrefuente', null);
          rim.name = 'psu-shroud';
        }
        for (const sz of [-1, 1]) {
          const rim = addBox([slot.sizeXMm + 4, 1.2, 4],
            [slot.centerXMm, y - .2, slot.centerZMmm + sz * (slot.sizeZMmm / 2 + 1)],
            slotMat, 'anchor', 0, 'Pasacables del cubrefuente', null);
          rim.name = 'psu-shroud';
        }
      }
    }
    // NS019 ciclo109: pasacables de bandeja en caja GLB. El activo
    // solo trae el contorno case_grommets; los mazos cruzaban un
    // marco vacio sin goma. Mismo marco+labios que el procedural,
    // en las posiciones cableGrommets que usan las rutas, con
    // fondo oscuro hundido tras la bandeja para leer profundidad.
    if (typeof document !== 'undefined') {
      const rubberMat = new THREE.MeshStandardMaterial({ color: 0x14181d,
        roughness: .94, metalness: .04 });
      const lipMat = new THREE.MeshStandardMaterial({ color: 0x232a31,
        roughness: .9, metalness: .06 });
      for (const gr of cableGrommets(model, layout)) {
        const parts = [
          addBox([2, 54, 28], [gr.xMm + 5, gr.yMm, gr.zMm], rubberMat, 'anchor', 0, 'Pasacables', 'grommet'),
          addBox([8, 64, 5], [gr.xMm, gr.yMm, gr.zMm - 14.5], rubberMat, 'anchor', 0, 'Pasacables', 'grommet'),
          addBox([8, 64, 5], [gr.xMm, gr.yMm, gr.zMm + 14.5], rubberMat, 'anchor', 0, 'Pasacables', 'grommet'),
          addBox([8, 6, 34], [gr.xMm, gr.yMm + 29, gr.zMm], rubberMat, 'anchor', 0, 'Pasacables', 'grommet'),
          addBox([8, 6, 34], [gr.xMm, gr.yMm - 29, gr.zMm], rubberMat, 'anchor', 0, 'Pasacables', 'grommet'),
          addBox([6, 52, 3], [gr.xMm - 2, gr.yMm, gr.zMm - 5], lipMat, 'anchor', 0, 'Pasacables', 'grommet'),
          addBox([6, 52, 3], [gr.xMm - 2, gr.yMm, gr.zMm + 5], lipMat, 'anchor', 0, 'Pasacables', 'grommet'),
        ];
        for (const part of parts) part.castShadow = false;
      }
    }
    // Logo exacto sobre el cubrefuente, como en la caja procedural.
    if (typeof document !== 'undefined' && layout.shroudTopMm >= 40) {
      const mark = wordmark(group, Math.min(104, D * .24), // ciclo61: logo cubrefuente alto y contenido, sin recorte de la barra de ayuda
        [-W / 2 + 9, Math.min(layout.shroudTopMm - 24, layout.shroudTopMm * .74), D * .02]);
      mark.name = 'psu-shroud'; mark.renderOrder = 5;
      // NS019 ciclo21: ventilación + bandeja SSD sobre la tapa
      // GLB del cubrefuente (Max: losa vacía bajo la GPU).
      // ciclo69: ranuras del cubrefuente en grafito suave, no
      // negro puro (Core/Max leían como franjas pintadas).
      const ventMat = new THREE.MeshStandardMaterial({ color: 0x252e37,
        roughness: .92, metalness: .06 });
      const trayMat = new THREE.MeshStandardMaterial({ color: 0x2c353f,
        roughness: .68, metalness: .3, envMapIntensity: .3 });
      for (let i = 0; i < 7; i++) {
        const vent = addBox([W * .34, 1.6, 3.5], // ciclo69: lama fina
          [-W * .14, layout.shroudTopMm + .8, -D * .30 + i * 15],
          ventMat, 'anchor', 0, 'Ventilación del cubrefuente', null);
        vent.name = 'psu-shroud';
      }
      const tray = addBox([W * .30, 2, 104],
        [W * .22, layout.shroudTopMm + .8, -D * .22],
        trayMat, 'anchor', 0, 'Bandeja SSD del cubrefuente', null);
      tray.name = 'psu-shroud';
      // NS019 ciclo40: campo de perforación frontal y costura
      // lateral del cubrefuente: la mitad frontal de la tapa Max
      // era losa vacía; rejilla de ranuras cortas + junta de chapa
      // con tornillos, fusionable (mismo material opaco).
      for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
        const perf = addBox([20, 1.6, 3], // ciclo69: perforación contenida
          [-W * .30 + c * 34, layout.shroudTopMm + .8, D * .10 + r * 16],
          ventMat, 'anchor', 0, 'Perforación del cubrefuente', null);
        perf.name = 'psu-shroud';
      }
      const seam = addBox([2, 3, D * .8],
        [-W / 2 + 8, layout.shroudTopMm - 8, 0],
        trayMat, 'anchor', 0, 'Costura del cubrefuente', null);
      seam.name = 'psu-shroud';
      // NS032 night5: rejilla lateral del cubrefuente (antes lateral =
      // losa lisa con solo logo): dos filas de ranuras a ambos lados
      // del wordmark + filo superior claro que separa tapa y lateral.
      for (const rowY of [layout.shroudTopMm - 36, layout.shroudTopMm - 48])
        for (const fz of [-.37, -.31, -.25, .25, .31, .37]) {
          const slit = addBox([2, 3.2, D * .045],
            [-W / 2 + 7, rowY, D * fz], ventMat, 'anchor', 0,
            'Rejilla lateral del cubrefuente', null);
          slit.name = 'psu-shroud'; slit.castShadow = false;
        }
      const lip5 = addBox([2, 2.5, D * .56], // night5 auditoría: .86/.68 sobresalía flotante en Compacto
        [-W / 2 + 7, layout.shroudTopMm - 3, -D * .04], trayMat, 'anchor', 0,
        'Filo del cubrefuente', null);
      lip5.name = 'psu-shroud'; lip5.castShadow = false;
    }
    return { group, anchorMm: [-W / 2, H + 10, D * .32], assetFallbacks };
  },
  psu([psu], params, layout) {
    // NS019 ciclo108: SFX frontal (Nano) pf_sfx declara
    // width125 x height100 x depth63.5 con modular en -Y y AC en
    // +Y: identidad sobre psuBoxMm [125,100,63.5]. Antes el check
    // ATX (length/width) lo rechazaba siempre y Nano leia losa
    // procedural blanca pese a llamarse detallada.
    if (layout.psuMount === 'front-top') {
      check(near(psu.mm[0], params.dims.widthMm ?? 125) &&
        near(psu.mm[1], params.dims.lengthMm) &&
        near(psu.mm[2], params.dims.heightMm ?? 63.5), 'Fuente SFX incompatible');
      const [cx, cy, cz] = layout.psuBoxMm.centerMm;
      place(psu.local, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [cx, cy, cz]);
      const modular = psu.meta.connectors.filter(c => c.type !== 'ac-in')
        .map(c => anchorWorld(psu.local, c.position_m));
      check(modular.length >= 5 && modular.every(p => near(p[1], cy - psu.mm[1] / 2, 2)),
        'Sockets modulares SFX fuera de la cara inferior');
      return { anchorMm: [cx - layout.psuBoxMm.sizeMm[0] / 2, cy, cz] };
    }
    check(near(psu.mm[0], params.dims.lengthMm) && near(psu.mm[2], params.dims.heightMm ?? 86) &&
      near(psu.mm[1], params.dims.widthMm ?? 150), 'Fuente incompatible');
    // Local: X/Y 150×150, Z 86, ventilador +Z, modular −Y.
    // NS019 ciclo13: posición/orientación desde psuBoxMm del chasis.
    // Antes genérica bajo cubrefuente siempre: en Vista (doble
    // cámara) la fuente GLB quedaba expuesta bajo la GPU en la
    // cámara principal, ignorando su cámara trasera documentada.
    const rearChamber = layout.psuMount === 'rear-chamber';
    // Jaula SFX frontal (Nano) conserva su colocación genérica:
    // su caja documentada orienta la SFX de otro modo.
    const [cx, cy, cz] = layout.psuMount === 'front-top'
      ? [layout.shell.widthMm / 2 - psu.mm[1] / 2 - 12,
         16 + psu.mm[2] / 2, layout.rearZMmm + 14 + psu.mm[0] / 2]
      : layout.psuBoxMm.centerMm;
    // Cubrefuente: ventilador arriba, modular al frontal.
    // Cámara trasera: girada 90°, ventilador al panel lateral
    // (+X), modular al frontal (+Z), caja 86×150×150 tras bandeja.
    place(psu.local, rearChamber
      ? [[0, -1, 0], [0, 0, -1], [1, 0, 0]]
      : [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [cx, cy, cz]);
    const modular = connectorsOf(psu.meta, 'modular').map(c => anchorWorld(psu.local, c.position_m));
    check(modular.length === 10 && modular.every(p =>
      near(p[2], cz + (layout.psuMount === 'front-top'
        ? psu.mm[0] : layout.psuBoxMm.sizeMm[2]) / 2, 2)),
      'Sockets modulares fuera del frontal de la fuente');
    return { anchorMm: [cx - layout.psuBoxMm.sizeMm[0] / 2, cy, cz] };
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
  const [pump, radiator, fan, fanFallback] = assets;
  const len = params.dims.lengthMm ?? params.radiatorClass + 32;
  check(near(radiator.mm[0], len) && near(radiator.mm[1], params.dims.widthMm ?? 120) &&
    near(radiator.mm[2], params.dims.thicknessMm ?? 27), 'Radiador incompatible');
  check(fan && near(fan.mm[0], params.fanSizeMm) &&
    (!fanFallback || near(fanFallback.mm[0], params.fanSizeMm)), 'Ventilador AIO incompatible');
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
  check(placements.length > 0 && placements.length === params.fans, 'Sin banco de radiador compatible');
  const rad = placements[0].radiator;
  if (rad.horizontal) {
    // Superior: X local (longitud) → Z escena, salidas +Z local hacia abajo.
    place(radiator.local, [[0, 0, -1], [1, 0, 0], [0, -1, 0]], rad.centerMm);
  } else {
    // Frontal: longitud vertical, salidas +Z local hacia el interior.
    place(radiator.local, [[0, 1, 0], [1, 0, 0], [0, 0, -1]], rad.centerMm);
  }
  group.add(radiator.local);
  // NS019 ciclo143: lateral visible del radiador GLB con aletas
  // separables; la cara hacia el cristal leia como viga ciega
  // sobre la RAM en Max/Vista. Dentro de la envolvente, sin tocar
  // racores ni ventiladores.
  if (typeof document !== 'undefined') {
    const width = params.dims.widthMm ?? 120;
    const thick = params.dims.thicknessMm ?? 27;
    const dark = new THREE.MeshStandardMaterial({ color: 0x171d24,
      roughness: .9, metalness: .12, envMapIntensity: .12 });
    const fin = new THREE.MeshStandardMaterial({ color: 0x46525e,
      roughness: .78, metalness: .3, envMapIntensity: .16 });
    const addRadDetail = (size, pos, mat) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(size[0] / 1000, size[1] / 1000, size[2] / 1000), mat);
      mesh.position.set(pos[0] / 1000, pos[1] / 1000, pos[2] / 1000);
      mesh.name = 'radiator-side-detail';
      mesh.castShadow = false; mesh.receiveShadow = true;
      group.add(mesh);
    };
    const sideX = rad.centerMm[0] - width / 2;
    if (rad.horizontal) {
      addRadDetail([2, thick * .66, len * .9],
        [sideX, rad.centerMm[1], rad.centerMm[2]], dark);
      for (let i = 0; i < 19; i++)
        addRadDetail([2.4, thick * .58, 3],
          [sideX - .2, rad.centerMm[1],
            rad.centerMm[2] - len * .42 + i * len * .84 / 18], fin);
      for (const sy of [-1, 1])
        addRadDetail([2.4, 2.4, len * .9],
          [sideX - .2, rad.centerMm[1] + sy * thick * .34, rad.centerMm[2]], fin);
      // NS032 night4: tanques de extremo + tornillos de ventilador
      // legibles desde el cristal (antes viga oscura uniforme).
      const tank = new THREE.MeshStandardMaterial({ color: 0x39434e,
        roughness: .55, metalness: .55, envMapIntensity: .5 });
      const screw = new THREE.MeshStandardMaterial({ color: 0xaebbc6,
        roughness: .32, metalness: .9, envMapIntensity: 1.0 });
      for (const sz of [-1, 1]) {
        addRadDetail([3, thick * .92, 16],
          [sideX - .4, rad.centerMm[1], rad.centerMm[2] + sz * (len / 2 - 12)], tank);
        for (const sy of [-1, 1])
          addRadDetail([3.4, 4, 4],
            [sideX - .6, rad.centerMm[1] + sy * thick * .32,
             rad.centerMm[2] + sz * (len / 2 - 26)], screw);
      }
      for (let i = 0; i < 3; i++)
        addRadDetail([3.2, 3.6, 3.6],
          [sideX - .5, rad.centerMm[1] - thick * .32,
           rad.centerMm[2] - len * .28 + i * len * .28], screw);
    } else {
      addRadDetail([2, len * .9, thick * .66],
        [sideX, rad.centerMm[1], rad.centerMm[2]], dark);
      for (let i = 0; i < 19; i++)
        addRadDetail([2.4, 3, thick * .58],
          [sideX - .2, rad.centerMm[1] - len * .42 + i * len * .84 / 18,
            rad.centerMm[2]], fin);
    }
  }
  const usedFans = new Set();
  placements.forEach(placement => {
    if (isBrownCream(model)) { brownCreamFan(group, placement); return; }
    const copy = pickFan([fan, fanFallback], placement, load, usedFans);
    const c = placement.centerMm;
    if (placement.axis === 'y') place(copy, [[1, 0, 0], [0, 0, -1], [0, 1, 0]], c);
    else place(copy, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], c);
    group.add(copy);
    // NS032 night4: marco + buje del ventilador del radiador en su
    // cara visible (antes disco fino bajo una viga); dentro de la
    // envolvente 120x25 del propio ventilador, sin invadir RAM.
    if (typeof document !== 'undefined' && placement.axis === 'y') {
      const frame = new THREE.MeshStandardMaterial({ color: 0x2b333d,
        roughness: .6, metalness: .35, envMapIntensity: .35 });
      const hub = new THREE.MeshStandardMaterial({ color: 0x46525e,
        roughness: .5, metalness: .5, envMapIntensity: .5 });
      const addFan = (size, pos, mat) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(
          size[0] / 1000, size[1] / 1000, size[2] / 1000), mat);
        mesh.position.set(pos[0] / 1000, pos[1] / 1000, pos[2] / 1000);
        mesh.name = 'radiator-fan-frame'; mesh.castShadow = false;
        mesh.receiveShadow = true; group.add(mesh);
      };
      const y = c[1] - 12;
      for (const sx of [-1, 1]) addFan([7, 4, 118], [c[0] + sx * 56, y, c[2]], frame);
      for (const sz of [-1, 1]) addFan([118, 4, 7], [c[0], y, c[2] + sz * 56], frame);
      addFan([38, 4, 38], [c[0], y, c[2]], hub);
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        addFan([10, 5, 10], [c[0] + sx * 54, y, c[2] + sz * 54], hub);
    }
  });
  // Tubos: rutas hose-* de adapter.js. Los racores reales se exponen
  // en hosePortsMm y viewer los guarda en renderedPorts.cooler para
  // que las mangueras salgan/entren por los anclajes renderizados.
  const pumpPorts = connectorsOf(pump.meta, 'hose').map(c => anchorWorld(pump.local, c.position_m));
  const radPorts = connectorsOf(radiator.meta, 'hose').map(c => anchorWorld(radiator.local, c.position_m));
  check(pumpPorts.length === 2 && radPorts.length === 2, 'Racores AIO incompletos');
  return { group, anchorMm: [rad.centerMm[0] - radiator.mm[1] / 2, rad.centerMm[1] + 32, rad.centerMm[2]],
    hosePortsMm: { pump: pumpPorts, radiator: radPorts } };
}

/* NS019 draw calls: fusión por color de vértice tras mergeStatic.
 * mergeStatic solo fusiona materiales idénticos y quedaban 140-148
 * draw calls (Max/Line/Core) de mallas con el mismo rol y PBR casi
 * igual pero distinto color. Aquí el color exacto de cada material
 * se hornea en el atributo color y se fusiona por cubetas semánticas
 * (nombre/accesorio/etiqueta/panelRole/explodeDir+ancla/rotor/
 * candidato a panel/sombra/orden) con rugosidad cuantizada a 0,25,
 * metal a 0,5 (ciclo79: era el fragmentador nº1, -15 calls) y
 * PBR/envMapIntensity como media ponderada por vértices: geometría
 * y color intactos. Mapas color/rough/bump fusionan si comparten
 * textura (clave por uuid); lamas case_mount/filter transparentes
 * fusionan entre primitivas del mismo montaje. Quedan fuera el
 * resto de transparentes, RGB/LED,
 * emisivos, InstancedMesh y líneas (cristal, difusores, etiquetas y
 * rejillas alpha conservan su material y su draw call). El rotor
 * fusiona dentro de su grupo: sigue girando como una pieza. */
const FUSE_EXCLUDE = new Set(['glass', 'ghost', 'psu-shroud', 'front-panel',
  'filter', 'bracket', 'screw', 'rear-panel', 'top-panel', 'top-mesh',
  'anchor', 'control', 'port', 'fixing', 'hose-fitting', 'connector',
  'gpu-terminal-16pin-procedural', 'gpu-terminal-procedural',
  'connection-point', 'route:hose-0', 'route:hose-1']); // NS030: tubos identificables en diagnóstico (planificado/generado/visible)
export function fuseVertexColors(root, layout = null) {
  if (!root) return root;
  root.updateMatrixWorld(true);
  const refs = new Map();
  root.traverse(o => {
    for (const m of [].concat(o.material ?? []))
      if (m) refs.set(m, (refs.get(m) ?? 0) + 1);
  });
  const halfDepth = layout?.shell?.depthMm ? layout.shell.depthMm / 2000 : null;
  const q = v => Math.round((v ?? 0) * 4) / 4;
  const qMetal = v => Math.round((v ?? 0) * 2) / 2; // ciclo79
  const buckets = new Map(), eligible = [];
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes?.position) return;
    const m = o.material;
    // Ciclo79: lamas GLB transparentes (mount/filter) sí fusionan
    // entre sus primitivas; cristal/velos/difusores siguen fuera.
    let lama = false;
    for (let n = o; n && n !== root; n = n.parent)
      if (/^case_(mount|filter)_(front|top|rear|side|floor)$/.test(n.name ?? '')) lama = true;
    if (!m || Array.isArray(m) || m.type !== 'MeshStandardMaterial' ||
        ((m.transparent || (m.opacity ?? 1) < 1) && !lama) ||
        m.alphaTest > 0 || m.alphaMap || m.normalMap ||
        m.metalnessMap || m.emissiveMap || m.aoMap || m.lightMap ||
        m.userData.rgb || m.userData.led ||
        (m.emissive && m.emissive.getHex() !== 0)) return;
    let rotor = null, explodeDir = null, anchor = root, accessory = null,
      accessoryLabel = null, panelRole = null, mergeName = '';
    for (let n = o; n && n !== root; n = n.parent) {
      if (n.name === 'rotor' && !rotor) rotor = n;
      // Ciclo72: solo se conserva el nombre con semántica en el
      // viewer (excluidos, fan:<id> diagnóstico, edge raycast);
      // el nombre GLB ordinario fragmentaba cubetas sin aportar.
      if (!mergeName && (FUSE_EXCLUDE.has(n.name) || n.name === 'edge' ||
          n.name?.startsWith('fan:'))) mergeName = n.name;
      if (!accessory && n.userData.accessory) {
        accessory = n.userData.accessory;
        accessoryLabel = n.userData.accessoryLabel ?? null;
      }
      if (!panelRole && n.userData.panelRole) panelRole = n.userData.panelRole;
      if (n.userData.explodeDir && !explodeDir) {
        explodeDir = n.userData.explodeDir;
        anchor = n.parent ?? root;
      }
    }
    if (rotor) anchor = rotor;
    // Candidato a panel frontal/trasero con el mismo criterio exacto
    // del viewer (envolvente precisa pegada a frontal/trasera): sin
    // separarlo, fusionar un panel sin nombre con el interior hacía
    // que retirar paneles ya no lo ocultara.
    let panelCandidate = '';
    if (halfDepth !== null && !mergeName && !accessory && !panelRole) {
      const pos = o.geometry.attributes.position, e = o.matrixWorld.elements;
      let mn = Infinity, mx = -Infinity;
      for (let i = 0; i < pos.count; i++) {
        const z = e[2] * pos.getX(i) + e[6] * pos.getY(i) +
          e[10] * pos.getZ(i) + e[14];
        if (z < mn) mn = z;
        if (z > mx) mx = z;
      }
      // Frontal y trasero en cubetas distintas: fusionados, la
      // envolvente conjunta ya no sería candidata y retirar
      // paneles no ocultaría ninguno de los dos.
      panelCandidate = mn > halfDepth - .035 ? 'front'
        : mx < -halfDepth + .02 ? 'rear' : 'inner';
    }
    // Etiqueta específica solo en controles/puertos, como en
    // mergeStatic: en el resto fragmentaba sin ganancia de hover.
    const fuseLabel = ['control', 'port'].includes(accessory)
      ? accessoryLabel : null;
    const key = [anchor.uuid, explodeDir?.join(',') ?? '', mergeName,
      accessory ?? '', fuseLabel ?? '', panelRole ?? '', panelCandidate,
      q(m.roughness), qMetal(m.metalness), m.side, m.flatShading ? 'flat' : '',
      o.castShadow, o.receiveShadow, o.renderOrder,
      m.transparent ? 't' + m.opacity + '/' + m.depthWrite : '',
      m.map?.uuid ?? '', m.roughnessMap?.uuid ?? '',
      m.bumpMap?.uuid ?? '', m.bumpScale ?? ''].join('|');
    if (!buckets.has(key)) buckets.set(key, {
      meshes: [], anchor, explodeDir, name: mergeName || accessory || '',
      accessory, accessoryLabel: fuseLabel ?? accessoryLabel, panelRole,
      side: m.side, flatShading: !!m.flatShading,
      transparent: !!m.transparent, opacity: m.opacity ?? 1,
      depthWrite: m.depthWrite !== false,
      map: m.map ?? null, roughnessMap: m.roughnessMap ?? null,
      bumpMap: m.bumpMap ?? null, bumpScale: m.bumpScale ?? 1,
      castShadow: o.castShadow, receiveShadow: o.receiveShadow,
      renderOrder: o.renderOrder,
    });
    buckets.get(key).meshes.push(o);
    eligible.push(o);
  });
  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;
    const inverse = new THREE.Matrix4().copy(bucket.anchor.matrixWorld).invert();
    let vertexCount = 0, indexCount = 0, envSum = 0, roughSum = 0, metalSum = 0;
    const prepared = bucket.meshes.map(mesh => {
      let geometry = mesh.geometry;
      if (!geometry.attributes.normal) {
        geometry = geometry.clone(); geometry.computeVertexNormals();
      }
      vertexCount += geometry.attributes.position.count;
      indexCount += geometry.index
        ? geometry.index.count : geometry.attributes.position.count;
      envSum += (mesh.material.envMapIntensity ?? 1) *
        geometry.attributes.position.count;
      roughSum += (mesh.material.roughness ?? 0) *
        geometry.attributes.position.count;
      metalSum += (mesh.material.metalness ?? 0) *
        geometry.attributes.position.count;
      return { mesh, geometry };
    });
    const position = new Float32Array(vertexCount * 3);
    const normal = new Float32Array(vertexCount * 3);
    const color = new Float32Array(vertexCount * 3);
    const uv = new Float32Array(vertexCount * 2);
    const index = new Uint32Array(indexCount);
    let vOff = 0, iOff = 0;
    const matrix = new THREE.Matrix4(), normalMatrix = new THREE.Matrix3(),
      vector = new THREE.Vector3();
    for (const { mesh, geometry } of prepared) {
      matrix.multiplyMatrices(inverse, mesh.matrixWorld);
      normalMatrix.getNormalMatrix(matrix);
      const pos = geometry.attributes.position,
        nor = geometry.attributes.normal, uvAttr = geometry.attributes.uv,
        c = mesh.material.color;
      for (let i = 0; i < pos.count; i++) {
        vector.fromBufferAttribute(pos, i).applyMatrix4(matrix);
        position.set([vector.x, vector.y, vector.z], (vOff + i) * 3);
        vector.fromBufferAttribute(nor, i).applyMatrix3(normalMatrix).normalize();
        normal.set([vector.x, vector.y, vector.z], (vOff + i) * 3);
        color.set([c.r, c.g, c.b], (vOff + i) * 3);
        if (uvAttr) uv.set([uvAttr.getX(i), uvAttr.getY(i)], (vOff + i) * 2);
      }
      if (geometry.index) {
        const idx = geometry.index.array;
        for (let i = 0; i < idx.length; i++) index[iOff + i] = idx[i] + vOff;
        iOff += idx.length;
      } else {
        for (let i = 0; i < pos.count; i++) index[iOff + i] = vOff + i;
        iOff += pos.count;
      }
      vOff += pos.count;
      if (geometry !== mesh.geometry) geometry.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    geometry.computeBoundingSphere();
    const fused = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color: 0xffffff, vertexColors: true,
      roughness: roughSum / vertexCount, metalness: metalSum / vertexCount,
      envMapIntensity: Math.min(.6, Math.max(.05, envSum / vertexCount)),
      side: bucket.side, flatShading: bucket.flatShading,
      transparent: bucket.transparent, opacity: bucket.opacity,
      depthWrite: bucket.depthWrite,
      map: bucket.map, roughnessMap: bucket.roughnessMap,
      bumpMap: bucket.bumpMap, bumpScale: bucket.bumpScale,
    }));
    fused.name = bucket.name;
    fused.castShadow = bucket.castShadow;
    fused.receiveShadow = bucket.receiveShadow;
    fused.renderOrder = bucket.renderOrder;
    if (bucket.accessory) {
      fused.userData.accessory = bucket.accessory;
      fused.userData.accessoryLabel = bucket.accessoryLabel ?? bucket.accessory;
    }
    if (bucket.panelRole) fused.userData.panelRole = bucket.panelRole;
    if (bucket.explodeDir) fused.userData.explodeDir = bucket.explodeDir;
    fused.userData.componentId = root.userData.id ??
      bucket.meshes[0].userData.componentId;
    bucket.anchor.add(fused);
    for (const mesh of bucket.meshes) {
      mesh.removeFromParent();
      if (!mesh.geometry.userData.shared) mesh.geometry.dispose();
      const left = (refs.get(mesh.material) ?? 1) - 1;
      refs.set(mesh.material, left);
      if (left <= 0) mesh.material.dispose();
    }
  }
  return root;
}

// Ventilador suelto PCM-017/013: perfil por id (pro_axis, pro_prism,
// pro_slim 15 mm, pro_thick 30 mm, pro_wide 140...) o tamaño histórico
// 120/140. Valida marco/grosor/rotor y holgura real del emplazamiento
// sin deformar; si no cabe o no está publicado, null + onReject y el
// procedural/fallback publicado permanece (un visible por placement).
export async function tryLoadGlbFan(sizeOrProfile, placement,
    { fetchImpl = fetch, signal, onReject, lod = 0, rightsContext } = {}) {
  const profileId = typeof sizeOrProfile === 'string' ? sizeOrProfile
    : selectFanProfile(placement) ?? (sizeOrProfile === 140 ? 'pro_wide' : 'pro_axis');
  const profile = FAN_PROFILES[profileId];
  const base = A(profileId + '@1.0') ??
    A(sizeOrProfile === 140 ? 'fan_140__grafito@1.0' : 'fan_120__grafito@1.0');
  const entry = lodVariant(base, lod);
  try {
    check(base, 'Perfil de ventilador no catalogado');
    if (profile && placement) {
      const fit = fanFit(profileId, placement);
      check(fit.ok, 'Ventilador incompatible con envolvente ' + fit.reason);
    }
    const parsed = await readEntry(entry, fetchImpl, signal, rightsContext);
    const loaded = localFromGlb(parsed, entry, 'fan');
    const sizeMm = profile?.size[0] ?? sizeOrProfile;
    const depthMm = profile?.size[2] ?? 25;
    check(near(loaded.mm[0], sizeMm) && near(loaded.mm[1], sizeMm) &&
      near(loaded.mm[2], depthMm) && loaded.meta.fans.count === 1,
      'Marco/grosor/rotor de ventilador incompatible');
    const screws = connectorsOf(loaded.meta, 'screw');
    if (profile?.pitchMm && screws.length === 4) {
      const xs = screws.map(c => c.position_m[0] * 1000);
      check(near(Math.max(...xs) - Math.min(...xs), profile.pitchMm, .01),
        'Pitch de tornillos incompatible');
    }
    const c = placement.centerMm;
    if (placement.axis === 'y') place(loaded.local, [[1, 0, 0], [0, 0, -1], [0, 1, 0]], c);
    else if (placement.axis === 'x') place(loaded.local, [[0, 0, -1], [0, 1, 0], [1, 0, 0]], c);
    else place(loaded.local, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], c);
    tagGlbFan(loaded.local, placement, { entry }, profileId);
    loaded.local.userData.glb = true;
    return loaded.local;
  } catch (error) {
    if (!signal?.aborted) onReject?.(error.message);
    return null;
  }
}

/* Extremo de cable PCM-017 genérico: inserción +Z local hacia el
 * puerto, salida -Z hacia el mazo. seat = {posMm centro del cuerpo,
 * dirMm dirección de inserción, cableEndMm extremo del mazo}.
 * Valida perfil contra CABLE_SPECS, anclas reales de inserción/salida,
 * continuidad salida->mazo y orientación; si algo falla, null y el
 * terminal procedural permanece. Sin pinout ni modularidad deducida. */
export async function tryLoadGlbConnector(spec, seat,
    { fetchImpl = fetch, signal, onReject, lod = 0, rightsContext } = {}) {
  const assetId = CONNECTOR_ASSET_BY_SPEC[spec];
  try {
    check(assetId && validateConnectorProfile(assetId).ok,
      'Conector incompatible con CABLE_SPECS ' + spec);
    const entry = lodVariant(A(assetId + '@1.0'), lod);
    const parsed = await readEntry(entry, fetchImpl, signal, rightsContext);
    const loaded = localFromGlb(parsed, entry, 'cable');
    const profile = CONNECTOR_PROFILES[assetId];
    check(profile.size.every((v, i) => near(loaded.mm[i], v)),
      'Envolvente de conector incompatible');
    const plug = loaded.meta.connectors.find(c => c.type !== 'exit');
    const exit = connectorsOf(loaded.meta, 'exit')[0];
    check(plug?.axis === '+Z' && exit?.axis === '-Z',
      'Conector sin anclajes de inserción/salida');
    const dir = seat.dirMm ?? [0, 1, 0];
    const len = Math.hypot(...dir);
    check(len > .99 && len < 1.01, 'Dirección de inserción no unitaria');
    // Base dextrógira con Z local = dirección de inserción.
    const z = dir, helper = Math.abs(z[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
    const x = [helper[1] * z[2] - helper[2] * z[1],
      helper[2] * z[0] - helper[0] * z[2], helper[0] * z[1] - helper[1] * z[0]];
    const xl = Math.hypot(...x); x.forEach((v, i) => x[i] = v / xl);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2],
      z[0] * x[1] - z[1] * x[0]];
    place(loaded.local, [x, y, z], seat.posMm);
    const plugWorld = anchorWorld(loaded.local, plug.position_m);
    const exitWorld = anchorWorld(loaded.local, exit.position_m);
    if (seat.portMm) check(Math.hypot(...plugWorld.map((v, i) => v - seat.portMm[i])) <= 12,
      'Inserción de conector desalineada con el puerto');
    if (seat.cableEndMm) check(
      Math.hypot(...exitWorld.map((v, i) => v - seat.cableEndMm[i])) <= 18,
      'Salida de conector sin continuidad con el mazo');
    loaded.local.name = 'connector-' + spec + '-glb';
    loaded.local.userData = { glb: true, assetId: entry.id,
      version: entry.version, lod: entry.id.includes('__lod1') ? 1 : 0,
      sha256: entry.sha256, spec, plugMm: plugWorld, exitMm: exitWorld };
    return loaded.local;
  } catch (error) {
    if (!signal?.aborted) onReject?.(error.message);
    return null;
  }
}


// Terminal 16-pin PCM-013 sobre la GPU: base del conector en gpuTop,
// mazo hacia arriba; el procedural queda oculto solo si este carga.
export async function tryLoadGlbCable16(portMm, gpuTopYMm,
    { fetchImpl = fetch, signal, onReject, lod = 0, rightsContext } = {}) {
  // PCM-017 pro_gpu16 primero (23x14x30, inserción +Z hacia abajo en
  // el puerto, salida -Z hacia el mazo ascendente); si aún no está
  // transferido, terminal PCM-013 publicado. Recalcular al sustituir
  // GPU/LOD lo hace viewer.rebuildCables con renderedPorts.
  const pro = await tryLoadGlbConnector('gpu16', {
    posMm: [portMm[0], gpuTopYMm + 15, portMm[2]], dirMm: [0, -1, 0],
    portMm: [portMm[0], gpuTopYMm, portMm[2]],
    cableEndMm: [portMm[0], gpuTopYMm + 30, portMm[2]] },
    { fetchImpl, signal, lod, rightsContext });
  if (pro) { pro.name = 'gpu-terminal-16pin-glb'; return pro; }
  const entry = A('cable_16pin__grafito@1.0');
  try {
    const parsed = await readEntry(entry, fetchImpl, signal, rightsContext);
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

const CATEGORY_OF = { gpu: 'gpu', ram: 'ram', cooler: null, board: 'motherboard', cpu: 'cpu',
  case: 'case', psu: 'psu', ssd: 'ssd' };

export async function tryLoadGlb(params, { layout, model = null, registry = GLB_REGISTRY,
    fetchImpl = fetch, signal, onReject, lod = 0, rightsContext } = {}) {
  const entry = glbEntryFor(params?.id, registry);
  if (!entry || !layout || !ADAPTERS[params.type]) return null;
  const assets = entryAssets(entry, lod);
  const loaded = [], assetFallbacks = [];
  // NS019 ciclo9: el ventilador fallback publicado solo se descarga
  // si algún emplazamiento no admite el preferido PCM-017 (antes se
  // bajaba siempre junto a caja/AIO aunque nunca se renderizara).
  const fanFallbackNeeded = (() => {
    const i = assets.findIndex((a, idx) => /^fan_(120|140)__/.test(a.id) &&
      FAN_PROFILES[assets[idx - 1]?.id.replace('__lod1', '')]);
    if (i < 0 || !model) return true;
    const preferredId = assets[i - 1].id.replace('__lod1', '');
    const prefix = params.type === 'case' ? 'case-' : 'aio-';
    const placements = fanPlacements(model, layout)
      .filter(pl => pl.id.startsWith(prefix));
    return placements.some(pl => !fanFit(preferredId, pl).ok);
  })();
  try {
    for (const assetEntry of assets) {
      if (!fanFallbackNeeded && /^fan_(120|140)__/.test(assetEntry.id) &&
          FAN_PROFILES[assets[assets.indexOf(assetEntry) - 1]?.id.replace('__lod1', '')]) {
        loaded.push(null); continue;
      }
      try {
        const parsed = await readEntry(assetEntry, fetchImpl, signal, rightsContext);
        if (signal?.aborted) throw new Error('abortado');
        const expected = assetEntry.category ?? CATEGORY_OF[params.type];
        loaded.push({ entry: assetEntry, parsed, ...localFromGlb(parsed, assetEntry, expected) });
      } catch (error) {
        // Ventilador PCM-017 aún no transferido: no tumba la caja/AIO
        // GLB; se sustituye por el fan publicado del mismo tamaño y
        // el diagnóstico declara el fallback por activo.
        const profile = FAN_PROFILES[assetEntry.id.replace('__lod1', '')];
        if (signal?.aborted || assetEntry.category !== 'fan' || !profile) throw error;
        const fallback = lodVariant(A(profile.size[0] === 140
          ? 'fan_140__grafito@1.0' : 'fan_120__grafito@1.0'), lod);
        const parsed = await readEntry(fallback, fetchImpl, signal, rightsContext);
        loaded.push({ entry: fallback, parsed, ...localFromGlb(parsed, fallback, 'fan') });
        assetFallbacks.push({ requested: assetDiagnostic(assetEntry),
          rendered: assetDiagnostic(fallback),
          fallback: classifyGlbFallback(error.message) });
      }
    }
    // Clonar desde el parseo ya cargado, no desde la LRU: cargar varios
    // activos grandes puede expulsar de caché el primero antes de que el
    // adaptador clone sus ventiladores y tumbar toda la pieza a procedural.
    const load = {
      clone: item => localFromGlb(item.parsed, item.entry, item.meta.category).local,
    };
    await yieldToMain();
    const result = ADAPTERS[params.type](loaded, params, layout, model, load);
    const outer = new THREE.Group();
    outer.add(result.group ?? loaded[0].local);
    const fidelity = loaded[0].meta.fidelity === 'product-accurate' ? 'exacta-glb'
      : loaded[0].meta.fidelity === 'dimensional' ? 'parametrizada' : 'ilustrativa';
    outer.userData = { id: params.type, label: params.label, fidelity, params, glb: true,
      anchor: result.anchorMm.map(v => v / 1000),
      assets: assets.map(a => assetDiagnostic(a)),
      hosePortsMm: result.hosePortsMm ?? null,
      assetFallbacks: [...assetFallbacks, ...(result.assetFallbacks ?? [])],
      ports: result.ports ?? null,
      disclaimer: fidelity === 'exacta-glb' ? ''
        : 'Recreación ilustrativa. Consulta la ficha del fabricante para comprobar medidas.' };
    outer.traverse(o => { o.userData.componentId = params.type; });
    mergeStatic(outer);
    fuseVertexColors(outer, layout);
    outer.traverse(o => { o.userData.componentId = params.type; });
    return outer;
  } catch (error) {
    for (const item of loaded) if (item) disposeObject(item.local);
    if (!signal?.aborted) onReject?.(error.message);
    return null;
  }
}

/* NS021 laboratorio privado PCM-023/Noctua: registro solo-metadatos,
 * GLB fuera de public/ servidos por dev-server con BUILDER3D_LAB_DIR.
 * Derechos: experimental sí, distribución web/comercial NO (Noctua:
 * visualización autorizada ticket 362719, afiliación pendiente).
 * Sin laboratorio local -> 404 -> fallback procedural/PCM-017. */
export function labRights(entry) {
  if (entry.product) return noctuaRights(entry.product,
    { id: entry.id, version: entry.version, sha256: entry.sha256,
      identityVerified: true, geometryVerified: true });
  return rightsEntry({ assetId: entry.id, version: entry.version,
    sha256: entry.sha256, rightsHolder: 'PiezaClave Media Studio',
    license: entry.license, reviewState: 'restringido',
    fidelity: 'generic', identityVerified: true, geometryVerified: true,
    permissions: { experimentalUse: true, commercialDisplay: false,
      webDistribution: false, modification: false, glbConversion: false,
      aiUse: false } });
}
export async function tryLoadLabAsset(key, { lod = 0, fetchImpl = fetch,
    signal, onReject } = {}) {
  const entry = labAsset(key, lod);
  try {
    check(entry, 'Activo lab desconocido ' + key);
    assertAssetUsable(labRights(entry),
      { mode: 'experimental', territory: 'ES', asset: entry });
    const url = new URL('./lab/' + entry.file, import.meta.url);
    const bytes = await boundedBody(await fetchImpl(url,
      { signal, redirect: 'error', credentials: 'omit', mode: 'same-origin' }));
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    check(Array.from(digest, b => b.toString(16).padStart(2, '0')).join('')
      === entry.sha256, 'SHA-256 lab incorrecto');
    const parsed = parseGlb(bytes);
    const full = { ...entry, sourceCommit: entry.sourceCommit,
      license: entry.license };
    const loaded = localFromGlb(parsed, full, entry.category);
    loaded.local.userData = { glb: true, lab: true, assetId: entry.id,
      version: entry.version, lod, sha256: entry.sha256 };
    return { ...loaded, entry };
  } catch (error) {
    if (!signal?.aborted) onReject?.(error.message);
    return null;
  }
}
/* NS023 terminal lab genérico: inserción +Z local, ancho X local
 * sobre el eje de ancho declarado del asiento, plug asentado exacto
 * sobre el puerto (desplazamiento por ancla real, no centro). Si el
 * eje de ancho es paralelo a la inserción o el asiento no verifica,
 * null y queda el procedural. */
export async function tryLoadLabConnector(key, seat, opts = {}) {
  const loaded = await tryLoadLabAsset(key, opts);
  if (!loaded) return null;
  const { local, meta } = loaded;
  const plug = meta.connectors.find(c => c.type !== 'exit');
  const exit = connectorsOf(meta, 'exit')[0];
  if (plug?.axis !== '+Z' || exit?.axis !== '-Z') return null;
  const norm = v => { const l = Math.hypot(...v); return l > 1e-6 ? v.map(x => x / l) : null; };
  const z = norm(seat.insertionMm ?? [0, -1, 0]);
  let x = norm(seat.widthAxisMm ?? [0, 0, -1]);
  if (!z || !x) return null;
  const dot = x[0] * z[0] + x[1] * z[1] + x[2] * z[2];
  x = norm(x.map((v, i) => v - dot * z[i]));
  if (!x) return null;
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2],
    z[0] * x[1] - z[1] * x[0]];
  place(local, [x, y, z], seat.posMm);
  const plugWorld0 = anchorWorld(local, plug.position_m);
  const shift = seat.posMm.map((v, i) => (v - plugWorld0[i]) / 1000);
  local.position.add(new THREE.Vector3(...shift));
  local.updateMatrixWorld(true);
  const plugWorld = anchorWorld(local, plug.position_m);
  const exitWorld = anchorWorld(local, exit.position_m);
  const seatErrorMm = Math.hypot(...plugWorld.map((v, i) => v - seat.posMm[i]));
  if (seatErrorMm > .5) return null;
  local.name = 'lab-terminal-' + key;
  Object.assign(local.userData, { plugMm: plugWorld, exitMm: exitWorld,
    seatErrorMm, labKey: key });
  return local;
}
// Terminal lab PCM-023 sobre asiento GPU 12+4. NS023: base corregida
// (ancho X local -> -Z mundo, largo del socket; antes cruzado 90°
// sobre la huella 15x27). Signo del latch sin resolver: no se declara.
export async function tryLoadLabGpuTerminal(portMm, gpuTopYMm, opts = {}) {
  const terminal = await tryLoadLabConnector('gpu16',
    { posMm: [portMm[0], gpuTopYMm, portMm[2]],
      insertionMm: [0, -1, 0], widthAxisMm: [0, 0, -1] }, opts);
  if (terminal) terminal.name = 'gpu-terminal-16pin-glb';
  return terminal;
}
/* NS023 accesorio/Noctua lab opt-in con ancla existente: coloca el
 * activo centrado en placement.centerMm con eje declarado; sin
 * ancla verificada no se monta (null -> procedural). */
export async function tryLoadLabAccessory(key, placement, opts = {}) {
  const loaded = await tryLoadLabAsset(key, opts);
  if (!loaded || !placement?.centerMm) return null;
  const { local } = loaded;
  if (placement.axis === 'y')
    place(local, [[1, 0, 0], [0, 0, -1], [0, 1, 0]], placement.centerMm);
  else if (placement.axis === 'x')
    place(local, [[0, 0, -1], [0, 1, 0], [1, 0, 0]], placement.centerMm);
  else place(local, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], placement.centerMm);
  local.name = 'lab-accessory-' + key;
  local.userData.labKey = key;
  return local;
}
export { LAB_ASSETS };
