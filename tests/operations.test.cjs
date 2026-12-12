const assert = require('assert')
const fs = require('fs')
const vm = require('vm')
const routes = {}, middleware = []
const router = { use(fn) { middleware.push(fn) }, get(p,fn) { routes['GET '+p]=fn }, post(p,fn) { routes['POST '+p]=fn } }
let user = { editAble: false, role: [] }, created, updated, match = true
const Expense = { create: async v => (created=v), findOneAndUpdate: async (q,u) => {updated={q,u};return match?{}:null}, findOneAndDelete: async q => {updated=q;return match?{}:null} }
const ctx = {module:{exports:{}},require:n=>n==='express'?{Router:()=>router}:n.endsWith('/User')?{findById:()=>({populate:async()=>user})}:n.endsWith('/OperatingExpense')?Expense:n.endsWith('/File')?{countDocuments:async q=>q.objectKey.$in.filter(k=>k==='file').length}:require('../utils/amount')}
vm.runInNewContext(fs.readFileSync(require.resolve('../routes/operations'),'utf8'),ctx)
async function run(fn,req={}) {let status=200,body,next=false; await fn({auth:{userId:'user'},...req},{status(n){status=n;return this},json(v){body=v;return this}},()=>next=true);return {status,body,next}}
;(async()=>{
assert.equal((await run(middleware[0])).status,403)
user.editAble=true;assert((await run(middleware[0])).next)
user={editAble:false,role:[{type:'DEFAULT_AUDIT'}]};assert((await run(middleware[0])).next)
const body={title:'租金',category:'房租',amount:'12.34',expenseDate:'2026-12-11',voucherKey:'file'}
assert.equal((await run(routes['POST /'],{body})).status,200);assert.equal(created.amountCents,1234)
for(const change of [{amount:-1},{amount:'1.234'},{expenseDate:'2026-02-30'},{voucherKey:'missing'}])assert.equal((await run(routes['POST /'],{body:{...body,...change}})).status,400)
const params={id:'aaaaaaaaaaaaaaaaaaaaaaaa',action:'approve'}
assert.equal((await run(routes['POST /:id/:action'],{params,body:{}})).status,200);assert.equal(updated.q.status,'pending')
params.action='pay';await run(routes['POST /:id/:action'],{params,body:{receiptKey:'file'}});assert.equal(updated.q.status,'approved');assert.equal(updated.u.$set.status,'paid')
match=false;assert.equal((await run(routes['POST /:id/:action'],{params,body:{receiptKey:'file'}})).status,409)
console.log('PASS operations access, amount/date/file validation and state transition tests')
})().catch(e=>{console.error(e);process.exitCode=1})
