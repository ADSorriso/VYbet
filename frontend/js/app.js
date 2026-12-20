'use strict';
const games=window.VYBET_GAMES;
const $=selector=>document.querySelector(selector);
const dialog=$('#page-dialog');
const pageContent=$('#page-content');
let currentCategory='Todos';
let currentGame=null, pending=null, blackjack=null;
let state, toastTimer;
function namespace(){return 'vybet_casino_demo_v1_'+(currentUser()?.id||'guest');}
function readState(){
  let data={};
  try{data=JSON.parse(localStorage.getItem(namespace())||'{}')||{};}catch{}
  return {balance:Number.isFinite(data.balance)&&data.balance>=0?data.balance:1000, history:Array.isArray(data.history)?data.history.slice(0,100):[], favorites:Array.isArray(data.favorites)?data.favorites:[]};
}
function saveState(){try{localStorage.setItem(namespace(),JSON.stringify(state));}catch{}renderBalance();}
function credit(value){return Number(value).toLocaleString('pt-BR',{maximumFractionDigits:2});}
function renderBalance(){$('#demo-balance').textContent=credit(state.balance);}
function showToast(msg){const t=$('#toast'),inline=$('#dialog-toast');clearTimeout(toastTimer);if(dialog.open){inline.textContent=msg;inline.hidden=false;toastTimer=setTimeout(()=>{inline.hidden=true;},3000);}else{t.textContent=msg;t.classList.add('show');toastTimer=setTimeout(()=>t.classList.remove('show'),3000);}}
function art(g){
  const values={
    reels:'<div class="reel-picture"><span>◆</span><span>★</span><span>◆</span></div><div class="art-line">NEON</div>',
    wheel:'<div class="mini-wheel"><i></i><b>VY</b></div><span class="wheel-tip">▼</span>',
    dice:'<span class="die art-die-one">⚄</span><span class="die art-die-two">⚂</span>',
    cards:'<div class="art-card art-card-back"><small>K</small>♦</div><div class="art-card art-card-front"><small>A</small>♠</div>'
  };
  return '<div class="game-art '+g.art+'"><span class="art-glow"></span>'+values[g.art]+'</div>';
}
function renderCatalog(){
  const q=$('#search').value.trim().toLocaleLowerCase('pt-BR');
  const filtered=games.filter(g=>(currentCategory==='Todos'||(currentCategory==='Favoritos'?state.favorites.includes(g.id):g.category===currentCategory))&&[g.name,g.category,g.subtitle].join(' ').toLocaleLowerCase('pt-BR').includes(q));
  $('#casino-grid').innerHTML=filtered.map(g=>'<article class="game-card">'+art(g)+'<button type="button" class="favorite '+(state.favorites.includes(g.id)?'selected':'')+'" data-fav="'+g.id+'" aria-label="Favoritar '+g.name+'" aria-pressed="'+state.favorites.includes(g.id)+'">'+(state.favorites.includes(g.id)?'★':'☆')+'</button><div class="game-meta"><small>'+g.category+'</small><h3>'+g.name+'</h3><p>'+g.subtitle+'</p><button class="play" data-game="'+g.id+'">Jogar demo <span>→</span></button></div></article>').join('');
  $('#empty').hidden=filtered.length>0;
  $('#catalog-count').textContent=filtered.length+(filtered.length===1?' jogo de demonstração':' jogos de demonstração');
  $('#catalog-heading').textContent=currentCategory==='Todos'?'Jogos em destaque':currentCategory;
  document.querySelectorAll('[data-filter]').forEach(btn=>{const active=btn.dataset.filter===currentCategory;btn.classList.toggle('active',active);btn.classList.toggle('on',active);btn.setAttribute('aria-pressed',String(active));});
}
function setFilter(cat){currentCategory=cat;renderCatalog();if(window.innerWidth<720)$('#catalog-heading').scrollIntoView({block:'start',behavior:'smooth'});}
function randomInt(max){
  const value=new Uint32Array(1), limit=2**32-(2**32%max);
  do{crypto.getRandomValues(value);}while(value[0]>=limit);
  return value[0]%max;
}
function refundPending(){
  if(pending){state.balance=Math.round((state.balance+pending.stake)*100)/100;pending=null;saveState();}
  blackjack=null;
}
function closePage(){refundPending();currentGame=null;if(dialog.open)dialog.close();}
dialog.addEventListener('close',()=>{refundPending();currentGame=null;});
$('#page-close').addEventListener('click',closePage);
dialog.addEventListener('click',e=>{if(e.target===dialog)closePage();});
function openDialog(){
  $('#dialog-toast').hidden=true;
  if(!dialog.open)dialog.showModal();
}
function titleBlock(title,description){return '<div class="account-head"><h1 id="page-title">'+title+'</h1><p>'+description+'</p></div>';}
function openGame(id){
  refundPending();
  const g=games.find(x=>x.id===id);if(!g)return;
  currentGame=g;blackjack=null;pageContent.dataset.view='game';
  const choices=g.id==='emerald-wheel'?'<label>Escolha<select id="choice"><option value="green">Verde</option><option value="black">Preto</option></select></label>':g.id==='turbo-dice'?'<label>Escolha<select id="choice"><option value="low">Abaixo de 7</option><option value="high">Acima de 7</option></select></label>':'';
  pageContent.innerHTML=titleBlock(g.name,'Somente créditos fictícios. '+g.description)+
  '<div class="game-stage '+g.art+'" id="game-stage"><span class="stage-symbol">'+g.mark+'</span><p>Pronto para jogar</p></div><div class="game-control"><label>Créditos da rodada<input id="stake" type="number" min="1" max="100" value="10" step="1" inputmode="numeric"></label>'+choices+'<button id="round-play" class="primary">Jogar</button></div><div id="blackjack-controls" class="blackjack-controls" hidden><button id="hit" class="primary">Comprar carta</button><button id="stand" class="outline">Parar</button></div><p id="game-result" role="status" aria-live="polite">Saldo de demonstração: '+credit(state.balance)+' créditos.</p>';
  $('#round-play').addEventListener('click',playRound);
  $('#hit').addEventListener('click',hit);$('#stand').addEventListener('click',stand);
  openDialog();
}
function startRound(){
  const stake=Number($('#stake').value);
  if(!Number.isInteger(stake)||stake<1||stake>100){showToast('Informe entre 1 e 100 créditos inteiros.');return null;}
  if(stake>state.balance){showToast('Créditos insuficientes.');return null;}
  if(pending)return null;
  pending={stake,game:currentGame.name};state.balance=Math.round((state.balance-stake)*100)/100;
  // Uma rodada de cartas não é persistida até resolver; fechar a janela devolve o valor.
  renderBalance();
  return pending;
}
function finishRound(returned,result){
  if(!pending)return;
  const stake=pending.stake, game=pending.game;
  state.balance=Math.round((state.balance+returned)*100)/100;
  state.history.unshift({game,stake,returned,result,date:new Date().toISOString()});
  state.history=state.history.slice(0,100);pending=null;saveState();
  $('#game-result').textContent=result+' · '+(returned?credit(returned)+' créditos retornados':'Sem retorno')+' · Saldo: '+credit(state.balance);
  $('#round-play').disabled=false;$('#stake').disabled=false;
  $('#blackjack-controls').hidden=true;blackjack=null;
}
function playRound(){
  const round=startRound();if(!round)return;
  const g=currentGame,stake=round.stake,stage=$('#game-stage');
  if(g.id==='neon-reels'){
    const symbols=['◆','★','●','7','♣'];
    const values=Array.from({length:3},()=>symbols[randomInt(symbols.length)]);
    stage.innerHTML='<div class="play-reels">'+values.map(v=>'<span>'+v+'</span>').join('')+'</div>';
    const unique=new Set(values).size;
    finishRound(unique===1?stake*5:unique===2?stake*1.5:0,unique===1?'Trinca':unique===2?'Par':'Símbolos diferentes');
  }else if(g.id==='emerald-wheel'){
    const n=randomInt(8), color=n%2===0?'green':'black', chosen=$('#choice').value, won=color===chosen;
    stage.innerHTML='<div class="result-wheel"><i style="transform:rotate('+((n*45)+22.5)+'deg)"></i><b>'+String(n+1)+'</b></div><p>Setor '+(n+1)+' · '+(color==='green'?'Verde':'Preto')+'</p>';
    finishRound(won?stake*2:0,won?'Cor correta':'Cor diferente');
  }else if(g.id==='turbo-dice'){
    const a=randomInt(6)+1,b=randomInt(6)+1,sum=a+b, pick=$('#choice').value, won=(pick==='low'&&sum<7)||(pick==='high'&&sum>7);
    stage.innerHTML='<div class="play-dice"><span>'+['','⚀','⚁','⚂','⚃','⚄','⚅'][a]+'</span><span>'+['','⚀','⚁','⚂','⚃','⚄','⚅'][b]+'</span></div><p>Soma: '+sum+'</p>';
    finishRound(won?stake*2:0,won?'Escolha correta':'Escolha não acertou');
  }else{
    const deck=[];for(const suit of ['♠','♥','♦','♣'])for(const rank of ['A','2','3','4','5','6','7','8','9','10','J','Q','K'])deck.push({rank,suit});
    for(let i=deck.length-1;i>0;i--){const j=randomInt(i+1);[deck[i],deck[j]]=[deck[j],deck[i]];}
    blackjack={deck,player:[deck.pop(),deck.pop()],dealer:[deck.pop(),deck.pop()]};
    $('#round-play').disabled=true;$('#stake').disabled=true;$('#blackjack-controls').hidden=false;renderBlackjack(false);
    if(handValue(blackjack.player)===21)stand();
    else $('#game-result').textContent='Compre outra carta ou pare.';
  }
}
function handValue(hand){let aces=hand.filter(c=>c.rank==='A').length,total=hand.reduce((n,c)=>n+(c.rank==='A'?11:['J','Q','K'].includes(c.rank)?10:Number(c.rank)),0);while(total>21&&aces>0){total-=10;aces--;}return total;}
function handCards(hand,hide=false){return hand.map((c,i)=>hide&&i===1?'<span class="playing-card hidden-card">VY</span>':'<span class="playing-card '+(['♥','♦'].includes(c.suit)?'red-card':'')+'">'+c.rank+'<b>'+c.suit+'</b></span>').join('');}
function renderBlackjack(reveal){const b=blackjack;if(!b)return;$('#game-stage').innerHTML='<div class="hand"><small>Banca '+(reveal?handValue(b.dealer):'')+'</small><div>'+handCards(b.dealer,!reveal)+'</div></div><div class="hand"><small>Você · '+handValue(b.player)+'</small><div>'+handCards(b.player)+'</div></div>';}
function hit(){if(!blackjack||!pending)return;blackjack.player.push(blackjack.deck.pop());const total=handValue(blackjack.player);if(total>21){renderBlackjack(true);finishRound(0,'Você passou de 21');}else if(total===21)stand();else renderBlackjack(false);}
function stand(){if(!blackjack||!pending)return;while(handValue(blackjack.dealer)<17)blackjack.dealer.push(blackjack.deck.pop());const p=handValue(blackjack.player),d=handValue(blackjack.dealer),stake=pending.stake;renderBlackjack(true);if(p>21)finishRound(0,'Você passou de 21');else if(d>21||p>d)finishRound(stake*2,'Vitória');else if(p===d)finishRound(stake,'Empate');else finishRound(0,'Banca venceu');}
function renderHistory(){
  const rows=state.history;
  return titleBlock('Minhas partidas','Últimas 100 rodadas de demonstração neste navegador.')+
  '<div class="history-summary"><span>Créditos disponíveis <b>'+credit(state.balance)+'</b></span><span>Rodadas <b>'+rows.length+'</b></span></div><div class="history-list">'+(rows.length?rows.map(row=>'<article class="history-item"><div><b>'+escapeHtml(row.game)+'</b><small>'+escapeHtml(new Date(row.date).toLocaleString('pt-BR'))+'</small><span>'+escapeHtml(row.result)+'</span></div><div><small>Usados: '+credit(row.stake)+'</small><b>Retorno: '+credit(row.returned)+'</b></div></article>').join(''):'<div class="empty-state">Nenhuma partida registrada.</div>')+'</div>';
}
const accountPages={
  login:()=>titleBlock('Entrar na sua conta','Acesse sua conta VYBET.')+'<form class="account-form" data-form="login"><label>E-mail<input type="email" required autocomplete="email"></label><label>Senha<input type="password" required autocomplete="current-password"></label><button class="primary-action" type="submit">Entrar</button><button class="text-button" type="button" data-page="recovery">Esqueci minha senha</button><button class="text-button" type="button" data-page="signup">Criar conta</button></form>',
  signup:()=>titleBlock('Criar sua conta','Cadastro no protótipo VYBET. Acesso para maiores de 18 anos.')+'<form class="account-form" data-form="signup"><label>Nome<input required autocomplete="name"></label><label>Data de nascimento<input type="date" required></label><label>E-mail<input type="email" required autocomplete="email"></label><label>Senha<input type="password" minlength="6" required autocomplete="new-password"></label><label class="check"><input type="checkbox" required> Sou maior de 18 anos e entendo que este é um protótipo.</label><button class="primary-action" type="submit">Criar conta</button><button class="text-button" type="button" data-page="login">Já tenho conta</button></form>',
  recovery:()=>titleBlock('Recuperar acesso','A recuperação de senha ainda não está conectada ao backend.')+'<button class="outline" data-page="login">Voltar ao login</button>',
  profile:()=>titleBlock('Perfil','Carregando seus dados...'),
  history:renderHistory
};
function openPage(page){
  refundPending();currentGame=null;
  if(page==='profile'&&!currentUser())page='login';
  pageContent.dataset.view=page;pageContent.innerHTML=(accountPages[page]||accountPages.login)();openDialog();
  const form=pageContent.querySelector('form');
  if(form)form.addEventListener('submit',e=>{
    e.preventDefault();
    if(form.dataset.form==='signup'){
      const birth=new Date(form.querySelector('input[type="date"]').value+'T00:00:00'),limit=new Date();limit.setFullYear(limit.getFullYear()-18);
      if(!Number.isFinite(+birth)||birth>limit){showToast('É necessário ter 18 anos ou mais.');return;}
    }
    handleAccountForm(form);
  });
  if(page==='profile')loadProfilePage();
}
document.addEventListener('click',e=>{
  const filter=e.target.closest('[data-filter]'),game=e.target.closest('[data-game]'),fav=e.target.closest('[data-fav]'),page=e.target.closest('[data-page]');
  if(filter){setFilter(filter.dataset.filter);return;}
  if(game){openGame(game.dataset.game);return;}
  if(fav){const id=fav.dataset.fav;state.favorites=state.favorites.includes(id)?state.favorites.filter(x=>x!==id):[...state.favorites,id];saveState();renderCatalog();return;}
  if(page){e.preventDefault();openPage(page.dataset.page);}
});
$('#search').addEventListener('input',renderCatalog);
$('.brand').addEventListener('click',()=>{$('#search').value='';setFilter('Todos');});
document.querySelectorAll('[data-reset-demo]').forEach(btn=>btn.addEventListener('click',()=>{if(!confirm('Reiniciar créditos e histórico desta demonstração neste navegador?'))return;refundPending();state.balance=1000;state.history=[];saveState();showToast('Demonstração reiniciada.');}));
function reloadCasinoState(){state=readState();renderBalance();renderCatalog();}
reloadCasinoState();
updateAuthHeader();
