const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes, createHmac } = require('node:crypto');
const request = require('supertest');
const { createPool } = require('../db');
const { createRepository } = require('../repository');
const { migrate } = require('../scripts/migrate');
const { createApp, hash } = require('../app');
const { configFromEnv } = require('../config');
assert.match(process.env.DB_NAME || '', /^qr_test(?:_[a-z0-9]+)?$/, 'Use an isolated qr_test database only.');
before(async()=>{
  const pool=createPool();
  try {await migrate(pool);await pool.execute('DELETE FROM security_counters');}
  finally {await pool.end();}
});
test('SQL migrations and transactional auth lifecycle', async () => {
  assert.match(process.env.DB_NAME || '', /^qr_test(?:_[a-z0-9]+)?$/, 'Use an isolated qr_test database only.');
  const pool = createPool();
  try {
    await migrate(pool); await migrate(pool);
    const repo = createRepository(pool);
    const config = configFromEnv({ AUTH_SECRET: randomBytes(32).toString('hex') });
    let clock = Date.now();
    let code;
    const app = createApp({ repository: repo, config, now: () => clock, mailer: { ready: true, send: async (_email, otp) => { code = otp; } } });
    const suffix = randomBytes(6).toString('hex');
    const username = 'user_' + suffix;
    const email = suffix + '@example.com';
    const sent = await request(app).post('/api/send-otp').send({ contact: email }).expect(202);
    const id = sent.body.challengeId;
    await request(app).post('/api/verify-otp').send({ challengeId: id, contact: email, otp: '000000' }).expect(400);
    const [attempts] = await pool.execute('SELECT attempts FROM email_challenges WHERE challenge_id = ?', [id]);
    assert.equal(attempts[0].attempts, 1);
    const verified = await request(app).post('/api/verify-otp').send({ challengeId: id, contact: email, otp: code }).expect(200);
    await repo.checkProof(email, hash(verified.body.verificationToken), clock);
    await assert.rejects(repo.checkProof(email, hash('wrong proof'), clock), error=>error.status===400);
    await assert.rejects(repo.checkProof(email, hash(verified.body.verificationToken), clock+config.proofMs+1), error=>error.status===400);
    const account = { username, email, password: 'integration-only password', verificationToken: verified.body.verificationToken };
    const registered = await Promise.all([
      request(app).post('/api/register').send(account), request(app).post('/api/register').send(account),
    ]);
    assert.deepEqual(registered.map(r => r.status).sort(), [201, 400]);
    const login = await request(app).post('/api/login').send({ username, password: account.password }).expect(200);
    const cookie = login.headers['set-cookie'][0].split(';')[0];
    const me = await request(app).get('/api/users/me').set('Cookie', cookie).expect(200);
    assert.equal(me.body.user.username, username);
    await request(app).post('/api/logout').set('Cookie', cookie).set('X-CSRF-Token', me.body.csrfToken).expect(204);
    await request(app).get('/api/users/me').set('Cookie', cookie).expect(401);

    // Real transaction: five wrong OTPs persist; the correct sixth attempt must fail.
    const id2 = randomBytes(32).toString('hex'), otp = '654321';
    const digest = createHmac('sha256', config.secret).update(JSON.stringify([id2, email, otp])).digest('hex');
    await repo.createChallenge({ id: id2, email, digest, sentAt: clock, expiresAt: clock + 300000 });
    for (let i = 0; i < 5; i += 1) await request(app).post('/api/verify-otp').send({ challengeId: id2, contact: email, otp: '000000' }).expect(400);
    await request(app).post('/api/verify-otp').send({ challengeId: id2, contact: email, otp }).expect(400);
    const [locked] = await pool.execute('SELECT attempts FROM email_challenges WHERE challenge_id = ?', [id2]);
    assert.equal(locked[0].attempts, 5);
    clock += 300001;
    await repo.cleanup(clock);
    assert.equal(await repo.session(hash(randomBytes(32).toString('hex')), clock), null);
    const [count] = await pool.execute('SELECT COUNT(*) AS n FROM users WHERE username = ?', [username]);
    assert.equal(Number(count[0].n), 1);
    const storedUser = await repo.userByUsername(username);
    const adminName = 'admin_' + suffix;
    await pool.execute("INSERT INTO users (username,password,email,display_name,role) VALUES (?,?,?,?,'admin')",
      [adminName, storedUser.password, 'admin_'+email, 'Test Admin']);
    const adminLogin = await request(app).post('/api/login').send({username:adminName,password:account.password}).expect(200);
    const adminCookie = adminLogin.headers['set-cookie'][0].split(';')[0], csrf = adminLogin.body.csrfToken;
    const accounts = await request(app).get('/api/admin/users?page=1').set('Cookie',adminCookie).expect(200);
    assert(accounts.body.users.some(user=>user.username===username));
    assert(!JSON.stringify(accounts.body.users).includes('password'));
    const site = await request(app).get('/api/admin/settings').set('Cookie',adminCookie).expect(200);
    site.body.settings.content.ar.title='محرر الموقع يعمل';
    site.body.settings.sections.reverse();
    await request(app).post('/api/admin/settings').set('Cookie',adminCookie).set('X-CSRF-Token',csrf).send({...site.body,currentPassword:account.password}).expect(200);
    await request(app).post('/api/admin/settings').set('Cookie',adminCookie).set('X-CSRF-Token',csrf).send({...site.body,currentPassword:account.password}).expect(409);
    const savedSite=await request(app).get('/api/site').expect(200);
    assert.equal(savedSite.body.settings.content.ar.title,'محرر الموقع يعمل');
    const userLogin=await request(app).post('/api/login').send({username,password:account.password}).expect(200);
    const userCookie=userLogin.headers['set-cookie'][0].split(';')[0], userCsrf=userLogin.body.csrfToken;
    await request(app).post('/api/users/me').set('Cookie',userCookie).set('X-CSRF-Token',userCsrf).send({username,email,currentPassword:account.password,displayName:'Updated profile',bio:'Real SQL test',role:'admin'}).expect(200);
    const profile=await request(app).get('/api/users/me').set('Cookie',userCookie).expect(200);
    assert.equal(profile.body.user.displayName,'Updated profile');assert.equal(profile.body.user.role,'user');
    await request(app).post('/api/admin/users/'+storedUser.id).set('Cookie',adminCookie).set('X-CSRF-Token',csrf).send({action:'block'}).expect(200);
    await request(app).get('/api/users/me').set('Cookie',userCookie).expect(401);
    await request(app).post('/api/login').send({username,password:account.password}).expect(401);
    await request(app).post('/api/admin/users/'+storedUser.id).set('Cookie',adminCookie).set('X-CSRF-Token',csrf).send({action:'unblock'}).expect(200);
    await request(app).post('/api/admin/users/'+storedUser.id).set('Cookie',adminCookie).set('X-CSRF-Token',csrf).send({action:'delete',confirmUsername:username,currentPassword:account.password}).expect(200);
    assert.equal(await repo.userByUsername(username),null);
    const audit=await request(app).get('/api/admin/audit').set('Cookie',adminCookie).expect(200);
    assert(audit.body.events.length>=4);
  } finally { await pool.end(); }
});

