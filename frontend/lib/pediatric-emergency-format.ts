// Presentation only: every heading/condition and every value is an exact substring of the source.
// Unknown formats stay intact. Never infer a route, dose, frequency, weight band or clinical advice.
export type MedicationRow = {kind:"dose"|"note"|"text";condition:string;body:string;lead:string;tail:string};
export type MedicationSection = {heading:string;rows:MedicationRow[]};

const headingPattern=/(^|[.;]\s+)(Inalação com espaçador:|Nebulização:|Definição:|Classificação:|Dose pediátrica anti-inflamatória:|Equivalência na solução oral:)/gi;
const bandSource="(?:[<>≤≥]\\s*\\d+(?:[.,]\\d+)?\\s*kg|(?:Menores?|Maiores?|Acima|Abaixo)\\s+de\\s+\\d+(?:[.,]\\d+)?\\s*(?:kg|anos?|meses?)(?:\\s+e\\s+peso\\s+(?:inferior|superior)\\s+a\\s+\\d+(?:[.,]\\d+)?\\s*kg)?|Com\\s+(?:mais|menos)\\s+de\\s+\\d+(?:[.,]\\d+)?\\s*kg|\\d+\\s*(?:anos?|meses?|kg)?\\s+a\\s+\\d+\\s*(?:anos?|meses?|kg)|(?:Neonatos|Recém-nascidos|Lactentes|Leve|Moderada|Grave))\\s*:";
const conditionStart=new RegExp("^("+bandSource+")","i");
const noteStart=/^(?:Após (?:a )?primeira hora|Dose máxima:|Equivale\b|A cada\s+\d|Se a reversão\b|Início da ação:|Duração(?: do efeito)?:)/i;
// A leading quantity may be typographically emphasized only as written, without converting units.
const leadPattern=/^(\d+(?:[.,]\d+)?(?:\s*(?:a|–|—|-)\s*\d+(?:[.,]\d+)?)?\s*(?:mcg|μg|µg|mg|kg|g|UI|U|mL|gotas?|puffs?|jatos?|comprimidos?)(?:\s*\/\s*(?:kg|dose|dia|h|hora|min|mL|puff|jato))*(?:\s*\([^)]*\))?)(?=$|[\s,.;])/i;

function makeRow(raw:string):MedicationRow{
 const text=raw.trim();
 const condition=conditionStart.exec(text)?.[1]??"";
 const body=(condition?text.slice(condition.length):text).trim();
 const kind=noteStart.test(text)?"note":condition||leadPattern.test(body)?"dose":"text";
 const lead=kind==="dose"?(leadPattern.exec(body)?.[1]??""):"";
 return {kind,condition,body,lead,tail:body.slice(lead.length)};
}

function splitRows(text:string):MedicationRow[]{
 const clean=text.trim();if(!clean)return [];
 // Only explicitly named conditions/notes are separated; punctuation is retained in the preceding row.
 // A second explicit weight band may directly follow the preceding band's text (as in the source).
 const marker=new RegExp("(^|\\s)("+bandSource+"|Após (?:a )?primeira hora|Dose máxima:|Equivale\\b|A cada\\s+\\d|Se a reversão\\b|Início da ação:|Duração(?: do efeito)?:)","gi");
 const starts=[0];
 let match:RegExpExecArray|null;
 while((match=marker.exec(clean))!==null){
  const pos=match.index+match[1].length;
  if(pos===0)continue;
  const previous=clean.slice(0,pos).trimEnd();
  const atSentenceEnd=/[.;]$/.test(previous);
  const currentIsBand=conditionStart.test(clean.slice(pos));
  const previousIsBand=conditionStart.test(clean.slice(starts[starts.length-1]));
  // Do not detach inline timing or qualifiers from the dose. Bare adjacent weight labels,
  // which are explicit in the source, may start their own row even without punctuation.
  if(atSentenceEnd||(currentIsBand&&previousIsBand&&/^[<>≤≥]/.test(clean.slice(pos))))starts.push(pos);
 }
 return starts.map((start,i)=>makeRow(clean.slice(start,starts[i+1]??clean.length))).filter(row=>!!row.body||!!row.condition);
}

export function formatMedicationText(text:string):MedicationSection[]{
 const source=text.replace(/\s+/g," ").trim();
 if(!source)return [];
 const headings:{at:number;end:number;heading:string}[]=[];
 const matcher=new RegExp(headingPattern.source,"gi");
 let match:RegExpExecArray|null;
 while((match=matcher.exec(source))!==null){headings.push({at:match.index+match[1].length,end:match.index+match[0].length,heading:match[2]});}
 const sections:MedicationSection[]=[];
 if(!headings.length)return [{heading:"",rows:splitRows(source)}];
 if(headings[0].at>0)sections.push({heading:"",rows:splitRows(source.slice(0,headings[0].at))});
 for(let i=0;i<headings.length;i++){
  const current=headings[i];
  sections.push({heading:current.heading,rows:splitRows(source.slice(current.end,headings[i+1]?.at??source.length))});
 }
 return sections;
}
