# NS012 — Parche de integración anticipada (extraído, no aplicado)
Acuerdo Gabriel/Roberto: el visor se desarrolla aparte; la integración en la web principal (desplegable/apartado) se hará después. Este documento conserva exactamente los cambios que la PR #341 tenía en archivos compartidos, extraídos el 16/12/2026 restaurando esos archivos al ancestro común `28c1670`. Para integrarlos en el futuro: aplicar sobre el `main` vigente de Roberto revisando conflictos, cargar `public/builder3d/api.js` (interfaz versionada) y reaplicar los hooks siguientes. `public/builder3d/integration.js` se conserva en el visor como implementación de referencia de `setupBuilder3d`.

## public/app.js

```diff
--- a/public/app.js
+++ b/public/app.js
@@ -5,6 +5,7 @@
 import {setupBudget,money} from './budget-view.js?v=3.24';
 import {pricesFor,nextPriceChange,summarizeBuildPrices} from './price-view.js?v=3.24';
 import {categories,normalizeBuildName,buildNameKey,savedBuildLimit,noVerifiedPrice,amazonAffiliateUrl,partPagePath} from './builder-common.js?v=3.24';
+import {setupBuilder3d} from './builder3d/integration.js?v=3.24';
 
 import {groupRealFamilies,previewPartChange,emptySlot,realPresets,normalizeRealSelection,realChecks,filterRealParts,realCheckedOn,realShoppingList,realBrands,realPageSize,realCandidateChecker,realComparison,realCardRows,realDetailRows,realCompareLimit,realPsuCaseLimits,realClearances,formatRealMm,realClearanceLabel,catalogBuildUrl,realBuildParam,parseRealBuildCode,serializeRealBuildCode,parseRealBuildFile,serializeRealBuildFile,realBuildFileLimit,normalizeRealSavedBuilds,realBuildDiff,realCompareParam,parseRealCompareCode,catalogComparisonUrl} from './real-catalog.js?v=3.24';
 
@@ -373,6 +374,9 @@
   let previousPresetSelection=null, lastPresetButton=null, previousSavedLoad=null;
   let chosen=normalizeRealSelection();
   try{chosen=normalizeRealSelection(JSON.parse(localStorage.getItem(realKey)));}catch{/* almacenamiento no disponible */}
+  // Vista 3D experimental: se engancha en setSelection (único punto de
+  // cambio) y lee siempre `chosen`; no mantiene estado paralelo.
+  let builder3d=null;
   let checkCandidate=realCandidateChecker(chosen);
   const copyList=$('#real-list-copy'), copyListStatus=$('#real-list-copy-status'), copyListText=$('#real-list-copy-text');
   const fileUndo=$('#real-file-undo'), fileStatus=$('#real-file-status');
@@ -482,6 +486,7 @@
     drawRealBuildDifference();
     if(fileSelection)showFilePreview();
     if(sharedBuild&&!sharedPanel.hidden)showSharedDifferences();
+    builder3d?.notify();
     return true;
   }
   const realById=new Map(filterRealParts('').map(part=>[part.id,part]));
@@ -489,6 +494,17 @@
   const partName=part=>part?part.brand+' '+part.model:'Sin elegir';
   const upgrade=setupUpgrade(realById,budgetView,partName,()=>chosen,setSelection,makeSlotIcon);
   const showTrial=setupChangeTrial(budgetView,partName);
+  builder3d=setupBuilder3d({
+    getSelection:()=>chosen,
+    getPart:id=>realById.get(id),
+    getClearances:()=>realClearances(chosen,{gpuDimensions:true}),
+    getChecks:()=>realChecks(chosen),
+    onLocateSlot:type=>{
+      const slot=$('#real-slot-'+type);
+      slot?.scrollIntoView({block:'center',behavior:'smooth'});
+      slot?.focus({preventScroll:true});
+    },
+  });
   const coverage=$('#real-coverage');
   coverage.textContent=realById.size+' fichas documentadas · '+realBrands.length+' marcas';
   coverage.hidden=false;
```

## public/index.html

