/* Teaching SQL engine and synthetic teaching data of Lecture 11 (ITS4DH), for Practical 11.
   Copied unchanged from the lecture (sq.js, td.js). Not PostgreSQL: a small interpreter of a SQL subset. */
/* =====================================================================
   LECTURE 11 · TEACHING SQL ENGINE (subset of SQL, written for this lecture)
   Not PostgreSQL and not SQLite: a small interpreter that runs in the browser so that
   every query can be executed and every logical step (FROM, JOIN, WHERE, GROUP BY,
   SELECT, ORDER BY, LIMIT) can be shown. Supported: SELECT with joins, filters,
   grouping, aggregates, ordering, limits, scalar subqueries; INSERT, UPDATE, DELETE;
   BEGIN, COMMIT, ROLLBACK; primary keys, NOT NULL, foreign keys, simple CHECKs.
   ===================================================================== */
const SQ=(()=>{
class SqlError extends Error{constructor(m,d){super(m);this.detail=d||'';}}
const KW=new Set('SELECT FROM WHERE GROUP BY HAVING ORDER ASC DESC LIMIT OFFSET AS JOIN INNER LEFT OUTER ON AND OR NOT NULL IS IN LIKE ILIKE BETWEEN TRUE FALSE INSERT INTO VALUES UPDATE SET DELETE BEGIN COMMIT ROLLBACK START TRANSACTION DISTINCT CROSS'.split(' '));
function lex(s){const t=[];let i=0;while(i<s.length){const c=s[i];
  if(/\s/.test(c)){i++;continue;}
  if(c==='-'&&s[i+1]==='-'){while(i<s.length&&s[i]!=='\n')i++;continue;}
  if(c==="'"){let j=i+1,v='';for(;;){if(j>=s.length)throw new SqlError('unterminated quoted string');if(s[j]==="'"){if(s[j+1]==="'"){v+="'";j+=2;continue;}break;}v+=s[j++];}t.push({t:'str',v});i=j+1;continue;}
  if(/[0-9]/.test(c)||(c==='.'&&/[0-9]/.test(s[i+1]))){let j=i;while(j<s.length&&/[0-9.]/.test(s[j]))j++;t.push({t:'num',v:s.slice(i,j)});i=j;continue;}
  if(/[A-Za-z_]/.test(c)){let j=i;while(j<s.length&&/[A-Za-z0-9_]/.test(s[j]))j++;const w=s.slice(i,j),u=w.toUpperCase();t.push(KW.has(u)?{t:'kw',v:u}:{t:'id',v:w.toLowerCase()});i=j;continue;}
  if(c==='"'){let j=s.indexOf('"',i+1);if(j<0)throw new SqlError('unterminated quoted identifier');t.push({t:'id',v:s.slice(i+1,j)});i=j+1;continue;}
  const two=s.slice(i,i+2);if(['<=','>=','<>','!=','::','||'].includes(two)){t.push({t:'op',v:two});i+=2;continue;}
  if('(),;*=<>+-/.'.includes(c)){t.push({t:'op',v:c});i++;continue;}
  throw new SqlError(`syntax error at or near "${c}"`);}
  t.push({t:'eof'});return t;}
function parser(toks){let p=0;const pk=()=>toks[p],nx=()=>toks[p++];
  const isK=k=>pk().t==='kw'&&pk().v===k,isO=o=>pk().t==='op'&&pk().v===o;
  const eatK=k=>{if(isK(k)){p++;return true;}return false;},eatO=o=>{if(isO(o)){p++;return true;}return false;};
  const needK=k=>{if(!eatK(k))err();},needO=o=>{if(!eatO(o))err();};
  const err=()=>{const t=pk();throw new SqlError(t.t==='eof'?'syntax error at end of input':`syntax error at or near "${t.v}"`);};
  const ident=()=>{if(pk().t!=='id')err();return nx().v;};
  function tname(){let n=ident();if(eatO('.'))n=ident();return n;}  // schema.table -> table
  function expr(){return or();}
  function or(){let l=and();while(eatK('OR'))l={k:'or',l,r:and()};return l;}
  function and(){let l=not();while(eatK('AND'))l={k:'and',l,r:not()};return l;}
  function not(){if(eatK('NOT'))return{k:'not',e:not()};return cmp();}
  function cmp(){let l=add();for(;;){
      if(pk().t==='op'&&['=','<>','!=','<','<=','>','>='].includes(pk().v)){const o=nx().v;l={k:'cmp',o:o==='!='?'<>':o,l,r:add()};continue;}
      if(isK('IS')){p++;const n=eatK('NOT');needK('NULL');l={k:'isnull',e:l,n};continue;}
      let neg=false;if(isK('NOT')&&toks[p+1].t==='kw'&&['LIKE','ILIKE','IN','BETWEEN'].includes(toks[p+1].v)){p++;neg=true;}
      if(isK('LIKE')||isK('ILIKE')){const ci=nx().v==='ILIKE';l={k:'like',l,r:add(),ci,neg};continue;}
      if(eatK('IN')){needO('(');if(isK('SELECT')){const q=select();needO(')');l={k:'insub',e:l,q,neg};continue;}const L=[expr()];while(eatO(','))L.push(expr());needO(')');l={k:'in',e:l,L,neg};continue;}
      if(eatK('BETWEEN')){const a=add();needK('AND');l={k:'between',e:l,a,b:add(),neg};continue;}
      return l;}}
  function add(){let l=mul();while(pk().t==='op'&&['+','-','||'].includes(pk().v)){const o=nx().v;l={k:'bin',o,l,r:mul()};}return l;}
  function mul(){let l=un();while(pk().t==='op'&&['*','/'].includes(pk().v)&&!(pk().v==='*'&&false)){const o=nx().v;l={k:'bin',o,l,r:un()};}return l;}
  function un(){if(eatO('-'))return{k:'neg',e:un()};let e=prim();while(eatO('::')){const ty=ident();e={k:'cast',e,ty};}return e;}
  function prim(){const t=pk();
    if(t.t==='num'){p++;return{k:'lit',v:Number(t.v),scale:t.v.includes('.')?t.v.split('.')[1].length:0};}
    if(t.t==='str'){p++;return{k:'lit',v:t.v};}
    if(eatK('NULL'))return{k:'lit',v:null};if(eatK('TRUE'))return{k:'lit',v:true};if(eatK('FALSE'))return{k:'lit',v:false};
    if(eatO('(')){if(isK('SELECT')){const q=select();needO(')');return{k:'sub',q};}const e=expr();needO(')');return e;}
    if(t.t==='id'){p++;
      if(eatO('(')){const f=t.v;if(eatO('*')){needO(')');return{k:'fn',f,star:true,a:[]};}
        const dist=eatK('DISTINCT');const a=[];if(!isO(')')){a.push(expr());while(eatO(','))a.push(expr());}needO(')');return{k:'fn',f,a,dist};}
      if(eatO('.')){if(eatO('*'))return{k:'star',t:t.v};return{k:'col',t:t.v,c:ident()};}
      return{k:'col',c:t.v};}
    err();}
  function tref(){const n=tname();let a=n;if(eatK('AS'))a=ident();else if(pk().t==='id')a=ident();return{n,a};}
  function select(){needK('SELECT');const dist=eatK('DISTINCT');const cols=[];
    do{if(eatO('*')){cols.push({star:true});continue;}const e=expr();let as=null;if(eatK('AS'))as=ident();else if(pk().t==='id')as=ident();cols.push({e,as});}while(eatO(','));
    const q={k:'select',cols,dist,from:[],joins:[]};
    if(eatK('FROM')){q.from.push(tref());for(;;){
      if(eatO(',')){q.joins.push({type:'cross',t:tref()});continue;}
      if(eatK('CROSS')){needK('JOIN');q.joins.push({type:'cross',t:tref()});continue;}
      let type=null;if(eatK('LEFT')){eatK('OUTER');needK('JOIN');type='left';}else if(eatK('INNER')){needK('JOIN');type='inner';}else if(eatK('JOIN'))type='inner';
      if(!type)break;const t=tref();needK('ON');q.joins.push({type,t,on:expr()});}}
    if(eatK('WHERE'))q.where=expr();
    if(eatK('GROUP')){needK('BY');q.group=[expr()];while(eatO(','))q.group.push(expr());}
    if(eatK('HAVING'))q.having=expr();
    if(eatK('ORDER')){needK('BY');q.order=[];do{const e=expr();let d=false;if(eatK('DESC'))d=true;else eatK('ASC');q.order.push({e,d});}while(eatO(','));}
    if(eatK('LIMIT')){q.limit=+nx().v;}if(eatK('OFFSET')){q.offset=+nx().v;}
    return q;}
  function stmt(){
    if(isK('SELECT'))return select();
    if(eatK('BEGIN')||(eatK('START')&&eatK('TRANSACTION'))){eatK('TRANSACTION');return{k:'begin'};}
    if(eatK('COMMIT'))return{k:'commit'};if(eatK('ROLLBACK'))return{k:'rollback'};
    if(eatK('INSERT')){needK('INTO');const t=tname();let cols=null;if(eatO('(')){cols=[ident()];while(eatO(','))cols.push(ident());needO(')');}
      needK('VALUES');const rows=[];do{needO('(');const r=[expr()];while(eatO(','))r.push(expr());needO(')');rows.push(r);}while(eatO(','));return{k:'insert',t,cols,rows};}
    if(eatK('UPDATE')){const t=tname();needK('SET');const set=[];do{const c=ident();needO('=');set.push({c,e:expr()});}while(eatO(','));let where=null;if(eatK('WHERE'))where=expr();return{k:'update',t,set,where};}
    if(eatK('DELETE')){needK('FROM');const t=tname();let where=null;if(eatK('WHERE'))where=expr();return{k:'delete',t,where};}
    err();}
  const out=[];while(pk().t!=='eof'){if(eatO(';'))continue;out.push(stmt());if(!eatO(';')&&pk().t!=='eof')err();}return out;}

/* ---------- values ---------- */
const AGG=new Set(['count','avg','sum','min','max']);
const num=v=>(v&&typeof v==='object'&&'__n' in v)?v.__n:typeof v==='number'?v:(typeof v==='string'&&v.trim()!==''&&!isNaN(+v)?+v:v);
function cmpv(a,b){if(a===null||b===null)return null;if(typeof a==='number'||typeof b==='number'){a=num(a);b=num(b);}
  if(typeof a==='boolean'||typeof b==='boolean'){a=a===true||a==='t'||a==='true';b=b===true||b==='t'||b==='true';}
  return a<b?-1:a>b?1:0;}
function fmt(v,scale){if(v===null||v===undefined)return '';if(v===true)return 't';if(v===false)return 'f';if(Array.isArray(v))return '{'+v.join(',')+'}';
  if(typeof v==='number'){if(scale!=null)return v.toFixed(scale);return Number.isInteger(v)?String(v):String(+v.toFixed(12));}return String(v);}
function hasAgg(e){if(!e||typeof e!=='object')return false;if(e.k==='fn'&&AGG.has(e.f))return true;return ['l','r','e','a','b'].some(k=>hasAgg(e[k]))||(e.a&&Array.isArray(e.a)&&e.a.some(hasAgg))||(e.L&&e.L.some(hasAgg));}
function ename(e){if(e.k==='col')return e.c;if(e.k==='fn')return e.f;if(e.k==='cast')return ename(e.e);return '?column?';}

/* ---------- database ---------- */
function DB(seed){
  const schema={},data={};let snap=null;
  for(const [n,t] of Object.entries(seed.tables)){schema[n]={cols:t.cols,pk:t.pk||[],fk:t.fk||{},notnull:new Set([...(t.notnull||[]),...(t.pk||[])])};
    data[n]=t.rows.map(r=>Object.fromEntries(t.cols.map((c,i)=>[c,r[i]])));}
  const CHECKS={measurements:r=>r.heart_rate===null||(r.heart_rate>=1&&r.heart_rate<=300)?null:'measurements_heart_rate_check',
                alerts:r=>['open','acknowledged'].includes(r.status)?null:'alerts_status_check'};
  const tbl=n=>{if(!data[n])throw new SqlError(`relation "${n}" does not exist`);return n;};
  function scope(rows,alias){return rows.map(r=>({[alias]:r}));}
  function getCol(env,e){if(e.t){if(!(e.t in env))throw new SqlError(`missing FROM-clause entry for table "${e.t}"`);const r=env[e.t];if(r===null)return null;if(!(e.c in r))throw new SqlError(`column ${e.t}.${e.c} does not exist`);return r[e.c];}
    const hits=Object.keys(env).filter(a=>a!=='__agg'&&a!=='__out'&&env[a]&&e.c in env[a]||(env[a]===null&&schemaOfAlias(env,a)&&schemaOfAlias(env,a).includes(e.c)));
    if(env.__out&&e.c in env.__out&&!hits.length)return env.__out[e.c];
    if(!hits.length)throw new SqlError(`column "${e.c}" does not exist`);if(hits.length>1)throw new SqlError(`column reference "${e.c}" is ambiguous`);
    const r=env[hits[0]];return r===null?null:r[e.c];}
  let aliasCols={};const schemaOfAlias=(env,a)=>aliasCols[a];
  function ev(e,env,grp){switch(e.k){
    case 'lit':return e.v;
    case 'col':return getCol(env,e);
    case 'neg':return -num(ev(e.e,env,grp));
    case 'not':{const v=ev(e.e,env,grp);return v===null?null:!truth(v);}
    case 'and':{const a=ev(e.l,env,grp),b=ev(e.r,env,grp);if(a===false||b===false)return false;if(a===null||b===null)return null;return truth(a)&&truth(b);}
    case 'or':{const a=ev(e.l,env,grp),b=ev(e.r,env,grp);if(truth(a)||truth(b))return true;if(a===null||b===null)return null;return false;}
    case 'cmp':{const c=cmpv(ev(e.l,env,grp),ev(e.r,env,grp));if(c===null)return null;return {'=':c===0,'<>':c!==0,'<':c<0,'<=':c<=0,'>':c>0,'>=':c>=0}[e.o];}
    case 'isnull':{const v=ev(e.e,env,grp);return e.n?v!==null:v===null;}
    case 'like':{const v=ev(e.l,env,grp),pat=ev(e.r,env,grp);if(v===null||pat===null)return null;const re=new RegExp('^'+String(pat).replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/%/g,'.*').replace(/_/g,'.')+'$',e.ci?'is':'s');const m=re.test(String(v));return e.neg?!m:m;}
    case 'in':{const v=ev(e.e,env,grp);if(v===null)return null;const m=e.L.some(x=>cmpv(v,ev(x,env,grp))===0);return e.neg?!m:m;}
    case 'insub':{const v=ev(e.e,env,grp);if(v===null)return null;const R=runSelect(e.q);const vals=R.rows.map(r=>r[R.names[0]]);const m=vals.some(x=>cmpv(v,x)===0);if(!m&&vals.some(x=>x===null))return null;return e.neg?!m:m;}
    case 'between':{const v=ev(e.e,env,grp);const m=cmpv(v,ev(e.a,env,grp))>=0&&cmpv(v,ev(e.b,env,grp))<=0;return e.neg?!m:m;}
    case 'bin':{const a=ev(e.l,env,grp),b=ev(e.r,env,grp);if(a===null||b===null)return null;if(e.o==='||')return String(fmt(a))+String(fmt(b));
      const x=num(a),y=num(b);if(e.o==='/'&&y===0)throw new SqlError('division by zero');const r={'+':x+y,'-':x-y,'*':x*y,'/':x/y}[e.o];return e.o==='/'&&Number.isInteger(x)&&Number.isInteger(y)?Math.trunc(r):r;}
    case 'cast':{const v=ev(e.e,env,grp);if(v===null)return null;const ty=e.ty;
      if(ty==='date')return String(v).slice(0,10);if(['int','integer','bigint'].includes(ty))return Math.round(num(v));if(['numeric','float','real','decimal'].includes(ty)||ty==='float8')return num(v);if(ty==='text')return fmt(v);if(ty==='timestamp')return String(v);return v;}
    case 'sub':{const r=runSelect(e.q).rows;if(!r.length)return null;if(r.length>1)throw new SqlError('more than one row returned by a subquery used as an expression');return Object.values(r[0])[0];}
    case 'fn':return fn(e,env,grp);
    case 'star':throw new SqlError('syntax error at or near "*"');}
    throw new SqlError('unsupported expression');}
  const truth=v=>v===true||v==='t';
  function fn(e,env,grp){const f=e.f;
    if(AGG.has(f)){if(!grp)throw new SqlError(`aggregate functions are not allowed in this context`);
      let vals=e.star?grp.map(()=>1):grp.map(g=>ev(e.a[0],g)).filter(v=>v!==null);if(e.dist)vals=[...new Set(vals.map(v=>JSON.stringify(v)))].map(v=>JSON.parse(v));
      if(f==='count')return vals.length;if(!vals.length)return null;const ns=vals.map(num);
      if(f==='sum')return ns.reduce((a,b)=>a+b,0);if(f==='avg')return ns.reduce((a,b)=>a+b,0)/ns.length;
      if(f==='min')return vals.reduce((a,b)=>cmpv(a,b)<=0?a:b);if(f==='max')return vals.reduce((a,b)=>cmpv(a,b)>=0?a:b);}
    const a=e.a.map(x=>ev(x,env,grp));
    switch(f){case 'round':{if(a[0]===null)return null;const d=a[1]==null?0:num(a[1]);const v=Math.round(num(a[0])*10**d+1e-9*Math.sign(num(a[0])))/10**d;return {__n:v,scale:d};}
      case 'lower':return a[0]===null?null:String(a[0]).toLowerCase();case 'upper':return a[0]===null?null:String(a[0]).toUpperCase();
      case 'length':return a[0]===null?null:String(a[0]).length;case 'coalesce':return a.find(v=>v!==null)??null;case 'abs':return Math.abs(num(a[0]));
      case 'cosine_distance':{const x=a[0],y=a[1];if(!x||!y)return null;let d=0,nx=0,ny=0;for(let i=0;i<x.length;i++){d+=x[i]*y[i];nx+=x[i]*x[i];ny+=y[i]*y[i];}return 1-d/(Math.sqrt(nx)*Math.sqrt(ny));}
      case 'now':return '2026-12-08 14:00:00';}
    throw new SqlError(`function ${f}() does not exist`);}
  const unwrap=v=>v&&typeof v==='object'&&'__n' in v?v.__n:v;
  function evv(e,env,grp){return unwrap(ev(e,env,grp));}
  function runSelect(q){const stages=[];aliasCols={};
    // FROM and JOIN
    let rows;const aliases=[];
    if(q.from.length){const f=q.from[0];tbl(f.n);aliases.push(f.a);aliasCols[f.a]=schema[f.n].cols;rows=scope(data[f.n],f.a);
      stages.push({step:'FROM',note:f.n+(f.a!==f.n?' AS '+f.a:''),aliases:[...aliases],rows:rows.slice()});
      for(const j of q.joins){tbl(j.t.n);const right=data[j.t.n];aliasCols[j.t.a]=schema[j.t.n].cols;const out=[];const matches=[];
        for(const l of rows){let hit=false;for(const r of right){const env={...l,[j.t.a]:r};if(j.type==='cross'||truth(ev(j.on,env))){out.push(env);hit=true;}}
          if(!hit&&j.type==='left')out.push({...l,[j.t.a]:null});}
        aliases.push(j.t.a);rows=out;stages.push({step:j.type==='cross'?'FROM (cross)':j.type==='left'?'LEFT JOIN':'JOIN',note:j.t.n+' '+j.t.a,aliases:[...aliases],rows:rows.slice()});}}
    else rows=[{}];
    if(q.where){rows=rows.filter(env=>truth(evv(q.where,env)));stages.push({step:'WHERE',aliases:[...aliases],rows:rows.slice()});}
    const aggQ=q.group||q.cols.some(c=>c.e&&hasAgg(c.e))||(q.having&&hasAgg(q.having));
    let out=[],names=[],scales=[];
    const colsFor=env=>{const o=[];for(const c of q.cols){if(c.star){for(const a of aliases){if(env[a]===null){for(const k of aliasCols[a])o.push([k,null]);}else for(const [k,v] of Object.entries(env[a]))o.push([k,v]);}}else o.push([c.as||ename(c.e),c.e]);}return o;};
    if(aggQ){const groups=new Map();for(const env of rows){const key=JSON.stringify((q.group||[]).map(g=>evv(g,env)));if(!groups.has(key))groups.set(key,[]);groups.get(key).push(env);}
      if(!q.group&&!groups.size)groups.set('[]',[]);
      stages.push({step:'GROUP BY',groups:[...groups.values()].map(g=>({key:(q.group||[]).map(x=>fmt(evv(x,g[0]||{}))).join(', '),n:g.length})),aliases:[...aliases],rows:[...groups.values()].flat()});
      for(const g of groups.values()){const env0=g[0]||{};if(q.having&&!truth(evv(q.having,env0,g)))continue;const rec={},sc={};
        for(const c of q.cols){if(c.star)throw new SqlError('SELECT * cannot be combined with GROUP BY in this teaching engine');
          if(!hasAgg(c.e)&&q.group&&!q.group.some(g2=>JSON.stringify(g2)===JSON.stringify(c.e)))throw new SqlError(`column "${ename(c.e)}" must appear in the GROUP BY clause or be used in an aggregate function`);
          const v=ev(c.e,env0,g);const n=c.as||ename(c.e);rec[n]=unwrap(v);sc[n]=v&&v.scale!=null?v.scale:null;}
        rec.__env=env0;rec.__grp=g;out.push(rec);scales.push(sc);}
      names=q.cols.map(c=>c.as||ename(c.e));}
    else{for(const env of rows){const rec={},sc={};for(const [n,e] of colsFor(env)){if(e&&typeof e==='object'&&e.k){const v=ev(e,env);rec[n]=unwrap(v);sc[n]=v&&v.scale!=null?v.scale:null;}else rec[n]=e;}
        rec.__env=env;out.push(rec);scales.push(sc);}
      names=rows.length?Object.keys(out[0]).filter(k=>!k.startsWith('__')):colsFor(Object.fromEntries(aliases.map(a=>[a,null]))).map(x=>x[0]);}
    let pairs=out.map((r,i)=>[r,scales[i]]);
    stages.push({step:'SELECT',names,rows:pairs.map(p=>p[0])});
    if(q.dist){const seen=new Set();pairs=pairs.filter(([r])=>{const k=JSON.stringify(names.map(n=>r[n]));if(seen.has(k))return false;seen.add(k);return true;});}
    if(q.order){pairs.sort((A,B)=>{for(const o of q.order){let a,b;
        if(o.e.k==='lit'&&typeof o.e.v==='number'){a=A[0][names[o.e.v-1]];b=B[0][names[o.e.v-1]];}
        else if(o.e.k==='col'&&!o.e.t&&names.includes(o.e.c)){a=A[0][o.e.c];b=B[0][o.e.c];}
        else{a=evv(o.e,{...A[0].__env,__out:A[0]},A[0].__grp);b=evv(o.e,{...B[0].__env,__out:B[0]},B[0].__grp);}
        let c;if(a===null&&b===null)c=0;else if(a===null)c=1;else if(b===null)c=-1;else c=cmpv(a,b);if(o.d)c=-c;if(c)return c;}return 0;});
      stages.push({step:'ORDER BY',names,rows:pairs.map(p=>p[0])});}
    if(q.offset)pairs=pairs.slice(q.offset);if(q.limit!=null){pairs=pairs.slice(0,q.limit);stages.push({step:'LIMIT',names,rows:pairs.map(p=>p[0])});}
    return {names,rows:pairs.map(p=>p[0]),scales:pairs.map(p=>p[1]),stages};}
  function checkRow(t,r,old){const s=schema[t];
    for(const c of s.notnull)if(r[c]===null||r[c]===undefined)throw new SqlError(`null value in column "${c}" of relation "${t}" violates not-null constraint`);
    if(s.pk.length){const key=s.pk.map(c=>r[c]).join('|');if(data[t].some(x=>x!==old&&s.pk.map(c=>x[c]).join('|')===key))throw new SqlError(`duplicate key value violates unique constraint "${t}_pkey"`,`Key (${s.pk.join(', ')})=(${s.pk.map(c=>r[c]).join(', ')}) already exists.`);}
    if(t==='alerts'&&data.alerts.some(x=>x!==old&&x.measurement_id===r.measurement_id))throw new SqlError('duplicate key value violates unique constraint "alerts_measurement_id_key"',`Key (measurement_id)=(${r.measurement_id}) already exists.`);
    for(const [c,ref] of Object.entries(s.fk)){if(r[c]===null||r[c]===undefined)continue;const rk=schema[ref].pk[0];if(!data[ref].some(x=>cmpv(x[rk],r[c])===0))throw new SqlError(`insert or update on table "${t}" violates foreign key constraint "${t}_${c}_fkey"`,`Key (${c})=(${r[c]}) is not present in table "${ref}".`);}
    const ck=CHECKS[t]&&CHECKS[t](r);if(ck)throw new SqlError(`new row for relation "${t}" violates check constraint "${ck}"`,`Failing row contains (${s.cols.map(c=>r[c]===null||r[c]===undefined?'null':fmt(r[c])).join(', ')}).`);}
  function referenced(t,r){for(const [ot,s] of Object.entries(schema))for(const [c,ref] of Object.entries(s.fk))if(ref===t){const rk=schema[t].pk[0];if(data[ot].some(x=>cmpv(x[c],r[rk])===0))throw new SqlError(`update or delete on table "${t}" violates foreign key constraint "${ot}_${c}_fkey" on table "${ot}"`,`Key (${rk})=(${r[rk]}) is still referenced from table "${ot}".`);}}
  let aborted=false;const clone=()=>JSON.parse(JSON.stringify(data));
  function exec1(st){
    if(aborted&&st.k!=='commit'&&st.k!=='rollback')throw new SqlError('current transaction is aborted, commands ignored until end of transaction block');
    if(st.k==='select')return {type:'rows',...runSelect(st)};
    if(st.k==='begin'){if(snap)return {type:'msg',msg:'WARNING:  there is already a transaction in progress'};snap=clone();return {type:'msg',msg:'BEGIN'};}
    if(st.k==='commit'){if(!snap)return {type:'msg',msg:'WARNING:  there is no transaction in progress\nCOMMIT'};if(aborted){for(const k of Object.keys(data))data[k]=snap[k];snap=null;aborted=false;return {type:'msg',msg:'ROLLBACK'};}snap=null;return {type:'msg',msg:'COMMIT'};}
    if(st.k==='rollback'){if(!snap)return {type:'msg',msg:'WARNING:  there is no transaction in progress\nROLLBACK'};for(const k of Object.keys(data))data[k]=snap[k];snap=null;aborted=false;return {type:'msg',msg:'ROLLBACK'};}
    const t=tbl(st.t);const s=schema[t];
    if(st.k==='insert'){const cols=st.cols||s.cols;for(const c of cols)if(!s.cols.includes(c))throw new SqlError(`column "${c}" of relation "${t}" does not exist`);
      for(const vals of st.rows){if(vals.length!==cols.length)throw new SqlError('INSERT has more expressions than target columns');const r=Object.fromEntries(s.cols.map(c=>[c,null]));
        cols.forEach((c,i)=>{let v=evv(vals[i],{});if(c==='flagged'&&typeof v==='string')v=v==='t'||v==='true';if(c==='measured_at'&&typeof v==='string'&&v.length===16)v+=':00';r[c]=v;});checkRow(t,r,null);data[t].push(r);}
      return {type:'msg',msg:`INSERT 0 ${st.rows.length}`,changed:t};}
    if(st.k==='update'){let n=0;const env0=r=>({[t]:r});aliasCols={[t]:s.cols};const targets=data[t].filter(r=>!st.where||truth(evv(st.where,env0(r))));
      for(const r of targets){const nr={...r};for(const a of st.set){if(!s.cols.includes(a.c))throw new SqlError(`column "${a.c}" of relation "${t}" does not exist`);nr[a.c]=evv(a.e,env0(r));}
        if(s.pk.some(c=>nr[c]!==r[c]))referenced(t,r);checkRow(t,nr,r);Object.assign(r,nr);n++;}
      return {type:'msg',msg:`UPDATE ${n}`,changed:t};}
    if(st.k==='delete'){aliasCols={[t]:s.cols};const del=data[t].filter(r=>!st.where||truth(evv(st.where,{[t]:r})));for(const r of del)referenced(t,r);data[t]=data[t].filter(r=>!del.includes(r));return {type:'msg',msg:`DELETE ${del.length}`,changed:t};}}
  function run(sql){const res=[];let stmts;try{stmts=parser(lex(sql));}catch(e){return [{type:'error',msg:'ERROR:  '+e.message,detail:e.detail}];}
    for(const st of stmts){try{res.push(exec1(st));}catch(e){if(!(e instanceof SqlError))throw e;res.push({type:'error',msg:'ERROR:  '+e.message,detail:e.detail});
        if(snap)aborted=true;break;}}
    return res;}
  return {run,get data(){return data;},schema,inTx:()=>!!snap,aborted:()=>aborted,fmt,tables:()=>Object.keys(data)};}

/* psql-like text table */
function table(r){const names=r.names,rows=r.rows.map((x,i)=>names.map(n=>fmt(x[n],r.scales&&r.scales[i]?r.scales[i][n]:null)));
  const w=names.map((n,i)=>Math.max(n.length,...rows.map(x=>x[i].length)));
  const right=names.map((n,i)=>rows.length&&rows.every(x=>x[i]===''||/^-?[0-9.]+$/.test(x[i])));
  const line=x=>' '+x.map((v,i)=>right[i]?v.padStart(w[i]):v.padEnd(w[i])).join(' | ')+' ';
  return [' '+names.map((n,i)=>n.padStart(Math.floor((w[i]+n.length)/2)).padEnd(w[i])).join(' | ')+' ',w.map(x=>'-'.repeat(x+2)).join('+'),...rows.map(line),`(${rows.length} row${rows.length===1?'':'s'})`].join('\n');}
return {DB,table,fmt,SqlError,parse:s=>parser(lex(s))};})();
if(typeof module!=='undefined')module.exports=SQ;

