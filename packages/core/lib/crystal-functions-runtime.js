/**
 * Crystal-like helpers exposed to Vash templates.
 *
 * Usage in HTML:
 *   @{ var crystalFunctions = model.__crTemplateRuntime; }
 *   @(crystalFunctions.toText(row.Valor, 2, ","))
 *   @{ var grupos = crystalFunctions.joinRows(model, 'Cliente', 'Detalhe', 'Num_Financ'); }
 *
 * Stable API for manual development: see api / __crystalApi.
 * createRuntime(model) returns the crystalFunctions object.
 */
function createRuntime(model) {
  function content(){ return (model && model.content) ? model.content : {}; }
  function runtimeContext(__c){ if(!__c){ return { sharedVars:{}, globalVars:{} }; } __c.sharedVars=__c.sharedVars||{}; __c.globalVars=__c.globalVars||{}; return __c; }
  var __fallbackCrystalCtx=null;
  function crystalRuntimeCtx(){ var cc=model&&model.__crRuntimeCtx; if(!cc&&model&&model.content){ cc=model.content.__crRuntimeCtx; } if(cc){ return runtimeContext(cc); } if(model){ model.__crRuntimeCtx=runtimeContext(null); return model.__crRuntimeCtx; } if(!__fallbackCrystalCtx){ __fallbackCrystalCtx=runtimeContext(null); } return __fallbackCrystalCtx; }
  function getParam(name){ var c=content(); return c[name] == null ? '' : c[name]; }
  /** Report fields: model.content by default; pass record for subreport rows. */
  function getField(path, record){ if (!path) { return ''; } var p=String(path).replace(/\s+/g,'').replace(/-/g,'_'); var dot=p.lastIndexOf('.'); if(dot>=0 && !(dot>=p.length-1)){ p=p.substring(dot+1);} p=p.replace(/\./g,'_'); var use=(arguments.length>=2 && record!=null && typeof record==='object'); var src= use ? record : content(); var v=src[p]; return v==null?'':v; }
  function formatPdfPageChromeSpan(id, picture){ var safe=(id==='sitepages'||id==='topage'||id==='total'||id==='totalpagecount')?'sitepages':'page'; var s='<span data-cr-pdf-chrome="'+safe+'" id="'+safe+'"'; if(typeof picture==='string' && /^0+$/.test(picture)){ s+=' data-length="'+picture.length+'"'; } return s+'></span>'; }
  /** Page marker for PDF header/footer chrome. */
  function pdfPageChrome(which){ var id=(which==='sitepages'||which==='topage'||which==='total'||which==='totalpagecount')?'sitepages':'page'; return { __crPdfChrome:id, toString:function(){ return formatPdfPageChromeSpan(id, null); } }; }
  function toText(v,dec,sep){ if(v==null){return '';} if(v&&typeof v==='object'&&v.__crPdfChrome){ return formatPdfPageChromeSpan(v.__crPdfChrome, dec); } if(v==='[page]'||v==='[topage]'||v==='[sitepage]'||v==='[sitepages]'){ return String(v); } function p2(n){n=Math.floor(Math.abs(n));return (n<10?'0':'')+n;} var asDate=null; if(Object.prototype.toString.call(v)==='[object Date]'||v instanceof Date){ asDate=v; } else if(typeof v==='string' && /^\d{4}-\d{2}-\d{2}/.test(v)){ var td=new Date(v); if(!isNaN(td.getTime())){ asDate=td; } } if(asDate){ if(isNaN(asDate.getTime())){return '';} var fmt=(typeof dec==='string'&&/[dMyHhms]/.test(dec))?String(dec):null; if(fmt){ var map={yyyy:String(asDate.getFullYear()),yy:String(asDate.getFullYear()).slice(-2),MM:p2(asDate.getMonth()+1),M:String(asDate.getMonth()+1),dd:p2(asDate.getDate()),d:String(asDate.getDate()),HH:p2(asDate.getHours()),H:String(asDate.getHours()),mm:p2(asDate.getMinutes()),m:String(asDate.getMinutes()),ss:p2(asDate.getSeconds()),s:String(asDate.getSeconds())}; return fmt.replace(/yyyy|yy|MM|M|dd|d|HH|H|mm|m|ss|s/g,function(tok){return map[tok]||tok;}); } return p2(asDate.getDate())+'/'+p2(asDate.getMonth()+1)+'/'+asDate.getFullYear(); } var wantNum=dec!=null&&dec!==''&&!(typeof dec==='string'&&/[dMyHhms]/.test(dec)); if(wantNum){ var n=(typeof v==='number')?v:Number(v); if(!isNaN(n)){ var d=Number(dec); if(isNaN(d)){ return String(v); } d=Math.max(0,Math.floor(d)); var decSep=(typeof sep==='string'&&sep.length)?sep:','; var thouSep=decSep===','?'.':','; var neg=n<0; var fixed=Math.abs(n).toFixed(d); var parts=fixed.split('.'); var intPart=parts[0].replace(/\B(?=(\d{3})+(?!\d))/g,thouSep); var out=d>0?(intPart+decSep+parts[1]):intPart; return neg?('-'+out):out; } } return String(v); }
  function toNumber(v){ if(v==null||v===''){ return 0; } var n=Number(v); return isNaN(n)?0:n; }
  function isNull(v){ return v==null; }
  function round(v,d){ var n=toNumber(v); var p=Math.pow(10,toNumber(d)); return Math.round(n*p)/p; }
  function trim(v){ return v==null?'':String(v).trim(); }
  function upper(v){ return v==null?'':String(v).toUpperCase(); }
  function lower(v){ return v==null?'':String(v).toLowerCase(); }
  function properCase(v){ if(v==null){return '';} return String(v).toLowerCase().replace(/\b\w/g,function(m){return m.toUpperCase();}); }
  function right(v,n){ var s=String(v==null?'':v); var x=toNumber(n); return x>0?s.slice(-x):''; }
  function left(v,n){ var s=String(v==null?'':v); var x=toNumber(n); return x>0?s.substring(0,x):''; }
  function mid(v,start,len){ var s=String(v==null?'':v); var st=Math.max(0,toNumber(start)-1); var l=toNumber(len); return l>0?s.substr(st,l):s.substr(st); }
  function instr(a,b){ var s=String(a==null?'':a), t=String(b==null?'':b); var i=s.indexOf(t); return i===-1?0:i+1; }
  function instrRev(a,b){ var s=String(a==null?'':a), t=String(b==null?'':b); var i=s.lastIndexOf(t); return i===-1?0:i+1; }
  function chr(n){ return String.fromCharCode(toNumber(n)); }
  function replace(a,b,c){ return String(a==null?'':a).split(String(b==null?'':b)).join(String(c==null?'':c)); }
  function date(v){ return v?new Date(v):new Date(); }
  function year(v){ var d=date(v); return isNaN(d)?0:d.getFullYear(); }
  function month(v){ var d=date(v); return isNaN(d)?0:(d.getMonth()+1); }
  function day(v){ var d=date(v); return isNaN(d)?0:d.getDate(); }
  function monthName(v){ var m=['Janeiro','Fevereiro','Marco','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']; var i=month(v)-1; return (i>=0 && !(i>=m.length))?m[i]:''; }
  function dateAdd(part,n,v){ var d=date(v); var x=toNumber(n); if(isNaN(d)){ return new Date(); } var p=String(part||'').toLowerCase(); if(p.indexOf('year')>=0||p==='yyyy'){ d.setFullYear(d.getFullYear()+x);} else if(p.indexOf('month')>=0||p==='m'){ d.setMonth(d.getMonth()+x);} else if(p.indexOf('day')>=0||p==='d'){ d.setDate(d.getDate()+x);} else if(p.indexOf('hour')>=0||p==='h'){ d.setHours(d.getHours()+x);} else if(p.indexOf('minute')>=0||p==='n'){ d.setMinutes(d.getMinutes()+x);} else if(p.indexOf('second')>=0||p==='s'){ d.setSeconds(d.getSeconds()+x);} return d; }
  function dateDiff(part,a,b){ var d1=date(a),d2=date(b); if(isNaN(d1)||isNaN(d2)){ return 0; } var ms=d2.getTime()-d1.getTime(); var p=String(part||'').toLowerCase(); if(p.indexOf('day')>=0||p==='d'){ return Math.floor(ms/86400000);} if(p.indexOf('hour')>=0||p==='h'){ return Math.floor(ms/3600000);} if(p.indexOf('minute')>=0||p==='n'){ return Math.floor(ms/60000);} return Math.floor(ms/1000); }
  function datePart(part,v){ var d=date(v); var p=String(part||'').toLowerCase(); if(isNaN(d)){ return 0; } if(p.indexOf('year')>=0||p==='yyyy'){ return d.getFullYear(); } if(p.indexOf('month')>=0||p==='m'){ return d.getMonth()+1; } if(p.indexOf('day')>=0||p==='d'){ return d.getDate(); } return 0; }
  function currentDate(){ return new Date(); }
  function currentTime(){ return new Date(); }
  function currentDateTime(){ return new Date(); }
  function abs(v){ return Math.abs(toNumber(v)); }
  function sgn(v){ var n=toNumber(v); return n>0?1:(n===0?0:-1); }
  function ceiling(v){ return Math.ceil(toNumber(v)); }
  function fix(v){ var n=toNumber(v); return n>=0?Math.floor(n):Math.ceil(n); }
  function val(v){ return toNumber(v); }
  function iif(c,a,b){ return c?a:b; }
  function choose(i){ var idx=toNumber(i)-1; var args=Array.prototype.slice.call(arguments,1); if(idx>=0 && !(idx>=args.length)){ return args[idx]; } return ''; }
  function switchFn(){ var args=Array.prototype.slice.call(arguments); var i=0; while(!(i+1>=args.length)){ if(args[i]){ return args[i+1]; } i+=2; } if(args.length%2===1){ return args[args.length-1]; } return ''; }
  function declareVar(scope,name,val,__local){ var __c=crystalRuntimeCtx(); scope=String(scope||'local').toLowerCase(); if(scope==='shared'){ if(!(__c.sharedVars.hasOwnProperty(name))){ __c.sharedVars[name]=val; } return __c.sharedVars[name]; } if(scope==='global'){ if(!(__c.globalVars.hasOwnProperty(name))){ __c.globalVars[name]=val; } return __c.globalVars[name]; } if(!__local){ __local={}; } if(!(__local.hasOwnProperty(name))){ __local[name]=val; } return __local[name]; }
  function setVar(name,val,__local){ var __c=crystalRuntimeCtx(); if(__local && __local.hasOwnProperty(name)){ __local[name]=val; return val; } if(__c.sharedVars.hasOwnProperty(name)){ __c.sharedVars[name]=val; return val; } if(__c.globalVars.hasOwnProperty(name)){ __c.globalVars[name]=val; return val; } if(__local){ __local[name]=val; return val; } __c.globalVars[name]=val; return val; }
  function getVar(name,__local){ var __c=crystalRuntimeCtx(); if(__local && __local.hasOwnProperty(name)){ return __local[name]; } if(__c.sharedVars.hasOwnProperty(name)){ return __c.sharedVars[name]; } if(__c.globalVars.hasOwnProperty(name)){ return __c.globalVars[name]; } return ''; }
  function count(ignored){ var c=(model&&model.__crRuntimeCtx)||(model&&model.content&&model.content.__crRuntimeCtx); return c&&c._subRowCount!=null?c._subRowCount:0; }
  function sum(ignored){ return toNumber(ignored); }
  function pageNumber(){ return (typeof __pageNumber!=='undefined'&&__pageNumber!=null)?__pageNumber:1; }
  function totalPageCount(){ return (typeof __totalPageCount!=='undefined'&&__totalPageCount!=null)?__totalPageCount:1; }
  function mod(a,b){ return toNumber(a)%toNumber(b); }
  function replicateString(s,n){ var k=toNumber(n); if(!(k>0)){k=0;} return new Array(k+1).join(s==null?'':String(s)); }
  function space(n){ return replicateString(' ',n); }
  function picture(val,mask){ if(val==null){return '';} var s=String(val),d=s.replace(/\D/g,''); if(!mask){return s;} var o='',di=0,i=0,ch; while(!(i>=mask.length)){ ch=mask[i]; if(ch==='x'||ch==='X'||ch==='0'||ch==='9'||ch==='n'||ch==='N'){ o+=d.length>di?d.charAt(di++):(ch==='0'||ch==='9'||ch==='n'||ch==='N'?'0':''); } else { o+=ch; } i++; } return o; }
  function truncate(v){ var n=toNumber(v); return n>=0?Math.floor(n):Math.ceil(n); }
  function len(v){ return v==null?0:String(v).length; }
  function asc(s){ return s==null||s===''?0:String(s).charCodeAt(0); }
  function toCurrency(v){ return toText(v,2,','); }
  function toDate(v){ return date(v); }
  function toTime(v){ return String(v==null?'':v); }
  function next(f){ return f==null?'':f; }
  function previous(f){ return f==null?'':f; }
  function distinctCount(ignored){ return count(ignored); }
  function groupName(ignored){ return ''; }
  function runningTotal(ignored){ return 0; }
  function toWords(n,t){ n=Math.floor(Math.abs(toNumber(n))); if(n>999999){ return String(n);} var u0=['','um','dois','tres','quatro','cinco','seis','sete','oito','nove','dez','onze','doze','treze','catorze','quinze','dezesseis','dezessete','dezoito','dezenove'], dez=['','dez','vinte','trinta','quarenta','cinquenta','sessenta','setenta','oitenta','noventa'], cem=['','cento','duzentos','trezentos','quatrocentos','quinhentos','seissentos','setecentos','oitocentos','novecentos']; function c100(x){if(x===0){return '';}if(x===100){return 'cem';}if(x<20){return u0[x];}if(x<100){var t=Math.floor(x/10),o=x%10;return dez[t]+(o>0?' e '+u0[o]:'');}var c=Math.floor(x/100),o=x%100,r=cem[c];if(c===1&&o>0){r='cento';}return r+(o>0?(c>0?' e ':'')+c100(o):'');} if(n===0){return 'zero';} if(n<1000){return c100(n).trim();} if(n<1000000){var mil=Math.floor(n/1000),rest=n%1000;if(mil===1){return (rest?'mil e '+c100(rest):'mil').trim();} return (c100(mil).trim() + ' mil' + (rest>0 ? ' e ' + c100(rest) : '')).trim();} return String(n); }
  function subreportRows(m,key){ var c=(m&&m.content)?m.content:{}; var bag=(m&&m.subReports&&typeof m.subReports==='object'&&!Array.isArray(m.subReports))?m.subReports:c._crystalSubreports; if(!bag||typeof bag!=='object'||Array.isArray(bag)){ bag={}; } var rows=Array.isArray(bag[key])?bag[key]:[]; if(m){ m.__crRuntimeCtx=m.__crRuntimeCtx||{sharedVars:{},globalVars:{}}; m.__crRuntimeCtx._subRowCount=rows.length;} return rows; }
  function filterRows(rows,field,value){ if(!Array.isArray(rows)){ return []; } var f=String(field==null?'':field); var out=[]; for(var i=0;i<rows.length;i++){ var r=rows[i]; if(!r||typeof r!=='object'){ continue; } if(r[f]==value){ out.push(r); } } return out; }
  /** Alias for subreportRows, preferred in manual templates. */
  function rows(m,key){ return subreportRows(m,key); }
  /** First datasource row, or {}. */
  function firstRow(m,key){ var rs=subreportRows(m,key); return (rs.length>0 && rs[0] && typeof rs[0]==='object')?rs[0]:{}; }
  /** Field from a row, or content if record is omitted. */
  function field(name,record){ return getField(name, record); }
  /**
   * Master/detail: for each parent row, returns { parent, details } filtered by joinField.
   * @example
   * var groups = crystalFunctions.joinRows(model, 'Cliente', 'Detalhe', 'Num_Financ');
   */
  function joinRows(m,parentKey,detailKey,joinField){
    var parents=subreportRows(m,parentKey);
    var allDetails=subreportRows(m,detailKey);
    var f=String(joinField==null?'':joinField);
    var out=[];
    for(var i=0;i<parents.length;i++){
      var p=parents[i];
      if(!p||typeof p!=='object'){ continue; }
      out.push({ parent:p, details:f?filterRows(allDetails,f,p[f]):[] });
    }
    return out;
  }
  var api={
    content:content, getParam:getParam, getField:getField, field:field,
    toText:toText, toNumber:toNumber, isNull:isNull, round:round, trim:trim, upper:upper, lower:lower, properCase:properCase,
    right:right, left:left, mid:mid, instr:instr, instrRev:instrRev, chr:chr, replace:replace,
    date:date, year:year, month:month, day:day, monthName:monthName, dateAdd:dateAdd, dateDiff:dateDiff, datePart:datePart,
    currentDate:currentDate, currentTime:currentTime, currentDateTime:currentDateTime,
    abs:abs, sgn:sgn, ceiling:ceiling, fix:fix, val:val, iif:iif, choose:choose, switch:switchFn,
    declareVar:declareVar, setVar:setVar, getVar:getVar, count:count, sum:sum,
    pageNumber:pageNumber, totalPageCount:totalPageCount, pdfPageChrome:pdfPageChrome,
    mod:mod, replicateString:replicateString, space:space, picture:picture, truncate:truncate, len:len, asc:asc,
    toCurrency:toCurrency, toDate:toDate, toTime:toTime, next:next, previous:previous,
    distinctCount:distinctCount, groupName:groupName, runningTotal:runningTotal, toWords:toWords,
    rows:rows, subreportRows:subreportRows, filterRows:filterRows, firstRow:firstRow, joinRows:joinRows
  };
  var internals={ runtimeContext:runtimeContext, formatPdfPageChromeSpan:formatPdfPageChromeSpan };
  return Object.assign({}, api, internals, { __crystalApi: api, __crystalInternals: internals });
}

module.exports = { createRuntime: createRuntime };
