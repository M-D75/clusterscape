export function beaconReading(hours:number|null,unlimited=false) {
  if(unlimited)return {label:'∞',daysLabel:'∞',description:'Illimité',bands:0,height:3.15,tint:'#97f3de'};
  if(hours===null)return {label:'?',daysLabel:'?',description:'Durée non renseignée',bands:0,height:1.04,tint:'#b3bdcc'};
  const bands=hours<=24?1:hours<=168?2:hours<=336?3:hours<=504?4:5;
  const label=hours.toLocaleString('fr-FR',{maximumSignificantDigits:12})+' h';
  const days=hours/24;
  const rounded=Number(days.toPrecision(3));
  const daysLabel=(rounded===days?"":"≈ ")+rounded.toLocaleString("fr-FR",{maximumSignificantDigits:3})+" j";
  return {label,daysLabel,description:label,bands,height:.92+bands*.39,tint:'#ffda96'};
}
