import {createHmac,randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';

export async function listDemos(page,env=process.env,request=fetch) {
  const key=env.SOFTBET_API_KEY, secret=env.SOFTBET_API_SECRET;
  if (!key?.startsWith('bc_live_') || !secret?.startsWith('bs_live_'))
    throw Error('Verifique SOFTBET_API_KEY e SOFTBET_API_SECRET no arquivo local.');
  const query={category:'slots',country:'BR',currency:'BRL',page:String(page),per_page:'100'};
  const headers={'X-API-Key':key,'X-Timestamp':String(Math.floor(Date.now()/1000)),'X-Nonce':randomUUID()};
  const fields={...query,...headers};
  const encode=s=>encodeURIComponent(s).replace(/%20/g,'+').replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
  const canonical=Object.keys(fields).sort().map(k=>encode(k)+'='+encode(fields[k])).join('&');
  headers['X-Sign']=createHmac('sha1',secret).update(canonical).digest('hex');
  const response=await request('https://api.softbet.io/api/v1/games/demos?'+new URLSearchParams(query),{
    headers,redirect:'error',signal:AbortSignal.timeout(10000)
  });
  if(!response.ok) throw Error('Softbet HTTP '+response.status);
  const {ok,data}=await response.json();
  if(ok!==true||!Array.isArray(data?.items)||data.currency_filtered===false||!Number.isSafeInteger(data.total))
    throw Error('Resposta ou filtro de moeda não confirmado.');
  const games=data.items.filter(g=>g.demo_available!==false && /^(pgsoft|pocketgamessoft|pragmaticplay)$/i.test(String(g.provider).replace(/[^a-z]/gi,'')))
    .map(({uuid,name,provider})=>({uuid,name,provider}));
  return {games,total:data.total,count:data.items.length};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try {
    const games=new Map();
    let seen=0;
    for(let page=1;page<=250;page++){
      const result=await listDemos(page);
      for(const game of result.games) games.set(game.uuid,game);
      seen+=result.count;
      if(seen>=result.total) break;
      if(!result.count||page===250) throw Error('Paginação incompleta.');
    }
    console.log(JSON.stringify({country:'BR',currency:'BRL',demoOnly:true,total:games.size,games:[...games.values()]},null,2));
  }catch(e){
    console.error(/^(Softbet HTTP \d{3}$|Verifique SOFTBET_|Resposta ou filtro|Paginação incompleta)/.test(e.message)?e.message:'Consulta indisponível. Confira a conexão.');
    process.exitCode=1;
  }
}