test('saved dynamic codes preserve printed data and enforce ownership, encryption, revisions and admin verification', async () => {
  const pool=createPool();
  try {
    await migrate(pool);
    const repo=createRepository(pool),bcrypt=require('bcrypt');
    const config={...configFromEnv({AUTH_SECRET:randomBytes(32).toString('hex')}),adminMfa:true};
    const suffix=randomBytes(5).toString('hex'),password='isolated integration password',passwordHash=await bcrypt.hash(password,12);
    async function account(label,role='user') {
      const [result]=await pool.execute("INSERT INTO users (username,password,email,role,status) VALUES (?,?,?,?,'active')",[label+suffix,passwordHash,label+suffix+'@example.invalid',role]);
      return {id:result.insertId,username:label+suffix};
    }
    const owner=await account('owner_'),other=await account('other_'),admin=await account('admin_','admin');
    const mail=[],app=createApp({repository:repo,config,mailer:{ready:true,send:async(email,otp)=>mail.push({email,otp})}});
    async function login(user) {
      const r=await request(app).post('/api/login').send({username:user.username,password}).expect(200);
      return {cookie:r.headers['set-cookie'][0].split(';')[0],csrf:r.body.csrfToken};
    }
    const [bootstrap]=await pool.execute("INSERT INTO users (username,password,email,role,status) VALUES (?,?,?,'admin','active')",['bootstrap_'+suffix,passwordHash,'bootstrap_'+suffix+'@localhost.invalid']);
    const bootstrapLogin=await request(app).post('/api/login').send({username:'bootstrap_'+suffix,password}).expect(200);
    assert.equal(bootstrapLogin.body.profileSetupRequired,true);
    const bootstrapCookie=bootstrapLogin.headers['set-cookie'][0].split(';')[0];
    await request(app).get('/api/users/me').set('Cookie',bootstrapCookie).expect(200);
    await request(app).get('/api/admin/users').set('Cookie',bootstrapCookie).expect(403);
    await pool.execute('DELETE FROM auth_sessions WHERE user_id=?',[bootstrap.insertId]);
    await pool.execute('DELETE FROM users WHERE UserId=?',[bootstrap.insertId]);
    const first=await login(owner),second=await login(other);
    const api=(session,url,body)=>request(app).post(url).set('Cookie',session.cookie).set('X-CSRF-Token',session.csrf).send(body);
    await request(app).get('/api/codes').expect(401);
    await request(app).post('/api/codes').set('Cookie',first.cookie).send({}).expect(403);
    const created=await api(first,'/api/codes',{title:'Saved destination',dynamic:true,values:{kind:'url',text:'https://example.com/first',size:480}}).expect(201);
    const code=created.body,id=code.id;
    assert.match(id,/^[a-f0-9]{32}$/);
    const [stored]=await pool.execute('SELECT payload FROM saved_codes WHERE id=?',[id]);
    assert(!stored[0].payload.includes('example.com'));
    const render=async()=>api(first,'/api/codes/'+id+'/render',{}).expect(200);
    const before=await render();
    const redirect=await request(app).get('/r/'+id).expect(302);
    assert.equal(redirect.headers.location,'https://example.com/first');
    assert.match(redirect.headers['cache-control'],/no-store/);
    await request(app).get('/api/codes/'+id).set('Cookie',second.cookie).expect(404);
    await api(second,'/api/codes/'+id,{...code,values:code.values}).expect(404);
    const update={title:'Updated destination',dynamic:true,enabled:true,revision:0,values:{...code.values,text:'https://example.com/second'}};
    await api(first,'/api/codes/'+id,update).expect(200);
    await api(first,'/api/codes/'+id,update).expect(409);
    assert.equal((await request(app).get('/r/'+id).expect(302)).headers.location,'https://example.com/second');
    const after=await render();
    assert.deepEqual(before.body,after.body,'changing the destination preserves the downloaded QR bytes');
    const revised=await api(first,'/api/codes/'+id,{...update,revision:1,values:{...update.values,dotShape:'dots'}}).expect(200);
    const redesigned=await render();
    assert.notDeepEqual(redesigned.body,after.body);
    const {PNG}=require('pngjs'),jsQR=require('jsqr');
    const pixels=PNG.sync.read(redesigned.body);
    assert.equal(jsQR(new Uint8ClampedArray(pixels.data),pixels.width,pixels.height).data,config.origin+'/r/'+id);
    await api(first,'/api/codes/'+id,{...revised.body,enabled:false}).expect(200);
    await request(app).get('/r/'+id).expect(404);
    const verification=await request(app).post('/api/login').send({username:admin.username,password}).expect(202);
    assert.equal(verification.headers['set-cookie'],undefined);
    assert.equal(verification.body.user,undefined);
    await request(app).post('/api/login/verify').send({challengeId:verification.body.challengeId,otp:'000000'}).expect(400);
    const verified=await request(app).post('/api/login/verify').send({challengeId:verification.body.challengeId,otp:mail.at(-1).otp}).expect(200);
    const adminCookie=verified.headers['set-cookie'][0].split(';')[0];
    await request(app).get('/api/admin/users').set('Cookie',adminCookie).expect(200);
    await request(app).post('/api/login/verify').send({challengeId:verification.body.challengeId,otp:mail.at(-1).otp}).expect(400);
    await api(first,'/api/codes/'+id+'/delete',{revision:3}).expect(204);
    await request(app).get('/r/'+id).expect(404);
    await pool.execute('DELETE FROM users WHERE UserId IN (?,?,?)',[owner.id,other.id,admin.id]);
  } finally {await pool.end();}
});

