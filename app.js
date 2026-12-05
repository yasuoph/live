(function(){
"use strict";
var CFG=window.LIVE_CFG||{}, OFF=8*3600000;
var $=function(id){return document.getElementById(id)};
var snap=null, trades=[], feedSeen=null, tradeShown=30, charts={}, boardK={}, boardSyms="";

/* ---------- language ---------- */
var I={
zh:{title:"普通人的 AI 实盘 | @aleckandking",h1:"普通人的 AI 实盘",sub:"@aleckandking · 普通打工人，AI 帮我赚钱，每天实测",upd:"约每 5 分钟更新",last:"最后更新",
 board:"实盘一览",day:"第 %d 天",eq:"账户权益",eqU:"账户权益 (USDT)",today:"今日",start:"起始",since:"自第1天交易盈亏",xfer:"转入/转出",
 g_start:"第1天 %s 起",total:"累计",daily:"日均",hold:"持仓中",none:"暂无交易",flat:"当前空仓，等待下一次信号",
 posH:"当前持仓",posN:"共 %d 个，每个币一张 15 分钟 K 线",feedH:"订单 / 成交",feedN:"最新在上",trH:"历史平仓记录",trN:"共 %d 笔",more:"显示更多",
 foot1:"AI 实测，不构成投资建议。数据为真实账户记录，金额按 USDT 计。",foot2:"已实现盈亏已扣手续费并含资金费；收益率按开仓名义本金计算。价格与 K 线随账户数据一同更新，约每 5 分钟。",
 loading:"加载中…",long:"做多",short:"做空",l:"多",s:"空",buy:"买",sell:"卖",Buy:"买入",Sell:"卖出",
 entry:"开仓",stop:"止损",liq:"强平",tp:"止盈",stop_none:"止损 未设",liq_none:"强平 无",unset:"未设置",nolq:"无",
 upnl:"浮动盈亏",avail:"可用",pnlT:"今日已实现盈亏",pnlTs:"今日 %o 单 / %f 笔成交",pnlA:"累计已实现盈亏",pnlAs:"毛利 %g · 手续费 -%f · 资金费 %u",
 win:"胜率",winS:"已平仓 %n 笔，盈利 %w 笔",ordT:"累计成交订单",ordS:"%f 笔成交",volT:"今日成交额",volS:"今日订单 %o 单",volA:"累计成交额",volAs:"自 %d 起",mrg:"占用保证金",mrgS:"钱包余额 %w",
 qty:"数量",nv:"仓位价值",ep:"开仓均价",mk:"标记价",mg:"保证金",ot:"开仓时间",roe:"占保证金 %r · 价格 %p",
 k_open:"开仓",k_add:"加仓",k_reduce:"减仓",k_close:"平仓",k_order:"挂单",o_stop:"止损单",o_tp:"止盈单",o_ord:"挂单",nofeed:"暂无记录",
 th:["币种","开仓时间","平仓时间","开仓价","平仓价","盈亏 USDT","收益率"],nok:"暂无K线",
 tally:function(n,w,l,o){return "共 "+n+" 笔，赢 "+w+" 输 "+l+(o?"，持仓中 "+o:"")}},
en:{title:"An Ordinary Worker's AI Trading Record | @aleckandking",h1:"An Ordinary Worker's AI Trading Record",sub:"@aleckandking · an ordinary worker letting AI trade, tested daily",upd:"Updates about every 5 min",last:"Last update",
 board:"Live overview",day:"Day %d",eq:"Equity",eqU:"Equity (USDT)",today:"Today",start:"Start",since:"Trading PnL since Day 1",xfer:"Transfers",
 g_start:"Day 1 start %s",total:"Total",daily:"Daily avg",hold:"Open",none:"No trades yet",flat:"No open positions, waiting for the next signal",
 posH:"Open positions",posN:"%d open, one 15-minute chart each",feedH:"Orders / fills",feedN:"newest first",trH:"Closed trades",trN:"%d trades",more:"Show more",
 foot1:"AI test, not financial advice. Figures come from the real account, amounts in USDT.",foot2:"Realized PnL is net of fees and includes funding; return % is on opening notional. Prices and candles refresh with the account data, about every 5 minutes.",
 loading:"Loading…",long:"Long",short:"Short",l:"Long",s:"Short",buy:"Long",sell:"Short",Buy:"Buy",Sell:"Sell",
 entry:"Entry",stop:"Stop",liq:"Liq",tp:"TP",stop_none:"Stop: none",liq_none:"Liq: none",unset:"none",nolq:"none",
 upnl:"Unrealized",avail:"Available",pnlT:"Realized PnL today",pnlTs:"%o orders / %f fills today",pnlA:"Realized PnL, all time",pnlAs:"Gross %g · Fees -%f · Funding %u",
 win:"Win rate",winS:"%n closed, %w won",ordT:"Orders, all time",ordS:"%f fills",volT:"Volume today",volS:"%o orders today",volA:"Volume, all time",volAs:"since %d",mrg:"Margin used",mrgS:"Wallet %w",
 qty:"Size",nv:"Position value",ep:"Entry price",mk:"Mark price",mg:"Margin",ot:"Opened",roe:"%r of margin · price %p",
 k_open:"Open",k_add:"Add",k_reduce:"Reduce",k_close:"Close",k_order:"Order",o_stop:"Stop order",o_tp:"TP order",o_ord:"Order",nofeed:"No records",
 th:["Coin","Opened","Closed","Entry","Exit","PnL USDT","Return"],nok:"No candles",
 tally:function(n,w,l,o){return n+" trades, "+w+" win "+l+" loss"+(o?", "+o+" open":"")}}
};
var LANG="zh", ROOT="/live/";
try{ROOT=new URL(document.baseURI).pathname}catch(e){}
function t(k){var v=I[LANG][k];return v==null?k:v}
function f(k,m){m=m||{};return String(t(k)).replace(/%([a-z])/g,function(_,c){var v=m[c];if(v==null&&c==="d")v=m.n;return v==null?"":v})}
function pickLang(){
  var m=/[?&]lang=(en|zh)\b/.exec(location.search||"");
  if(m){try{localStorage.setItem("lang",m[1])}catch(e){} return m[1]}
  try{var s=localStorage.getItem("lang"); if(s==="en"||s==="zh") return s}catch(e){}
  return CFG.LANG==="en"?"en":"zh";
}
function applyStatic(){
  document.documentElement.lang=LANG==="en"?"en":"zh-CN";
  document.title=t("title");
  var els=document.querySelectorAll("[data-i]");
  for(var i=0;i<els.length;i++){var k=els[i].getAttribute("data-i"); if(I[LANG][k]!=null&&typeof I[LANG][k]==="string") els[i].textContent=I[LANG][k]}
  var bs=document.querySelectorAll(".lang button");
  for(var j=0;j<bs.length;j++) bs[j].className=bs[j].getAttribute("data-lang")===LANG?"on":"";
  var bd=$("board"); if(bd) bd.setAttribute("aria-label",t("board"));
  var mb=$("more"); if(mb) mb.textContent=t("more");
}
function setLang(l){
  if(l!==LANG){
    LANG=l; try{localStorage.setItem("lang",l)}catch(e){}
    try{history.replaceState(null,"",l==="en"?ROOT+"en/":ROOT)}catch(e){}
  }
  applyStatic(); showStatus();
  Object.keys(charts).forEach(killChart); boardSyms="";
  if($("positions")) $("positions").innerHTML='<div class="empty box">'+t("loading")+'</div>';
  if(snap) render(null);
}

/* ---------- formatting (fixed +8h clock, no zone names) ---------- */
function pad(n){return n<10?"0"+n:""+n}
function D(ms){return new Date(ms+OFF)}
function T(ms){var d=D(ms);return pad(d.getUTCMonth()+1)+"-"+pad(d.getUTCDate())+" "+pad(d.getUTCHours())+":"+pad(d.getUTCMinutes())}
function mdhm(ms){var d=D(ms);return pad(d.getUTCMonth()+1)+"/"+pad(d.getUTCDate())+" "+pad(d.getUTCHours())+":"+pad(d.getUTCMinutes())}
function TH(ms){var d=D(ms);return pad(d.getUTCHours())+":"+pad(d.getUTCMinutes())+":"+pad(d.getUTCSeconds())}
function HM(ms){var d=D(ms);return pad(d.getUTCHours())+":"+pad(d.getUTCMinutes())}
function cls(v){return v>0?"up":v<0?"dn":""}
function sg(v,d){d=d==null?2:d;return (v>0?"+":"")+v.toFixed(d)}
function usd(v,d){return Number(v).toLocaleString("en-US",{minimumFractionDigits:d==null?2:d,maximumFractionDigits:d==null?2:d})}
function px(v){if(v==null||isNaN(v))return "—";var a=Math.abs(v);var d=a>=1000?2:a>=100?3:a>=10?4:a>=1?4:a>=0.1?5:a>=0.01?6:7;return Number(v).toFixed(d)}
function pctp(v){return v==null?"—":sg(v,2)+"%"}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}

/* ---------- data: only data.json ---------- */
var pollMs=CFG.POLL_DATA_MS||20000, pollFail=0, pollTimer=null;
function dataUrl(){
  var u=CFG.DATA_URL||"data.json";
  if(/^https?:/i.test(u)||u.charAt(0)==="/") return u;
  return ROOT+u;
}
function mergeSnap(n){
  if(!n)return;
  if(snap&&n.ts<snap.ts)return;
  var old=snap?snap.feed:null; snap=n;
  if(n.trades) trades=n.trades;
  render(old);
}
function showStatus(){
  if($("tMkt")){ $("dMkt").className="dot on"; $("tMkt").textContent=t("upd"); }
  if(snap&&$("tUpd")) $("tUpd").textContent=HM(snap.ts);
}
function schedulePoll(ms){ if(pollTimer)clearTimeout(pollTimer); pollTimer=setTimeout(loadData,ms) }
function loadData(){
  var ctrl=typeof AbortController!=="undefined"?new AbortController():null;
  var to=setTimeout(function(){ if(ctrl)try{ctrl.abort()}catch(e){} },12000);
  fetch(dataUrl()+"?t="+Date.now(),{cache:"no-store",credentials:"omit",signal:ctrl?ctrl.signal:undefined}).then(function(r){
    if(!r.ok)throw new Error("http "+r.status); return r.json();
  }).then(function(n){
    clearTimeout(to);
    if(!n||typeof n!=="object"||!n.account)throw new Error("bad json");
    pollFail=0; mergeSnap(n); showStatus(); schedulePoll(pollMs);
  }).catch(function(){
    clearTimeout(to); pollFail++;
    if($("dMkt")) $("dMkt").className="dot warn";   /* keep last good data and time, no error text */
    schedulePoll(Math.min(60000,pollMs*Math.pow(2,Math.min(pollFail,3))));
  });
}

/* ---------- derived ---------- */
function liveOf(p){
  var m=p.mark!=null?p.mark:p.bmark, sgn=p.side==="LONG"?1:-1, up=(m-p.entry)*p.qty*sgn;
  return {mark:m,upnl:up,roe:p.margin?up/p.margin*100:null,pct:p.entry?(m-p.entry)/p.entry*100*sgn:null,notional:m*p.qty};
}
function klinesOf(sym){var a=snap&&snap.market&&snap.market.klines?snap.market.klines[sym]:null;return Array.isArray(a)?a:[]}
function levelsOf(p){
  var o=[];
  if(p.entry) o.push({k:"entry",price:p.entry,col:"#f0b90b",fg:"#0b0e14"});
  if(p.stop)  o.push({k:"stop",price:p.stop,col:"#ff3b4e",fg:"#fff"});
  if(p.liq)   o.push({k:"liq",price:p.liq,col:"#a862ff",fg:"#fff"});
  return o;
}

/* ---------- board (charts left, numbers right) ---------- */
function metaRow(k,v,signed,id){
  var near=v==null||Math.abs(v)<0.005, c=signed?(near?"":cls(v)):"";
  var s=v==null?"—":(signed?sg(v):usd(v))+"U"; if(signed&&near) s="0.00U";
  return '<div class="r"><span>'+k+'</span><b class="'+c+'"'+(id?' id="'+id+'"':'')+'>'+s+'</b></div>';
}
function tradeRowHTML(r){
  var long_=r.side==="LONG", oa=long_?t("buy"):t("sell");
  var ca=LANG==="en"?"Close":(long_?"卖":"买");
  var left=(r.open_ts?mdhm(r.open_ts):"—")+" "+oa+" "+esc(r.base||"")+" "+(r.open_usdt!=null?usd(r.open_usdt,1)+"U":"");
  var right;
  if(r.open||!r.close_ts) right=t("hold");
  else{ var c=mdhm(r.close_ts), o=r.open_ts?mdhm(r.open_ts):""; if(o&&c.slice(0,5)===o.slice(0,5)) c=c.slice(6);
    right=c+" "+ca+" "+(r.close_usdt!=null?usd(r.close_usdt,1)+"U":""); }
  var pnl=r.pnl, pid=r.open?(' id="btPnl-'+esc(r.symbol)+'"'):"";
  return '<div class="tr"><span class="b">'+left+" → "+right+'</span><span class="p '+cls(pnl)+'"'+pid+'>'+(pnl==null?"—":sg(pnl,2)+"U")+'</span></div>';
}
function growthLine(se,trading,el){
  if(se==null)return "";
  var g=trading/se*100, dy=null;
  if(el>0&&se+trading>0) dy=(Math.pow((se+trading)/se,1/el)-1)*100;
  function ps(v){if(v==null||isNaN(v))return "—"; if(Math.abs(v)<0.05)return "0.0%"; return sg(v,1)+"%"}
  return f("g_start",{s:usd(se,2)+"U"})+" · "+t("total")+" <b class='"+cls(g)+"'>"+ps(g)+"</b> · "+t("daily")+" <b class='"+cls(dy)+"'>"+ps(dy)+"</b>";
}
function sinceElapsed(){
  var st=snap&&snap.start; if(!st||!st.date)return 0;
  var p=st.date.split("-"); if(p.length<3)return 0;
  return Math.max((Date.now()-(Date.UTC(+p[0],+p[1]-1,+p[2]+1,0,0,0)-OFF))/86400000,0);
}
function renderBoard(){
  if(!$("board"))return;
  var a=snap.account,s=snap.summary,st=snap.start||{},sc=snap.since||{};
  $("bKicker").innerHTML=st.day?('kingtom · <span class="d">'+f("day",{n:st.day})+"</span>"):"kingtom";
  $("bEq").textContent=usd(a.equity,2)+"U";
  $("bGrowth").innerHTML=(st.equity!=null&&sc.pnl!=null)?growthLine(st.equity,sc.pnl,sc.elapsed_days!=null?sc.elapsed_days:sinceElapsed()):"";
  var h=metaRow(t("today"),s.pnl_today,true);
  if(st.equity!=null) h+=metaRow(t("start"),st.equity,false);
  if(sc.pnl!=null) h+=metaRow(t("since"),sc.pnl,true,"bSincePnl");
  if(sc.net_transfers!=null) h+=metaRow(t("xfer"),sc.net_transfers,true);
  $("bMeta").innerHTML=h;
  var rows=snap.since_trades||[];
  $("boardFeed").innerHTML=rows.length?rows.map(tradeRowHTML).join(""):'<div class="empty">'+t("none")+'</div>';
  var w=0,l=0,o=0; rows.forEach(function(r){if(r.open)o++;else if(r.pnl>0)w++;else if(r.pnl<0)l++});
  $("boardTally").textContent=rows.length?I[LANG].tally(rows.length,w,l,o):"";
  var ps=snap.positions||[], root=$("boardCharts"), key=ps.map(function(p){return p.symbol}).join(",");
  if(key!==boardSyms){
    boardSyms=key; root.className="board-charts n"+(ps.length>6?6:ps.length);
    if(!ps.length){root.innerHTML='<div class="empty">'+t("flat")+'</div>';return}
    root.innerHTML=ps.slice(0,6).map(function(p){
      return '<div class="mc" data-p="'+p.symbol+'"><canvas></canvas><div class="mc-hd"><span class="nm">'+esc(p.base)+'</span><span class="tag '+(p.side==="LONG"?"long":"short")+'">'+(p.side==="LONG"?t("l"):t("s"))+'</span><span class="pnl '+cls(p.upnl)+'">'+sg(p.upnl,2)+'U</span></div></div>';
    }).join("");
  }
  ps.slice(0,6).forEach(function(p){
    boardK[p.symbol]=klinesOf(p.symbol).map(function(k){return [+k[1],+k[2],+k[3],+k[4]]});
    drawMini(p);
  });
}
function drawMini(p){
  var el=document.querySelector('.mc[data-p="'+p.symbol+'"]'); if(!el)return;
  var cnv=el.querySelector("canvas"); if(!cnv)return;
  var bars=(boardK[p.symbol]||[]).slice(-64);
  var r=el.getBoundingClientRect(), dpr=window.devicePixelRatio||1;
  var w=Math.max(8,Math.floor(r.width)), h=Math.max(8,Math.floor(r.height));
  if(cnv.width!==w*dpr||cnv.height!==h*dpr){cnv.width=w*dpr;cnv.height=h*dpr}
  var ctx=cnv.getContext("2d"); ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
  var x0=8,x1=w-8,y0=38,y1=h-8; if(!bars.length||y1-y0<20)return;
  var lo=Infinity,hi=-Infinity; bars.forEach(function(b){if(b[1]>hi)hi=b[1];if(b[2]<lo)lo=b[2]});
  var rng=(hi-lo)||Math.abs(lo)*0.01||1e-8, lv=levelsOf(p), inr=[], pin=[];
  lv.forEach(function(l){(l.price>=lo-0.6*rng&&l.price<=hi+0.6*rng?inr:pin).push(l)});
  inr.forEach(function(l){lo=Math.min(lo,l.price);hi=Math.max(hi,l.price)});
  var pd=(hi-lo)*0.10; lo-=pd;hi+=pd;
  function Y(v){return y1-(v-lo)/(hi-lo)*(y1-y0)}
  inr.forEach(function(l){ctx.strokeStyle=l.col;ctx.lineWidth=1.5;ctx.setLineDash([6,4]);var y=Y(l.price);ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x1,y);ctx.stroke()});
  ctx.setLineDash([]);
  var n=bars.length, slot=(x1-x0)/n, cw=Math.max(1,Math.min(6,slot*0.62));
  for(var i=0;i<n;i++){
    var b=bars[i], up=b[3]>=b[0]; ctx.strokeStyle=ctx.fillStyle=up?"#2ecd82":"#ff5a5f"; ctx.lineWidth=1;
    var cx=x0+(i+0.5)*slot; ctx.beginPath();ctx.moveTo(cx,Y(b[1]));ctx.lineTo(cx,Y(b[2]));ctx.stroke();
    var tp=Y(Math.max(b[0],b[3])), bt=Y(Math.min(b[0],b[3])); if(bt-tp<1)bt=tp+1; ctx.fillRect(cx-cw/2,tp,cw,bt-tp);
  }
  var CH=17, fixed=[], occ=[], items=[], nt=0, nb=0;
  pin.forEach(function(l){ if(l.price>hi){fixed.push({cy:y0+9+nt*(CH+1),l:l,a:"▲ "});nt++} else {fixed.push({cy:y1-9-nb*(CH+1),l:l,a:"▼ "});nb++} });
  inr.sort(function(a,b){return Y(a.price)-Y(b.price)}).forEach(function(l){
    var y=Y(l.price), c=[y-9,y+10,y-27,y+28,y-45,y+46], pick=null;
    for(var k=0;k<c.length;k++){ if(c[k]>=y0+CH/2&&c[k]<=y1-CH/2&&occ.every(function(o){return Math.abs(c[k]-o)>=CH+1})){pick=c[k];break} }
    if(pick==null) pick=Math.min(Math.max(y-9,y0+CH/2),y1-CH/2);
    occ.push(pick); items.push({cy:pick,l:l,a:""});
  });
  ctx.font="bold 12px -apple-system,'PingFang SC','Noto Sans SC',sans-serif"; ctx.textBaseline="middle";
  function chip(cy,l,a,right){
    var s=a+t(l.k)+" "+px(l.price), tw=ctx.measureText(s).width+10, xl=right?x1-2-tw:x0+2;
    ctx.fillStyle=l.col; ctx.beginPath(); (ctx.roundRect?ctx.roundRect(xl,cy-CH/2,tw,CH,4):ctx.rect(xl,cy-CH/2,tw,CH)); ctx.fill();
    ctx.fillStyle=l.fg; ctx.fillText(s,xl+5,cy+0.5);
  }
  fixed.forEach(function(z){chip(z.cy,z.l,z.a,true)}); items.forEach(function(z){chip(z.cy,z.l,z.a,false)});
  var notes=[]; if(!p.stop)notes.push([t("stop_none"),"#ff3b4e"]); if(!p.liq)notes.push([t("liq_none"),"#8b96ab"]);
  var yy=y1-2; notes.reverse().forEach(function(nn){ var tw=ctx.measureText(nn[0]).width+10; yy-=16;
    ctx.fillStyle="#131824"; ctx.strokeStyle=nn[1]; ctx.lineWidth=1; ctx.fillRect(x1-2-tw,yy-1,tw,15); ctx.strokeRect(x1-2-tw,yy-1,tw,15);
    ctx.fillStyle=nn[1]; ctx.fillText(nn[0],x1-2-tw+5,yy+7); });
}
window.addEventListener("resize",function(){ if(snap)(snap.positions||[]).forEach(drawMini) });

