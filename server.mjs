import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const resources = new Map([
  ['/logo-fondo.svg',['logo-fondo.svg','image/svg+xml']], ['/torre.webp',['torre.webp','image/webp']], ['/piezas.webp',['piezas.webp','image/webp']],
  ['/manrope.woff2',['manrope.woff2','font/woff2']], ['/manrope-OFL.txt',['manrope-OFL.txt','text/plain']],
  ['/', ['index.html','text/html']], ['/style.css',['style.css','text/css']],
  ['/static.css',['static.css','text/css']],
  ['/robots.txt',['robots.txt','text/plain']], ['/sitemap.xml',['sitemap.xml','application/xml']],
  ['/favicon.svg',['favicon.svg','image/svg+xml']], ['/logo.svg',['logo.svg','image/svg+xml']],
  ['/logo-wordmark.svg',['logo-wordmark.svg','image/svg+xml']], ['/og-piezaclave.svg',['og-piezaclave.svg','image/svg+xml']], ['/favicon.ico',['favicon.ico','image/x-icon']],
  ['/og-image.png',['og-image.png','image/png']], ['/apple-touch-icon.png',['apple-touch-icon.png','image/png']],
  ['/404.html',['404.html','text/html']],
  ...['app','gaming','gaming-data','gaming-campaigns','cpu-gaming','change-trial','personal-budget','budget-view','builder-common','price-view','price-data','real-catalog','real-cpu-data','real-gpu-data','real-platform-data','real-enclosure-data','real-image-data'].map(name=>['/'+name+'.js',[name+'.js','text/javascript']]),
  // Vista 3D experimental: página de prueba y módulos cargados bajo demanda.
  ['/builder3d/',['builder3d/index.html','text/html']],
  ['/builder3d/builder3d.css',['builder3d/builder3d.css','text/css']],
  ['/builder3d/THREE-LICENSE.txt',['builder3d/THREE-LICENSE.txt','text/plain']],
  ...['integration','adapter','viewer','components','models','glb-parse','highlight','prefs','vendor-three.module.min'].map(name=>['/builder3d/'+name+'.js',['builder3d/'+name+'.js','text/javascript']]),
  ...['gpu_2fan-249__grafito__v1.0', 'gpu_3fan-316__grafito__v1.0', 'fan_120__grafito__v1.0', 'fan_140__grafito__v1.0', 'gpu_2fan-249__grafito__lod1__v1.0', 'gpu_3fan-316__grafito__lod1__v1.0', 'gpu_2fan-249__grafito__v1.1', 'ram_dimm-133__grafito__v1.0', 'aio_pump-72__grafito__v1.0', 'radiator_240__grafito__v1.0', 'radiator_360__grafito__v1.0', 'cooler_tower-158__grafito__v1.0', 'motherboard_atx__grafito__v1.0', 'case_mid__grafito__v1.0', 'psu_150__grafito__v1.0', 'ssd_m2-2280__grafito__v1.0', 'cable_16pin__grafito__v1.0', 'gpu_3fan-330__blanco__v1.0', 'gpu_3fan-330__blanco__lod1__v1.0', 'fan_120__grafito__lod1__v1.0', 'motherboard_atx__grafito__lod1__v1.0', 'ram_dimm-133__grafito__lod1__v1.0', 'case_mid__grafito__lod1__v1.0', 'cooler_tower-158__grafito__lod1__v1.0', 'psu_150__grafito__lod1__v1.0', 'aio_pump-72__grafito__lod1__v1.0', 'radiator_360__grafito__lod1__v1.0', 'fan_140__grafito__lod1__v1.0', 'radiator_240__grafito__lod1__v1.0', 'ssd_m2-2280__grafito__lod1__v1.0', 'case_air__black__v1.0', 'case_air__black__lod1__v1.0', 'case_vista__white__v1.0', 'case_vista__white__lod1__v1.0', 'case_nano__black__v1.0', 'case_nano__black__lod1__v1.0', 'case_line__black__v1.0', 'case_line__black__lod1__v1.0', 'case_max__black__v1.0', 'case_max__black__lod1__v1.0', 'case_core__white__v1.0', 'case_core__white__lod1__v1.0', 'pf_itx__v1.0', 'pf_itx__lod1__v1.0', 'pf_matx__v1.0', 'pf_matx__lod1__v1.0', 'pf_sfx__v1.0', 'pf_sfx__lod1__v1.0', 'pf_low__v1.0', 'pf_low__lod1__v1.0', 'pf_am4__v1.0', 'pf_am4__lod1__v1.0', 'pf_am5__v1.0', 'pf_am5__lod1__v1.0', 'pf_lga1700__v1.0', 'pf_lga1700__lod1__v1.0', 'pf_lpx__v1.0', 'pf_lpx__lod1__v1.0', 'pf_v5__v1.0', 'pf_v5__lod1__v1.0', 'pf_vrgb__v1.0', 'pf_vrgb__lod1__v1.0', 'pf_pro__v1.0', 'pf_pro__lod1__v1.0', 'pf_titanium__v1.0', 'pf_titanium__lod1__v1.0', 'pf_fan120_pwm_black__v1.0', 'pf_fan120_pwm_black__lod1__v1.0', 'pf_fan120_pwm_white__v1.0', 'pf_fan120_pwm_white__lod1__v1.0', 'pf_fan120_argb_black__v1.0', 'pf_fan120_argb_black__lod1__v1.0', 'pf_fan120_argb_white__v1.0', 'pf_fan120_argb_white__lod1__v1.0', 'pf_fan120_frame_black__v1.0', 'pf_fan120_frame_black__lod1__v1.0', 'pf_fan120_frame_white__v1.0', 'pf_fan120_frame_white__lod1__v1.0', 'pf_fan120_reverse_black__v1.0', 'pf_fan120_reverse_black__lod1__v1.0', 'pf_fan120_reverse_white__v1.0', 'pf_fan120_reverse_white__lod1__v1.0', 'pf_fan120_mirror_black__v1.0', 'pf_fan120_mirror_black__lod1__v1.0', 'pf_fan120_lcd_black__v1.0', 'pf_fan120_lcd_black__lod1__v1.0', 'pf_fan120_modular_black__v1.0', 'pf_fan120_modular_black__lod1__v1.0', 'pf_fan120_slim_black__v1.0', 'pf_fan120_slim_black__lod1__v1.0', 'pf_fan120_thick_black__v1.0', 'pf_fan120_thick_black__lod1__v1.0', 'pf_fan140_pwm_black__v1.0', 'pf_fan140_pwm_black__lod1__v1.0', 'pf_fan140_pwm_white__v1.0', 'pf_fan140_pwm_white__lod1__v1.0', 'pf_fan140_argb_black__v1.0', 'pf_fan140_argb_black__lod1__v1.0', 'pf_fan140_argb_white__v1.0', 'pf_fan140_argb_white__lod1__v1.0', 'pf_fan140_frame_black__v1.0', 'pf_fan140_frame_black__lod1__v1.0', 'pf_fan140_frame_white__v1.0', 'pf_fan140_frame_white__lod1__v1.0', 'pf_fan140_reverse_black__v1.0', 'pf_fan140_reverse_black__lod1__v1.0', 'pf_fan140_reverse_white__v1.0', 'pf_fan140_reverse_white__lod1__v1.0', 'pf_fan140_mirror_black__v1.0', 'pf_fan140_mirror_black__lod1__v1.0', 'pf_fan140_lcd_black__v1.0', 'pf_fan140_lcd_black__lod1__v1.0', 'pf_fan140_modular_black__v1.0', 'pf_fan140_modular_black__lod1__v1.0', 'pf_fan140_slim_black__v1.0', 'pf_fan140_slim_black__lod1__v1.0', 'pf_fan140_thick_black__v1.0', 'pf_fan140_thick_black__lod1__v1.0', 'pf_platinum__v1.0', 'pf_platinum__lod1__v1.0', 'pf_beast__v1.0', 'pf_beast__lod1__v1.0', 'pf_flare__v1.0', 'pf_flare__lod1__v1.0', 'pf_z5__v1.0', 'pf_z5__lod1__v1.0', 'pf_dual228__v1.0', 'pf_dual228__lod1__v1.0', 'pf_triple304__v1.0', 'pf_triple304__lod1__v1.0', 'pro_axis__v1.0', 'pro_axis__lod1__v1.0', 'pro_force__v1.0', 'pro_force__lod1__v1.0', 'pro_prism__v1.0', 'pro_prism__lod1__v1.0', 'pro_vault__v1.0', 'pro_vault__lod1__v1.0', 'pro_wide__v1.0', 'pro_wide__lod1__v1.0', 'pro_snow__v1.0', 'pro_snow__lod1__v1.0', 'pro_reverse__v1.0', 'pro_reverse__lod1__v1.0', 'pro_slim__v1.0', 'pro_slim__lod1__v1.0', 'pro_thick__v1.0', 'pro_thick__lod1__v1.0', 'pro_lcd__v1.0', 'pro_lcd__lod1__v1.0', 'pro_dual249__v1.0', 'pro_dual249__lod1__v1.0', 'pro_triple316__v1.0', 'pro_triple316__lod1__v1.0', 'pro_ice330__v1.0', 'pro_ice330__lod1__v1.0', 'pro_dimm__v1.0', 'pro_dimm__lod1__v1.0', 'pro_pump__v1.0', 'pro_pump__lod1__v1.0', 'pro_rad240__v1.0', 'pro_rad240__lod1__v1.0', 'pro_rad360__v1.0', 'pro_rad360__lod1__v1.0', 'pro_tower__v1.0', 'pro_tower__lod1__v1.0', 'pro_atx__v1.0', 'pro_atx__lod1__v1.0', 'pro_atx24__v1.0', 'pro_atx24__lod1__v1.0', 'pro_eps__v1.0', 'pro_eps__lod1__v1.0', 'pro_pcie__v1.0', 'pro_pcie__lod1__v1.0', 'pro_gpu16__v1.0', 'pro_gpu16__lod1__v1.0', 'pro_satap__v1.0', 'pro_satap__lod1__v1.0', 'pro_satad__v1.0', 'pro_satad__lod1__v1.0', 'pro_pwm__v1.0', 'pro_pwm__lod1__v1.0', 'pro_argb__v1.0', 'pro_argb__lod1__v1.0', 'pro_rgb__v1.0', 'pro_rgb__lod1__v1.0', 'pro_usb__v1.0', 'pro_usb__lod1__v1.0', 'pro_audio__v1.0', 'pro_audio__lod1__v1.0'].map(name=>['/builder3d/models/'+name+'.glb',['builder3d/models/'+name+'.glb','model/gltf-binary']])
]);
// Páginas estáticas generadas por scripts/generate-static.mjs: se sirven
// desde public/ cuando existen (en producción las genera el build).
const staticPage=/^\/(procesadores|tarjetas-graficas|placas-base|memoria-ram|almacenamiento|fuentes-de-alimentacion|cajas|disipadores|guias)(?:\/[a-z0-9-]+)?\/$/;
export const server = createServer(async (req, res)=>{
  const path=req.url?.split('?')[0];
  const resource=resources.get(path)??(staticPage.test(path)?[path.slice(1)+'index.html','text/html']:undefined);
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405,{Allow:'GET, HEAD'}).end();
  if (!resource) {
    try {
      const body=await readFile(new URL('./public/404.html',import.meta.url));
      res.writeHead(404,{'Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff'});
      return res.end(req.method==='GET'?body:undefined);
    } catch {return res.writeHead(404).end('No encontrado');}
  }
  const [file,type]=resource;
  try {
    const body=await readFile(new URL('./public/'+file,import.meta.url));
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8','X-Content-Type-Options':'nosniff'});
    res.end(req.method==='GET'?body:undefined);
  } catch {
    if (!staticPage.test(path)) return res.writeHead(500).end('No se pudo cargar el archivo');
    try {
      const body=await readFile(new URL('./public/404.html',import.meta.url));
      res.writeHead(404,{'Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff'});
      res.end(req.method==='GET'?body:undefined);
    } catch {res.writeHead(404).end('No encontrado');}
  }
});
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port=Number(process.env.PORT??8080);
  server.listen(port,'127.0.0.1',()=>console.log('Abre http://localhost:'+server.address().port));
}
