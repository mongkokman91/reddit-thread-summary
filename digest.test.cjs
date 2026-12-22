'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(__dirname+'/reddit-thread-summary.user.js','utf8');
const ctx={__RTS_TEST__:true,URL,console};
vm.runInNewContext(source.slice(0,source.indexOf('\n})();',source.indexOf('globalThis.__RTS__ ='))+6).replace('globalThis.__RTS__ = {','globalThis.__RTS__ = {wireNativeRecap,phoneFinding,phoneThreadResult,prepareFeedSummary,staleNameRecap,'),ctx);
const t=ctx.__RTS__;
const posts=Array.from({length:12},(_,i)=>({id:'x'+(i+1),title:'Refund policy '+(i+1),subreddit:'demo',permalink:'/r/demo/comments/x'+(i+1)+'/refund/',replyEvidence:[{href:'https://www.reddit.com/r/demo/comments/x'+(i+1)+'/_/z1/',text:'(42) u/person: Refunded $37 yesterday.'}]}));
assert.equal(t.DIGEST_MODEL,'gemini-helium');
assert.equal(t.thinkingConfigFor(t.DIGEST_MODEL).thinkingLevel,'low');
assert.equal(t.classifyGeminiError(429,'{"error":{"status":"RESOURCE_EXHAUSTED","message":"daily quota"}}',t.DIGEST_MODEL).autoRetry,true);
const make=i=>({label:'**Refund**',finding:'The buyer got $37 back. ([OP], ↗) C7, C13',refs:['E'+i+'_1']});
const example={...posts[0],title:'Lower your internet bill',selftext:'Call support and request a discount on your internet bill.'};
const emptyReplies=Array.from({length:16},(_,i)=>({text:'Exactly!',href:'https://www.reddit.com/r/demo/comments/x1/_/q'+i+'/'}));
const fix={text:'Actually, ask for the retention team instead. The billing desk cannot change the renewal rate.',depth:1,parent:emptyReplies[15].href,href:'https://www.reddit.com/r/demo/comments/x1/_/useful/'};
const sampled=t.homeReplyEvidence(emptyReplies.concat(fix),example.title);
assert.ok(sampled.some(r=>r.href===fix.href)&&sampled.some(r=>r.href===fix.parent));
const discussion=t.homeEvidenceCards([{...example,replyEvidence:[fix]}]);
assert.equal(t.homeEvidenceCards([{...example,replyEvidence:[]}]).length,0);
const attempt=finding=>t.readBrief(JSON.stringify({thread1:[{label:'Internet bills',finding,refs:['E1_1','E1_2']}]}),discussion).stories;
assert.equal(attempt('A commenter suggested calling support to request a discount on your internet bill.').length,0);
assert.equal(attempt('A customer suggested asking for the retention team because billing cannot change the renewal rate.').length,1);
assert.equal(t.replyValue('Exactly!',t.replyTerms(example.title),false)<0,true);
assert.equal(t.verifyNativeRecapClaims([{body:'A voter received $37.',ids:[1,2]}],[{text:'I received $37.',href:posts[0].replyEvidence[0].href},{text:'I did too.',href:posts[1].replyEvidence[0].href}]).length,0);
for(const kind of ['home','subreddit','search','combined','user-multi','me-multi']){
 const k=t.digestCacheKey({kind,sub:'demo',name:'demo',user:'test',parts:['demo','other'],query:'check',sort:'new'});
 assert.match(k,/\.v87\./);
}
const cards=t.homeEvidenceCards(posts);
const reaction=t.homeEvidenceCards([{...posts[0],selftext:'pog',replyEvidence:[]}]);
assert.equal(t.readBrief(JSON.stringify({thread1:[{...make(1),finding:'The author simply expressed excitement.'}]}),reaction).stories.length,0);
assert.equal(readReaction('Someone really likes the font.'),0);
assert.equal(readReaction('Frontier models never guess.'),0);
function readReaction(finding){return t.readBrief(JSON.stringify({thread1:[{...make(1),finding}]}),cards).stories.length;}
assert.equal(cards.length,12);
const withPost=t.homeEvidenceCards([{...posts[0],selftext:'The store promised a refund of $37.'}]);
const audited=refs=>t.readBrief(JSON.stringify({thread1:[{...make(1),refs}]}),withPost).stories;
assert.equal(audited(['E1_2']).length,0);
assert.equal(audited(['E1_2','E1_1'])[0].sources[0].reply,true);
const roots=posts.map(p=>p.replyEvidence[0]);
const followup={text:'Actually, this has changed since yesterday.',href:'https://www.reddit.com/r/demo/comments/x1/_/op/',op:true,depth:1,parent:roots[10].href};
const sample=t.homeReplyEvidence(roots.concat([followup]));
assert.equal(sample.length,12);
assert(sample.some(r=>r.href===followup.href));
assert(sample.some(r=>r.href===followup.parent));
const read=obj=>t.readBrief(JSON.stringify(obj),cards).stories;
assert.equal(read({thread1:[make(2)]}).length,0);
assert.equal(read({thread1:[{...make(1),finding:'Refund of $79.'}]}).length,0);
assert.equal(read({thread1:[make(1)]})[0].text,'The buyer got $37 back.');
assert.equal(t.homeEvidenceCards([{...posts[0],replyEvidence:posts[2].replyEvidence}]).length,0);
const href=posts[0].replyEvidence[0].href;
const html=t.renderMarkdown('- **Refund:** Good. ([OP], [↗ C3]('+href+')) C9, C13\n- More [C5]('+href+')');
assert.doesNotMatch(html,/C[0-9]|\[OP\]|\*\*|details|Sources|\(\s*[,;]?\s*\)/);
assert.equal((html.match(/>↗<\/a>/g)||[]).length,2);
assert.match(html,/<strong>Refund:<\/strong>/);
const body=t.geminiRequestBody({briefSchema:t.digestSchema(cards)},'model',true,false,'review','{}');
assert.equal(body.generationConfig.responseSchema.required.length,13);
assert.equal(body.generationConfig.responseMimeType,'application/json');
assert.equal(t.geminiRequestBody({},'model',true,false,'recap','data').generationConfig.responseSchema,undefined);
async function verifyCloudRoutes(make){
  function check(ok,why){if(!ok)throw Error(why);}
  const extra='gemini-3.1-flash-lite',first='gemma-4-31b-it',second='gemma-4-26b-a4b-it',lite='gemini-3.5-flash-lite';
  async function attempt({ask=false,mode={},success=first,minute=false,fault=false}={}){
    const calls=[];
    const t=make(mode,o=>{
      const model=o.url.split('/').pop().split(':')[0];
      calls.push(model);
      if(fault&&model===first)return o.onload({status:503,responseText:'Service unavailable'});
      if(fault&&model===second)return o.ontimeout();
      const ok=model===success;
      o.onload({status:ok?200:429,responseText:JSON.stringify(ok?{candidates:[{content:{parts:[{text:'test recap'}]}}]}:
        {error:{status:'RESOURCE_EXHAUSTED',message:minute&&model.startsWith('gemma')?'requests per minute':'daily quota'}})});
    });
    try{
      const result=await t.callGemini({title:'test',authors:[],commentsText:'reply'},'mock',ask?t.getFeedModel(lite):t.getModel(),null,false,'test',ask,ask?'question':undefined,()=>true);
      return {result,calls,t};
    }catch(e){return {error:e.message,calls,t};}
  }
  const ask=await attempt({ask:true});
  check(ask.result?.model===first&&ask.calls.join()=== [lite,extra,first].join(),'Ask bypassed Gemma');
  const thread=await attempt({success:second});
  check(thread.result?.model===second&&thread.calls.join()===['gemini-4-hydrogen',lite,extra,first,second].join(),'thread order');
  const limited=await attempt({minute:true,success:''});
  check(/31B rate limit/.test(limited.error)&&/26B rate limit/.test(limited.error)&&!/Gemini reached its daily/.test(limited.error),'stale daily error');
  const cards=Array.from({length:25},(_,i)=>({title:'Test',thread:i,rows:Array.from({length:12},()=>({text:'x'.repeat(680)}))}));
  const seen=[];
  while(seen.length<cards.length){
    const part=thread.t.discussionBatch(cards,seen.length,10);
    check(part.length>0 && part.length<=2,'oversized batch');
    seen.push(...part);
  }
  check(seen.length===25&&seen.every((c,i)=>c===cards[i]),'batch skipped or repeated a thread');
  const hot=await attempt({success:extra});
  check(hot.result?.model===extra && hot.calls.length===3,'3.1 recovery');
  const legacy={['rts.modelCooldown.'+first]:{reason:'overload',until:Date.now()+580000}};
  const down=await attempt({success:'',fault:true,mode:legacy});
  check(down.calls.length===5 && /HTTP 503/.test(down.error)&&/timed out/.test(down.error),'wrong cause or duplicated retries');
  for(const id of [first,second]){
    const remaining=down.t.modelCooldown(id).until-Date.now();
    check(remaining>0&&remaining<=15000,'legacy 10-minute pause');
  }
  const pinned=await attempt({mode:{'rts.quickModelMode':'lite'}});
  check(pinned.calls.join()===lite&&/Flash-Lite only/.test(pinned.error),'explicit Lite');
  const auto=await attempt({ask:true,mode:{'rts.quickModelMode':'auto','rts.feedModel':lite}});
  check(auto.result?.model===first,'Auto overrides stale preference');
  const attrs={'data-rts-model-surface':'feed'},button={getAttribute:k=>attrs[k],setAttribute:(k,v)=>attrs[k]=v};
  const box={querySelector:sel=>sel==='.rts-quick-model'?button:null};
  thread.t.setRecapWriter(box,thread.result.model);
  check(button.textContent==='Gemma 4 26B · Auto','actual writer missing');
  thread.t.setRecapWriter(box,'');
  check(button.textContent==='Auto','stale writer during load');
}
async function verifyThreadLimit(){
  const url='https://www.reddit.com/r/demo/comments/abc123/example/';
  let now=Date.now(), reads=0, retries=0, status=429, header='83', generated=[], store=new Map();
  class Clock extends Date { static now(){return now;} }
  const el=attrs=>({isConnected:true,getAttribute:k=>attrs[k]??null,hasAttribute:k=>k in attrs,
    closest:()=>null,querySelector:()=>null,getClientRects:()=>[{}]});
  const post=el({'subreddit-id':'t5_demo','subreddit-name':'demo','post-title':'Modem rental',author:'original','comment-count':'15'});
  const flags={subreddittype:'public'}, community=el(flags);
  function card(id,body,attrs={},hidden=false){
    const c=el({thingid:'t1_'+id,postid:'t3_abc123',author:'someone',score:'12',depth:'0',
      permalink:'/r/demo/comments/abc123/comment/'+id+'/',...attrs});
    const b={...el({}),innerText:body,closest:s=>s==='shreddit-comment'?c:hidden?{}:null};
    c.querySelector=s=>s==='[slot="comment"]'?b:null;
    return c;
  }
  const good=[card('a1','Return the rented modem at the store.'),
    card('a2','Keep the return receipt to dispute later charges.',{parentid:'t1_a1',depth:'1',author:'original'})];
  let cards=[...good,card('a2','duplicate'),card('z1','wrong post',{postid:'t3_other'}),
    card('z2','different thread',{permalink:'/r/demo/comments/other/comment/z2/'}),
    card('z3','hidden',{},true),card('z4','[deleted]'),card('z5','bot',{author:'AutoModerator'}),
    card('z6','orphan',{depth:'1',parentid:'t1_z4'})];
  const tree={querySelectorAll:s=>s==='shreddit-comment'?cards:[]};
  const selectors={'shreddit-post':post,'shreddit-post[id="t3_abc123"]':post,
    'protected-community-modal[subreddit-id="t5_demo"]':community,'shreddit-comment-tree[post-id="t3_abc123"]':tree};
  let hydrate;
  function client(){
    const scope={__RTS_TEST__:true,URL,Date:Clock,location:new URL(url),document:{querySelector:s=>selectors[s]||null},
      setTimeout:(fn,ms)=>{if(ms===300){hydrate?.();fn();return 0;}return setTimeout(fn,ms)},clearTimeout,
      GM_getValue:(k,d)=>store.get(k)??d,GM_setValue:(k,v)=>store.set(k,v),GM_deleteValue:k=>store.delete(k),
      fetch:async()=>{reads++;return {status,headers:{get:k=>k==='Retry-After'?header:null},text:async()=>'blocked'}},
      GM_xmlhttpRequest:o=>{
        if(o.method==='GET'){retries++;return o.onload({status,responseText:'blocked'})}
        generated.push(o.data);
        const ok=o.url.includes('gemma-4-31b-it');
        o.onload({status:ok?200:429,responseText:JSON.stringify(ok?{candidates:[{content:{parts:[{text:'Keep the return receipt. [C2]'}]}}]}:
          {error:{status:'RESOURCE_EXHAUSTED',message:'daily quota'}})});
      }};
    vm.runInNewContext(source.slice(0,source.indexOf('\n})();',source.indexOf('globalThis.__RTS__ ='))+6)
      .replace('globalThis.__RTS__ = {','globalThis.__RTS__ = {fetchThread,readRenderedThread,latePageRead,readQuestionPosts,'),scope);
    return scope.__RTS__;
  }
  const api=client(), current=()=>true, read=()=>api.fetchThread(url,false,current);
  const thread=await read();
  assert.equal(thread.fromPage,true);
  assert.equal(thread.sampledComments,2);
  assert.equal(thread.commentCount,15);
  assert.equal(thread.commentRefs[1].parent,thread.commentRefs[0].href);
  assert.equal(thread.commentRefs[1].op,true);
  assert.match(thread.commentRefs[1].href,/\/abc123\/_\/a2\/$/);
  assert.match(thread.sourceNote,/Loaded comments only/);
  assert.equal(store.get('rts.redditReadAfter'),now+83000);
  const result=await api.callGemini(thread,'mock',api.getModel(),null,false,undefined,false,undefined,current);
  assert.equal(result.model,'gemma-4-31b-it');
  assert.match(generated.at(-1),/Keep the return receipt/);
  assert.doesNotMatch(generated.at(-1),/duplicate|wrong post|different thread|orphan/);
  assert.equal((await client().fetchThread(url,false,current)).sampledComments,2);
  await assert.rejects(api.fetchThread(url,true,current),e=>e.status===429);
  await assert.rejects(api.fetchThread(url,false,()=>false),e=>e.type==='abort');
  assert.equal(api.readRenderedThread(url.replace('abc123','other')),null);
  flags.subreddittype='private';
  await assert.rejects(read(),e=>e.status===429&&/83s/.test(e.message));
  flags.subreddittype='public';
  flags.quarantined='true';
  assert.equal(api.readRenderedThread(url),null);
  delete flags.quarantined;
  cards=good.slice(0,1);
  await assert.rejects(read(),e=>e.status===429);
  now+=2000;
  assert.equal(api.latePageRead('abc123'),null);
  cards=good;
  now+=2000;
  assert.equal(api.latePageRead('other'),null);
  assert.equal(api.latePageRead('abc123').sampledComments,2);
  assert.equal(api.latePageRead('abc123'),null);
  await api.readQuestionPosts([{id:'abc123',permalink:url}],current);
  cards=[];
  hydrate=()=>{cards=good};
  assert.equal((await read()).sampledComments,2);
  assert.equal(reads,1);
  assert.equal(retries,0);
  const classicPost=el({'data-subreddit-fullname':'t5_demo','data-subreddit-type':'public','data-subreddit':'demo'});
  classicPost.querySelector=s=>s==='a.title'?{innerText:'Modem rental'}:null;
  const classicRows=good.map((c,i)=>{
    const item=el({'data-fullname':c.getAttribute('thingid'),'data-subreddit-fullname':'t5_demo',
      'data-subreddit-type':'public','data-author':'person','data-permalink':'/r/demo/comments/abc123/example/a'+(i+1)+'/'});
    item.querySelector=()=>({...el({}),innerText:'Return the modem at the store '+i,closest:s=>s==='.thing.comment'?item:null});
    return item;
  });
  delete selectors['shreddit-post[id="t3_abc123"]'];
  selectors['.thing.link[data-fullname="t3_abc123"]']=classicPost;
  selectors['.commentarea']={querySelectorAll:()=>classicRows};
  assert.equal(api.readRenderedThread(url).sampledComments,2);
  selectors['shreddit-post[id="t3_abc123"]']=post;
  now+=84000;
  header=new Date(now+97000).toUTCString();
  await read();
  assert.equal(reads,2);
  assert.equal(store.get('rts.redditReadAfter'),Date.parse(header));
  now+=98000;
  status=403;
  await assert.rejects(read(),e=>e.status===403);
  assert.equal(reads,3);
  console.log('PASS: Reddit 429 to public loaded replies to Gemma after Gemini quota, nested links, privacy, hydration, cancellation and cross-tab backoff');
}

