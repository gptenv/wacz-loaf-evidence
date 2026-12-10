import test from 'node:test';import assert from 'node:assert/strict';import worker from '../dist/index.mjs';
const env={PAY_TO:'0x8CDcbCAC0453b1e94aFf0DDB552d409fea6b7F9F'};
test('Worker serves studio, free MCP methods, x402 challenge and gated Stripe route',async()=>{
 const home=await worker.fetch(new Request('https://test/'),env,{});const html=await home.text();assert.equal(home.status,200);assert.match(html,/WARC → LoaF/);assert.match(html,/Inventory locally/);
 const init=await worker.fetch(new Request('https://test/mcp',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{}})}),env,{});assert.equal((await init.json()).result.serverInfo.version,'0.1.2');
 const list=await worker.fetch(new Request('https://test/mcp',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:2,method:'tools/list'})}),env,{});assert.equal((await list.json()).result.tools.length,2);
 const paid=await worker.fetch(new Request('https://test/v1/evidence-dossier',{method:'POST',headers:{'content-type':'application/json'},body:'{}'}),env,{});assert.equal(paid.status,402);assert.equal(paid.headers.has('payment-required'),true);assert.match(await paid.text(),/Payment required/);
 const card=await worker.fetch(new Request('https://test/v1/stripe-checkout',{method:'POST',headers:{'content-type':'application/json'},body:'{}'}),env,{});assert.equal(card.status,503);
});
