// Shared logic for all six day pages (Coachella + Stagecoach, Fri–Sun).
// Each page sets <body data-schedule="<festival>-<day>"> and loads calendar.js
// then this file. This file picks the year (?y=, else calendar.js's default:
// next year from November), loads data/<year>/<festival>-<day>.js and
// data/artists/<festival>-<year>.js, then renders one of:
//   - the schedule (set times known for this weekend),
//   - the lineup placeholder (no set times yet, artist list known),
//   - a "set times aren't out yet" message (neither known).
// Everything festival-specific is in FESTIVALS below.
(function(){
  var Cal=window.CouchellaCal;
  var DAY_KEY=document.body.getAttribute('data-schedule')||'';   // "<festival>-<day>"
  var FEST_ID=DAY_KEY.split('-')[0],DAY=DAY_KEY.split('-')[1];
  var FESTIVALS={
    // name: display name. weekends: two weekends (?w= / date cutover) + "Weekend N" label.
    // rowSplit: stages in the first grid row; the rest + clock form row 2.
    //   null = a single row of all stages + clock.
    // abbrev: short names for the mobile stage tabs.
    coachella:{name:'Couchella',weekends:true,rowSplit:4,abbrev:{'Main Stage':'Main','Outdoor Theatre':'Outdoor'}},
    stagecoach:{name:'Stagecoach',weekends:false,rowSplit:null,abbrev:{}}
  };
  var FEST=FESTIVALS[FEST_ID]||FESTIVALS.coachella;
  function cap(s){return s.charAt(0).toUpperCase()+s.slice(1);}

  // Year: explicit ?y= (links to past years carry it), else the calendar default.
  // Weekend: explicit ?w= (the day picker always sets it), else by today's date.
  // Never a remembered choice: that silently pinned bookmarks to the wrong weekend.
  var Q=new URLSearchParams(location.search);
  var urlY=+Q.get('y'),urlW=+Q.get('w');
  var Y=Cal.hasYear(urlY)?urlY:Cal.defaultYear();
  var NW=Cal.weekendCount(FEST_ID,Y)||1;
  var W=!FEST.weekends?1:(urlW>=1&&urlW<=NW)?urlW:Cal.defaultWeekend(FEST_ID,Y);
  var SCHEDULE_KEY=Y+'/'+DAY_KEY;   // also its path: data/<key>.js

  document.getElementById('year').textContent=Y;
  document.title=FEST.name+' '+Y+' \u2014 '+cap(DAY);
  var back=document.querySelector('.back');
  if(back&&Y!==Cal.defaultYear())back.href='index.html?y='+Y;

  // Schedule data lives in data/<year>/<festival>-<day>.js. Edit it with
  // tools/import.html and check with `node tools/check-schedules.js`.
  var SCHED_SRC='data/'+SCHEDULE_KEY+'.js',ARTIST_SRC='data/artists/'+FEST_ID+'-'+Y+'.js';
  loadScripts([SCHED_SRC,ARTIST_SRC],main);
  // A missing file fires onerror (expected: set times not out yet); a file that
  // loads but defines nothing is broken and gets the red error message.
  function loadScripts(srcs,done){
    var left=srcs.length,status={};
    srcs.forEach(function(src){
      var s=document.createElement('script');
      s.src=src;
      s.onload=function(){status[src]='ok';if(!--left)done(status);};
      s.onerror=function(){status[src]='missing';if(!--left)done(status);};
      document.body.appendChild(s);
    });
  }

  // main() body is deliberately not indented an extra level.
  function main(status){
  var TZ_OPTS=[['America/New_York','Eastern'],['America/Chicago','Central'],['America/Denver','Mountain'],['America/Los_Angeles','Pacific'],['Europe/London','London'],['Europe/Paris','Paris'],['Asia/Kuala_Lumpur','Kuala Lumpur'],['Asia/Tokyo','Tokyo'],['Australia/Sydney','Sydney']];
  var SUPPORTED_TZ=TZ_OPTS.map(function(o){return o[0];});
  document.getElementById('tz-drop').innerHTML=TZ_OPTS.map(function(o){
    return '<button class="tz-opt" data-tz="'+o[0]+'" onclick="selectTZ(\''+o[0]+'\')">'+o[1]+'</button>';
  }).join('');
  function getTZ(){
    var s=localStorage.getItem('tz');
    if(s&&SUPPORTED_TZ.indexOf(s)!==-1)return s;
    try{var b=Intl.DateTimeFormat().resolvedOptions().timeZone;if(SUPPORTED_TZ.indexOf(b)!==-1)return b;}catch(e){}
    return'America/New_York';
  }
  function getTZAbbr(tz){
    try{return new Intl.DateTimeFormat('en-US',{timeZone:tz,timeZoneName:'short'}).formatToParts(new Date()).find(function(p){return p.type==='timeZoneName';}).value;}catch(e){return'EDT';}
  }
  function updateTZLabel(tz){
    var el=document.getElementById('tz-abbr');if(el)el.textContent=getTZAbbr(tz);
    document.querySelectorAll('.tz-opt').forEach(function(o){o.classList.toggle('selected',o.dataset.tz===tz);});
  }
  window.saveTZ=function(tz){localStorage.setItem('tz',tz);updateTZLabel(tz);updateTimes(tz);if(typeof autofit==='function')autofit();};
  window.toggleTZDrop=function(e){e.stopPropagation();var d=document.getElementById('tz-drop');if(d)d.classList.toggle('open');};
  window.selectTZ=function(tz){saveTZ(tz);var d=document.getElementById('tz-drop');if(d)d.classList.remove('open');};
  document.addEventListener('click',function(){var d=document.getElementById('tz-drop');if(d)d.classList.remove('open');});

  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function dateLabel(d){return new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(new Date(d+'T12:00:00Z'));}
  var wkLabel=document.getElementById('wk-label');
  if(wkLabel)wkLabel.textContent=FEST.weekends?'Weekend '+W:'';

  var DATA=(window.SCHEDULES||{})[SCHEDULE_KEY];
  if(status[SCHED_SRC]==='ok'&&(!DATA||!DATA.weekends)){
    // A broken data file must not blank the page silently.
    var msg='Schedule data failed to load ('+SCHED_SRC+'). Run: node tools/check-schedules.js';
    ['gw','mob'].forEach(function(id){document.getElementById(id).innerHTML='<div style="color:#f87171;font-size:20px;padding:24px;">'+msg+'</div>';});
    return;
  }
  if(!DATA||!DATA.weekends||!DATA.weekends[W]){renderPlaceholder();return;}

  var STAGES={},DATES={},SHOW_DATES={};
  Object.keys(DATA.weekends).forEach(function(k){
    STAGES[k]=DATA.weekends[k].stages;
    SHOW_DATES[k]=DATA.weekends[k].showDate;
    DATES[k]=dateLabel(SHOW_DATES[k]);
  });
  document.getElementById('day-title').textContent=DATES[W];
  var stages=STAGES[W];

  // ── No set times yet: announced lineup (or a plain message) ──
  // Set times are usually published the morning the livestream starts; the
  // lineup is announced months earlier (data/artists/, see CLAUDE.md).
  function spotifyUrl(a){return a.spotify?'https://open.spotify.com/artist/'+a.spotify:'https://open.spotify.com/search/'+encodeURIComponent(a.name);}
  function nameLinks(list){
    return list.map(function(a){return '<a href="'+esc(spotifyUrl(a))+'" target="_blank" rel="noopener">'+esc(a.name)+'</a>';}).join('<span class="lu-dot"> \u00b7 </span>');
  }
  function renderPlaceholder(){
    var TIERS=[['headliner','lu-headliner'],['main','lu-main'],['tent','lu-tent'],['bill','lu-bill']];
    document.body.classList.add('lineup-mode');
    var sd=Cal.showDate(FEST_ID,Y,W,DAY);
    document.getElementById('day-title').textContent=sd?dateLabel(sd):cap(DAY);
    var A=(window.ARTISTS||{})[FEST_ID+'-'+Y],html;
    var day=A&&A.artists?A.artists.filter(function(a){return a.day===DAY;}):[];
    if(day.length){
      html='<p class="lu-note">Set times aren\u2019t out yet \u2014 they\u2019re usually published the morning the livestream starts. Until then, here\u2019s the announced '+cap(DAY)+' lineup'+(NW>1?' (the same both weekends)':'')+'.</p>';
      TIERS.forEach(function(t){
        var list=day.filter(function(a){return a.tier===t[0];});
        if(list.length)html+='<div class="lu-tier '+t[1]+'">'+nameLinks(list)+'</div>';
      });
      var tba=A.artists.filter(function(a){return a.day==='tba';});
      if(tba.length)html+='<p class="lu-tba">Day not announced yet: '+nameLinks(tba)+'</p>';
    }else{
      html='<p class="lu-empty">Set times for '+FEST.name+' '+Y+' aren\u2019t out yet.</p>'+
           '<p class="lu-note">They\u2019re usually published the morning the livestream starts.</p>';
    }
    var prev=Cal.years().filter(function(y){return y<Y&&Cal.weekendCount(FEST_ID,y);})[0];
    if(prev)html+='<p class="lu-past"><a href="'+location.pathname.split('/').pop()+'?y='+prev+(FEST.weekends?'&w='+W:'')+'">'+FEST.name+' '+prev+' '+cap(DAY)+' schedule \u2192</a></p>';
    document.getElementById('gw').innerHTML='<div class="lineup">'+html+'</div>';
    document.getElementById('mob').innerHTML='';
    // Only the header needs fitting here (no columns, no clock).
    var fit=function(){fitHeader(window.matchMedia('(orientation: landscape) and (max-height: 500px)').matches);};
    requestAnimationFrame(fit);
    window.addEventListener('resize',fit);
  }

  // ── Desktop render ────────────────────────────────────
  function renderStage(s){
    var tz=getTZ(),sd=SHOW_DATES[W];
    var acts=s.acts.map(function(a){
      var utc=edtStringToUTC(a[0],sd);
      var disp=utc?formatActTime(utc,tz):esc(a[0]);
      var attrs=utc?' data-utc="'+utc+'" data-edt="'+esc(a[0])+'"':'';
      return '<div class="act"><span class="t"'+attrs+'>'+disp+'</span><span class="n">'+esc(a[1])+'</span></div>';
    }).join('');
    var watch=s.href?'<a class="mob-stream" href="'+esc(s.href)+'" target="_blank" rel="noopener" onclick="event.stopPropagation()"><span class="play-tri">&#9654;</span> Watch</a>':'';
    var attr=s.href?' data-href="'+esc(s.href)+'"':'';
    return '<div class="col"'+attr+'><div class="col-head"><span class="col-head-name">'+esc(s.stage)+'</span>'+watch+'</div><div class="acts">'+acts+'</div></div>';
  }
  var clkCol='<div class="col" style="align-items:center;justify-content:center;"><div style="text-align:center;"><div id="clk" style="display:inline-flex;align-items:center;font-size:98px;color:#f0ece4;font-variant-numeric:tabular-nums;line-height:1;letter-spacing:-0.03em;"><span id="clk-h"></span><span class="clk-colon">:</span><span id="clk-m"></span><div id="clk-ampm" class="clk-ampm"><span class="clk-ap clk-am">AM</span><span class="clk-ap clk-pm">PM</span></div></div></div></div>';
  document.getElementById('gw').innerHTML=FEST.rowSplit
    ?'<div class="row-grid">'+stages.slice(0,FEST.rowSplit).map(renderStage).join('')+'</div>'+
     '<div class="row-grid">'+stages.slice(FEST.rowSplit).map(renderStage).join('')+clkCol+'</div>'
    :'<div class="row-grid">'+stages.map(renderStage).join('')+clkCol+'</div>';

  // ── Autofit desktop columns to vertical space ─────────
  // Desktop header: shrink the title until it fits on one line (a wrapped title steals grid height).
  function fitHeader(landscape){
    var t=document.querySelector('.title');if(!t)return;
    t.style.fontSize='';
    if(landscape||window.matchMedia('(max-width: 768px)').matches)return;
    var fs=parseFloat(getComputedStyle(t).fontSize);
    while(fs>24&&t.getBoundingClientRect().height>fs*1.6){fs-=2;t.style.fontSize=fs+'px';}
  }
  // Desktop clock: scale to its column so AM/PM is never clipped. Measured at the widest time (12:59).
  var CLK_MAX=98;
  function fitClock(landscape){
    var clk=document.getElementById('clk'),h=document.getElementById('clk-h'),m=document.getElementById('clk-m');
    if(!clk||!h||!m)return;
    clk.style.fontSize=CLK_MAX+'px';
    if(landscape||!clk.offsetParent)return;
    var box=clk.closest('.col'),cs=getComputedStyle(box),oh=h.textContent,om=m.textContent;
    h.textContent='12';m.textContent='59';
    for(var i=0;i<3;i++){
      var avail=box.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),w=clk.getBoundingClientRect().width;
      if(w<=avail)break;
      clk.style.fontSize=Math.floor(parseFloat(clk.style.fontSize)*avail/w)+'px';
    }
    h.textContent=oh;m.textContent=om;
  }
  var FIT_MAX=7;
  function autofit(){
    var landscape=window.matchMedia('(orientation: landscape) and (max-height: 500px)').matches;
    fitHeader(landscape);  // first: header height decides how much room the columns get
    fitClock(landscape);
    document.querySelectorAll('.grid-wrap .col').forEach(function(col){
      for(var i=1;i<=FIT_MAX;i++)col.classList.remove('fit-'+i);
      col.classList.remove('fit-scroll');
      if(landscape||!col.querySelector('.acts'))return;
      var level=0;
      while(col.scrollHeight>col.clientHeight+1&&level<FIT_MAX){
        if(level>0)col.classList.remove('fit-'+level);
        level++;
        col.classList.add('fit-'+level);
      }
      // Never clip: if the smallest size still overflows, let this column scroll
      if(col.scrollHeight>col.clientHeight+1)col.classList.add('fit-scroll');
    });
  }
  requestAnimationFrame(autofit);
  var rt;
  window.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(autofit,100);});

  // ── Mobile render ─────────────────────────────────────
  var ABBREV=FEST.abbrev;
  var mobIdx=0;
  function goTo(idx){
    mobIdx=idx;
    document.querySelectorAll('.snav-btn').forEach(function(b){b.classList.toggle('active',+b.dataset.idx===idx);});
    document.querySelectorAll('.mob-panel').forEach(function(p){p.classList.toggle('mob-active',+p.dataset.idx===idx);});
    var ab=document.querySelector('.snav-btn[data-idx="'+idx+'"]');
    if(ab)ab.scrollIntoView({behavior:'smooth',block:'nearest',inline:'center'});
  }
  (function(){
    var nav=stages.map(function(s,i){
      return '<button class="snav-btn'+(i===0?' active':'')+'" data-idx="'+i+'">'+esc(ABBREV[s.stage]||s.stage)+'</button>';
    }).join('');
    var panels=stages.map(function(s,i){
      var acts=s.acts.map(function(a){
        var utc=edtStringToUTC(a[0],SHOW_DATES[W]);
        var disp=utc?formatActTime(utc,getTZ()):esc(a[0]);
        var attrs=utc?' data-utc="'+utc+'" data-edt="'+esc(a[0])+'"':'';
        return '<div class="act"><span class="t"'+attrs+'>'+disp+'</span><span class="n">'+esc(a[1])+'</span></div>';
      }).join('');
      var watch=s.href?'<a class="mob-stream" href="'+esc(s.href)+'" target="_blank" rel="noopener"><span class="play-tri">&#9654;</span> Watch</a>':'';
      return '<div class="mob-panel'+(i===0?' mob-active':'')+'" data-idx="'+i+'">'+
             '<div class="col-head"><span>'+esc(s.stage)+'</span>'+watch+'</div>'+
             '<div class="acts">'+acts+'</div></div>';
    }).join('');
    document.getElementById('mob').innerHTML=
      '<div class="stage-nav">'+nav+'</div>'+
      '<div class="stage-view" id="sview">'+panels+'</div>'+
      '<div class="mob-clk"><div class="mob-clk-time"><span id="mob-clk-h"></span><span class="clk-colon">:</span><span id="mob-clk-m"></span><div class="clk-ampm" id="mob-clk-ampm"><span class="clk-ap clk-am">AM</span><span class="clk-ap clk-pm">PM</span></div></div></div>';
    document.querySelectorAll('.snav-btn').forEach(function(b){
      b.addEventListener('click',function(){goTo(+b.dataset.idx);});
    });
    var tx=0,sv=document.getElementById('sview');
    sv.addEventListener('touchstart',function(e){tx=e.touches[0].clientX;},{passive:true});
    sv.addEventListener('touchend',function(e){
      var dx=e.changedTouches[0].clientX-tx;
      if(Math.abs(dx)>50){
        if(dx<0&&mobIdx<stages.length-1)goTo(mobIdx+1);
        else if(dx>0&&mobIdx>0)goTo(mobIdx-1);
      }
    },{passive:true});
  })();

  // ── Time helpers + clock (desktop #clk and mobile #mob-clk) ──
  function pad(n){return n<10?'0'+n:n;}
  function edtStringToUTC(timeStr,showDate){
    var m=timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);if(!m)return null;
    var h=+m[1],mn=+m[2],ap=m[3].toUpperCase();
    if(ap==='PM'&&h!==12)h+=12;if(ap==='AM'&&h===12)h=0;
    var base=new Date(showDate+'T04:00:00Z').getTime();
    if(h<7)h+=24;
    return base+(h*60+mn)*60000;
  }
  function formatActTime(utcMs,tz){
    return new Intl.DateTimeFormat('en-US',{timeZone:tz,hour:'numeric',minute:'2-digit',hour12:true}).format(new Date(utcMs));
  }
  function updateTimes(tz){
    document.querySelectorAll('.t[data-utc]').forEach(function(el){el.textContent=formatActTime(+el.dataset.utc,tz);});
  }
  function tick(){
    var d=new Date(),nd=new Date(d.toLocaleString('en-US',{timeZone:getTZ()}));
    var raw=nd.getHours(),isPM=raw>=12;
    var h=raw%12||12,m=pad(nd.getMinutes());
    var dH=document.getElementById('clk-h');
    if(dH){dH.textContent=h;document.getElementById('clk-m').textContent=m;var dAP=document.getElementById('clk-ampm');if(dAP)dAP.classList.toggle('is-pm',isPM);}
    var mH=document.getElementById('mob-clk-h');
    if(mH){mH.textContent=h;document.getElementById('mob-clk-m').textContent=m;var mAP=document.getElementById('mob-clk-ampm');if(mAP)mAP.classList.toggle('is-pm',isPM);}
  }
  tick();setInterval(tick,1000);
  updateTZLabel(getTZ());

  // ── Now-playing ───────────────────────────────────────
  function norm(h,m){if(h<7)h+=24;return h*60+m;}
  function isShowDay(){
    try{
      var d=new Date();
      var nd=new Date(d.toLocaleString('en-US',{timeZone:'America/New_York'}));
      if(nd.getHours()<7)nd.setDate(nd.getDate()-1);
      var mo=nd.getMonth()+1,dy=nd.getDate();
      var ds=nd.getFullYear()+'-'+(mo<10?'0':'')+mo+'-'+(dy<10?'0':'')+dy;
      return ds===SHOW_DATES[W];
    }catch(e){return false;}
  }
  function edtNow(){
    var d=new Date();
    try{var s=d.toLocaleString('en-US',{timeZone:'America/New_York'});var nd=new Date(s);return norm(nd.getHours(),nd.getMinutes());}
    catch(e){return norm(d.getHours(),d.getMinutes());}
  }
  function parseT(s){
    var m=s.trim().match(/(\d+):(\d+)\s*(AM|PM)/i);
    if(!m)return null;
    var h=+m[1],mn=+m[2],ap=m[3].toUpperCase();
    if(ap==='PM'&&h!==12)h+=12;
    if(ap==='AM'&&h===12)h=0;
    return norm(h,mn);
  }
  var END=norm(4,0),PLAY_BUF=20,NEXT_BUF=10;
  var liveSig=null;
  function refitIfLiveChanged(){
    var sig=Array.prototype.map.call(document.querySelectorAll('.grid-wrap .act'),function(a){return a.className;}).join('|');
    if(sig!==liveSig){liveSig=sig;autofit();}
  }
  function update(){
    if(!isShowDay()){
      document.querySelectorAll('.col .act,.mob-panel .act').forEach(function(a){a.classList.remove('now-playing','next-up','now-marker');});
      document.querySelectorAll('.snav-btn').forEach(function(b){b.classList.remove('has-live');});
      refitIfLiveChanged();
      return;
    }
    var now=edtNow();
    document.querySelectorAll('.col, .mob-panel').forEach(function(col){
      var acts=col.querySelectorAll('.act');
      var hasActive=false,firstUpcoming=-1;
      acts.forEach(function(act,i){
        act.classList.remove('now-playing','next-up','now-marker');
        var tEl=act.querySelector('.t');
        if(!tEl)return;
        var start=parseT(tEl.dataset.edt||tEl.textContent);
        if(start===null)return;
        var next=acts[i+1];
        var nextStart=next?(parseT(next.querySelector('.t').dataset.edt||next.querySelector('.t').textContent)||END):END;
        if(now>=start&&now<nextStart-PLAY_BUF){act.classList.add('now-playing');hasActive=true;}
        else if(now>=start-NEXT_BUF&&now<start){act.classList.add('next-up');hasActive=true;}
        if(firstUpcoming<0&&start>now)firstUpcoming=i;
      });
      if(!hasActive&&firstUpcoming>0)acts[firstUpcoming].classList.add('now-marker');
    });
    // Live dot on stage tabs
    document.querySelectorAll('.snav-btn').forEach(function(btn){
      var panel=document.querySelector('.mob-panel[data-idx="'+btn.dataset.idx+'"]');
      btn.classList.toggle('has-live',panel&&!!panel.querySelector('.now-playing'));
    });
    refitIfLiveChanged();
  }
  update();setInterval(update,30000);
  document.querySelectorAll('.col[data-href]').forEach(function(col){
    col.addEventListener('click',function(){window.open(col.dataset.href,'_blank','noopener');});
  });
  }
})();