/* ---------- live-ish pnl from snapshot marks ---------- */
function set(e,k,v){var n=e.querySelector('[data-f="'+k+'"]');if(n&&n.textContent!==v)n.textContent=v}
function livePnl(){
  if(!snap)return;
  var tot=0,base=0;
  snap.positions.forEach(function(p){
    var L=liveOf(p); tot+=L.upnl; base+=p.upnl;
    var e=document.querySelector('#positions [data-p="'+p.symbol+'"]'); if(!e)return;
    set(e,"mark",px(L.mark));
    var u=e.querySelector('[data-f="upnl"]'); if(u){u.textContent=sg(L.upnl,4)+" USDT";u.className="big "+cls(L.upnl)}
    var r=e.querySelector('[data-f="roe"]'); if(r){r.textContent=f("roe",{r:pctp(L.roe),p:pctp(L.pct)});r.className="sub "+cls(L.upnl)}
    set(e,"notional",usd(L.notional,2)+" USDT");
  });
  var eq=snap.account.equity+(tot-base);
  var q=$("sEq"); if(q)q.textContent=usd(eq,2);
  var uu=$("sUp"); if(uu){uu.textContent=sg(tot,2);uu.className=cls(tot)}
  var bq=$("bEq"); if(bq)bq.textContent=usd(eq,2)+"U";
  var sc=snap.since||{}, st=snap.start||{};
  if(sc.pnl_realized!=null){
    var tr=sc.pnl_realized+tot, se=$("bSincePnl"); if(se){se.textContent=sg(tr,2)+"U";se.className=cls(tr)}
    var g=$("bGrowth"); if(g&&st.equity!=null) g.innerHTML=growthLine(st.equity,tr,sinceElapsed());
  }
}

