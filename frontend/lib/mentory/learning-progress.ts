export type LessonProgressInput={lastPositionSeconds:number;completed?:boolean};
export const STUDY_SAVE_INTERVAL_MS=15000;
export function studyPosition(seconds:number,duration:number){
 return Number.isFinite(seconds)&&Number.isSafeInteger(duration)&&duration>0?Math.min(duration,Math.max(0,Math.floor(seconds))):0;
}
export function studyResume(seconds:number,duration:number){
 const position=studyPosition(seconds,Math.floor(duration));
 return duration>0&&position>=Math.floor(duration)?0:position;
}
export function studyTime(seconds:number){
 const position=Math.max(0,Math.floor(Number.isFinite(seconds)?seconds:0));
 return Math.floor(position/60)+':'+String(position%60).padStart(2,'0');
}
export function parseLessonProgress(value:unknown,duration:number):LessonProgressInput|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const body=value as Record<string,unknown>;
 if(Object.keys(body).some(k=>!['completed','lastPositionSeconds'].includes(k))||
    typeof body.lastPositionSeconds!=='number'||!Number.isSafeInteger(body.lastPositionSeconds)||
    body.lastPositionSeconds<0||body.lastPositionSeconds>duration||
    (body.completed!==undefined&&typeof body.completed!=='boolean'))return null;
 return {lastPositionSeconds:body.lastPositionSeconds,...(typeof body.completed==='boolean'?{completed:body.completed}:{})};
}
export function lessonMediaReady(lesson:{duration:number;videoAssetId:string|null}){
 return Number.isSafeInteger(lesson.duration)&&lesson.duration>0&&lesson.duration<=86400&&!!lesson.videoAssetId?.trim();
}
export function releasedStudyCounts<T extends {status:string;duration:number;videoAssetId:string|null}>(module:{status:string;lessons:T[]}){
 const released=module.status==='PUBLISHED'?module.lessons.filter(l=>l.status==='PUBLISHED'&&lessonMediaReady(l)):[];
 return {released,total:module.lessons.length};
}

// The worker produces complete VOD media playlists. Do not infer duration from
// a master playlist, an unfinished conversion, or an invalid segment list.
export function hlsVodDuration(manifest:string):number|null{
 const lines=manifest.split(/\r?\n/).map(line=>line.trim());
 if(lines[0]!=='#EXTM3U'||!lines.includes('#EXT-X-ENDLIST'))return null;
 let seconds=0,segments=0;
 for(const line of lines){
  if(!line.startsWith('#EXTINF:'))continue;
  const match=/^#EXTINF:(\d+(?:\.\d+)?),/.exec(line);
  if(!match)return null;
  const length=Number(match[1]);
  if(!Number.isFinite(length)||length<=0)return null;
  seconds+=length;segments++;
 }
 const whole=Math.floor(seconds+1e-7);
 return segments>0&&whole>=1&&whole<=86400?whole:null;
}
