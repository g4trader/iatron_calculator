import {test} from 'node:test';
import assert from 'node:assert/strict';
import {studyPosition,studyResume,studyTime,parseLessonProgress,lessonMediaReady,releasedStudyCounts,hlsVodDuration} from '../lib/mentory/learning-progress';
test('Position stays inside the recorded duration and resume restarts at the end',()=>{
 assert.equal(studyPosition(45.9,120),45);
 assert.equal(studyPosition(-5,120),0);
 assert.equal(studyPosition(123,120),120);
 assert.equal(studyPosition(NaN,120),0);
 assert.equal(studyPosition(20,0),0);
 assert.equal(studyResume(44,120.5),44);
 assert.equal(studyResume(120,120),0);
 assert.equal(studyTime(70),'1:10');
});
test('Progress rejects coercion, unknown fields, out-of-range positions and invalid completion',()=>{
 for(const body of [null,[],{}, {lastPositionSeconds:-1},{lastPositionSeconds:121},{lastPositionSeconds:10.5},{lastPositionSeconds:'12'},{lastPositionSeconds:10,completed:'false'},{lastPositionSeconds:10,userId:'another'}])assert.equal(parseLessonProgress(body,120),null);
 assert.deepEqual(parseLessonProgress({lastPositionSeconds:0},120),{lastPositionSeconds:0});
 assert.deepEqual(parseLessonProgress({lastPositionSeconds:120,completed:true},120),{lastPositionSeconds:120,completed:true});
 assert.deepEqual(parseLessonProgress({lastPositionSeconds:50,completed:false},120),{lastPositionSeconds:50,completed:false});
});
test('Module progress counts only published lessons with ready media, and respects module publication',()=>{
 const complete={status:'PUBLISHED',duration:120,videoAssetId:'hls_example'};
 const lessons=[complete,{...complete,status:'DRAFT'},{...complete,videoAssetId:null},{...complete,duration:0},{...complete,duration:86401},{...complete,videoAssetId:' '}];
 assert.equal(lessonMediaReady(complete),true);
 assert.deepEqual(releasedStudyCounts({status:'PUBLISHED',lessons}),{released:[complete],total:6});
 assert.deepEqual(releasedStudyCounts({status:'DRAFT',lessons}),{released:[],total:6});
});

test('HLS duration is derived from complete VOD segments without rounding to minutes',()=>{
 const manifest='#EXTM3U\n#EXT-X-PLAYLIST-TYPE:VOD\n#EXTINF:6.006,\na.ts\n#EXTINF:3.750,\nb.ts\n#EXT-X-ENDLIST';
 assert.equal(hlsVodDuration(manifest),9);
 assert.equal(hlsVodDuration(manifest.replace('#EXT-X-ENDLIST','')),null);
 assert.equal(hlsVodDuration(manifest.replace('6.006','NaN')),null);
 assert.equal(hlsVodDuration('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=100\nindex.m3u8\n#EXT-X-ENDLIST'),null);
 assert.equal(hlsVodDuration(manifest.replace('6.006','86401')),null);
});