/* ---------- lower sections ---------- */
function box(k,v,sub,id,c){return '<div class="box"><div class="k">'+k+'</div><div class="v '+(c||"")+'"'+(id?' id="'+id+'"':'')+'>'+v+'</div>'+(sub?'<div class="sub">'+sub+'</div>':'')+'</div>'}
function render(oldFeed){
  var s=snap.summary,a=snap.account; showStatus();
  var h='<div class="box"><div class="k">'+t("eqU")+'</div><div class="v" id="sEq">'+usd(a.equity)+'</div><div class="sub">'+t("upnl")+' <span id="sUp" class="'+cls(a.upnl)+'">'+sg(a.upnl)+'</span> · '+t("avail")+' '+usd(a.available)+'</div></div>';
  h+=box(t("pnlT"),sg(s.pnl_today),f("pnlTs",{o:s.orders_today,f:s.fills_today}),"",cls(s.pnl_today));
  h+=box(t("pnlA"),sg(s.pnl_total),f("pnlAs",{g:sg(s.pnl_gross_total),f:usd(s.fees_total),u:sg(s.funding_total)}),"",cls(s.pnl_total));
  h+=box(t("win"),s.win_rate==null?"—":s.win_rate.toFixed(1)+"%",f("winS",{n:s.trades_closed,w:s.wins}));
  h+=box(t("ordT"),s.orders_total,f("ordS",{f:s.fills_total}));
  h+=box(t("volT"),usd(s.volume_today)+" USDT",f("volS",{o:s.orders_today}));
  h+=box(t("volA"),usd(s.volume_total)+" USDT",f("volAs",{d:s.first_ts?T(s.first_ts).slice(0,5):"—"}));
  h+=box(t("mrg"),usd(a.margin_used)+" USDT",f("mrgS",{w:usd(a.wallet)}));
  $("sum").innerHTML=h;
  renderBoard(); renderPositions(); renderFeed(oldFeed); renderTrades(); livePnl();
}
function renderPositions(){
  var ps=snap.positions; $("posN").textContent=ps.length?f("posN",{n:ps.length}):"";
  var root=$("positions");
  if(!ps.length){Object.keys(charts).forEach(killChart);root.innerHTML='<div class="empty box">'+t("flat")+'</div>';return}
  var want=ps.map(function(p){return p.symbol}).join(",");
  var have=Array.prototype.map.call(root.querySelectorAll("[data-p]"),function(e){return e.getAttribute("data-p")}).join(",");
  if(want!==have){Object.keys(charts).forEach(killChart);root.innerHTML=ps.map(posHTML).join("");ps.forEach(initChart)}
  else ps.forEach(function(p){var e=root.querySelector('[data-p="'+p.symbol+'"]');fillStatic(e,p);applyKlines(p)});
}
function posHTML(p){
  return '<div class="box pos" data-p="'+p.symbol+'"><div class="chart" id="ch-'+p.symbol+'"><div class="cinfo">'+p.base+'/USDT · 15m</div></div>'+
  '<div class="info"><div class="ph">'+p.base+'/USDT <span class="tag '+(p.side==="LONG"?"long":"short")+'">'+(p.side==="LONG"?t("long"):t("short"))+'</span><span class="tag lev">'+p.leverage+'x</span></div>'+
  '<div class="big" data-f="upnl">—</div><div class="sub" data-f="roe"></div>'+
  '<div class="rows"><div>'+t("qty")+'<b data-f="qty"></b></div><div>'+t("nv")+'<b data-f="notional"></b></div>'+
  '<div>'+t("ep")+'<b data-f="entry"></b></div><div>'+t("mk")+'<b data-f="mark"></b></div>'+
  '<div>'+t("stop")+'<b data-f="stop"></b></div><div>'+t("liq")+'<b data-f="liq"></b></div>'+
  '<div>'+t("tp")+'<b data-f="tp"></b></div><div>'+t("mg")+'<b data-f="margin"></b></div>'+
  '<div>'+t("ot")+'<b data-f="opened"></b></div></div></div></div>';
}
function fillStatic(e,p){
  var sgn=p.side==="LONG"?1:-1;
  set(e,"qty",p.qty+" "+p.base); set(e,"entry",px(p.entry)); set(e,"margin",usd(p.margin)+" USDT");
  set(e,"stop",p.stop?px(p.stop)+" ("+sg((p.stop-p.entry)/p.entry*100*sgn,2)+"%)":t("stop_none"));
  set(e,"liq",p.liq?px(p.liq):t("nolq"));
  set(e,"tp",p.tp&&p.tp.length?p.tp.map(function(x){return px(x.price)}).join(" / "):t("unset"));
  set(e,"opened",p.opened_ts?T(p.opened_ts):"—");
}
function killChart(k){var c=charts[k];if(c){try{c.chart.remove()}catch(e){}}delete charts[k]}
function initChart(p){
  var el=$("ch-"+p.symbol); fillStatic(document.querySelector('#positions [data-p="'+p.symbol+'"]'),p);
  var chart=LightweightCharts.createChart(el,{autoSize:true,layout:{background:{color:"#131824"},textColor:"#8b96ab",fontSize:11},
    grid:{vertLines:{color:"#1b2335"},horzLines:{color:"#1b2335"}},rightPriceScale:{borderColor:"#222b3d"},
    timeScale:{borderColor:"#222b3d",timeVisible:true,secondsVisible:false},crosshair:{mode:0}});
  var dec=Math.abs(p.entry)>=100?2:Math.abs(p.entry)>=1?4:Math.abs(p.entry)>=0.1?5:6;
  var series=chart.addCandlestickSeries({upColor:"#2ecd82",downColor:"#ff5a5f",borderVisible:false,wickUpColor:"#2ecd82",wickDownColor:"#ff5a5f",
    priceFormat:{type:"price",precision:dec,minMove:Math.pow(10,-dec)}});
  charts[p.symbol]={chart:chart,series:series,lines:[],lastBar:null};
  applyKlines(p);
}
function applyKlines(p){
  var c=charts[p.symbol], el=$("ch-"+p.symbol); if(!c)return;
  var a=klinesOf(p.symbol), msg=el?el.querySelector(".cmsg"):null;
  if(!a.length){ if(el&&!msg) el.insertAdjacentHTML("beforeend",'<div class="cmsg">'+t("nok")+'</div>'); updLines(p); return }
  if(msg)msg.remove();
  var d=a.map(function(k){return {time:Math.floor(k[0]/1000)+OFF/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4]}});
  c.series.setData(d); c.lastBar=d[d.length-1];
  c.chart.timeScale().fitContent(); c.chart.timeScale().scrollToPosition(3,false); updLines(p);
}
function updLines(p){
  var c=charts[p.symbol]; if(!c)return;
  c.lines.forEach(function(l){try{c.series.removePriceLine(l)}catch(e){}}); c.lines=[];
  levelsOf(p).forEach(function(l){c.lines.push(c.series.createPriceLine({price:l.price,color:l.col,lineWidth:2,lineStyle:2,axisLabelVisible:true,title:t(l.k)}))});
  (p.tp||[]).forEach(function(x,i){c.lines.push(c.series.createPriceLine({price:x.price,color:"#2ecd82",lineWidth:1,lineStyle:2,axisLabelVisible:true,title:t("tp")+(p.tp.length>1?(i+1):"")}))});
}
function renderFeed(old){
  var fd=snap.feed||[], ids=new Set((old||[]).map(function(x){return x.id})), first=feedSeen===null, seen=feedSeen||new Set();
  $("feed").innerHTML=fd.slice(0,40).map(function(x){
    var isNew=!first&&!seen.has(x.id)&&!ids.has(x.id), base=x.symbol.replace("USDT",""), side=x.side==="BUY"?t("Buy"):t("Sell"), txt;
    if(x.kind==="order"){ var lb=x.label==="止损单"?t("o_stop"):x.label==="止盈单"?t("o_tp"):t("o_ord"); txt=lb+" · "+base+" "+side+" "+x.qty+" @ "+px(x.price) }
    else txt='<b>'+t("k_"+x.kind)+'</b> '+base+" "+side+" "+x.qty+" @ "+px(x.price)+" · "+usd(x.usdt)+" USDT"+(x.pnl!=null?' · <span class="'+cls(x.pnl)+'">'+sg(x.pnl,4)+'</span>':"");
    return '<div class="fi'+(isNew?" new":"")+'"><span class="t">'+TH(x.ts)+'</span><span class="x">'+txt+'</span></div>';
  }).join("")||'<div class="empty">'+t("nofeed")+'</div>';
  feedSeen=new Set(fd.map(function(x){return x.id}));
}
function renderTrades(){
  var tt=snap.trades||trades; $("trN").textContent=f("trN",{n:tt.length});
  var rows=tt.slice(0,tradeShown).map(function(x){
    return '<tr><td>'+x.symbol.replace("USDT","")+' <span class="tag '+(x.side==="LONG"?"long":"short")+'">'+(x.side==="LONG"?t("l"):t("s"))+'</span></td><td>'+(x.orphan?"—":T(x.open_ts))+'</td><td>'+T(x.close_ts)+'</td><td>'+(x.entry?px(x.entry):"—")+'</td><td>'+px(x.exit)+'</td><td class="'+cls(x.pnl)+'">'+sg(x.pnl,4)+'</td><td class="'+cls(x.pnl)+'">'+pctp(x.pct)+'</td></tr>';
  }).join("");
  $("trades").innerHTML='<thead><tr>'+t("th").map(function(h){return '<th>'+h+'</th>'}).join("")+'</tr></thead><tbody>'+rows+'</tbody>';
  $("more").style.display=tt.length>tradeShown?"block":"none";
}
$("more").onclick=function(){tradeShown+=30;renderTrades()};
var sw=document.querySelectorAll(".lang button");
for(var si=0;si<sw.length;si++) sw[si].onclick=function(){setLang(this.getAttribute("data-lang"))};
LANG=pickLang(); applyStatic(); showStatus(); loadData();
})();
