import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const cli=fileURLToPath(new URL('../node_modules/@playwright/test/cli.js',import.meta.url));
const args=process.argv.slice(2);
const result=spawnSync(process.execPath,[cli,...args],{
  stdio:'inherit',
  env:{...process.env,PLAYWRIGHT_BROWSERS_PATH:process.env.PLAYWRIGHT_BROWSERS_PATH??'0'}
});
if(result.error)throw result.error;
process.exitCode=result.status??1;
