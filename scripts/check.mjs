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
run(['scripts/catalog-coverage.mjs','--check']);
run(['scripts/component-pages.mjs']);
// Limitar procesos de pruebas evita que las suites DOM compitan con todos
// los núcleos del equipo por memoria y tiempo de ejecución.
run(['--test','--test-concurrency=4']);
