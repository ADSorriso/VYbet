const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
class Element{
 constructor(){this.innerHTML='';this.textContent='';this.value='';this.open=false;this.hidden=false;this.disabled=false;this.style={};this.dataset={};this.classList={add(){},remove(){},toggle(){}};}
 addEventListener(){} querySelector(){return null;} querySelectorAll(){return [];} setAttribute(){} showModal(){this.open=true;} close(){this.open=false;} scrollIntoView(){}
}
const elements=new Map(),store=new Map();
const document={querySelector(selector){if(!elements.has(selector))elements.set(selector,new Element);if(selector==='.top-actions')return null;return elements.get(selector);},querySelectorAll(){return[];},addEventListener(){}};
const context=vm.createContext({document,window:{innerWidth:1440,VYBET_API_URL:'https://backend.example.invalid'},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},crypto:require('node:crypto').webcrypto,setTimeout:()=>0,clearTimeout:()=>{},confirm:()=>true,console});
for(const f of ['auth.js','data.js','app.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..','frontend/js',f),'utf8'),context,{filename:f});
const run=s=>vm.runInContext(s,context);
assert.equal(run('games.length'),4);
assert.match(run('$("#casino-grid").innerHTML'),/Black 21/);
run('setFilter("Slots")');assert.match(run('$("#casino-grid").innerHTML'),/Neon Reels/);assert.doesNotMatch(run('$("#casino-grid").innerHTML'),/Black 21/);
run('setFilter("Todos"); $("#search").value="dados";renderCatalog()');assert.match(run('$("#casino-grid").innerHTML'),/Dados Turbo/);assert.doesNotMatch(run('$("#casino-grid").innerHTML'),/Neon Reels/);
run('$("#search").value="";renderCatalog(); state.favorites=["black-21"];setFilter("Favoritos")');assert.match(run('$("#casino-grid").innerHTML'),/Black 21/);assert.doesNotMatch(run('$("#casino-grid").innerHTML'),/Neon Reels/);
run('openGame("neon-reels");$("#stake").value="10";randomInt=()=>0;playRound()');
assert.equal(run('state.balance'),1040);assert.equal(run('state.history[0].returned'),50);
run('openGame("emerald-wheel");$("#stake").value="10";$("#choice").value="green";playRound()');
assert.equal(run('state.balance'),1050);
run('openGame("turbo-dice");$("#stake").value="10";$("#choice").value="low";playRound()');
assert.equal(run('state.balance'),1060);
run('openGame("black-21");$("#stake").value="10";playRound();if(blackjack)stand()');
assert.equal(run('state.history.length'),4);assert.equal(run('pending'),null);
const bal=run('state.balance');
run('openGame("black-21");$("#stake").value="10";startRound();closePage()');
assert.equal(run('state.balance'),bal);
run('openGame("neon-reels");$("#stake").value="101";playRound()');
assert.equal(run('state.balance'),bal);assert.equal(run('state.history.length'),4);
run('saveState();state=readState()');assert.equal(run('state.balance'),bal);assert.equal(run('state.history.length'),4);
run('saveSession({access_token:"test"},{id:"test-id"});');assert.equal(run('state.balance'),1000);assert.equal(run('state.history.length'),0);
run('saveSession(null)');assert.equal(run('state.balance'),bal);
const html=fs.readFileSync(path.join(__dirname,'..','frontend/index.html'),'utf8');
for(const [,file] of html.matchAll(/(?:src|href)="([^"#]+\.(?:js|css))"/g))assert.ok(fs.existsSync(path.join(__dirname,'..','frontend',file)));
assert.doesNotMatch(html,/futebol|cupom|esportes/i);
assert.doesNotMatch(fs.readFileSync(path.join(__dirname,'..','frontend/js/app.js'),'utf8'),/\/api\/(football|bets)/);
console.log('PASS: scripts carregados, regras das quatro demos, créditos, cancelamento, rejeição de valor inválido, favoritos, busca, histórico e isolamento local por conta.');