test('persistent limits survive app recreation, mailbox quota is atomic and stale passwords cannot mint sessions',async()=>{
  const pool=createPool();
  try {
    await migrate(pool);
    const repo=createRepository(pool),now=Date.now(),key=randomBytes(32).toString('hex');
    const counts=await Promise.all(Array.from({length:8},()=>repo.incrementRate(key,60000,now)));
    assert.deepEqual(counts.map(x=>x.totalHits).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8]);
    assert.equal((await repo.incrementRate(key,60000,now)).totalHits,9);
    assert.equal((await repo.incrementRate(key,60000,now+60001)).totalHits,1);
    await repo.decrementRate(key);await repo.decrementRate(key);
    assert.equal((await repo.incrementRate(key,60000,now+60001)).totalHits,1);
    const email=randomBytes(8).toString('hex')+'@example.invalid';
    const sends=await Promise.allSettled(Array.from({length:12},()=>repo.reserveEmail(email,now)));
    assert.equal(sends.filter(x=>x.status==='fulfilled').length,10);
    const name='race_'+randomBytes(5).toString('hex');
    const [user]=await pool.execute("INSERT INTO users (username,password,email,status) VALUES (?,?,?,'active')",[name,'new-hash',name+'@example.invalid']);
    await assert.rejects(repo.createSession({hash:key,userId:user.insertId,expiresAt:now+60000,expectedPasswordHash:'old-hash'}),error=>error.status===401);
    await repo.createSession({hash:key,userId:user.insertId,expiresAt:now+60000,expectedPasswordHash:'new-hash'});
    assert(await repo.session(key,now));
    await pool.execute('DELETE FROM auth_sessions WHERE user_id=?',[user.insertId]);
    await pool.execute('DELETE FROM users WHERE UserId=?',[user.insertId]);
  } finally {await pool.end();}
});

