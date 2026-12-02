/* KTMB ETS Surge Predictor - D31 layout: a four-number strip, one annotated chart and Context > Insight > Action steps
   in every view (DSC651: annotated line graph T1P2 p23, storytelling Topic 4 Part 2; Knaflic 2015; Few 2006). */
document.documentElement.dataset.pv="d31";
(function(){
  
  var $=function(i){return document.getElementById(i)};
  var hero=document.createElement("section"); hero.id="hero"; hero.dataset.tab="day";
  hero.innerHTML='<p id="hero-kicker"></p><h1 id="hero-title"></h1><p id="hero-sub"></p>';
  $("main").insertBefore(hero,$("layer-input"));
  function upd(){
    var d=$("b-district").textContent, dt=$("b-date").textContent, st=$("b-status").textContent,
        p=$("b-pred").textContent, ch=$("b-change").textContent, lab=$("b-compare-label").textContent.replace("Compared with a ","");
    if(!d||!p) return;
    var m=dt.match(/^(\w+), (\d+) (\w+) (\d+)/), short=m?m[1].slice(0,3)+" "+m[2]+" "+m[3].slice(0,3)+" "+m[4]:dt;
    var s=st.toLowerCase(), t;
    if(/surge/.test(s)) t=d+" expects a surge on "+short;
    else if(/busier/.test(s)) t=d+" will be busier than usual on "+short;
    else if(/quiet/.test(s)) t=d+" will be quieter than usual on "+short;
    else t=d+" looks like a normal day on "+short;
    $("hero-kicker").textContent="Day forecast · "+$("b-state").textContent;
    $("hero-title").textContent=t;
    $("hero-sub").innerHTML="<b>"+p+" trips</b> predicted, <b>"+ch+"</b> compared with a "+lab+".";
  }
  new MutationObserver(upd).observe($("b-pred"),{childList:true,characterData:true,subtree:true});
  upd();
})();

