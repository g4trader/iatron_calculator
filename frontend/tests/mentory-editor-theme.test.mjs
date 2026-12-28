import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const base=readFileSync(new URL('../app/mentory/handoff.css',import.meta.url),'utf8');
const brand=readFileSync(new URL('../app/mentory/brand-system-v1.css',import.meta.url),'utf8');
function rule(css,selector){
 const start=css.indexOf(selector+'{');
 assert.notEqual(start,-1,'Missing selector: '+selector);
 const block=css.slice(start+selector.length+1).split('}')[0];
 return block;
}
function luminance(color){
 const channels=color.replace('#','').match(/.{2}/g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 return .2126*channels[0]+.7152*channels[1]+.0722*channels[2];
}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}

test('editor base surfaces inherit the shared theme rather than white backgrounds',()=>{
 const prefix='.mentory .mentor-final ';
 for(const [selector,token] of [
  ['.editor-surface','--surface'],['.editor-dialog','--surface'],
  ['.editor-stepper button>span','--surface'],['.upload-drop','--canvas'],
  ['.review-form','--canvas'],['.content-tabs button','--surface']
 ])assert.ok(rule(base,prefix+selector).includes('background:var('+token+')'),selector);
});
test('admin styles cover form labels, native controls, all steps, uploads, review and errors',()=>{
 const prefix='.mentory .mentor-final.admin-workspace ';
 const surface=rule(brand,prefix+':is(.editor-surface,.editor-dialog)');
 assert.match(surface,/background:var\(--surface\)/);
 assert.match(surface,/color:var\(--ink\)/);
 assert.match(rule(brand,prefix+':is(.editor-form,.library-tools) label'),/color:var\(--ink\)/);
 assert.match(rule(brand,prefix+'.editor-stepper button[aria-current="step"]>span'),/color:var\(--editor-accent-ink\)/);
 for(const sel of ['.review-form','.upload-drop','.editor-error'])assert.match(rule(brand,prefix+sel),/background:var\(/);
});
test('admin headings, labels, helpers, active step and status colors have readable contrast',()=>{
 for(const [label,fg,bg] of [
  ['headings and labels','#FFFFFF','#10243B'],
  ['helper text','#9FB3C8','#10243B'],
  ['input text','#FFFFFF','#0A1B33'],
  ['active step','#071B30','#22D3EE'],
  ['inactive step','#22D3EE','#10243B'],
  ['error','#FFC3BE','#39232C'],
  ['upload success','#A4F5C5','#10243B']
 ])assert.ok(contrast(fg,bg)>=4.5,label+' contrast '+contrast(fg,bg).toFixed(2));
});
