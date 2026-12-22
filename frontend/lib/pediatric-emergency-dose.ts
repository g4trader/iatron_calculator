// Arithmetic only. No therapeutic constants, drug defaults, automatic selection or rounding to a clinical dose.
// Decimal inputs are converted to exact fractions, including the limit comparison.
export const emergencyDoseUnits=["mg","microgramas","g","unidades internacionais","jatos","gotas"] as const;
export type EmergencyDoseUnit=typeof emergencyDoseUnits[number];
export const emergencyDoseBases=["weight-dose","weight-day","fixed-dose","fixed-day"] as const;
export type EmergencyDoseBasis=typeof emergencyDoseBases[number];
export type EmergencyPatient={weightKg:string;ageLabel:string};
export type ManualEmergencyDoseInput={weightKg:string;basis:string;unit:string;amount:string;administrations:string;concentration:string;maxPerDose:string;maxPerDay:string};
export type DoseNumber={text:string;approximate:boolean};
export type ManualEmergencyDoseResult={unit:EmergencyDoseUnit;perDose:DoseNumber;perDay:DoseNumber|null;volumeMl:DoseNumber|null;basis:EmergencyDoseBasis;amount:DoseNumber;weight:DoseNumber;administrations:string;concentration:DoseNumber|null;limitChecked:boolean;maxDoseChecked:boolean;maxDayChecked:boolean};
type Fraction={n:bigint;d:bigint};

function decimal(raw:string,label:string):Fraction{
 if(typeof BigInt!=="function")throw new Error("Este navegador não suporta o cálculo de precisão. Atualize o navegador.");
 const text=raw.trim();
 if(!/^\d{1,9}(?:[,.]\d{1,9})?$/.test(text))throw new Error(label+": informe um número positivo, sem separador de milhar, com até 9 casas decimais.");
 const parts=text.replace(",",".").split(".");
 const fractional=parts[1]??"";
 const n=BigInt(parts[0]+fractional);
 if(n<=BigInt(0))throw new Error(label+": o valor precisa ser maior que zero.");
 return {n,d:BigInt("1"+"0".repeat(fractional.length))};
}
function multiply(a:Fraction,b:Fraction):Fraction{return {n:a.n*b.n,d:a.d*b.d};}
function divide(a:Fraction,b:Fraction):Fraction{return {n:a.n*b.d,d:a.d*b.n};}
function exceeds(a:Fraction,b:Fraction):boolean{return a.n*b.d>b.n*a.d;}
function format(a:Fraction):DoseNumber{
 const zero=BigInt(0),ten=BigInt(10);
 const whole=a.n/a.d;
 let remainder=a.n%a.d,digits="";
 for(let i=0;i<12&&remainder!==zero;i++){remainder*=ten;digits+=(remainder/a.d).toString();remainder%=a.d;}
 const approximate=remainder!==zero;
 if(whole===zero&&(!digits||!/[1-9]/.test(digits)))throw new Error("Resultado abaixo da precisão de exibição. Confira a unidade informada.");
 // Never silently round or cap a quantity. Nonterminating decimals are explicitly marked as approximate.
 return {text:whole.toString()+(digits?","+digits:""),approximate};
}
function count(raw:string):Fraction|null{
 if(!raw.trim())return null;
 if(!/^\d{1,6}$/.test(raw.trim()))throw new Error("Administrações em 24 h: informe um número inteiro positivo.");
 return decimal(raw,"Administrações em 24 h");
}
export function validateEmergencyPatient(weightKg:string,years:string,months:string):EmergencyPatient{
 const weight=format(decimal(weightKg,"Peso em kg"));
 let ageLabel="";
 if(years.trim()||months.trim()){
  if(!/^\d{1,2}$/.test(years.trim())||!/^\d{1,2}$/.test(months.trim()))throw new Error("Para registrar a idade, informe anos e meses completos.");
  const y=Number(years),m=Number(months);
  if(y<0||y>17||m<0||m>11)throw new Error("Idade pediátrica: informe de 0 a 17 anos e de 0 a 11 meses.");
  ageLabel=y+" "+(y===1?"ano":"anos")+" e "+m+" "+(m===1?"mês":"meses");
 }
 return {weightKg:weight.text,ageLabel};
}
export function canCalculateVolume(unit:string):boolean{return ["mg","microgramas","g","unidades internacionais"].includes(unit);}
export function emergencyDoseBasisLabel(basis:string,unit:string):string{
 if(!unit)return "Unidade";
 if(basis==="weight-dose")return unit+"/kg por administração";
 if(basis==="weight-day")return unit+"/kg em 24 h";
 if(basis==="fixed-dose")return unit+" por administração";
 if(basis==="fixed-day")return unit+" em 24 h";
 return unit;
}
export function calculateManualEmergencyDose(input:ManualEmergencyDoseInput):ManualEmergencyDoseResult{
 if(!emergencyDoseBases.includes(input.basis as EmergencyDoseBasis))throw new Error("Selecione a base da posologia.");
 if(!emergencyDoseUnits.includes(input.unit as EmergencyDoseUnit))throw new Error("Selecione a unidade de dose.");
 const basis=input.basis as EmergencyDoseBasis,unit=input.unit as EmergencyDoseUnit;
 const weight=decimal(input.weightKg,"Peso em kg");
 const amount=decimal(input.amount,"Posologia informada");
 const administrations=count(input.administrations);
 const daily=basis==="weight-day"||basis==="fixed-day";
 const weighted=basis==="weight-dose"||basis==="weight-day";
 if(daily&&!administrations)throw new Error("Informe o número de administrações iguais em 24 horas para dividir o total diário.");
 const base=weighted?multiply(weight,amount):amount;
 const perDose=daily?divide(base,administrations!):base;
 const perDay=daily?base:administrations?multiply(base,administrations):null;
 const maxDose=input.maxPerDose.trim()?decimal(input.maxPerDose,"Limite por administração"):null;
 const maxDay=input.maxPerDay.trim()?decimal(input.maxPerDay,"Limite em 24 h"):null;
 if(maxDay&&!perDay)throw new Error("Informe o número de administrações iguais em 24 horas para verificar o limite diário.");
 if(maxDose&&exceeds(perDose,maxDose))throw new Error("O cálculo excede o limite por administração informado. Revise a posologia e os parâmetros; nenhum ajuste automático foi feito.");
 if(maxDay&&perDay&&exceeds(perDay,maxDay))throw new Error("O cálculo excede o limite em 24 horas informado. Revise a posologia e os parâmetros; nenhum ajuste automático foi feito.");
 const concentration=input.concentration.trim()?decimal(input.concentration,"Concentração por mL"):null;
 if(concentration&&!canCalculateVolume(unit))throw new Error("A unidade escolhida não permite conversão em volume.");
 return {unit,basis,perDose:format(perDose),perDay:perDay?format(perDay):null,volumeMl:concentration?format(divide(perDose,concentration)):null,amount:format(amount),weight:format(weight),administrations:administrations?format(administrations).text:"",concentration:concentration?format(concentration):null,limitChecked:!!maxDose||!!maxDay,maxDoseChecked:!!maxDose,maxDayChecked:!!maxDay};
}
