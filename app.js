(function(){
"use strict";
var CFG=window.LIVE_CFG, TZ="Asia/Manila", OFF=8*3600;
var $=function(id){return document.getElementById(id)};
var snap=null, trades=[], feedSeen=null, tradeShown=30;
var bmark={}, charts={}; // symbol -> {chart,series,lines,lastBar}
var fmtT=new Intl.DateTimeFormat("zh-CN",{timeZone:TZ,month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false});
var fmtF=new Intl.DateTimeFormat("zh-CN",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false});
var fmtH=new Intl.DateTimeFormat("zh-CN",{timeZone:TZ,hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false});
function T(ms){return fmtT.format(ms).replace(/\//g,"-")}
function TF(ms){return fmtF.format(ms).replace(/\//g,"-")}
function TH(ms){return fmtH.format(ms)}
function cls(v){return v>0?"up":v<0?"dn":""}
function sg(v,d){d=d==null?2:d;return (v>0?"+":"")+v.toFixed(d)}
function usd(v,d){return Number(v).toLocaleString("en-US",{minimumFractionDigits:d==null?2:d,maximumFractionDigits:d==null?2:d})}
function px(v){if(v==null||isNaN(v))return "—";var a=Math.abs(v);var d=a>=1000?2:a>=100?3:a>=10?4:a>=1?4:a>=0.1?5:a>=0.01?6:7;return Number(v).toFixed(d)}
function pctp(v){return v==null?"—":sg(v,2)+"%"}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}

/* ---------- data ---------- */
function mergeSnap(n){
  if(!n)return;
  if(snap&&n.ts<snap.ts)return;
  var oldFeed=snap?snap.feed:null;
  snap=n;
  if(n.trades) trades=n.trades; else if(!snap.trades) snap.trades=trades;
  render(oldFeed);
}
function loadData(){
  fetch(CFG.DATA_URL+"?t="+Date.now(),{cache:"no-store"}).then(function(r){return r.json()}).then(mergeSnap).catch(function(){ $("tUpd").textContent="加载失败，稍后重试" });
}
/* optional realtime channel (signed packets) */
function startLive(){
  if(!CFG.LIVE_TOPIC||!CFG.LIVE_PUBKEY||!window.crypto||!crypto.subtle)return;
  crypto.subtle.importKey("jwk",CFG.LIVE_PUBKEY,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]).then(function(key){
    function verify(env){
      try{var sig=Uint8Array.from(atob(env.s),function(c){return c.charCodeAt(0)});
        return crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},key,sig,new TextEncoder().encode(env.p)).then(function(ok){return ok?JSON.parse(env.p):null});
      }catch(e){return Promise.resolve(null)}
    }
    function onMsg(m){try{var e=JSON.parse(JSON.parse(m).message);verify(e).then(function(p){if(p){p.trades=null;mergeSnap(Object.assign({},p,{trades:null}))}})}catch(e){}}
    var base="https://ntfy.sh/"+CFG.LIVE_TOPIC;
    fetch(base+"/json?poll=1&since=12h").then(function(r){return r.text()}).then(function(t){var l=t.trim().split("\n").filter(Boolean);if(l.length)onMsg(l[l.length-1])}).catch(function(){});
    var es=new EventSource(base+"/sse");es.onmessage=function(ev){onMsg(ev.data)};
  });
}

/* ---------- live prices (Binance public) ---------- */
var ws=null, wsAlive=0, polling=null, wsSyms="";
function stat(on,txt){ $("dMkt").className="dot "+(on===1?"on":on===0?"warn":""); $("tMkt").textContent=txt }
function onMark(sym,p){ bmark[sym]=p; livePnl(); var c=charts[sym]; if(c&&c.lastBar){ var b=c.lastBar; b.close=p; b.high=Math.max(b.high,p); b.low=Math.min(b.low,p); c.series.update(b); } }
function onKline(sym,k){ var c=charts[sym]; if(!c)return; var b={time:Math.floor(k.t/1000)+OFF,open:+k.o,high:+k.h,low:+k.l,close:+k.c}; c.lastBar=b; c.series.update(b); }
function connectWS(){
  var syms=(snap?snap.positions:[]).map(function(p){return p.symbol.toLowerCase()});
  var key=syms.join(","); if(key===wsSyms&&ws)return; wsSyms=key;
  if(ws){try{ws.close()}catch(e){}ws=null}
  if(!syms.length)return;
  var st=[];syms.forEach(function(s){st.push(s+"@markPrice@1s");st.push(s+"@kline_15m")});
  try{ws=new WebSocket("wss://fstream.binance.com/stream?streams="+st.join("/"))}catch(e){ws=null;return}
  var me=ws;
  me.onmessage=function(ev){wsAlive=Date.now();try{var m=JSON.parse(ev.data),d=m.data;if(d.e==="markPriceUpdate")onMark(d.s,+d.p);else if(d.e==="kline")onKline(d.s,d.k)}catch(e){}stat(1,"行情实时（每秒）")};
  me.onclose=function(){if(ws===me){ws=null;wsSyms="";setTimeout(connectWS,3000)}};
  me.onerror=function(){try{me.close()}catch(e){}};
}
function pollREST(){
  if(!snap||Date.now()-wsAlive<5000)return;
  snap.positions.forEach(function(p){
    fetch("https://fapi.binance.com/fapi/v1/premiumIndex?symbol="+p.symbol).then(function(r){return r.json()}).then(function(d){if(d.markPrice){onMark(p.symbol,+d.markPrice);stat(1,"行情实时（约2秒）")}}).catch(function(){stat(0,"行情重连中…")});
    fetch("https://fapi.binance.com/fapi/v1/klines?symbol="+p.symbol+"&interval=15m&limit=2").then(function(r){return r.json()}).then(function(a){var k=a[a.length-1];if(k)onKline(p.symbol,{t:k[0],o:k[1],h:k[2],l:k[3],c:k[4]})}).catch(function(){});
  });
}
setInterval(pollREST,2000);

/* ---------- live pnl ---------- */
function liveOf(p){
  var m=p.mark, b=bmark[p.symbol];
  if(b!=null&&p.bmark)m=p.mark+(b-p.bmark);
  var sgn=p.side==="LONG"?1:-1;
  var up=(m-p.entry)*p.qty*sgn;
  return {mark:m,upnl:up,roe:p.margin?up/p.margin*100:null,pct:p.entry?(m-p.entry)/p.entry*100*sgn:null,notional:m*p.qty};
}
function livePnl(){
  if(!snap)return;
  var tot=0,base=0;
  snap.positions.forEach(function(p){
    var L=liveOf(p);tot+=L.upnl;base+=p.upnl;
    var e=document.querySelector('[data-p="'+p.symbol+'"]'); if(!e)return;
    set(e,"mark",px(L.mark));
    var u=e.querySelector('[data-f="upnl"]');u.textContent=sg(L.upnl,4)+" USDT";u.className="big "+cls(L.upnl);
    var r=e.querySelector('[data-f="roe"]');r.textContent="占保证金 "+pctp(L.roe)+" · 价格 "+pctp(L.pct);r.className="sub "+cls(L.upnl);
    set(e,"notional",usd(L.notional,2)+" USDT");
  });
  var eq=snap.account.equity+(tot-base);
  var q=$("sEq");if(q){q.textContent=usd(eq,2);}
  var uu=$("sUp");if(uu){uu.textContent=sg(tot,2);uu.className="v sm "+cls(tot)}
  var bq=$("bEq");if(bq){bq.textContent=usd(eq,2)+"U";}
  snap.positions.forEach(function(p){
    var L=liveOf(p);
    var e=document.querySelector('.mc[data-p="'+p.symbol+'"] .pnl');
    if(e){e.textContent=sg(L.upnl,2)+"U";e.className="pnl "+cls(L.upnl)}
  });
  updateSinceLive(eq, tot);
}
function set(e,f,t){var n=e.querySelector('[data-f="'+f+'"]');if(n&&n.textContent!==t)n.textContent=t}

/* ---------- render ---------- */
function box(k,v,sub,id,c){return '<div class="box"><div class="k">'+k+'</div><div class="v '+(c||"")+'"'+(id?' id="'+id+'"':'')+'>'+v+'</div>'+(sub?'<div class="sub">'+sub+'</div>':'')+'</div>'}
function render(oldFeed){
  var s=snap.summary,a=snap.account;
  $("tUpd").textContent=TF(snap.ts)+"（马尼拉）";
  var h='';
  h+='<div class="box"><div class="k">账户权益 (USDT)</div><div class="v" id="sEq">'+usd(a.equity)+'</div><div class="sub">浮动盈亏 <span id="sUp" class="'+cls(a.upnl)+'">'+sg(a.upnl)+'</span> · 可用 '+usd(a.available)+'</div></div>';
  h+=box("今日已实现盈亏",sg(s.pnl_today),"今日 "+s.orders_today+" 单 / "+s.fills_today+" 笔成交","",cls(s.pnl_today));
  h+=box("累计已实现盈亏",sg(s.pnl_total),"毛利 "+sg(s.pnl_gross_total)+" · 手续费 -"+usd(s.fees_total)+" · 资金费 "+sg(s.funding_total),"",cls(s.pnl_total));
  h+=box("胜率",s.win_rate==null?"—":s.win_rate.toFixed(1)+"%","已平仓 "+s.trades_closed+" 笔，盈利 "+s.wins+" 笔");
  h+=box("累计成交订单",s.orders_total+" 单",s.fills_total+" 笔成交");
  h+=box("今日成交额",usd(s.volume_today)+" USDT","今日订单 "+s.orders_today+" 单");
  h+=box("累计成交额",usd(s.volume_total)+" USDT","自 "+(s.first_ts?T(s.first_ts).slice(0,5):"—")+" 起");
  h+=box("占用保证金",usd(a.margin_used)+" USDT","钱包余额 "+usd(a.wallet));
  $("sum").innerHTML=h;
  renderBoard(); renderPositions(); renderFeed(oldFeed); renderTrades();
  connectWS(); livePnl();
}

/* ---------- above-the-fold board ---------- */
var boardSyms="", boardK={};
function metaRow(k,v,signed,id){
  var near=v==null||Math.abs(v)<0.005, col=signed?(near?"":cls(v)):"";
  var txt=v==null?"—":(signed?sg(v):usd(v))+"U";
  if(signed&&near) txt="0.00U";
  return '<div class="r"><span>'+k+'</span><b class="'+col+'"'+(id?' id="'+id+'"':'')+'>'+txt+'</b></div>';
}
function mdhm(ms){
  var parts=fmtT.format(ms).replace(/\//g,"-").split(/[-\s:]/);
  // fmtT is mm-dd hh:mm (zh-CN, 2-digit month/day hour/minute)
  var s=fmtT.format(ms).replace(/\//g,"-");
  var m=s.match(/(\d{2}).(\d{2}).*?(\d{2}):(\d{2})/);
  return m?m[1]+"/"+m[2]+" "+m[3]+":"+m[4]:s;
}
function tradeRowHTML(r){
  var openAct=r.side==="LONG"?"买":"卖", closeAct=r.side==="LONG"?"卖":"买";
  var left=(r.open_ts?mdhm(r.open_ts):"—")+" "+openAct+" "+esc(r.base||"")+" "+(r.open_usdt!=null?usd(r.open_usdt,1)+"U":"");
  var right;
  if(r.open||!r.close_ts) right="持仓中";
  else {
    var c=mdhm(r.close_ts);
    var o=r.open_ts?mdhm(r.open_ts):"";
    if(o&&c.slice(0,5)===o.slice(0,5)) c=c.slice(6);
    right=c+" "+closeAct+" "+(r.close_usdt!=null?usd(r.close_usdt,1)+"U":"");
  }
  var pnl=r.pnl, pid=r.open?(' id="btPnl-'+esc(r.symbol)+'"'):"";
  return '<div class="tr"'+(r.open?' data-open="'+esc(r.symbol)+'"':'')+'><span class="b">'+left+" → "+right+'</span><span class="p '+cls(pnl)+'"'+pid+'>'+(pnl==null?"—":sg(pnl,2)+"U")+"</span></div>";
}
function boardTradesHTML(){
  var rows=snap.since_trades||[];
  if(!rows.length) return '<div class="empty">暂无交易</div>';
  return rows.map(tradeRowHTML).join("");
}
function boardTallyHTML(){
  var rows=snap.since_trades||[], n=rows.length;
  if(!n) return "";
  var wins=0,losses=0,opens=0;
  rows.forEach(function(r){ if(r.open) opens++; else if(r.pnl>0) wins++; else if(r.pnl<0) losses++; });
  return "共 "+n+" 笔，赢 "+wins+" 输 "+losses+(opens? "，持仓中 "+opens:"");
}
function growthLine(startEq, trading, elapsed){
  if(startEq==null) return "";
  var g=trading/startEq*100, daily=null;
  if(elapsed>0 && startEq+trading>0) daily=(Math.pow((startEq+trading)/startEq, 1/elapsed)-1)*100;
  function ps(v){ if(v==null||isNaN(v)) return "—"; if(Math.abs(v)<0.05) return "0.0%"; return sg(v,1)+"%"; }
  return "第1天 "+usd(startEq,2)+"U 起 · 累计 <b class='"+cls(g)+"'>"+ps(g)+"</b> · 日均 <b class='"+cls(daily)+"'>"+ps(daily)+"</b>";
}
function sinceElapsed(){
  var start=snap.start||{};
  if(!start.date) return 0;
  // elapsed days since EOD of start_date (Manila = UTC+8), fractional
  var p=start.date.split("-"); if(p.length<3) return 0;
  var cut=Date.UTC(+p[0], +p[1]-1, +p[2]+1, 0, 0, 0)-8*3600*1000; // next midnight Manila in UTC
  // Date.UTC(y, m-1, d+1) is midnight UTC of the day after start. We want midnight Manila of the next day = that date 00:00+08 = previous day 16:00 UTC
  cut=Date.UTC(+p[0], +p[1]-1, +p[2]+1, 0, 0, 0) - 8*3600*1000;
  var now=Date.now();
  return Math.max((now-cut)/86400000, 0);
}
function updateSinceLive(eq, liveUpnl){
  var start=snap.start||{}, since=snap.since||{};
  if(!since || since.pnl_realized==null) return;
  var trading=since.pnl_realized+liveUpnl;
  var el=$("bSincePnl"); if(el){ el.textContent=sg(trading,2)+"U"; el.className=cls(trading); }
  var g=$("bGrowth"); if(g&&start.equity!=null){ g.innerHTML=growthLine(start.equity, trading, sinceElapsed()); }
  // refresh open-trade pnl: realized-so-far on the trip is (snap pnl - snap account upnl of that symbol) + live upnl
  (snap.since_trades||[]).forEach(function(r){
    if(!r.open) return;
    var pos=(snap.positions||[]).filter(function(p){return p.symbol===r.symbol})[0];
    if(!pos) return;
    var L=liveOf(pos);
    var realizedPart=(r.pnl||0)-(pos.upnl||0);
    var pnl=realizedPart+L.upnl;
    var e=$("btPnl-"+r.symbol); if(e){ e.textContent=sg(pnl,2)+"U"; e.className="p "+cls(pnl); }
  });
}
function renderBoard(){
  if(!$("board"))return;
  var a=snap.account,s=snap.summary,start=snap.start||{},since=snap.since||{};
  var k=$("bKicker");
  if(k){ k.innerHTML=start.day?('kingtom · <span class="d">第 '+start.day+" 天</span>"):"kingtom"; }
  $("bEq").textContent=usd(a.equity,2)+"U";
  var g=$("bGrowth");
  if(g){
    if(start.equity!=null&&since.pnl!=null) g.innerHTML=growthLine(start.equity, since.pnl, since.elapsed_days!=null?since.elapsed_days:sinceElapsed());
    else g.innerHTML="";
  }
  var h="";
  h+=metaRow("今日",s.pnl_today,true);
  if(start.equity!=null) h+=metaRow("起始",start.equity,false);
  if(since&&since.pnl!=null) h+=metaRow("自第1天交易盈亏",since.pnl,true,"bSincePnl");
  if(since&&since.net_transfers!=null) h+=metaRow("转入/转出",since.net_transfers,true);
  $("bMeta").innerHTML=h;
  $("boardFeed").innerHTML=boardTradesHTML();
  var tly=$("boardTally"); if(tly) tly.textContent=boardTallyHTML();
  var ps=snap.positions||[], root=$("boardCharts");
  var key=ps.map(function(p){return p.symbol}).join(",");
  if(key!==boardSyms){
    boardSyms=key;
    root.className="board-charts n"+(ps.length>6?6:ps.length);
    if(!ps.length){root.innerHTML='<div class="empty">当前空仓，等待下一次信号</div>';return}
    root.innerHTML=ps.slice(0,6).map(function(p){
      return '<div class="mc" data-p="'+p.symbol+'"><canvas></canvas><div class="mc-hd"><span class="nm">'+esc(p.base)+'</span><span class="tag '+(p.side==="LONG"?"long":"short")+'">'+(p.side==="LONG"?"多":"空")+'</span><span class="pnl '+cls(p.upnl)+'">'+sg(p.upnl,2)+'U</span></div></div>';
    }).join("");
    ps.slice(0,6).forEach(fetchMini);
  }
}
function fetchMini(p){
  fetch("https://fapi.binance.com/fapi/v1/klines?symbol="+p.symbol+"&interval=15m&limit=64").then(function(r){return r.json()}).then(function(a){
    if(!Array.isArray(a))return;
    boardK[p.symbol]=a.map(function(k){return [+k[1],+k[2],+k[3],+k[4]]});
    drawMini(p);
  }).catch(function(){});
}
function drawMini(p){
  var el=document.querySelector('.mc[data-p="'+p.symbol+'"]'); if(!el)return;
  var cnv=el.querySelector("canvas"); if(!cnv)return;
  var bars=boardK[p.symbol]||[];
  var r=el.getBoundingClientRect(), dpr=window.devicePixelRatio||1;
  var w=Math.max(8,Math.floor(r.width)), h=Math.max(8,Math.floor(r.height));
  if(cnv.width!==w*dpr||cnv.height!==h*dpr){cnv.width=w*dpr;cnv.height=h*dpr}
  var ctx=cnv.getContext("2d"); ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
  var padT=36,padB=10,padX=8, x0=padX,x1=w-padX,y0=padT,y1=h-padB;
  if(!bars.length||y1-y0<16)return;
  var lo=Infinity,hi=-Infinity;
  bars.forEach(function(b){if(b[2]>hi)hi=b[2];if(b[3]<lo)lo=b[3]});
  var rng=hi-lo||Math.abs(lo)*0.01||1e-8, entry=p.entry, entryIn=false;
  if(entry!=null&&entry>=lo-0.4*rng&&entry<=hi+0.4*rng){lo=Math.min(lo,entry);hi=Math.max(hi,entry);entryIn=true}
  var pad=(hi-lo)*0.14; lo-=pad;hi+=pad;
  function Y(v){return y1-(v-lo)/(hi-lo)*(y1-y0)}
  if(entry!=null){
    var ye=(entryIn||(entry>=lo&&entry<=hi))?Y(entry):(entry>hi?y0+2:y1-2);
    ctx.strokeStyle="#f0b90b"; ctx.lineWidth=1; ctx.setLineDash([5,4]);
    ctx.beginPath(); ctx.moveTo(x0,ye); ctx.lineTo(x1,ye); ctx.stroke(); ctx.setLineDash([]);
  }
  var n=bars.length, slot=(x1-x0)/n, cw=Math.max(1,Math.min(6,slot*0.62));
  for(var i=0;i<n;i++){
    var o=bars[i][0],hh=bars[i][1],ll=bars[i][2],cl=bars[i][3], up=cl>=o;
    ctx.strokeStyle=ctx.fillStyle=up?"#2ecd82":"#ff5a5f";
    var cx=x0+(i+0.5)*slot;
    ctx.beginPath(); ctx.moveTo(cx,Y(hh)); ctx.lineTo(cx,Y(ll)); ctx.stroke();
    var top=Y(Math.max(o,cl)), bot=Y(Math.min(o,cl)); if(bot-top<1)bot=top+1;
    ctx.fillRect(cx-cw/2,top,cw,bot-top);
  }
}
window.addEventListener("resize",function(){ if(!snap)return; (snap.positions||[]).forEach(drawMini) });

function renderPositions(){
  var ps=snap.positions; $("posN").textContent=ps.length?"共 "+ps.length+" 个，每个币一张 15 分钟 K 线":"";
  var root=$("positions");
  if(!ps.length){Object.keys(charts).forEach(killChart);root.innerHTML='<div class="empty box">当前空仓，等待下一次信号</div>';return}
  var want=ps.map(function(p){return p.symbol}).join(",");
  var have=Array.prototype.map.call(root.querySelectorAll("[data-p]"),function(e){return e.getAttribute("data-p")}).join(",");
  if(want!==have){ Object.keys(charts).forEach(killChart); root.innerHTML=ps.map(posHTML).join(""); ps.forEach(initChart); }
  else ps.forEach(function(p){ var e=root.querySelector('[data-p="'+p.symbol+'"]'); fillStatic(e,p); updLines(p); });
}
function posHTML(p){
  return '<div class="box pos" data-p="'+p.symbol+'"><div class="chart" id="ch-'+p.symbol+'"><div class="cinfo">'+p.base+'/USDT · 15分钟</div></div>'+
  '<div class="info"><div class="ph">'+p.base+'/USDT <span class="tag '+(p.side==="LONG"?"long":"short")+'">'+(p.side==="LONG"?"做多":"做空")+'</span><span class="tag lev">'+p.leverage+'x</span></div>'+
  '<div class="big" data-f="upnl">—</div><div class="sub" data-f="roe"></div>'+
  '<div class="rows"><div>数量<b data-f="qty"></b></div><div>仓位价值<b data-f="notional"></b></div>'+
  '<div>开仓均价<b data-f="entry"></b></div><div>标记价<b data-f="mark"></b></div>'+
  '<div>止损<b data-f="stop"></b></div><div>止盈<b data-f="tp"></b></div>'+
  '<div>保证金<b data-f="margin"></b></div><div>开仓时间<b data-f="opened"></b></div></div></div></div>';
}
function fillStatic(e,p){
  set(e,"qty",p.qty+" "+p.base);set(e,"entry",px(p.entry));set(e,"margin",usd(p.margin)+" USDT");
  set(e,"stop",p.stop?px(p.stop)+" ("+sg((p.stop-p.entry)/p.entry*100*(p.side==="LONG"?1:-1),2)+"%)":"未设置");
  set(e,"tp",p.tp&&p.tp.length?p.tp.map(function(t){return px(t.price)}).join(" / "):"未设置");
  set(e,"opened",p.opened_ts?T(p.opened_ts):"—");
}
function killChart(k){var c=charts[k];if(c){try{c.chart.remove()}catch(e){}}delete charts[k]}
function initChart(p){
  var el=$("ch-"+p.symbol); fillStatic(document.querySelector('[data-p="'+p.symbol+'"]'),p);
  var chart=LightweightCharts.createChart(el,{autoSize:true,layout:{background:{color:"#131824"},textColor:"#8b96ab",fontSize:11},
    grid:{vertLines:{color:"#1b2335"},horzLines:{color:"#1b2335"}},rightPriceScale:{borderColor:"#222b3d"},
    timeScale:{borderColor:"#222b3d",timeVisible:true,secondsVisible:false},crosshair:{mode:0}});
  var dec=Math.abs(p.entry)>=100?2:Math.abs(p.entry)>=1?4:Math.abs(p.entry)>=0.1?5:6;
  var series=chart.addCandlestickSeries({upColor:"#2ecd82",downColor:"#ff5a5f",borderVisible:false,wickUpColor:"#2ecd82",wickDownColor:"#ff5a5f",
    priceFormat:{type:"price",precision:dec,minMove:Math.pow(10,-dec)}});
  charts[p.symbol]={chart:chart,series:series,lines:[],lastBar:null};
  fetch("https://fapi.binance.com/fapi/v1/klines?symbol="+p.symbol+"&interval=15m&limit=240").then(function(r){return r.json()}).then(function(a){
    if(!Array.isArray(a))throw 0;
    var d=a.map(function(k){return {time:Math.floor(k[0]/1000)+OFF,open:+k[1],high:+k[2],low:+k[3],close:+k[4]}});
    series.setData(d); charts[p.symbol]&&(charts[p.symbol].lastBar=d[d.length-1]); chart.timeScale().fitContent(); chart.timeScale().scrollToPosition(3,false); updLines(p);
  }).catch(function(){el.insertAdjacentHTML("beforeend",'<div class="cmsg">K线暂时加载失败</div>')});
  updLines(p);
}
function updLines(p){
  var c=charts[p.symbol];if(!c)return;
  c.lines.forEach(function(l){try{c.series.removePriceLine(l)}catch(e){}});c.lines=[];
  function add(price,color,title){if(price)c.lines.push(c.series.createPriceLine({price:price,color:color,lineWidth:1,lineStyle:2,axisLabelVisible:true,title:title}))}
  add(p.entry,"#f0b90b","开仓");add(p.stop,"#ff5a5f","止损");(p.tp||[]).forEach(function(t,i){add(t.price,"#2ecd82","止盈"+((p.tp.length>1)?(i+1):""))});
}
var KIND={open:"开仓",add:"加仓",reduce:"减仓",close:"平仓",order:"挂单"};
function renderFeed(old){
  var f=snap.feed||[],ids=new Set((old||[]).map(function(x){return x.id}));
  var first=feedSeen===null; var seen=feedSeen||new Set();
  $("feed").innerHTML=f.slice(0,40).map(function(x){
    var isNew=!first&&!seen.has(x.id)&&!ids.has(x.id);
    var base=x.symbol.replace("USDT","");
    var side=x.side==="BUY"?"买入":"卖出";
    var txt;
    if(x.kind==="order") txt=(x.label||"挂单")+" · "+base+" "+side+" "+x.qty+" @ "+px(x.price);
    else txt='<b>'+KIND[x.kind]+'</b> '+base+" "+side+" "+x.qty+" @ "+px(x.price)+" · "+usd(x.usdt)+" USDT"+(x.pnl!=null?' · <span class="'+cls(x.pnl)+'">'+sg(x.pnl,4)+'</span>':"");
    return '<div class="fi'+(isNew?" new":"")+'"><span class="t">'+TH(x.ts)+'</span><span class="x">'+txt+'</span></div>';
  }).join("")||'<div class="empty">暂无记录</div>';
  feedSeen=new Set(f.map(function(x){return x.id}));
}
function renderTrades(){
  var t=snap.trades||trades;$("trN").textContent="共 "+t.length+" 笔";
  var rows=t.slice(0,tradeShown).map(function(x){
    return '<tr><td>'+x.symbol.replace("USDT","")+' <span class="tag '+(x.side==="LONG"?"long":"short")+'">'+(x.side==="LONG"?"多":"空")+'</span></td><td>'+(x.orphan?"—":T(x.open_ts))+'</td><td>'+T(x.close_ts)+'</td><td>'+(x.entry?px(x.entry):"—")+'</td><td>'+px(x.exit)+'</td><td class="'+cls(x.pnl)+'">'+sg(x.pnl,4)+'</td><td class="'+cls(x.pnl)+'">'+pctp(x.pct)+'</td></tr>';
  }).join("");
  $("trades").innerHTML='<thead><tr><th>币种</th><th>开仓时间</th><th>平仓时间</th><th>开仓价</th><th>平仓价</th><th>盈亏 USDT</th><th>收益率</th></tr></thead><tbody>'+rows+'</tbody>';
  $("more").style.display=t.length>tradeShown?"block":"none";
}
$("more").onclick=function(){tradeShown+=30;renderTrades()};
loadData(); setInterval(loadData,CFG.POLL_DATA_MS||30000); startLive();
setInterval(function(){ if(snap&&Date.now()-snap.ts>3600e3&&!ws) stat(0,"数据较旧") },30000);
})();
