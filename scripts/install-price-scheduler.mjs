// Instala o desinstala un LaunchAgent en macOS para refrescar
// public/price-data.js cada 12 horas sin depender de GitHub Actions.
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,unlinkSync,writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const LABEL='es.piezaclavepc.prices';
const INTERVAL_SECONDS=12*3600;
const home=homedir();
const plistDir=join(home,'Library','LaunchAgents');
const plistPath=join(plistDir,LABEL+'.plist');
const logPath=join(home,'Library','Logs','piezaclave-prices.log');
const repoRoot=fileURLToPath(new URL('../',import.meta.url));
const scriptPath=fileURLToPath(new URL('./tradedoubler-autopublish.mjs',import.meta.url));
const uid=String(process.getuid?.()??'');

function plistXml(){
  const pathEnv='/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin';
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${process.execPath}</string>
    <string>${scriptPath}</string>
  </array>
  <key>WorkingDirectory</key>
  <string>${repoRoot}</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>${pathEnv}</string>
  </dict>
  <key>StartInterval</key>
  <integer>${INTERVAL_SECONDS}</integer>
  <key>RunAtLoad</key>
  <false/>
  <key>StandardOutPath</key>
  <string>${logPath}</string>
  <key>StandardErrorPath</key>
  <string>${logPath}</string>
</dict>
</plist>
`;
}

function launchctl(args,ignoreError=false){
  try{
    return execFileSync('launchctl',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
  }catch(err){
    if(ignoreError)return '';
    throw err;
  }
}

const mode=process.argv[2]??'--install';
if(process.platform!=='darwin'){
  console.error('Este instalador es para macOS (launchd). En Linux usa cron o systemd timer con scripts/tradedoubler-autopublish.mjs.');
  process.exit(1);
}

if(mode==='--uninstall'){
  launchctl(['bootout','gui/'+uid+'/'+LABEL],true);
  if(existsSync(plistPath))unlinkSync(plistPath);
  console.log('LaunchAgent desinstalado:',LABEL);
}else if(mode==='--status'){
  const out=launchctl(['print','gui/'+uid+'/'+LABEL],true);
  console.log(out?'Activo ('+LABEL+') · plist: '+plistPath+' · log: '+logPath:'No instalado ('+LABEL+')');
}else if(mode==='--install'){
  mkdirSync(plistDir,{recursive:true});
  mkdirSync(join(home,'Library','Logs'),{recursive:true});
  launchctl(['bootout','gui/'+uid+'/'+LABEL],true);
  writeFileSync(plistPath,plistXml(),'utf8');
  launchctl(['bootstrap','gui/'+uid,plistPath]);
  console.log('LaunchAgent instalado cada 12 h:',plistPath);
  console.log('Log:',logPath);
}else{
  console.error('Uso: node scripts/install-price-scheduler.mjs [--install | --status | --uninstall]');
  process.exit(1);
}
