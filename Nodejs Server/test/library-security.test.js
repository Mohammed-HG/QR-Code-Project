
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const request=require('supertest');
const {sealedJson}=require('../lib/sealed-json');
const {createApp}=require('../app');
const {configFromEnv}=require('../config');
const {memoryRepository}=require('./helpers');
function fixture(extra={}) {
  const repository=memoryRepository();
  let sent=0;
  const app=createApp({repository,config:{...configFromEnv({AUTH_SECRET:randomBytes(32).toString('hex')}),...extra.config},mailer:{ready:true,send:async()=>{sent++;}},...extra});
  return {app,repository,sent:()=>sent};
}
test('saved payload encryption rejects tampering, record swaps and a different master secret',()=>{
  const cipher=sealedJson(randomBytes(32).toString('hex')),data={kind:'wifi',password:'private network password'},id='a'.repeat(32);
  const first=cipher.seal(data,id),second=cipher.seal(data,id);
  assert.notEqual(first,second);
  assert(!first.includes(data.password));
  assert.deepEqual(cipher.open(first,id),data);
  assert.throws(()=>cipher.open(first,'b'.repeat(32)));
  assert.throws(()=>sealedJson(randomBytes(32).toString('hex')).open(first,id));
  const parts=first.split('.');
  const encrypted=Buffer.from(parts[3],'base64');encrypted[0]^=1;parts[3]=encrypted.toString('base64');
  assert.throws(()=>cipher.open(parts.join('.'),id));
});
test('malformed passwords cannot consume the shared identity allowance',async()=>{
  const f=fixture();
  for(let i=0;i<10;i++)await request(f.app).post('/api/login').send({username:'person',password:{}}).expect(400);
  await request(f.app).post('/api/login').send({username:'person',password:'incorrect password'}).expect(401);
});
test('disabling registration stops anonymous verification emails',async()=>{
  const f=fixture();
  const site=await f.repository.getSiteSettings();site.settings.features.registration=false;
  await f.repository.saveSiteSettings(site.settings,site.revision,1);
  await request(f.app).post('/api/send-otp').send({contact:'review@example.invalid'}).expect(403);
  assert.equal(f.sent(),0);
});
test('maintenance rejects account writes but keeps reads available',async()=>{
  const repository=memoryRepository(),config={...configFromEnv({AUTH_SECRET:randomBytes(32).toString('hex')}),readOnly:true};
  const app=createApp({repository,config,mailer:{ready:false}});
  await request(app).post('/api/login').send({username:'person',password:'test password'}).expect(503);
  const result=await request(app).get('/api/site').expect(200);
  assert.equal(result.body.capabilities.maintenance,true);
});
test('production database configuration requires certificate-verified TLS',()=>{
  assert.throws(()=>require('../db').createPool({NODE_ENV:'production',DB_HOST:'db.example',DB_USER:'qr_app',DB_PASSWORD:'test-only',DB_NAME:'qr_test'}),/DB_SSL_CA/);
});

