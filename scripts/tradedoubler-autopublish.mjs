// Refresco automático sin GitHub Actions:
// Descarga PCBox y Beep, regenera public/price-data.js en un worktree temporal
// sobre origin/main, ejecuta npm run check y hace push solo si cambió.
//
// Lee credenciales desde variables de entorno o macOS Keychain
// (servicio "piezaclave-tradedoubler", cuentas "token" y "publisherId").
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdirSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const repoRoot=fileURLToPath(new URL('../',import.meta.url));
const KEYCHAIN_SERVICE='piezaclave-tradedoubler';

function readKeychain(account){
  try{
    return execFileSync('security',['find-generic-password','-s',KEYCHAIN_SERVICE,'-a',account,'-w'],{
      encoding:'utf8',stdio:['ignore','pipe','ignore']
    }).trim();
  }catch{
    return '';
  }
}

function run(cmd,args,{cwd=repoRoot,env=process.env,inherit=false}={}){
  return execFileSync(cmd,args,{
    cwd,env,
    encoding:'utf8',
    stdio:inherit?'inherit':['ignore','pipe','pipe']
  });
}

async function main(){
  const dryRun=process.argv.includes('--dry-run');
  const force=process.argv.includes('--force');
  const token=(process.env.TRADEDOUBLER_TOKEN||readKeychain('token')).trim();
  const publisherId=(process.env.TRADEDOUBLER_PUBLISHER_ID||readKeychain('publisherId')).trim();
  if(!token||!publisherId){
    throw Error('Faltan credenciales de TradeDoubler en el entorno o en macOS Keychain ('+KEYCHAIN_SERVICE+').');
  }

  const worktree=join(tmpdir(),'piezaclave-price-sync-'+randomUUID());
  mkdirSync(worktree,{recursive:true,mode:0o700});
  let addedWorktree=false;
  try{
    console.log('['+new Date().toISOString()+'] Sincronizando precios TradeDoubler (PCBox y Beep)...');
    run('git',['fetch','origin','main']);
    run('git',['worktree','add','--detach',worktree,'origin/main']);
    addedWorktree=true;
    symlinkSync(join(repoRoot,'node_modules'),join(worktree,'node_modules'),'dir');

    const syncArgs=['scripts/tradedoubler-sync.mjs','--write-public','--max-age-hours','36'];
    if(force)syncArgs.push('--force');
    const syncOut=run(process.execPath,syncArgs,{
      cwd:worktree,
      env:{...process.env,TRADEDOUBLER_TOKEN:token,TRADEDOUBLER_PUBLISHER_ID:publisherId}
    });
    console.log(syncOut.trim());

    const diff=run('git',['status','--porcelain','--','public/price-data.js'],{cwd:worktree}).trim();
    if(!diff){
      console.log('Sin cambios en public/price-data.js.');
      return;
    }

    run(process.execPath,['scripts/check.mjs'],{cwd:worktree,inherit:true});
    if(dryRun){
      console.log('Dry-run completado: validado sin commit ni push.');
      return;
    }

    run('git',['add','public/price-data.js'],{cwd:worktree});
    run('git',['commit','-m','Actualizar precios de PCBox y Beep (TradeDoubler)'],{cwd:worktree});
    run('git',['push','origin','HEAD:main'],{cwd:worktree,inherit:true});
    console.log('['+new Date().toISOString()+'] public/price-data.js publicado en origin/main.');
  }finally{
    if(addedWorktree){
      try{run('git',['worktree','remove','--force',worktree]);}catch{/* limpieza best-effort */}
    }
    rmSync(worktree,{recursive:true,force:true});
  }
}

main().catch(err=>{
  console.error('['+new Date().toISOString()+'] Error:',err?.message??err);
  process.exitCode=1;
});
