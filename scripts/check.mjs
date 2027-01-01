import {readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
function run(args){
  const result=spawnSync(process.execPath,args,{cwd:root,stdio:'inherit'});
  if(result.error)throw result.error;
  if(result.status!==0)process.exit(result.status??1);
}
for(const dir of ['public','lib','test','scripts']){
  const entries=readdirSync(new URL('../'+dir+'/',import.meta.url));
  for(const item of entries.filter(x=>/\.m?js$/.test(x)))run(['--check',dir+'/'+item]);
}
run(['--check','server.mjs']);
run(['node_modules/eslint/bin/eslint.js','.']);
run(['node_modules/prettier/bin/prettier.cjs','--check','.prettierrc.json','eslint.config.mjs','public/dom-utils.js','public/upgrade-view.js','public/real-photo-view.js','public/photo-viewer.js','public/photo-framing.js','public/real-price-view.js','public/quick-search-view.js','public/shopping-list-view.js','public/conflict-fix.js','public/guided-build.js','public/bought-parts.js','public/priced-alternatives.js','public/total-bar.js','public/modal-back.js','public/fit-for.js','public/output-actions.js','public/gpu-models.js','public/part-facts.js','public/play-view.js','public/example-builds.js','public/budget-proposal.js',
  'public/gaming-proposal.js',
  'public/price-delta.js',
  'public/upgrade-easy.js',
  'public/performance-compare.js',
  'public/bottleneck.js',
  'public/bottleneck-page.js',
  'public/bottleneck.css',
  'public/compare-summary.js',
  'public/static-page.js',
  'public/assembly-guide.js',
  'public/share-view.js','public/build-difference.js','public/tab-sync.js','public/shared-build-view.js','public/fit-summary.js','public/games-view.js','public/search-intent.js','public/search-help.js','public/build-file-view.js',
  'public/build-name.js',
  'public/budget-start-view.js','public/saved-builds-view.js','public/comparison-view.js','public/catalog-cards-view.js','public/build-summary-view.js','public/presets-view.js','public/replacement-view.js','public/catalog-filters-view.js','public/card-focus.js']);
run(['scripts/catalog-spec-overlays.mjs']);
run(['scripts/catalog-coverage.mjs','--check']);
run(['scripts/component-pages.mjs']);
if(!process.argv.includes('--sin-pruebas'))run(['--test']);