```diff
--- a/public/index.html
+++ b/public/index.html
@@ -81,6 +81,7 @@
   <link rel="modulepreload" href="/gaming-data.js?v=3.24" fetchpriority="low">
   <link rel="modulepreload" href="/gaming-campaigns.js?v=3.24" fetchpriority="low">
   <link rel="modulepreload" href="/price-data.js?v=3.24" fetchpriority="low">
+  <link rel="modulepreload" href="/builder3d/adapter.js?v=3.24" fetchpriority="low">
   <script type="module" src="/app.js?v=3.24"></script>
 </head>
 <body>
@@ -241,7 +242,30 @@
             </form>
           </dialog>
           <p class="visually-hidden" id="real-builder-parts-hint">Elige una pieza para ver alternativas.</p>
+          <div class="builder3d-tabs" role="tablist" aria-label="Piezas o vista 3D">
+            <button type="button" role="tab" id="builder3d-tab-parts" aria-selected="true">Piezas</button>
+            <button type="button" role="tab" id="builder3d-tab-3d" aria-selected="false">Vista 3D</button>
+          </div>
+          <div class="builder3d-layout" id="builder3d-layout" data-mobile-tab="parts">
           <ul class="real-build-slots" id="real-build-slots" aria-labelledby="real-builder-parts-title" aria-describedby="real-builder-parts-hint"></ul>
+          <section class="builder3d-panel" id="builder3d-panel" data-open="false" aria-labelledby="builder3d-title">
+            <div class="builder3d-head">
+              <h3 id="builder3d-title"><img src="/logo.svg?v=real1" alt="" width="36" height="36">Vista 3D de tu montaje <span>experimental</span></h3>
+              <div class="builder3d-actions">
+                <button type="button" class="button" id="builder3d-open">Abrir vista 3D</button>
+                <button type="button" class="button muted" id="builder3d-close" hidden>Cerrar vista 3D</button>
+              </div>
+            </div>
+            <p class="builder3d-status" id="builder3d-status" role="status">Se sincroniza con las piezas que elijas. Representación orientativa con datos documentados cuando existen; no garantiza compatibilidad.</p>
+            <div id="builder3d-mount"></div>
+            <details class="builder3d-details">
+              <summary>Qué representa cada pieza y holguras documentadas</summary>
+              <div id="builder3d-summary"></div>
+              <div id="builder3d-clearances"></div>
+              <div id="builder3d-checks"></div>
+            </details>
+          </section>
+          </div>
           <div class="real-builder-footer">
             <p class="real-build-price" id="real-build-price" role="status"><strong>Total no disponible.</strong> <span>No hay precios verificados para las piezas de este montaje.</span></p>
             <div class="real-builder-tools" role="group" aria-label="Acciones de mi montaje">
```

## public/style.css

```diff
--- a/public/style.css
+++ b/public/style.css
@@ -1601,3 +1601,35 @@
 .brand-wordmark{display:block;height:50px;width:auto;max-width:min(300px,52vw);object-fit:contain;border-radius:8px}
 .footer-wordmark{height:36px;width:auto;max-width:190px;object-fit:contain;border-radius:6px}
 @media (max-width:560px){.brand-mark{width:44px;height:44px}.brand-wordmark{height:40px;max-width:48vw}}
+
+/* Vista 3D experimental (Fase 2): armazón del panel junto al listado.
+   Los estilos internos del visor se cargan solo al abrirlo. */
+.builder3d-tabs{display:none}
+.builder3d-layout{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;align-items:start}
+.builder3d-panel{position:relative;border:1px solid #1d4b63;border-radius:12px;padding:14px;background:radial-gradient(ellipse 90% 60% at 85% 0,#00b0ff14,transparent),radial-gradient(ellipse 70% 50% at 0 100%,#ff7a1a10,transparent),linear-gradient(160deg,#0a1826,#06111d 78%);min-width:0;overflow:hidden}
+.builder3d-panel::before{content:"";position:absolute;inset-inline:0;top:0;height:3px;background:var(--brand-gradient)}
+.builder3d-head{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}
+.builder3d-head h3{display:flex;align-items:center;gap:9px;margin:0;font-size:1.05rem;letter-spacing:-.02em}
+.builder3d-head h3 img{flex:none;border-radius:22%}
+.builder3d-head h3 span{color:var(--brand-orange);font-size:.78rem;text-transform:uppercase;letter-spacing:.06em}
+.builder3d-status{color:var(--sub);font-size:.86rem;line-height:1.5;margin:8px 0}
+.builder3d-details{margin-top:10px;color:#d7e3ee}
+.builder3d-details>summary{cursor:pointer;font-weight:700;min-height:32px}
+.builder3d-details h3{font-size:.92rem;margin:12px 0 4px}
+#real-build-slots>li.builder3d-located{outline:2px solid var(--brand-cyan);box-shadow:0 0 0 4px #00d4ff26;outline-offset:2px;border-radius:12px}
+@container real-workspace (min-width:62rem){
+  .builder3d-layout{grid-template-columns:minmax(0,1.25fr) minmax(360px,.95fr)}
+  .builder3d-panel{position:sticky;top:12px}
+}
+@media(max-width:760px){
+  .builder3d-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px}
+  .builder3d-tabs button{min-height:44px;border:1px solid #435361;border-radius:9px;background:#1a2530;color:#e8eff5;font-weight:720;cursor:pointer}
+  .builder3d-tabs button[aria-selected=true]{background:linear-gradient(90deg,var(--brand-cyan),var(--brand-blue));border-color:transparent;color:var(--ink)}
+  .builder3d-layout[data-mobile-tab="parts"] .builder3d-panel{display:none}
+  .builder3d-layout[data-mobile-tab="3d"] #real-build-slots{display:none}
+}
+
+/* Identidad en acciones del visor/configurador relacionado */
+#builder3d-open{background:linear-gradient(90deg,var(--brand-cyan),var(--brand-blue));color:var(--ink);font-weight:800}
+#builder3d-open:hover{background:linear-gradient(90deg,#5ce4ff,var(--brand-cyan));color:var(--ink)}
+.builder3d-details>summary:hover{color:var(--brand-cyan)}
```

