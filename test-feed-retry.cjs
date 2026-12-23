const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname,'reddit-thread-summary.user.js'),'utf8');
const match = /function showFeedError\([\s\S]*?\n  }/.exec(source);
assert.ok(match);
function node() { return {children:[], handlers:{}, appendChild(v){this.children.push(v)}, addEventListener(k,v){this.handlers[k]=v}}; }
const body = node(); const card = {querySelector:s=>s==='.rts-feed-body'?body:null};
let writer;
const show = vm.runInNewContext('('+match[0]+')',{
  document:{createElement:node},
  setRecapWriter(box, model){ assert.equal(box, card); writer = model; }
});
let retried = 0;
show(card,'Reddit is temporarily unavailable',()=>retried++);
assert.equal(writer,'','an error clears the previous recap writer');
assert.equal(body.children[0].textContent,'Reddit is temporarily unavailable');
assert.equal(body.children[1].textContent,'Try again');
body.children[1].handlers.click({preventDefault(){},stopPropagation(){}});
assert.equal(retried,1);
const pagination = /function ensureLoadMoreButton\([\s\S]*?\n  }/.exec(source);
assert.match(pagination[0], /if \(sentinel.slot\) button.slot = sentinel.slot/);
console.log('PASS: feed error keeps the real reason, Retry works, and pagination retains its slot.');
