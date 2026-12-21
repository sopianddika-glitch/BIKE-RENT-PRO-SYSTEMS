// Run with node --experimental-test-module-mocks --test tests/staff.test.js
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
mock.module('jose', { namedExports: {
  createRemoteJWKSet: () => ({}),
  jwtVerify: async () => ({ payload: { sub: 'verified-staff' } }),
} });
const { operationsApi } = await import('../server/api.js');
const owner = '12345678-1234-1234-1234-123456789012';
async function query({ verified=true, invited=true, method='GET', user='verified-staff' } = {}) {
  const snapshot = {
    staff: invited ? ['staff@example.invalid'] : [],
    bikes: [{ id: 1, number: 'A', status: 'tersedia', dailyRate: 50000 }],
    transactions: [{ customerName:'Private' }], history: [{ snapshot: {} }],
    reservations: [{ bikeId:1, startedAt:'2027-01-01', dueAt:'2027-01-02', contact:'Private' }],
  };
  const api=operationsApi(async (strings,id)=>{
    if (strings[0].includes('neon_auth')) return verified && id==='verified-staff' ? [{email:'staff@example.invalid'}] : [];
    assert.equal(id,owner);
    return [{snapshot}];
  });
  const res={ setHeader(){},end(body){ this.data=JSON.parse(body); } };
  await api({method,url:'/api/operations?staffFor='+owner,headers:{authorization:'Bearer fixture','x-user-id':user}},res);
  return res;
}
test('staff can read only status and booking times',async()=>{
  const result=await query();
  assert.equal(result.statusCode,200);
  assert.deepEqual(result.data,{role:'staff',bikes:[{number:'A',status:'tersedia',bookings:[{startedAt:'2027-01-01',dueAt:'2027-01-02'}]}]});
});
for (const [name,options] of Object.entries({revoked:{invited:false},unverified:{verified:false},write:{method:'PUT'},mismatched:{user:owner}})) {
  test('deny '+name,async()=>assert.equal((await query(options)).statusCode,403));
}

test('revision check returns 204 only for matching owner revision',async()=>{
  const api=operationsApi(async (strings,...values)=>{
    if(strings[0].includes('neon_auth')) return [{email:'staff@example.invalid'}];
    assert.equal(values[1],'verified-staff');
    return [{revision:7,snapshot:{bikes:[]}}];
  });
  for(const since of [6,7]){
    const res={setHeader(){},end(body){this.body=body;}};
    await api({method:'GET',url:'/api/operations?since='+since,headers:{authorization:'Bearer fixture','x-user-id':'verified-staff'}},res);
    assert.equal(res.statusCode,since===7?204:200);
    if(since===7) assert.equal(res.body,undefined);
    else assert.equal(JSON.parse(res.body).revision,7);
  }
});

const payload = {
  schemaVersion:8,revision:1,staff:[],activity:[],history:[],closings:[],archived:[],
  bikes:[{id:1,number:'A',type:'City',status:'disewa'}],systemSettings:{},rentalRates:{},
  transactions:[{id:1,category:'rental',type:'pendapatan',date:'2027-01-01',amount:10000,bikeId:1,
    startedAt:'2027-01-01T00:00:00Z',dueAt:'2027-01-02T00:00:00Z'}],
  reservations:[{id:'r',bikeId:1,name:'Test',contact:'',durationDays:1,
    startedAt:'2027-01-02T00:00:00Z',dueAt:'2027-01-03T00:00:00Z'}],
};
async function write(body) {
  let writes=0;
  const api=operationsApi(async(strings,...values)=>{
    if(strings[0].includes('neon_auth')) return [{email:'test@example.invalid'}];
    writes++;
    return [{snapshot:JSON.parse(values[0]),revision:2}];
  });
  const res={setHeader(){},end(body){this.data=JSON.parse(body);}};
  await api({method:'PUT',url:'/api/operations',headers:{authorization:'Bearer fixture','x-user-id':'verified-staff'},
    async *[Symbol.asyncIterator](){yield new TextEncoder().encode(JSON.stringify(body));}},res);
  return [res.statusCode,writes,res.data];
}
test('legacy clients and incomplete snapshots cannot replace a workspace',async()=>{
  for(const schemaVersion of [undefined,1,7,9]) assert.deepEqual((await write({...payload,schemaVersion})).slice(0,2),[426,0]);
  for(const key of ['staff','archived','history','activity','closings','reservations','systemSettings']){
    assert.deepEqual((await write({...payload,[key]:undefined})).slice(0,2),[400,0]);
  }
});
test('API rejects overlapping rental and accepts exact boundary',async()=>{
  const reservations=[{...payload.reservations[0],startedAt:'2027-01-01T23:59:59Z'}];
  assert.deepEqual((await write({...payload,reservations})).slice(0,2),[400,0]);
  const [status,writes,out]=await write(payload);
  assert.deepEqual([status,writes,out.reservations],[200,1,payload.reservations]);
});