test('library quotas are atomic and blocked owners lose public redirects',async()=>{
  const pool=createPool();let owner;
  try {
    await migrate(pool);
    const repo=createRepository(pool),suffix=randomBytes(6).toString('hex');
    const [user]=await pool.execute("INSERT INTO users (username,password,email,status) VALUES (?,?,?,'active')",['quota_'+suffix,'test-only-hash',suffix+'@example.invalid']);owner=user.insertId;
    for(let i=0;i<49;i++)await repo.createCode(owner,{id:randomBytes(16).toString('hex'),title:'Quota fixture',kind:'url',dynamic:true,payload:'test-only-payload'});
    const attempts=await Promise.allSettled(Array.from({length:2},()=>repo.createCode(owner,{id:randomBytes(16).toString('hex'),title:'Last slot',kind:'url',dynamic:true,payload:'test-only-payload'})));
    assert.equal(attempts.filter(x=>x.status==='fulfilled').length,1);
    assert.equal(attempts.find(x=>x.status==='rejected').reason.status,409);
    const codes=await repo.listCodes(owner);assert.equal(codes.length,50);
    assert(await repo.publicCode(codes[0].id));
    await pool.execute("UPDATE users SET status='blocked' WHERE UserId=?",[owner]);
    assert.equal(await repo.publicCode(codes[0].id),null);
    await assert.rejects(repo.createCode(owner,{id:randomBytes(16).toString('hex')}),error=>error.status===401);
    const now=Date.now()+15*86400000,day=new Date(now).toISOString().slice(0,10);
    const key=hash('mail:'+day+':global:verification');
    await pool.execute('DELETE FROM security_counters WHERE id=?',[key]);
    await pool.execute('INSERT INTO security_counters (id,hits,expires_at) VALUES (?,?,?)',[key,220,now+86400000]);
    await assert.rejects(repo.reserveEmail(suffix+'@example.invalid',now),error=>error.status===429);
    await repo.reserveEmail(suffix+'@example.invalid',now,'admin');
    await pool.execute('DELETE FROM security_counters WHERE id=?',[key]);
  } finally {
    if(owner){await pool.execute('DELETE FROM saved_codes WHERE user_id=?',[owner]);await pool.execute('DELETE FROM users WHERE UserId=?',[owner]);}
    await pool.end();
  }
});

test('published page history is transactional, bounded and protected against changed administrator credentials',async()=>{
 const pool=createPool();let actor;
 try{
  await migrate(pool);const repo=createRepository(pool),suffix=randomBytes(5).toString('hex');
  const [insert]=await pool.execute("INSERT INTO users (username,password,email,role,status) VALUES (?,?,?,'admin','active')",['editor_'+suffix,'current-editor-hash',suffix+'@example.invalid']);actor=insert.insertId;
  let site=await repo.getSiteSettings();
  await assert.rejects(repo.saveSiteSettings(site.settings,site.revision,actor,'stale-editor-hash'),error=>error.status===401);
  for(let i=0;i<22;i++){site.settings.pages.about.content.en.heading='Published title '+i;site=await repo.saveSiteSettings(structuredClone(site.settings),site.revision,actor,'current-editor-hash');}
  const revisions=await repo.siteHistory();assert.equal(revisions.length,20);assert.equal(revisions[0].revision,site.revision-1);
  const previous=await repo.siteRevision(revisions[0].revision);assert.equal(previous.settings.pages.about.content.en.heading,'Published title 20');
  const concurrent=await Promise.allSettled([repo.saveSiteSettings(previous.settings,site.revision,actor,'current-editor-hash'),repo.saveSiteSettings(site.settings,site.revision,actor,'current-editor-hash')]);
  assert.equal(concurrent.filter(x=>x.status==='fulfilled').length,1);assert.equal(concurrent.find(x=>x.status==='rejected').reason.status,409);
  assert.equal((await repo.siteHistory()).length,20);
 }finally{if(actor)await pool.execute('DELETE FROM users WHERE UserId=?',[actor]);await pool.end();}
});
