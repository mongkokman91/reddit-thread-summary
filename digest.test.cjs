'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(__dirname+'/reddit-thread-summary.user.js','utf8');
const ctx={__RTS_TEST__:true,URL,console};
vm.runInNewContext(source.slice(0,source.indexOf('\n})();',source.indexOf('globalThis.__RTS__ ='))+6).replace('globalThis.__RTS__ = {','globalThis.__RTS__ = {wireNativeRecap,phoneFinding,staleNameRecap,'),ctx);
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
(async()=>{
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
 ctx.GM_xmlhttpRequest=opts=>{requests.push(opts);opts.onload(capped)};
 const fallback=await runNative();
 assert.match(fallback.status,/daily quota/);
 assert.equal(fallback.content.children.length,0);
 assert.match((await runNative()).status,/daily quota/);
 assert.equal(requests.length,5);
 assert.match(requests.at(-1).url,/gemini-3.8-flash/);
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
 pinned=true;
 const before=seenPhone;
 await assert.rejects(local(localRows),e=>e.type==='quota');
 assert.equal(seenPhone,before);
 console.log('PASS: phone fallback, exact remapping, stale quotes, overclaims, invented amounts and Lite-only');
 console.log('PASS: cache reshuffle, edited evidence, outage, attribution, quota timing and cancellation');
 console.log('PASS: nested OP updates, reply-first links, post-only rejection, scoped references, short replies, wrong amounts, clean arrows, structured mode, damaged draft, missing threads and pagination batches');
})().catch(e=>{console.error(e);process.exitCode=1});
