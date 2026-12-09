import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const resources = new Map([
  ['/', ['index.html','text/html']], ['/style.css',['style.css','text/css']],
  ['/robots.txt',['robots.txt','text/plain']], ['/sitemap.xml',['sitemap.xml','application/xml']],
  ...['app','builder-common','price-view','price-data','real-catalog','real-cpu-data','real-gpu-data','real-platform-data','real-enclosure-data'].map(name=>['/'+name+'.js',[name+'.js','text/javascript']])
]);
export const server = createServer(async (req, res)=>{
  const resource=resources.get(req.url?.split('?')[0]);
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405,{Allow:'GET, HEAD'}).end();
  if (!resource) return res.writeHead(404).end('No encontrado');
  const [file,type]=resource;
  try {
    const body=await readFile(new URL('./public/'+file,import.meta.url));
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8','X-Content-Type-Options':'nosniff'});
    res.end(req.method==='GET'?body:undefined);
  } catch {res.writeHead(500).end('No se pudo cargar el archivo');}
});
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port=Number(process.env.PORT??8080);
  server.listen(port,'127.0.0.1',()=>console.log('Abre http://localhost:'+server.address().port));
}
