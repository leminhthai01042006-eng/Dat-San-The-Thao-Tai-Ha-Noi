// Smoke test for pure client logic. Run after npm ci: node scripts/smoke.cjs
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sportdi-smoke-'));
try {
  const files = ['booking/time','booking/types','history/format','history/types','search/model','auth/validation'];
  for (const name of files) {
    const source = fs.readFileSync(path.join(__dirname,'../src/features',name+'.ts'),'utf8');
    const target = path.join(tmp,name+'.js');
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText);
  }
  const t=require(path.join(tmp,'booking/time.js')),s=require(path.join(tmp,'search/model.js')),h=require(path.join(tmp,'history/format.js')),a=require(path.join(tmp,'auth/validation.js'));
  const now=Date.parse('2026-12-13T00:00:00+07:00');
  let n=0;const test=(name,fn)=>{fn();n++;console.log('PASS '+name)};
  test('UTC+7 date rollover',()=>assert.equal(t.getVnDateString(Date.parse('2026-12-13T18:00:00Z')),'2026-12-14'));
  test('valid 60 minute booking',()=>assert.equal(t.validateBookingSlotInput('2026-12-14 18:00','2026-12-14 19:00',now).durationMinutes,60));
  test('reverse interval rejected',()=>assert.equal(t.validateBookingSlotInput('2026-12-14 19:00','2026-12-14 18:00',now).ok,false));
  test('short interval rejected',()=>assert.equal(t.validateBookingSlotInput('2026-12-14 18:00','2026-12-14 18:15',now).ok,false));
  test('past interval rejected',()=>assert.equal(t.validateBookingSlotInput('2026-12-12 18:00','2026-12-12 19:00',now).ok,false));
  test('overlap rejected',()=>assert.equal(t.doesRangeOverlapOccupied(30,90,[{startMs:0,endMs:60}]),true));
  test('adjacent accepted',()=>assert.equal(t.doesRangeOverlapOccupied(60,120,[{startMs:0,endMs:60}]),false));
  test('search includes sport and district',()=>assert.match(s.searchPath({start:'2026-12-14 18:00',end:'2026-12-14 19:00',sport:'TENNIS',district:'Hai Bà Trưng',price:'100000'},now),/sport_type=TENNIS&district=/));
  test('invalid search date rejected',()=>assert.throws(()=>s.searchPath({start:'2026-02-30 18:00',end:'2026-12-14 19:00',sport:'',district:'',price:''},now)));
  test('confirmed display',()=>assert.equal(h.getBookingStatusPresentation('Confirmed','Confirmed').label,'Đã xác nhận'));
  test('rejected display',()=>assert.equal(h.getBookingStatusPresentation('Cancelled','Rejected').label,'Chủ sân từ chối'));
  test('invalid email rejected',()=>assert.equal(a.isEmail('abc'),false));
  console.log(`${n}/12 passed`);
} finally { fs.rmSync(tmp,{recursive:true,force:true}); }
