import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {games} from '../public/gaming-data.js';

const pilot=JSON.parse(readFileSync(new URL('../docs/benchmarks/piloto-open-gpu-benchmarks.json',import.meta.url),'utf8'));

test('piloto OGB: fuente abierta, registros exactos y no aptos para ranking hasta verificar capturas',()=>{
  assert.equal(pilot.source.license,'CC-BY-4.0');
  assert.equal(new URL(pilot.source.attributionUrl).hostname,'opengpubenchmarks.com');
  assert.match(pilot.source.gitBlob,/^[0-9a-f]{40}$/);
  assert.equal(pilot.status,'quarantine');
  assert.equal(pilot.eligibleForRanking,false);
  assert.equal(pilot.eligibleForPublication,false);
  assert.equal(pilot.campaign.rawCaptureAvailable,false);
  assert.equal(pilot.campaign.testbenchStatus,'interim');
  assert.equal(pilot.campaign.gameVersion,'2.31');
  assert.match(pilot.campaign.lowMetric,/percentile 1/);
  assert.equal(pilot.runs.length,4);
  assert.equal(new Set(pilot.runs.map(r=>r.runId)).size,4);
  assert.equal(new Set(pilot.runs.map(r=>[r.resolution,r.preset,r.upscaling].join('|'))).size,4);
  for(const r of pilot.runs){
    assert.equal(r.upscaling,'FSR 2.1 Quality');
    assert.equal(r.rt,'off-by-preset');
    assert.equal(r.frameGeneration,false);
    assert.ok(r.averageFps>=r.percentile1Fps&&r.percentile1Fps>0);
    assert.ok(Math.abs(r.frameCount/r.durationSeconds/r.averageFps-1)<0.003);
  }
  assert.ok(!games.some(g=>g.url===pilot.source.sourceFile||g.lab==='ogb'));
});

test('piloto OGB Steam Machine: capturas brutas trazables y métricas reproducidas, sin ranking de GPUs de escritorio',()=>{
  const steam=JSON.parse(readFileSync(new URL('../docs/benchmarks/piloto-open-gpu-benchmarks-steam-machine.json',import.meta.url),'utf8'));
  assert.equal(steam.source.license,'CC-BY-4.0');
  assert.equal(steam.status,'quarantine');
  assert.equal(steam.eligibleForRanking,false);
  assert.equal(steam.eligibleForPublication,false);
  assert.equal(steam.campaign.gpuId,'steam_machine_8gb_valve');
  assert.equal(steam.campaign.rawCaptureAvailable,true);
  assert.equal(steam.campaign.runtime,'Proton');
  assert.equal(steam.runs.length,4);
  assert.equal(steam.runs.reduce((sum,r)=>sum+r.frameCount,0),25074);
  const hashes=new Set();
  for(const r of steam.runs){
    for(const sha of [r.rawGitBlob,r.summaryGitBlob]){
      assert.match(sha,/^[0-9a-f]{40}$/);hashes.add(sha);
    }
    assert.equal(r.resolution,'1080p');
    assert.equal(r.rt,'unknown');
    assert.equal(r.frameGeneration,false);
    assert.equal(r.timestampsStrictlyIncreasing,true);
    assert.equal(r.averageFps,Number(r.recalculated.averageFps.toFixed(1)));
    assert.ok(Math.abs(r.sourceSummary.percentile1Fps-r.recalculated.percentile1Fps)<0.001);
    assert.ok(Math.abs(r.sourceSummary.percentile01Fps-r.recalculated.percentile01Fps)<0.001);
    assert.equal(r.percentile1Fps,Number(r.sourceSummary.percentile1Fps.toFixed(2)));
    assert.equal(r.percentile01Fps,Number(r.sourceSummary.percentile01Fps.toFixed(2)));
  }
  assert.equal(hashes.size,8);
  assert.ok(!games.some(g=>g.url===steam.source.sourceFile||g.lab==='ogb'));
});