(function(){
  var N=31;
  var $=function(i){return document.getElementById(i)}, F=window.ETS_FORECAST, ED=window.ETS_DATA,
    // past days from data.js (actual trips kept as .act) followed by the forecast days from forecast.js
    rows=ED.rows.map(function(r){var x=[r[0],ED.districts[r[1]].name,r[3],r[4],r[5],r[6],r[7],r[8],r[9]];x.act=r[2];return x}).concat(F.rows);
  var fmt=function(n){return Math.round(n).toLocaleString("en-US")}, nm=function(r){return r[1].replace("W.P. ","")};
  var I={train:'<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l1.5-4M15 21l-1.5-4"/><circle cx="9" cy="14" r="1"/><circle cx="15" cy="14" r="1"/></svg>',
   staff:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c3 .2 5.5 2.6 5.5 5.8"/></svg>',
   arrows:'<svg viewBox="0 0 24 24"><path d="M4 8h14l-4-4M20 16H6l4 4"/></svg>',
   cloud:'<svg viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z"/></svg>',
   clock:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
   person:'<svg viewBox="0 0 24 24"><circle cx="12" cy="6" r="3.2"/><path d="M6 22v-7a6 6 0 0 1 12 0v7z"/></svg>'};
  function icon(t){t=t.toLowerCase();if(/coach|service|capacity/.test(t))return I.train;if(/staff|counter/.test(t))return I.staff;if(/weather|rain/.test(t))return I.cloud;if(/festive|return|travel|eve/.test(t))return I.arrows;return I.clock;}
  function short(t){var s=t.split(/: |; |, and |\. /)[0];return s.replace(/ on departures from .*$/,"").replace(/^This far ahead the weather is a monthly average$/,"Weather is a monthly average for now");}
  function data(){
    var d=$("b-district").textContent, date=$("date").value, row=null, net=0, all=[];
    rows.forEach(function(r){ if(r[0]===date){ net+=r[2]; all.push(r); if(nm(r)===d) row=r; } });
    var ser=rows.filter(function(r){return nm(r)===d}), i0=ser.findIndex(function(r){return r[0]===date});
    var cls=$("b-status").className.replace("status","").trim();
    return {d:d,date:date,row:row,net:net,all:all,ser:ser,i0:i0,st:$("b-status").textContent,cls:cls,lvl:({quiet:0,busy:2,surge:3})[cls]!=null?({quiet:0,busy:2,surge:3})[cls]:1, act:(row&&row.act!=null)?row.act:null,
      pred:row?row[2]:0, norm:row?row[3]:0, pct:row?(row[2]/row[3]-1)*100:0, wd:($("b-compare-label").textContent.match(/normal (\w+)/)||[,"day"])[1],
      ddate:$("b-date").textContent, sdate:$("b-date").textContent.replace(/(\w+), (\d+) (\w+) (\d+)/,function(m,a,b,c){return a.slice(0,3)+" "+b+" "+c.slice(0,3)})};
  }
  function win(D,n){var a=Math.max(0,D.i0-Math.floor(n/2));return {a:a,w:D.ser.slice(a,a+n),k:D.i0-a};}
  function scale(D){return '<div class="scale">'+["Quieter","Normal","Busier","Surge"].map(function(t,j){return '<span class="'+(j===D.lvl?"on":"")+'">'+t+'</span>'}).join("")+'</div>';}
  var hx=document.createElement("div"); hx.id="hx"; $("layer-output").insertBefore(hx,$("readout"));
  var lg=document.createElement("p"); lg.className="wf-legend"; lg.innerHTML='<i class="lg-up"></i>adds trips <i class="lg-down"></i>removes trips <i class="lg-end"></i>prediction'; $("shap-figure").appendChild(lg);
  var R={};
  var pctOf=function(r){return (r[2]/r[3]-1)*100}, pf=function(p){return (p>0?"+":"")+Math.round(p)+"%"};
  function lineChart(D,W,H,opt){opt=opt||{};var o=win(D,opt.n||21),w=o.w;if(w.length<2)return'';var vals=[];w.forEach(function(r){vals.push(r[2],r[3]);if(r.act!=null)vals.push(r.act)});var wa=w.map(function(r,j){return r.act!=null?j:-1}).filter(function(j){return j>=0});
    var mx=Math.max.apply(null,vals),mn=Math.min.apply(null,vals),pad=(mx-mn)*.15;mx+=pad;mn-=pad;
    var L=opt.l||10,Rr=opt.r||10,T=opt.t||10,B=opt.b||24,X=function(j){return L+j*((W-L-Rr)/(w.length-1))},Y=function(v){return T+(mx-v)/(mx-mn)*(H-T-B)};
    var s='<svg viewBox="0 0 '+W+' '+H+'" class="lc">';
    if(opt.area) s+='<path class="lc-a" d="M'+X(0)+' '+(H-B)+' '+w.map(function(r,j){return 'L'+X(j)+' '+Y(r[2])}).join(' ')+' L'+X(w.length-1)+' '+(H-B)+'Z"/>';
    s+='<polyline class="lc-n" points="'+w.map(function(r,j){return X(j)+","+Y(r[3])}).join(" ")+'"/>'+(wa.length>1?'<polyline class="lc-act" points="'+wa.map(function(j){return X(j)+","+Y(w[j].act)}).join(" ")+'"/><text class="an-t" x="'+(X(wa[wa.length-1])+6)+'" y="'+(Y(w[wa[wa.length-1]].act)+16)+'">actual</text>':'')+'<polyline class="lc-p" points="'+w.map(function(r,j){return X(j)+","+Y(r[2])}).join(" ")+'"/>';
    s+='<line class="lc-k" x1="'+X(o.k)+'" x2="'+X(o.k)+'" y1="'+T+'" y2="'+(H-B)+'"/><circle class="lc-d" cx="'+X(o.k)+'" cy="'+Y(w[o.k][2])+'" r="6"/>';
    w.forEach(function(r,j){if(j%5===0||j===o.k)s+='<text class="lc-t'+(j===o.k?' on':'')+'" x="'+X(j)+'" y="'+(H-6)+'" text-anchor="middle">'+(+r[0].slice(8))+' '+(["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+r[0].slice(5,7)-1])+'</text>';});
    if(opt.ann){ var pk=0;w.forEach(function(r,j){if(r[2]>w[pk][2])pk=j});
      var fx=-1;w.forEach(function(r,j){if(fx<0&&r[7])fx=j});
      var lab=function(j,t,n,dy){return '<circle class="an-c" cx="'+X(j)+'" cy="'+Y(w[j][2])+'" r="13"/><text class="an-n" x="'+X(j)+'" y="'+(Y(w[j][2])+5)+'" text-anchor="middle">'+n+'</text><text class="an-t" x="'+X(j)+'" y="'+(Y(w[j][2])+dy)+'" text-anchor="middle">'+t+'</text>'};
      s+='<text class="an-t" x="'+(X(w.length-1)+4)+'" y="'+(Y(w[w.length-1][3])+4)+'">normal day</text>';
      if(pk!==o.k) s+=lab(pk,"peak "+fmt(w[pk][2])+" · "+(+w[pk][0].slice(8))+" "+["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+w[pk][0].slice(5,7)-1],2,-22);
      s+=lab(o.k,"this day "+fmt(w[o.k][2]),1,36);
    }
    return s+'</svg>';}
  R[31]=function(D){var a=document.querySelector("#actions li"),act=a?short(a.title||a.textContent):"Plan for the expected demand",past=D.act!=null;
    var err=past&&D.act?(D.pred-D.act)/D.act*100:0;
    var k4=past?'<div><p class="lab">Actual trips</p><p class="big">'+fmt(D.act)+'</p><p class="cap">prediction '+(err>=0?"over":"under")+' by '+Math.abs(err).toFixed(1)+'%</p></div>'
               :'<div><p class="lab">Share of the ETS line</p><p class="big">'+Math.round(D.pred/D.net*100)+'%</p><p class="cap">of '+fmt(D.net)+' trips that day</p></div>';
    return '<div class="k27"><div><p class="lab">Predicted trips</p><p class="big">'+fmt(D.pred)+'</p><p class="cap">'+D.d+' · '+D.sdate+'</p></div><div><p class="lab">vs a normal '+D.wd+'</p><p class="big">'+pf(D.pct)+'</p><p class="cap">normal '+D.wd+': '+fmt(D.norm)+' trips</p></div><div><p class="lab">Demand level</p><p class="big sm">'+D.st+'</p>'+scale(D)+'</div>'+k4+'</div>'+
     '<div class="card st28"><p class="lab">'+D.d+' over 21 days · blue: predicted · grey: a normal day'+(past?' · black: actual':'')+'</p>'+lineChart(D,innerWidth<760?640:1100,innerWidth<760?360:280,{ann:1,l:20,r:90,t:40,b:30})+
     '<div class="steps"><div><b>1</b><span><em>Context</em>A normal '+D.wd+' here: about '+fmt(D.norm)+' trips</span></div><div><b>2</b><span><em>Insight</em>'+D.sdate+': '+fmt(D.pred)+' trips predicted, '+pf(D.pct)+(past?'; actual '+fmt(D.act):'')+'</span></div><div><b>3</b><span><em>Action</em>'+act+'</span></div></div></div>';};
  function relabel(){ document.querySelectorAll("#factors svg text").forEach(function(t){ if(/^Normal level for /.test(t.textContent)) t.textContent=t.textContent.replace(/^Normal level for /,"Base level, ")+" (all days)"; });
    var ft=$("factor-total"); if(ft&&/normal level/.test(ft.textContent)) ft.textContent=ft.textContent.replace("normal level","base level"); }
  function draw(){ var D=data(); setTimeout(relabel,50); if(!D.d||!D.row){ hx.innerHTML=''; return; }
    $("hero-kicker").textContent=D.st; $("hero-title").textContent=D.d+" · "+D.sdate;
    hx.innerHTML=R[N](D);
    [].forEach.call($("actions").children,function(li){ if(li.dataset.done) return; var t=li.textContent; li.dataset.done=1; li.title=t;
      var ti=short(t), rest=t.indexOf(ti)===0?t.slice(ti.length).replace(/^[:;,.]?\s*(and\s+)?/,""):t; rest=rest.charAt(0).toUpperCase()+rest.slice(1);
      li.innerHTML='<span class="ai">'+icon(t)+'</span><b>'+ti+'</b>'+(rest?'<small>'+rest+'</small>':''); });
  }
  new MutationObserver(function(){setTimeout(draw,30)}).observe($("b-pred"),{childList:true,characterData:true,subtree:true});
  setTimeout(draw,300);
})();

(function(){
  var N=31;
  document.documentElement.classList.add("v3");
  var $=function(i){return document.getElementById(i)}, F=window.ETS_FORECAST, rows=F.rows, D=window.ETS_DATA, DS=D.dataset, M=D.metrics;
  var fmt=function(n){return Math.round(n).toLocaleString("en-US")}, nm=function(r){return r[1].replace("W.P. ","")};
  var MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], sd=function(iso){return (+iso.slice(8))+" "+MON[+iso.slice(5,7)-1]};
  var ic={rail:'<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l1.5-4M15 21l-1.5-4"/></svg>',
    cloud:'<svg viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z"/></svg>',
    people:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c3 .2 5.5 2.6 5.5 5.8"/></svg>',
    cal:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    clean:'<svg viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
    split:'<svg viewBox="0 0 24 24"><path d="M12 3v18M4 7h5M15 7h5M4 12h5M15 12h5"/></svg>',
    tree:'<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2"/><circle cx="6" cy="13" r="2"/><circle cx="18" cy="13" r="2"/><circle cx="3" cy="20" r="1.5"/><circle cx="9" cy="20" r="1.5"/><circle cx="15" cy="20" r="1.5"/><circle cx="21" cy="20" r="1.5"/><path d="M11 6.5 7 11.5M13 6.5l4 5M5 15l-1.5 3.5M7 15l1.5 3.5M17 15l-1.5 3.5M19 15l1.5 3.5"/></svg>',
    why:'<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>'};
  // ---------- data ----------
  var issued=F.issued||"2026-10-22", fut=rows.filter(function(r){return r[0]>=issued});
  var dates=[];fut.forEach(function(r){if(dates.indexOf(r[0])<0)dates.push(r[0])});dates.sort();
  var tot={};fut.forEach(function(r){var t=tot[r[0]]||(tot[r[0]]={p:0,n:0,f:""});t.p+=r[2];t.n+=r[3];if(r[8])t.f=r[8]});
  var best={};fut.forEach(function(r){var e=r[2]-r[3],k=nm(r);if(!best[k]||e>best[k].e)best[k]={k:k,e:e,p:r[2],n:r[3],d:r[0],f:r[8]}});
  var peaks=Object.keys(best).map(function(k){return best[k]}).sort(function(a,b){return b.e-a.e});
  var fests=[];dates.forEach(function(d){if(tot[d].f&&fests.indexOf(tot[d].f)<0)fests.push(tot[d].f)});
  var top=peaks[0], busiest=dates.reduce(function(a,d){return tot[d].p>tot[a].p?d:a},dates[0]);
  // ---------- shared charts ----------
  function totChart(W,H,opt){opt=opt||{};var L=40,R=opt.r||60,T=opt.t||16,B=26,ps=dates.map(function(d){return tot[d].p}),ns=dates.map(function(d){return tot[d].n});
    var mx=Math.max.apply(null,ps.concat(ns))*1.05,mn=Math.min.apply(null,ps.concat(ns))*.92,X=function(j){return L+j*(W-L-R)/(dates.length-1)},Y=function(v){return T+(mx-v)/(mx-mn)*(H-T-B)};
    var s='<svg viewBox="0 0 '+W+' '+H+'" class="tc">';
    var run=null;dates.forEach(function(d,j){var f=tot[d].f;if(f&&!run)run={a:j,f:f};if(run&&(!f||j===dates.length-1)){var b=f?j:j-1;s+='<rect class="tc-span" x="'+(X(run.a)-4)+'" y="'+T+'" width="'+(X(b)-X(run.a)+8)+'" height="'+(H-T-B)+'"/><text class="tc-sl" x="'+(X(run.a)+4)+'" y="'+(H-B-8)+'">'+run.f+'</text>';run=null}});
    if(opt.area)s+='<path class="tc-a" d="M'+X(0)+' '+(H-B)+dates.map(function(d,j){return ' L'+X(j)+' '+Y(tot[d].p)}).join('')+' L'+X(dates.length-1)+' '+(H-B)+'Z"/>';
    s+='<polyline class="tc-n" points="'+dates.map(function(d,j){return X(j)+','+Y(tot[d].n)}).join(' ')+'"/><polyline class="tc-p" points="'+dates.map(function(d,j){return X(j)+','+Y(tot[d].p)}).join(' ')+'"/>';
    [mn+(mx-mn)*.2,mn+(mx-mn)*.6].forEach(function(v){var r=Math.round(v/1000)*1000;s+='<text class="tc-y" x="'+(L-6)+'" y="'+(Y(r)+4)+'" text-anchor="end">'+(r/1000)+'k</text>'});
    dates.forEach(function(d,j){if(d.slice(8)==="01"||j===0)s+='<text class="tc-x" x="'+X(j)+'" y="'+(H-8)+'">'+sd(d)+'</text>'});
    s+='<text class="tc-ll" x="'+(X(dates.length-1)+4)+'" y="'+(Y(tot[dates[dates.length-1]].n)+4)+'">normal</text>';
    if(opt.ann){var seen={},n=0;dates.forEach(function(d,j){var f=tot[d].f;if(!f||seen[f])return;var grp=dates.filter(function(x){return tot[x].f===f});var pk=grp.reduce(function(a,x){return tot[x].p>tot[a].p?x:a},grp[0]);seen[f]=1;n++;var k=dates.indexOf(pk);
      s+='<circle class="an-c" cx="'+X(k)+'" cy="'+Y(tot[pk].p)+'" r="13"/><text class="an-n" x="'+X(k)+'" y="'+(Y(tot[pk].p)+5)+'" text-anchor="middle">'+n+'</text><text class="an-t" x="'+(X(k)<W*0.4?X(k)+18:X(k)-18)+'" y="'+(Y(tot[pk].p)-6)+'" text-anchor="'+(X(k)<W*0.4?'start':'end')+'">'+f+' peak · '+fmt(tot[pk].p)+' trips · '+sd(pk)+'</text>'});}
    else{var k=dates.indexOf(busiest);s+='<circle class="tc-d" cx="'+X(k)+'" cy="'+Y(tot[busiest].p)+'" r="6"/><text class="an-t" x="'+(X(k)-10)+'" y="'+(Y(tot[busiest].p)-10)+'" text-anchor="end">Busiest: '+fmt(tot[busiest].p)+' trips · '+sd(busiest)+'</text>';}
    return s+'</svg>';}
  // ---------- data & model view (shared, visual) ----------
  function dataView(){var tp=DS.trainPeriod,te=DS.testPeriod,t0=new Date("2023-01-01"),fc0=F.rows[0][0],fc1=F.rows[F.rows.length-1][0],t1=new Date(fc1>"2026-12-31"?fc1:"2026-12-31"),f=function(d){return (new Date(d)-t0)/(t1-t0)*100};
    var acc=function(v,c,l){return '<div class="ab"><span>'+l+'</span><i><b class="'+c+'" style="width:'+(v/25*100)+'%"></b></i><em>'+v+'%</em></div>'};
    return '<div class="dxg">'+
     '<div class="card dx-src"><p class="lab">4 data sources</p><div class="srcs">'+[[ic.rail,"ETS ridership","data.gov.my"],[ic.cloud,"Weather","Open-Meteo"],[ic.people,"Population & income","DOSM"],[ic.cal,"Public holidays","Federal & state"]].map(function(x){return '<div class="src"><span class="si">'+x[0]+'</span><b>'+x[1]+'</b><small>'+x[2]+'</small></div>'}).join('')+'</div></div>'+
     '<div class="card dx-pipe"><p class="lab">From raw data to an explained forecast</p><div class="pipe">'+[[ic.clean,"Clean & join",fmt(DS.studyRows)+" district-days"],[ic.split,"Split by date","80% train · 20% test"],[ic.tree,"Random Forest",DS.params.n_trees+" trees · depth "+DS.params.max_depth],[ic.why,"TreeSHAP","a reason for every number"]].map(function(x,j){return (j?'<i class="arr">→</i>':'')+'<div class="st"><span class="si">'+x[0]+'</span><b>'+x[1]+'</b><small>'+x[2]+'</small></div>'}).join('')+'</div>'+
       '<div class="tl"><i class="tl-tr" style="left:0;width:'+f(tp[1])+'%">Train '+tp[0].slice(0,4)+' – '+MON[+tp[1].slice(5,7)-1]+' '+tp[1].slice(0,4)+'</i><i class="tl-te" style="left:'+f(te[0])+'%;width:'+(f(te[1])-f(te[0]))+'%">Test</i><i class="tl-fc" style="left:'+f(fc0)+'%;width:'+(100-f(fc0))+'%">Forecast</i></div><div class="tl-x"><span>2023</span><span>2024</span><span>2025</span><span>2026</span></div></div>'+
     '<div class="card dx-acc"><p class="lab">How accurate?</p><div class="r2"><p class="big">'+M.network_r2+'</p><small>R² on daily network trips (0 to 1, higher is better)</small><i><b style="width:'+(M.network_r2*100)+'%"></b></i></div>'+
       '<p class="lab" style="margin-top:14px">Error on festive days (lower is better)</p>'+acc(M.festive_mape,"m","This model")+acc(M.naive_festive_mape,"b","Same-weekday average")+
       '<p class="cap">Since May 2026 forecasts run about 12% below actual: read them as a conservative estimate.</p></div></div>';}
  // ---------- surges view per design ----------
  function kpis(){return '<div class="k27 kx"><div><p class="lab">Biggest surge</p><p class="big">+'+fmt(top.e)+'</p><p class="cap">'+top.k+' · '+sd(top.d)+'</p></div><div><p class="lab">Busiest day on the line</p><p class="big">'+fmt(tot[busiest].p)+'</p><p class="cap">'+sd(busiest)+'</p></div><div><p class="lab">Extra trips on the busiest day</p><p class="big">+'+fmt(tot[busiest].p-tot[busiest].n)+'</p><p class="cap">whole line, above a normal day</p></div><div><p class="lab">Festive periods ahead</p><p class="big">'+fests.length+'</p><p class="cap">'+(fests.join(' · ')||'none in the forecast')+'</p></div></div>';}
  var S={};
  S[31]=function(){var avgN=dates.reduce(function(a,d){return a+tot[d].n},0)/dates.length;
    return kpis()+'<div class="card st28"><p class="lab">Predicted trips on the whole ETS line, '+sd(dates[0])+' – '+sd(dates[dates.length-1])+' · grey: a normal day · shaded: festive period</p>'+totChart(innerWidth<760?640:1100,innerWidth<760?380:300,{ann:1,t:40,r:70})+
    '<div class="steps"><div><b>1</b><span><em>Context</em>A normal day on the whole line: about '+fmt(avgN)+' trips</span></div><div><b>2</b><span><em>Insight</em>Busiest day: '+fmt(tot[busiest].p)+' trips on '+sd(busiest)+(tot[busiest].f?' ('+tot[busiest].f+')':'')+'</span></div><div><b>3</b><span><em>Action</em>Add capacity first in '+top.k+' (+'+fmt(top.e)+' on '+sd(top.d)+')</span></div></div></div>';};
  function dataKpis(){return '<div class="k27 kx"><div><p class="lab">Fit on daily network trips</p><p class="big">R² '+M.network_r2+'</p><p class="cap">2026 validation data</p></div><div><p class="lab">Festive-day error</p><p class="big">'+M.festive_mape+'%</p><p class="cap">vs '+M.naive_festive_mape+'% for a same-weekday average</p></div><div><p class="lab">Training data</p><p class="big">'+fmt(DS.studyRows)+'</p><p class="cap">district-days, '+DS.districts+' districts, '+DS.features+' inputs</p></div><div><p class="lab">Forecast refresh</p><p class="big">06:00</p><p class="cap">daily · model retrained monthly</p></div></div>';}
  function build(){
    var sx=document.createElement("section"); sx.id="sx"; sx.dataset.tab="surges"; sx.innerHTML=S[N](); $("main").insertBefore(sx,$("extra-peaks"));
    var dx=document.createElement("section"); dx.id="dx"; dx.dataset.tab="data"; dx.innerHTML=(N===31?dataKpis():'')+dataView(); $("main").insertBefore(dx,$("layer-status"));
    var h=document.createElement("section"); h.className="vhero"; h.dataset.tab="surges"; h.innerHTML='<p id="hk2">Upcoming surges</p><h1>'+top.k+' has the biggest surge: +'+fmt(top.e)+' on '+sd(top.d)+'</h1>'; $("main").insertBefore(h,sx);
    var h2=document.createElement("section"); h2.className="vhero"; h2.dataset.tab="data"; h2.innerHTML='<p id="hk3">Data & model</p><h1>Trained on '+fmt(DS.studyRows)+' district-days; '+Math.round((1-M.festive_mape/M.naive_festive_mape)*100)+'% less error on festive days than a simple average</h1>'; $("main").insertBefore(h2,dx);
    var pt=$("peaks-title"); if(pt) pt.textContent="Busiest day per district, by extra trips";
    [sx,dx,h,h2].forEach(function(e){e.hidden=(e.dataset.tab!==(window.ETS_TAB||"day"))});
  }
  // tab switching must also show/hide the new sections
  document.addEventListener("click",function(ev){var b=ev.target.closest&&ev.target.closest("[role=tab]");if(!b)return;setTimeout(function(){var t=b.dataset.tab;document.querySelectorAll("#sx,#dx,.vhero").forEach(function(e){e.hidden=e.dataset.tab!==t})},0)});
  setTimeout(build,350);
})();
