import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
test('health endpoint returns operational status and request ID', async () => { const r=await request(app).get('/api/v1/health').expect(200); assert.equal(r.body.data.status,'ok'); assert.ok(r.headers['x-request-id']); });
test('CORS allows frontend', async()=>{ const r=await request(app).get('/health').set('Origin','http://localhost:5173').expect(200); assert.equal(r.headers['access-control-allow-origin'],'http://localhost:5173'); });
test('CORS rejects unknown origins', async()=>{await request(app).get('/health').set('Origin','https://untrusted.example').expect(403);});
test('unknown routes are JSON 404',async()=>{const r=await request(app).get('/missing').expect(404);assert.equal(r.body.error.code,'NOT_FOUND');});
test('malformed JSON is handled',async()=>{await request(app).post('/api/v1/auth/login').set('Content-Type','application/json').send('{').expect(400);});
test('catalog returns stored products',async()=>{for(const path of ['products','categories'])await request(app).get('/api/v1/'+path).expect(200);});
test('authentication validates input',async()=>{for(const path of ['login','register'])await request(app).post('/api/v1/auth/'+path).send({}).expect(400);});
test('private modules fail closed',async()=>{for(const path of ['users/me','cart','favorites','orders'])await request(app).get('/api/v1/'+path).expect(401);});
test('invalid identifiers are rejected',async()=>{await request(app).get('/api/v1/products/bad!id').expect(400);});

import { pool } from '../src/config/database.js';
import { after } from 'node:test';
after(async()=>{await pool.end();});
