const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, 'reddit-thread-summary.user.js'), 'utf8');
const postId = 'abc123';
const defaultModel = 'gemini-4-hydrogen';
const calls = [];
const store = new Map([['rts.apiKey', 'synthetic-test-key']]);
const now = Date.now();
let replyText = '';
let nComments = 36;
function elem() {
  return {
    dataset: {}, innerHTML: '', textContent: '', children: [], attributes: {},
    classList: {toggle(){}},
    setAttribute(k,v){this.attributes[k]=v;}, getAttribute(k){return this.attributes[k];},
    appendChild(v){this.children.push(v);}, addEventListener(){}
  };
}
const panel = elem();
const summaryEl = elem();
panel.querySelector = s => s === '.rts-summary' ? summaryEl : null;
const document = { getElementById: id => id === 'rts-panel' ? panel : null, querySelector() { return null; },
  querySelectorAll(){return [];}, createElement:elem };
panel.ownerDocument = document;
function syntheticReddit() {
  const post = { id:postId, title:'Fictional repair discussion', author:'poster', subreddit:'test', is_self:true, num_comments:nComments, selftext:'A small repair.', score:3 };
  const comments = [{author:'alice', body:'I did the repair and paid C$18.',score:7},{author:'bobby',body:'I guessed C$28.',score:3}];
  return [{data:{children:[{kind:'t3',data:post}]}}, {data:{children:comments.map(data=>({kind:'t1',data}))}}];
}
const ctx = {
  __RTS_TEST__: true, document, URL, AbortController, setTimeout, clearTimeout,
  location:{href:'https://www.reddit.com/r/test/comments/abc123/fictional_repair_discussion/'}, window:{},
  GM_registerMenuCommand() {},
  GM_getValue: (k,f)=>store.has(k)?store.get(k):f,
  GM_setValue: (k,v)=>store.set(k,v),
  GM_deleteValue: k=>store.delete(k),
  GM_xmlhttpRequest(d){
    const url = new URL(d.url);
    calls.push({method:d.method, url:d.url, data:d.data});
    let response;
    if (url.hostname === 'generativelanguage.googleapis.com' && d.method === 'POST') {
      response = {candidates:[{content:{parts:[{text:replyText}]}}]};
    } else if ((url.hostname === 'www.reddit.com'||url.hostname === 'old.reddit.com') && d.method === 'GET') {
      response = syntheticReddit();
    } else assert.fail('Unexpected request '+d.url);
    queueMicrotask(()=>d.onload({status:200,responseText:JSON.stringify(response)}));
    return {abort(){}};
  }
};
vm.runInNewContext(source, ctx);
const api=ctx.__RTS__;
const listCount=(html)=>(html.match(/<ul>/g)||[]).length;
const itemCount=(html)=>(html.match(/<li>/g)||[]).length;
const b64Markdown = [
  'The repair had several caveats.',
  '',
  'Here are the key themes from the thread:',
  '- Paused at 09:10.',
  '- Used C$18 not C$28.',
  '- Name attribution: \x60u/alice\x60.',
  '- Distinct detail: preserve #4.',
  '- Distinct detail: preserve #5.',
  '- Distinct detail: preserve #6.',
  '',
  '**Actionable takeaways**',
  '',
  '* Used C$18 not C$28.',
  '+ Tighten the rear screw first.',
  '   Keep the front clip released.',
  '9) Confirm the fit before closing.',
  '• 验证退款，保留实际金额。',
  '- Plausible evidence from \x60u/unknown_user\x60.',
  '- Diagram: [manual](https://example.com/manual)',
  '- Third-party claim: <img src=x onerror=alert(1)>',
  '-',
  '',
  'Only use the model that has a rear plate.'
].join('\n');
async function main(){
  assert.equal(api.DEFAULT_MODEL,defaultModel);
  assert.equal(api.FALLBACK_MODEL,'gemini-3.5-flash-lite');
  assert.match(api.SYSTEM_PROMPT,/Give the evidence in distinct bullets below/);
  assert.doesNotMatch(api.SYSTEM_PROMPT,/three to five|never omit|smallThread/i);

  // The real UI action with the real cache path and no requests.
  api.writeCache(postId,defaultModel,{
    markdown:b64Markdown, model:defaultModel,cachedAt:now,commentCount:36
  });
  await api.runSummary(postId);
  const fromLegacy=summaryEl.innerHTML;
  assert.equal(panel.dataset.state,'ready');
  assert.equal(listCount(fromLegacy),1);
  // A trailing plain sentence continues its prior bullet; the detail still renders.
  assert.equal(itemCount(fromLegacy),12);
  assert.equal(calls.length,0);
  assert.doesNotMatch(fromLegacy,/Actionable takeaways|key themes/i);
  assert.equal((fromLegacy.match(/Used C\$18 not C\$28\./g)||[]).length,1);
  assert.match(fromLegacy,/preserve #6/);
  assert.match(fromLegacy,/Keep the front clip released/);
  assert.match(fromLegacy,/Only use the model that has a rear plate/);
  assert.match(fromLegacy,/验证退款/);
  assert.match(fromLegacy,/<a href="https:\/\/example.com\/manual"/);
  assert.doesNotMatch(fromLegacy,/<img/);

  // Force refresh on the real UI path with a mocked Reddit and Gemini.
  replyText=b64Markdown;
  for (const count of [4, 36]) {
    nComments=count;
    await api.runSummary(postId,{force:true});
    assert.equal(panel.dataset.state,'ready');
    assert.equal(listCount(summaryEl.innerHTML),1);
    assert.equal(itemCount(summaryEl.innerHTML),12);
    assert.match(summaryEl.innerHTML,/Only use the model that has a rear plate/);
    assert.match(summaryEl.innerHTML,/<code>u\/alice<\/code>/);
    assert.doesNotMatch(summaryEl.innerHTML,/unknown_user/);
    assert.match(summaryEl.innerHTML,/a commenter/);
    assert.doesNotMatch(summaryEl.innerHTML,/<img/);
    const request=calls.filter(c=>c.method==='POST').at(-1);
    assert.match(request.url,/gemini-4-hydrogen:generateContent$/);
    const body=JSON.parse(request.data);
    assert.match(body.systemInstruction.parts[0].text,/distinct bullets below.*no generic introduction, number of bullets/i);
    assert.doesNotMatch(body.contents[0].parts[0].text,/smallThread/);
    assert.match(body.contents[0].parts[0].text,/Allowed usernames:/);
  }
  assert.equal(calls.filter(c=>c.method==='POST').length,2);
  const storedFull=api.readCache(postId,defaultModel);
  const feed=api.readFeedCache(postId);
  assert.equal(feed.markdown,storedFull.markdown);
  const feedBody=elem();
  api.fillFeedBox({querySelector:()=>feedBody},feed);
  assert.equal(listCount(feedBody.innerHTML),1);
  assert.equal(itemCount(feedBody.innerHTML),12);
  assert.match(feedBody.innerHTML,/Only use the model that has a rear plate/);
  assert.match(feedBody.children[0].textContent,/Written by Hydrogen/);
  assert.equal(api.compactForFeed(storedFull.markdown),storedFull.markdown);
  assert.equal(api.prepareFeedSummary('- ### one\n\n- two\n- three\n- four',[],null).split('\n').length,4);
  assert.equal(api.prepareSummary('No concrete discussion yet.',{authors:[],commentCount:1}),'No concrete discussion yet.');
  assert.equal(api.prepareSummary('**Actionable takeaways**\n-\n', {authors:[],commentCount:0}),'');
  console.log('PASS: actual runSummary loads legacy cache without network; small and large refreshes render one unbounded list; reused feed preserves details; attribution, escaping, and default/fallback retained.');
}
main().catch(err=>{console.error(err);process.exitCode=1;});