(async()=>{
 await verifyThreadLimit();
 await verifyCloudRoutes((mode,mock)=>{
   const sandbox={__RTS_TEST__:true,URL,setTimeout,clearTimeout,GM_getValue:(k,d)=>mode[k]??d,GM_setValue:(k,v)=>mode[k]=v,GM_xmlhttpRequest:mock};
   vm.runInNewContext(source.slice(0,source.indexOf('\n})();',source.indexOf('globalThis.__RTS__ ='))+6).replace('globalThis.__RTS__ = {','globalThis.__RTS__ = {setRecapWriter,'),sandbox);
   return sandbox.__RTS__;
 });
 console.log('PASS: Ask and thread Gemma failover, quota messages, explicit Lite, Auto and writer display');
 // A signed-in listing is eligible only when public metadata and visible
 // comment IDs agree. Do not request a second comments listing.
 assert.equal(t.nativeRetryDelay({type:'quota',retryMs:9000}),9250);
 assert.equal(t.nativeRetryDelay({type:'quota',fallbackReason:'daily'}),0);
 assert.equal(t.nativeRetryDelay({type:'quota',retryMs:120000}),0);
 assert.equal(t.nativeRetryDelay({type:'timeout'}),3000);
 assert.equal(t.nativeRetryDelay({type:'safety'}),0);
 let reads=0;
 const fakeRead=async()=>{reads++;return [{data:{children:[{data:{id:'shared'}}]}}]};
 ctx.setTimeout=(fn,ms)=>setTimeout(fn,ms).unref();
 await Promise.all([t.sharedDiscussion('shared',fakeRead),t.sharedDiscussion('shared',fakeRead)]);
 assert.equal(reads,1);
 await assert.rejects(t.sharedDiscussion('wrong',fakeRead),/Wrong discussion/);
 const feedURL='https://www.reddit.com/r/demo/comments/?limit=100&screen_view_count=2&ext-referrer=DIRECT';
 const meta={display_name:'Demo',name:'t5_demo',subreddit_type:'public',quarantine:false,over18:false};
 const fetched=[];
 let community=meta;
 Object.assign(ctx,{location:new URL(feedURL),document:{querySelector:()=>null},setTimeout,clearTimeout,
   fetch:async(url,opts)=>{
     fetched.push([url,opts.credentials]);
     return {status:200,text:async()=>JSON.stringify({kind:'t5',data:community})};
   }});
 function card(id,score,extra={}){
   const path='/r/demo/comments/ab/café/'+id+'/';
   const attrs={'data-type':'comment','data-subreddit-type':'public','data-subreddit-fullname':'t5_demo',
     'data-subreddit':'demo','data-fullname':'t1_'+id,'data-permalink':path,...extra};
   const c={id:'thing_t1_'+id,isConnected:true,parentElement:{id:'siteTable'},
     matches:selector=>selector==='.thing.comment.noncollapsed',getAttribute:key=>attrs[key],
     querySelector:selector=>{
       if(selector==='.score.unvoted')return {textContent:score};
       if(selector.includes('.usertext-body'))return {innerText:'A useful public reply reports that a replacement was available.',closest:q=>q==='.thing'?c:null,getClientRects:()=>[{}]};
       if(selector.includes('.bylink'))return {closest:()=>c,getAttribute:()=>encodeURI(path)};
       if(selector.includes('a.author'))return {textContent:'private-author-name'};
       return null;
     }};
   return c;
 }
 const batch=[card('a','1 point'),card('b','12 points'),card('c','12 points'),card('d','hidden'),card('e','-3 points')];
 assert.deepEqual(Array.from(t.rankedCommentCards(batch),c=>c.id.slice(-1)),['b','c','a','e','d']);
 const invalid=[{'data-subreddit-type':'private'},{'data-subreddit-type':null},{'data-subreddit-fullname':'t5_other'},
   {'data-subreddit':'other'},{'data-fullname':'t1_other'},{'data-permalink':'/r/demo/comments/ab/café/other/'}];
 const auto=()=>t.loadPublicSubCommentRows('demo',[batch[0],batch[0],...invalid.map((x,i)=>card('x'+i,'1',x))],()=>true);
 const verified=await auto();
 assert.equal(verified.length,1);
 assert.equal(verified[0].href,'https://www.reddit.com/r/demo/comments/ab/caf%C3%A9/a/');
 assert.ok(!JSON.stringify(verified).includes('private-author-name'));
 assert.deepEqual(fetched,[['https://www.reddit.com/r/demo/about.json?raw_json=1','include']]);
 for(const flags of [{subreddit_type:'private'},{subreddit_type:'restricted'},{quarantine:true},{over18:true},{display_name:'elsewhere'}, {quarantine:undefined}]){
   community={...meta,...flags};
   await assert.rejects(auto,/Gated community/);
 }
 community=meta;
 ctx.location=new URL(feedURL+'&limit=10');
 await assert.rejects(auto,/Unexpected comments route/);
 ctx.location=new URL(feedURL);
 ctx.document.querySelector=()=>({});
 await assert.rejects(auto,/Gated community/);
 // Exercise the real recap UI with stubbed Reddit and Gemini responses.
 const storage=new Map([['rts.apiKey','fixture']]);
 const doc={querySelector:()=>null,createTextNode:text=>({textContent:text}),createElement:tag=>({
   tag,ownerDocument:doc,children:[],style:{},classList:{add(){}},setAttribute(){},addEventListener(){},
   append(...nodes){this.children.push(...nodes)},appendChild(node){this.append(node)},replaceChildren(...nodes){this.children=nodes}
 })};
 const requests=[];
 let response;
 Object.assign(ctx,{document:doc,GM_getValue:(key,fallback)=>storage.get(key)??fallback,
   GM_setValue:(key,value)=>storage.set(key,value),GM_deleteValue:key=>storage.delete(key),
   GM_xmlhttpRequest:opts=>{requests.push(opts);opts.onload(response)}});
 const runNative=async()=>{
   const box=doc.createElement('section'),button=doc.createElement('button');
   box.isConnected=true;
   const ui=t.wireNativeRecap(box,button,[batch[0],card('z','2',{'data-subreddit-type':'private'})],{sub:'demo'});
   await ui.generate(true);
   const [,note,content]=box.children[0].children;
   assert.equal(button.disabled,false);
   return {status:note.textContent,content};
 };
 response={status:200,responseText:JSON.stringify({candidates:[{content:{parts:[{text:'- A useful reply reports that a replacement was available. [1]'}]}}]})};
 const success=await runNative();
 assert.match(success.status,/Recap · 1 of 2/);
 assert.equal(success.content.children[0].children[0].children.at(-1).href,verified[0].href);
 assert.equal(JSON.parse(JSON.parse(requests[0].data).contents[0].parts[0].text).length,1);
 assert.ok(!requests[0].data.includes('private-author-name'));
 community={...meta,subreddit_type:'private'};
 assert.match((await runNative()).status,/limited to public/);
 assert.equal(requests.length,1);
 community=meta;
 const ok=response;
 const capped={status:429,responseText:JSON.stringify({error:{status:'RESOURCE_EXHAUSTED',message:'daily quota'}})};
 ctx.GM_xmlhttpRequest=opts=>{requests.push(opts);opts.onload(opts.url.includes('gemini-4-hydrogen')?ok:capped)};
 const backup=await runNative();
 assert.match(backup.status,/gemini-4-hydrogen/);
 assert.equal(requests.length,3);
 ctx.GM_xmlhttpRequest=opts=>{requests.push(opts);opts.onload(opts.url.includes('gemma-4-31b-it')?ok:capped)};
 const cloud=await runNative();
 assert.match(cloud.status,/gemma-4-31b-it/);
 assert.equal(cloud.content.children[0].children[0].children.at(-1).href,verified[0].href);
 assert.ok(!requests.at(-1).data.includes('private-author-name'));
 ctx.GM_xmlhttpRequest=opts=>{requests.push(opts);opts.onload(capped)};
 const fallback=await runNative();
 assert.match(fallback.status,/daily quota/);
 assert.equal(fallback.content.children.length,0);
 assert.match((await runNative()).status,/daily quota/);
 assert.equal(requests.length,9);
 assert.match(requests.at(-2).url,/gemma-4-31b-it/);
 assert.match(requests.at(-1).url,/gemma-4-26b-a4b-it/);
 for(const k of ['GM_getValue','GM_setValue','GM_deleteValue','GM_xmlhttpRequest'])delete ctx[k];
 console.log('PASS: successful recap, private-row exclusion, daily quota fallback, no repeat request');
 // A low-score practical reply must survive the root limit and beat empty approval.
 const discussionPost={...example,comments:null,commentCountKnown:false};
 const entry=(id,score,body)=>({kind:'t1',data:{id,body,score,author:'sample',link_id:'t3_x1',parent_id:'t3_x1'}});
 const listing=[{data:{children:[{kind:'t3',data:{id:'x1',title:example.title,subreddit:'demo',num_comments:17}}]}},
   {data:{children:[...emptyReplies.map((r,i)=>entry('a'+i,100-i,r.text)),entry('useful',1,fix.text)]}}];
 ctx.fetch=async()=>({status:200,text:async()=>JSON.stringify(listing)});
 ctx.setTimeout=(fn,ms)=>setTimeout(fn,ms).unref();
 const report=await t.enrichHomeReplies([discussionPost],()=>true);
 assert.equal(report.sampled,1);
 assert.equal(discussionPost.replyEvidence[0].href,fix.href);
 const fixture=async(thread,key,model,status,unused,instruction,feed,data)=>{
    const evidence=JSON.parse(data).thread1.evidence;
    const correction=evidence.find(e=>e.text.includes('retention team'));
    assert.ok(correction);
    return {model,text:JSON.stringify({thread1:[{label:'Internet bills',finding:'A subscriber suggested asking for the retention team because billing cannot change the renewal rate.',refs:[correction.id]}]})};
 };
 for(const [path,kind] of [['/','home'],['/r/demo/','subreddit'],['/search/?q=internet','search'],['/r/demo+other/','combined'],['/me/m/news/','me-multi'],['/user/test/m/news/','user-multi']]){
    const info=t.subredditFeed('https://www.reddit.com'+path);
    assert.equal(info.kind,kind);
    const res=await t.buildCheckedBrief([discussionPost],'',()=>true,()=>{},fixture,t.digestCacheKey(info));
    assert.equal(res.stories[0].sources[0].href,fix.href);
 }
 console.log('PASS: low-vote solution survives 16 reactions across Home, subreddit, search and custom feed routes');
 delete ctx.location;
 delete ctx.document;
 delete ctx.fetch;
 console.log('PASS: newest batch sorted by score, public labels, gated feeds, exact Unicode links and no duplicate listing');
 let calls=0;
 const mock=async(thread,key,model,status,fallback,system,feed,json)=>{
  if(!calls)assert.equal(model,t.DIGEST_MODEL);
  calls++;
  const input=JSON.parse(json);
  assert(!json.includes('https://'));
  const obj={};
  for(const k in input) if(k.startsWith('thread')){
   const i=+k.slice(6);
   obj[k]=calls===2 && i!==1?[]:[{...make(i),finding:'A buyer received $37 back '+String.fromCharCode(64+i)+'.'}];

  }
  if(calls===1)return {text:'truncated{',model:'test'};
  return {text:'~~~json\n'+JSON.stringify(obj)+'\n~~~',model:'test'};
 };
 const progress=[];
 const run=()=>t.buildCheckedBrief(posts,'',()=>true,()=>{},mock,'feed',false,rows=>progress.push(rows.length));
 const r=await run();
 assert.deepEqual(progress,[1,10,12]);
 assert.equal(read({thread1:[{...make(1),label:'Topic 3 Refund'}]})[0].label,'Refund');
 assert.equal(read({thread1:[{...make(1),finding:'This method prevents all future calls.'}]}).length,0);
 assert.equal(r.stories.length,12);assert.equal(r.gaps.length,0);assert.equal(calls,5);
 assert.equal(r.stories[11].sources[0].href,posts[11].replyEvidence[0].href);
 const previous={cachedAt:Date.now(),checkedStories:r.stories,markdown:r.markdown};
 ctx.GM_getValue=(name,fallback)=>name==='rts.digestIndex'?[{key:'feed.demo',at:previous.cachedAt}]:name==='feed.demo'?previous:fallback;
 const outage=async()=>{throw Object.assign(new Error('temporary quota'),{type:'quota'})};
 const changed=structuredClone(posts).reverse();
 changed[0].replyEvidence[0].text='The refund is now $10.';
 const partial=await t.buildCheckedBrief(changed,'',()=>true,()=>{},outage,'feed',false);
 assert.equal(partial.reused,11);assert.equal(partial.gaps.length,1);assert.equal(partial.gaps[0].title,posts[11].title);
 assert.equal(partial.stories[0].thread,2);
 const refreshed=await t.buildCheckedBrief(posts,'',()=>true,()=>{},outage,'feed',true);
 assert.equal(refreshed.reused,12);
 assert.equal(read({thread1:[{...make(1),finding:'Multiple users quit.'}]}).length,0);
 ctx.GM_getValue=(key,fallback)=>key==='rts.quickModelMode'?'lite':fallback;
 const lite=await t.buildCheckedBrief([posts[0]],'',()=>true,()=>{},async (thread,key,model)=>{
   assert.equal(model,t.FALLBACK_MODEL);return {model,text:JSON.stringify({thread1:[make(1)]})};
 });
 assert.equal(lite.stories.length,1);
 const quota=t.classifyGeminiError(429,JSON.stringify({error:{status:'RESOURCE_EXHAUSTED',message:'per minute',details:[{retryDelay:'9s'}]}}),t.FALLBACK_MODEL);
 assert.equal(quota.retryMs,9000);assert.equal(quota.reason,'quota');
 assert.equal(t.classifyGeminiError(429,'{"error":{"status":"RESOURCE_EXHAUSTED","message":"daily quota"}}',t.FALLBACK_MODEL).reason,'daily');
 assert.equal((await t.buildCheckedBrief(posts,'',()=>false,()=>{},mock)).stories.length,0);
 const localKey='a'.repeat(48), fakePhone='dot-local-comment-model-key-v1';
 const localRows=[{thread:'internet bills',id:1,comment:'Exactly!'},{thread:'internet bills',id:2,comment:'Ask for the retention team instead because billing cannot change the renewal rate.'}];
 let seenPhone=0,pinned=false;
 ctx.GM_getValue=(k,d)=>k===fakePhone?localKey:k==='rts.quickModelMode'&&pinned?'lite':k.startsWith('rts.nativeDaily.')?Date.now()+60000:d;
 const finding='A subscriber suggested asking for the retention team because billing cannot change the renewal rate.';
 let answer={summary:finding,ids:[1]};
 Object.assign(ctx,{setTimeout,clearTimeout,GM_xmlhttpRequest(opts){
   assert.equal(opts.url,'http://127.0.0.1:37354/v1/chat/completions');
   assert.equal(opts.anonymous,true);
   seenPhone++;
   const r={choices:[{finish_reason:'stop',message:{content:JSON.stringify(answer)}}]};
   queueMicrotask(()=>opts.onload({status:200,responseText:JSON.stringify(r)}));
 }});
 const local=(input,meta={})=>t.callDigestModel(meta,'mock',t.DIGEST_MODEL,null,false,'',true,JSON.stringify(input),()=>true);
 const recap=await local(localRows);
 assert.equal(recap.model,'qwen-phone-summary');
 assert.equal(recap.text,'- '+finding+' [2]');
 const brief=await local({thread1:{topic:example.title,evidence:discussion[0].rows}},{briefSchema:{}});
 assert.equal(t.readBrief(brief.text,discussion).stories[0].sources[0].href,fix.href);
 assert.ok(t.staleNameRecap({model:'qwen-phone'}));
 for(const wrong of [{picks:[1]},{summary:localRows[1].comment,ids:[1]},{summary:finding,ids:[9]},{summary:finding+' It saved $48.',ids:[1]},{summary:finding+' It always works.',ids:[1]}]){
   answer=wrong;
   await assert.rejects(local(localRows),e=>e.type==='quota');
 }
 const rowsPhone=[
   {id:4,href:'/four/',text:'I switched to a personal modem and removed the rental fee.'},
   {id:7,href:'/seven/',text:'I switched to paperless billing and removed the mailing fee.'}
 ];
 const leadPhone={summary:'A personal modem removed the rental fee for one subscriber.',ids:[1]};
 const detailPhone={summary:'Paperless billing removed the mailing fee for a subscriber.',ids:[2]};
 answer={findings:[leadPhone,leadPhone,detailPhone,{summary:'It saved a rental fee of $999.',ids:[1]}]};
 const detailed=await t.phoneFinding(localKey,'Internet bill',rowsPhone,()=>true,true);
 const renderedPhone=t.prepareFeedSummary(detailed.body,[],{commentRefs:rowsPhone.reduce((a,r)=>(a[r.id-1]=r,a),[])});
 assert.ok(renderedPhone.includes('/four/') && renderedPhone.includes('/seven/') && !renderedPhone.includes('999'),renderedPhone);
 assert.equal(detailed.body.split('\n').length,2);
 answer={findings:[leadPhone]};
 const thinPhone=await t.phoneFinding(localKey,'Internet bill',rowsPhone.slice(0,1),()=>true,true);
 assert.equal(thinPhone.body.split('\n').length,1);
 assert.equal(await t.phoneFinding(localKey,'Internet bill',[{text:'Thanks!'}],()=>true,true),null);
 console.log('PASS: multi-point and thin phone recaps, citations, duplicate removal and unsupported prices');
 const chatter={id:1,text:"It is my birthday! I can't wait to try it when I get home."};
 const insult={id:3,text:"There is disagreement about the intelligence of users who ask which model they are using."};
 assert.equal(await t.phoneFinding(localKey,'Which model?',[insult],()=>true,true),null);
 const beforeChatter=seenPhone;
 assert.equal(await t.phoneFinding(localKey,'Opus release',[chatter],()=>true,true),null);
 assert.equal(seenPhone,beforeChatter);
 answer={findings:[{summary:'The release coincided with a birthday and a rental fee.',ids:[1]},leadPhone]};
 const social=await t.phoneFinding(localKey,'Modem rental',[chatter,rowsPhone[0]],()=>true,true);
 assert.ok(social.body.includes('[C4]') && !social.body.includes('birthday'));
 answer={findings:[{summary:'Users reported a lower rental fee with a personal modem.',ids:[1]}]};
 assert.equal(await t.phoneFinding(localKey,'Modem rental',[rowsPhone[0]],()=>true,true),null);
 assert.ok(t.staleNameRecap({model:'qwen-phone-thread-v2'}));
 answer={summary:finding,ids:[1]};
 const previews=[];
 const streamed=await t.buildCheckedBrief([{...example,replyEvidence:[fix]}],'mock',()=>true,()=>{},
   (meta,...args)=>local(JSON.parse(args[6]),meta),'',true,(rows,phone)=>{if(phone)previews.push(rows);});
 assert.equal(previews.length,1);
 assert.equal(previews[0][0].sources[0].href,fix.href);
 assert.ok(previews[0][0].stamp && previews[0][0].checkedAt);
 assert.equal(streamed.stories.length,1);
 console.log('PASS: filtered social chatter, rejected false consensus, verified live preview, no duplicate final entry');
 const phases=[];
 answer={findings:[]};
 const recovery=await t.phoneThreadResult(localKey,'Modem rental',[chatter,rowsPhone[0]],()=>true,msg=>{
   phases.push(msg);
   if(phases.length===2)answer=leadPhone;
 });
 assert.equal(phases.length,2);
 assert.ok(recovery.body.includes('[C4]'));
 assert.equal(await t.phoneThreadResult(localKey,'Modem rental',[chatter],()=>true),null);
 console.log('PASS: focused retry preserved the original link and excluded chatter');
 pinned=true;
 const before=seenPhone;
 await assert.rejects(local(localRows),e=>e.type==='quota');
 assert.equal(seenPhone,before);
 console.log('PASS: phone fallback, exact remapping, stale quotes, overclaims, invented amounts and Lite-only');
 console.log('PASS: cache reshuffle, edited evidence, outage, attribution, quota timing and cancellation');
 console.log('PASS: nested OP updates, reply-first links, post-only rejection, scoped references, short replies, wrong amounts, clean arrows, structured mode, damaged draft, missing threads and pagination batches');
})().catch(e=>{console.error(e);process.exitCode=1});