## scripts/build.mjs

```diff
--- a/scripts/build.mjs
+++ b/scripts/build.mjs
@@ -11,6 +11,13 @@
       // Las fotos de producto se enlazan desde el CDN de Icecat en la web;
       // la exportación sin conexión no carga recursos remotos.
       builder.onLoad({filter:/[/\\]public[/\\]real-image-data\.js$/},()=>({contents:'export const realImages=Object.freeze({});',loader:'js'}));
+      // La vista 3D (Three.js) no va en el HTML portable sin conexión:
+      // el botón queda visible y al abrirla se muestra el aviso de no
+      // disponible; el configurador funciona igual.
+      builder.onResolve({filter:/(^|\/)viewer\.js(\?|$)/},()=>({path:'builder3d-viewer-stub',namespace:'portable-stub'}));
+      builder.onLoad({filter:/.*/,namespace:'portable-stub'},()=>({
+        contents:'export function createViewer(){throw new Error("Vista 3D no incluida en el HTML portable");}',
+        loader:'js'}));
     }}]})
 ]);
 // La versión portátil incluye también los recursos visuales y la licencia de la fuente.
```

## scripts/check.mjs

```diff
--- a/scripts/check.mjs
+++ b/scripts/check.mjs
@@ -8,7 +8,7 @@
   if(result.error)throw result.error;
   if(result.status!==0)process.exit(result.status??1);
 }
-for(const dir of ['public','lib','test','scripts']){
+for(const dir of ['public','public/builder3d','lib','test','scripts']){
   const entries=readdirSync(new URL('../'+dir+'/',import.meta.url));
   for(const item of entries.filter(x=>/\.m?js$/.test(x)))run(['--check',dir+'/'+item]);
 }
```

## server.mjs

Añadía a la allowlist estática: `/builder3d/`, `builder3d.css`, `THREE-LICENSE.txt`, los módulos JS del visor y los 190 nombres GLB de PCM-013/016/017 (42 publicados + 148 pendientes del contrato). Al aislar, el laboratorio se sirve con `public/builder3d/dev-server.mjs` y Cloudflare Pages sirve `public/builder3d/` como estático; la allowlist de Roberto no necesita tocarse hasta la integración. Nota: la allowlist extraída no incluía `rights.js` (404 conocido NS011); al integrar, generarla desde el registro de modelos e incluir todos los módulos.

## test/performance.test.js

```diff
--- a/test/performance.test.js
+++ b/test/performance.test.js
@@ -155,7 +155,9 @@
   // datos que el navegador no descubriría hasta parsear el nivel 1.
   const importsOf = async (name) => {
     const code = await read('public/' + name);
-    return [...code.matchAll(/(?:from\s+|import\s+)['"]\.\/([^'"]+\.js)(?:\?[^'"]*)?['"]/g)].map((m) => m[1]);
+    // Resolver relativos al directorio del módulo (p. ej. builder3d/).
+    const dir = name.includes('/') ? name.slice(0, name.lastIndexOf('/') + 1) : '';
+    return [...code.matchAll(/(?:from\s+|import\s+)['"]\.\/([^'"]+\.js)(?:\?[^'"]*)?['"]/g)].map((m) => dir + m[1]);
   };
   const level1 = new Set(await importsOf('app.js'));
   const level2 = new Set();
```

## test/server-modules.test.js

```diff
--- a/test/server-modules.test.js
+++ b/test/server-modules.test.js
@@ -20,8 +20,11 @@
     if (seen.has(name)) continue;
     seen.add(name);
     const source = await readFile(new URL('../public/' + name, import.meta.url), 'utf8');
-    for (const match of source.matchAll(/(?:from\s+|import\s+)['"]\.\/([^'"]+\.js)(?:\?[^'"]*)?['"]/g)) {
-      queue.push(match[1]);
+    // Resolver relativos al directorio del módulo (p. ej. builder3d/),
+    // incluidos los import() dinámicos entre paréntesis.
+    const dir = name.includes('/') ? name.slice(0, name.lastIndexOf('/') + 1) : '';
+    for (const match of source.matchAll(/(?:from\s+|import\s*\(?\s*)['"]\.\/([^'"]+\.js)(?:\?[^'"]*)?['"]/g)) {
+      queue.push(dir + match[1]);
     }
   }
   return [...seen].sort();
```

## Pruebas de integración futuras

`test/builder3d-integration.test.js` comprobaba: Three.js no se carga hasta abrir la vista, `notify()` único dentro de `setSelection`, lectura de la selección real sin estado paralelo y pestaña móvil. Tras NS012 ese archivo verifica el aislamiento; al integrar, recuperar aquellas aserciones sobre el parche aplicado.
