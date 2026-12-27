import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matchTeamPrice } from '../src/services/teamPriceMatching.js';
const records = JSON.parse(readFileSync(new URL('../../data/fair_prices.json', import.meta.url)));
const soap = { recognized:true, confidence:.9, productName:'Nabulsi Liquid Soap', estimatedSize:{value:250,unit:'ml'} };
test('matches the published package and keeps source, date and confidence',()=>{
  const result = matchTeamPrice(soap,records);
  assert.equal(result.matchedProduct.id,'prod_002');
  assert.equal(result.pricing.min,11);
  assert.equal(result.pricing.max,11);
  assert.equal(result.pricing.currency,'ILS');
  assert.ok(result.matchedProduct.source);
  assert.ok(result.matchedProduct.lastVerified);
  assert.equal(result.matchedProduct.confidence,'low');
});
test('does not confuse package sizes or generic product labels',()=>{
  assert.equal(matchTeamPrice({...soap,estimatedSize:{value:750,unit:'ml'}},records),null);
  assert.equal(matchTeamPrice({...soap,productName:'soap'},records),null);
  assert.equal(matchTeamPrice({...soap,estimatedSize:{value:null,unit:null}},records),null);
});
test('never accepts low confidence or an unrecognized product',()=>{
  assert.equal(matchTeamPrice({...soap,confidence:.2},records),null);
  assert.equal(matchTeamPrice({...soap,recognized:false},records),null);
});
test('rejects ambiguity even if two listings look alike',()=>{
  assert.equal(matchTeamPrice(soap,[...records,{...records[1],id:'duplicate'}]),null);
});

test('the legacy service uses published catalog metadata without changing the 50-product fallback',async()=>{
  const {createFairPriceService}=await import('../src/services/fairPriceService.js');
  const service=createFairPriceService({teamRecords:records});
  const result=service.evaluate({...soap,category:'personal_care'});
  assert.equal(result.pricing.matchType,'published_reference');
  assert.equal(result.matchedProduct.source,records[1].sources[0]);
  assert.equal(service.getDatasetInfo().products,50);
});
