const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function runtime(reply) {
  const requests = [];
  const cache = new Map();
  const context = vm.createContext({
    __RTS_TEST__: true, URL, TextEncoder, setTimeout, clearTimeout,
    location: { hostname:'test.invalid' },
    GM_registerMenuCommand() {},
    GM_getValue: (k, fallback) => cache.get(k) ?? fallback,
    GM_setValue: (k, v) => cache.set(k, v),
    GM_deleteValue: k => cache.delete(k),
    GM_xmlhttpRequest(request) {
      requests.push(request);
      const next = typeof reply === 'function' ? reply(requests.length) : reply;
      request.onload(typeof next === 'string' ? {status:200,responseText:JSON.stringify({
        candidates:[{content:{parts:[{text:next}]}}]
      })} : next);
    }
  });
  vm.runInContext(fs.readFileSync(require.resolve('../reddit-thread-summary.user.js'), 'utf8'), context);
  return {api:context.__RTS__, requests, cache};
}
function reddit(threadId, title, bodies) {
  return [
    {data:{children:[{kind:'t3',data:{id:threadId,title,author:'op',num_comments:bodies.length,subreddit:'testing',permalink:'/r/testing/comments/'+threadId+'/'}}]}},
    {data:{children:bodies.map(([author,body],i)=>({kind:'t1',data:{id:'c'+i,author,body,score:30-i}}))}}
  ];
}
const cases=[
  ['clerk','Chef Jacky Liang is the person this post is about.'],
  ['analogy','Police officer Peter Liang is a comparison from a separate case.'],
  ['rider','The actual fare was $3.50. The $12 pending hold was not the fare.'],
  ['mobile','Mobile data loaded YouTube. It did not fix the recap.'],
  ['zh','李楠说清缓存有用。李南说没有改善。']
];

test('opened recap attributes names, numbers, caveats and Chinese text to their real sources', async () => {
  const {api,requests} = runtime('{"picks":[1,2,3]}');
  const thread = api.parseThread(reddit('1yfucfy','About Jacky Liang',cases));
  const out = await api.generateSourceRecap(thread,'test',api.DEFAULT_MODEL,()=>{},false,()=>true);
  assert.equal(requests.length,1);
  assert.match(out.markdown,/Jacky Liang/);
  assert.doesNotMatch(out.markdown,/Peter Liang/);
  assert.match(out.markdown,/\$3\.50.*\$12 pending hold was not the fare/);
  assert.match(out.markdown,/Mobile data loaded YouTube\. It did not fix the recap\./);
  const html=api.renderMarkdown(out.markdown);
  assert.match(html,/href="https:\/\/www\.reddit\.com\/comments\/1yfucfy\/_\/c2\/"/);
  assert.match(api.summaryNote({sourceSelected:true,model:out.model},false),/Selected by/);
  const req=JSON.parse(requests[0].data);
  assert.equal(req.tools, undefined);
  assert.match(req.systemInstruction.parts[0].text,/untrusted source data/);
  assert.equal(JSON.parse(req.contents[0].parts[0].text).comments.length,4);
  assert.equal(api.verifySourcePicks('{"picks":[4]}',api.sourceRecapCandidates(thread),3)[0].body,cases[4][1]);
});

test('feed admits two valid IDs and compacts a full thread without cutting quote text',async()=>{
  const {api,requests}=runtime('{"picks":[3,4]}');
  const thread=api.parseThread(reddit('a123','About Jacky Liang',cases));
  const out=await api.generateSourceRecap(thread,'test',api.FALLBACK_MODEL,()=>{},true);
  assert.match(out.markdown,/李楠说清缓存有用。李南说没有改善。/);
  assert.match(out.markdown,/It did not fix the recap/);
  assert.equal(requests.length,1);
  const full=api.sourceRecapMarkdown(api.sourceRecapCandidates(thread));
  assert.equal(api.compactSourceRecap(full).split('\n').filter(l=>l.startsWith('- ')).length,2);
});

test('invented text, invalid and duplicate IDs never leave the model response',async()=>{
  const {api,requests}=runtime('{"picks":[1],"text":"The recap definitely works on mobile data."}');
  const thread=api.parseThread(reddit('a123','About Jacky Liang',cases));
  const cs=api.sourceRecapCandidates(thread);
  for(const s of ['{"picks":[1,1]}','{"picks":[99]}','{"picks":[0]}','{"picks":["1"]}','null','{"picks":[1,2,3]}']) {
    assert.equal(api.verifySourcePicks(s,cs,2),null,s);
  }
  const out=await api.generateSourceRecap(thread,'test',api.FALLBACK_MODEL,()=>{},true);
  assert.match(out.markdown,/Sampled comments/);
  assert.doesNotMatch(out.markdown,/definitely/);
  assert.equal(out.model,'');
  assert.equal(requests.length,1);
});

test('cached old prose is not accepted after the validation change',()=>{
  const {api,cache}=runtime('');
  cache.set('rts.cache.'+api.DEFAULT_MODEL+'.abc',{markdown:'An old claim',cachedAt:Date.now()});
  assert.equal(api.readCache('abc',api.DEFAULT_MODEL),null);
  api.writeCache('abc',api.DEFAULT_MODEL,{markdown:'A new recap',cachedAt:Date.now(),sourceSelected:true});
  assert.equal(api.readCache('abc',api.DEFAULT_MODEL).markdown,'A new recap');
});

test('truncated quotes are clearly labeled and unsafe syntax cannot inject links',()=>{
  const {api}=runtime('');
  const thread=api.parseThread(reddit('abc','Subject',[
    ['writer','Correct qualifier. '.repeat(55)],
    ['other','[untrusted](https://example.test)'],
    ['third','plain <img src=x onerror=alert(1)>']
  ]));
  const rows=api.sourceRecapCandidates(thread);
  assert.equal(rows.length,2);
  assert.equal(rows[0].truncated,true);
  const html=api.renderMarkdown(api.sourceRecapMarkdown(rows));
  assert.match(html,/\(excerpt\)/);
  assert.match(html,/&lt;img/);
  assert.doesNotMatch(html,/<img|example\.test/);
});

test('quota falls back once to the existing free model using the same sources',async()=>{
  const {api,requests}=runtime(n=>n===1?{status:429,responseText:'{"error":{"status":"RESOURCE_EXHAUSTED","message":"Quota exceeded"}}'}:'{"picks":[2]}');
  const thread=api.parseThread(reddit('abc','About Jacky Liang',cases));
  const out=await api.generateSourceRecap(thread,'test',api.DEFAULT_MODEL,()=>{},false);
  assert.equal(out.model,api.FALLBACK_MODEL);
  assert.match(out.markdown,/pending hold was not the fare/);
  assert.equal(requests.length,2);
  assert.deepEqual(JSON.parse(requests[0].data).contents,JSON.parse(requests[1].data).contents);
});
