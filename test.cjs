const fs=require('fs'),assert=require('node:assert/strict')
const s=fs.readFileSync('app/page.js','utf8')
const {parse,normalize}=new Function(s.slice(s.indexOf('const ROLES ='),s.indexOf('function secureRandomIndex'))+s.slice(s.indexOf('const TIER_CODES='),s.indexOf('function playerIdentity',s.indexOf('const TIER_CODES='))>0?s.indexOf('function playerIdentity',s.indexOf('const TIER_CODES=')):s.indexOf('function normalizeLibraryPlayer'))+';return {parse:parsePlayerLines,normalize:normalizeTier}')()
let n=0
for(const strict of [true,false])for(const [tier,result] of Object.entries({'M0':'마스터-','M99':'마스터-','마스터 299점':'마스터-','m299lp':'마스터-','M300':'마스터+','마스터300LP':'마스터+','M1000':'마스터+','M+':'마스터+','M-':'마스터-','GM500':'그랜드마스터','D4':'다이아몬드'}))for(const lane of ['올라이너','ALL','올라인','전라인','탑 / 서폿']){
const {entries:[p],errors}=parse('정우 / 이름#KR1 / '+tier+' / '+lane,strict)
assert.deepEqual(errors,[]);assert.equal(p.tier,result);assert.equal(p.main,lane.includes('탑')?'TOP':'올라이너');assert.equal(p.sub,lane.includes('탑')?'SUP':'없음');n++
}
console.log(n,'passed')
