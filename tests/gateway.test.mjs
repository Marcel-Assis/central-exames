import test from 'node:test';import assert from 'node:assert/strict';import {createGateway,createAuthVerifier,createDbAdapter} from '../server/gateway.mjs';
const id='00000000-0000-4000-8000-000000000001',sid='00000000-0000-4000-8000-000000000002',clinic='00000000-0000-4000-8000-000000000003',url='https://example.invalid';
const identity={id,sessionId:sid,aal:'aal2'},keys={lookupKey:Buffer.alloc(32,1),encryptionKey:Buffer.alloc(32,2)};
const req=(body,token='abc.def.ghi')=>new Request(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
const token=(claims={})=>'abc.'+Buffer.from(JSON.stringify({sub:id,session_id:sid,iss:url+'/auth/v1',role:'authenticated',aud:'authenticated',is_anonymous:false,exp:1000,aal:'aal2',...claims})).toString('base64url')+'.ghi';
test('Auth verifies original token remotely and rejects mismatched, expired or anonymous identities',async()=>{
 const verify=createAuthVerifier({url,publishableKey:'demo',now:()=>100,fetcher:async(u,o)=>{assert.equal(u.href,url+'/auth/v1/user');assert.match(o.headers.Authorization,/^Bearer abc\./);return Response.json({id,is_anonymous:false})}});
 assert.deepEqual(await verify(token()),identity);
 for(const patch of [{sub:sid},{exp:0},{is_anonymous:true},{iss:'https://other.invalid/auth/v1'},{session_id:null}])await assert.rejects(verify(token(patch)));
 const denied=createAuthVerifier({url,publishableKey:'demo',fetcher:async()=>new Response('',{status:401})});await assert.rejects(denied(token()));
});
test('gateway encrypts CPF and forbids injected actor, unknown operation or staff without MFA',async()=>{
 const calls=[];const gateway=createGateway({...keys,verify:async()=>identity,run:async(...x)=>{calls.push(x);return {ok:true}}});
 let r=await gateway(req({clinicId:clinic,operation:'register',data:{cpf:'52998224725',key:'key',payload:{types:[id],realized:true}}}));assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(calls[0][2][2].length,32);assert.equal(calls[0][2][3].length,39);assert.ok(!JSON.stringify(calls).includes('52998224725'));
 for(const b of [{clinicId:clinic,operation:'staff',data:{actor:id}},{clinicId:clinic,operation:'sql',data:{}},{clinicId:clinic,operation:'owner',data:{limit:101}}])assert.equal((await gateway(req(b))).status,400);
 const low=createGateway({...keys,verify:async()=>({...identity,aal:'aal1'}),run:async()=>[]});assert.equal((await low(req({clinicId:clinic,operation:'staff',data:{}}))).status,403);assert.equal((await low(req({clinicId:clinic,operation:'owner',data:{}}))).status,200);
});
test('gateway limits body, requires bearer and sanitizes database errors',async()=>{
 const gateway=createGateway({...keys,verify:async()=>identity,run:async()=>{throw Object.assign(Error('secret'),{code:'23505'})}});
 assert.equal((await gateway(req({clinicId:clinic,operation:'owner',data:{}},'invalid'))).status,401);
 assert.equal((await gateway(req({large:'x'.repeat(33000)}))).status,413);
 const r=await gateway(req({clinicId:clinic,operation:'owner',data:{}}));assert.equal(r.status,409);assert.ok(!(await r.text()).includes('secret'));
});
test('adapter sets local role/claims, parameterizes query and rolls back on error',async()=>{
 const calls=[];let released=false;
 const run=createDbAdapter({connect:async()=>({query:async(sql,args)=>{calls.push([sql,args]);if(sql.includes('gateway_owner_list'))return {rows:[{result:[]}]};return {rows:[]}},release:()=>{released=true}})});
 assert.deepEqual(await run(identity,'owner',[clinic,null,50,0]),[]);assert.equal(calls[1][0],'set local role exames_gateway');assert.deepEqual(calls[2][1],[id,sid,'aal2']);assert.equal(calls.at(-1)[0],'commit');assert.ok(released);
 const bad=[];const broken=createDbAdapter({connect:async()=>({query:async(sql)=>{bad.push(sql);if(sql.includes('gateway_owner_list'))throw Error('failure')},release:()=>{}})});await assert.rejects(broken(identity,'owner',[clinic,null,50,0]));assert.equal(bad.at(-1),'rollback');
});