const TDATA={"dimensions": ["cardiac", "ischaemia", "rhythm", "fluid", "respiratory", "glucose", "device", "sleep"], "tables": {"patients": {"cols": ["patient_id", "name", "birth_year", "ward"], "pk": ["patient_id"], "rows": [["P001", "Mara Weber", 1958, "TM-A"], ["P002", "Aylin Demir", 1949, "TM-A"], ["P003", "Jonas Berg", 1971, "TM-B"], ["P004", "Lea Fischer", 1985, "TM-B"], ["P005", "Karim Haddad", 1963, "TM-A"]]}, "clinicians": {"cols": ["clinician_id", "name", "role"], "pk": ["clinician_id"], "rows": [["C01", "Dr. Lang", "physician"], ["C02", "K. Okafor", "nurse"], ["C03", "S. Brandt", "nurse"]]}, "care_team": {"cols": ["patient_id", "clinician_id"], "pk": ["patient_id", "clinician_id"], "fk": {"patient_id": "patients", "clinician_id": "clinicians"}, "rows": [["P001", "C01"], ["P001", "C02"], ["P002", "C01"], ["P002", "C02"], ["P003", "C03"], ["P004", "C03"], ["P005", "C02"]]}, "measurements": {"cols": ["measurement_id", "patient_id", "heart_rate", "measured_at", "flagged"], "pk": ["measurement_id"], "fk": {"patient_id": "patients"}, "notnull": ["patient_id", "heart_rate", "measured_at", "flagged"], "rows": [[1, "P001", 72, "2026-12-07 07:10:00", false], [2, "P002", 88, "2026-12-07 07:22:00", false], [3, "P003", 64, "2026-12-07 07:31:00", false], [4, "P004", 79, "2026-12-07 08:05:00", false], [5, "P001", 75, "2026-12-07 12:10:00", false], [6, "P002", 131, "2026-12-07 12:40:00", true], [7, "P003", 61, "2026-12-07 13:02:00", false], [8, "P004", 83, "2026-12-07 13:15:00", false], [9, "P001", 70, "2026-12-07 19:10:00", false], [10, "P002", 95, "2026-12-07 19:25:00", false], [11, "P003", 66, "2026-12-07 19:40:00", false], [12, "P004", 127, "2026-12-07 20:05:00", true], [13, "P001", 74, "2026-12-08 07:05:00", false], [14, "P002", 142, "2026-12-08 07:20:00", true], [15, "P003", 63, "2026-12-08 07:35:00", false], [16, "P004", 81, "2026-12-08 08:00:00", false], [17, "P001", 77, "2026-12-08 12:05:00", false], [18, "P002", 118, "2026-12-08 12:30:00", false], [19, "P003", 68, "2026-12-08 12:50:00", false], [20, "P004", 85, "2026-12-08 13:10:00", false]]}, "alerts": {"cols": ["alert_id", "measurement_id", "status", "acknowledged_by"], "pk": ["alert_id"], "fk": {"measurement_id": "measurements", "acknowledged_by": "clinicians"}, "rows": [[1, 6, "acknowledged", "C01"], [2, 12, "acknowledged", "C01"], [3, 14, "open", null]]}, "documents": {"cols": ["doc_id", "title", "category", "body", "embedding"], "pk": ["doc_id"], "rows": [[1, "Myocardial infarction: warning signs", "cardiology", "Myocardial infarction occurs when blood flow to part of the heart muscle is blocked. Typical warning signs include chest pain and shortness of breath.", [0.699, 0.699, 0.0, 0.0, 0.1511, 0.0, 0.0, 0.0]], [2, "Myocardial injury after surgery", "cardiology", "Myocardial injury describes damage to heart muscle cells, for example after surgery. It is related to, but not the same as, myocardial infarction.", [0.8669, 0.4985, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]], [3, "Chest pain: when to seek help", "cardiology", "Sudden chest pain needs urgent assessment. Patients should not wait for the next scheduled call.", [0.8137, 0.5812, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]], [4, "Heart failure and daily weight", "cardiology", "People with heart failure weigh themselves every morning. A rapid weight gain can indicate fluid retention and swelling.", [0.2696, 0.0, 0.0, 0.963, 0.0, 0.0, 0.0, 0.0]], [5, "Atrial fibrillation: an irregular rhythm", "cardiology", "Atrial fibrillation is an irregular heart rhythm. Patients may notice palpitations or an irregular pulse.", [0.1767, 0.0, 0.9843, 0.0, 0.0, 0.0, 0.0, 0.0]], [6, "Inhaler technique in asthma", "respiratory", "Correct inhaler technique improves asthma control. Breathing in slowly and holding the breath helps the medicine reach the lung.", [0.0, 0.0, 0.0, 0.0, 0.9982, 0.0, 0.0605, 0.0]], [7, "COPD action plan for breathlessness", "respiratory", "A COPD action plan describes what to do when breathlessness increases and when to contact the care team.", [0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0]], [8, "Low blood sugar in diabetes", "metabolic", "Hypoglycaemia means low blood sugar. People with diabetes who use insulin should know the early signs.", [0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0]], [9, "Wearable sensor shows no data", "technical", "If the watch shows no data, check the strap, the skin contact and the battery of the sensor.", [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0]], [10, "Sleep and resting heart rate", "lifestyle", "Poor sleep and stress can raise the resting heart rate measured in the morning.", [0.2169, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.9762]]]}, "queries": {"cols": ["query_text", "embedding"], "pk": ["query_text"], "rows": [["heart attack", [0.6247, 0.7809, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]], ["chest pain", [0.8137, 0.5812, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]], ["breathing problems", [0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0]], ["low blood sugar", [0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0]], ["watch not working", [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0]]]}}};

if (typeof window !== 'undefined') window.ITS4DH_SQL = { SQ, DATA: TDATA };
