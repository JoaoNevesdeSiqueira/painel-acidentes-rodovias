"use strict";
const $=id=>document.getElementById(id), fmt=n=>n.toLocaleString("pt-BR");
const ufs={RO:["11","Rondônia"],AC:["12","Acre"],AM:["13","Amazonas"],RR:["14","Roraima"],PA:["15","Pará"],AP:["16","Amapá"],TO:["17","Tocantins"],MA:["21","Maranhão"],PI:["22","Piauí"],CE:["23","Ceará"],RN:["24","Rio Grande do Norte"],PB:["25","Paraíba"],PE:["26","Pernambuco"],AL:["27","Alagoas"],SE:["28","Sergipe"],BA:["29","Bahia"],MG:["31","Minas Gerais"],ES:["32","Espírito Santo"],RJ:["33","Rio de Janeiro"],SP:["35","São Paulo"],PR:["41","Paraná"],SC:["42","Santa Catarina"],RS:["43","Rio Grande do Sul"],MS:["50","Mato Grosso do Sul"],MT:["51","Mato Grosso"],GO:["52","Goiás"],DF:["53","Distrito Federal"]};
const labels=["Ocorrências","Feridos","Feridos graves","Mortos"];
const months="Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez".split(" ");
const esc=v=>String(v).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const br=r=>r?"BR-"+String(r).padStart(3,"0"):"Sem número";
const entries=map=>Array.from(map).sort((a,b)=>b[1]-a[1]||String(a[0]).localeCompare(String(b[0]),"pt-BR"));
const code=h=>String(h).padStart(2,"0")+"h";
const add=(map,k,n)=>map.set(k,(map.get(k)||0)+n);
const tip=(text)=>'data-tip="'+esc(text)+'"';
let data,metric=0,tableRows=[];
function options(id,prompt,choices){
 const el=$(id),old=el.value;
 el.replaceChildren(new Option(prompt,""),...choices.map(([k,v])=>new Option(v,k)));
 if(choices.some(([k])=>String(k)===old)) el.value=old;
}
function reset(state="PR",year="2025"){
 $("state").value=state;$("year").value=year;$("road").value="";$("cause").value="";metric=0;update();
}
function update(){
 const uf=$("state").value,year=+$("year").value;
 const slice=data.rows.filter(r=>(!year||r[0]===year)&&(!uf||data.sites[r[4]][0]===uf));
 const roads=[...new Set(slice.map(r=>r[3]))].sort((a,b)=>a-b);
 options("road","Todas as rodovias",roads.map(k=>[k,br(k)]));
 const road=$("road").value,cause=$("cause").value;
 const totals=[0,0,0,0],byCity=new Map(),byState=new Map(),byRoad=new Map(),byCause=new Map();
 const timeline=Array(year?12:36).fill(0),hours=Array(24).fill(0);
 for(const row of slice){
  const [y,m,h,r,c,k]=row;
  if((road!==""&&r!==+road)||(cause!==""&&k!==+cause)) continue;
  let stats=byCity.get(c);
  if(!stats){stats=[0,0,0,0];byCity.set(c,stats)}
  for(let j=0;j<4;j++){stats[j]+=row[6+j];totals[j]+=row[6+j]}
  const n=row[6+metric];
  add(byState,data.sites[c][0],n);add(byRoad,r,n);add(byCause,k,n);
  timeline[(year?0:(y-2023)*12)+m-1]+=n;hours[h]+=n;
 }
 $("place").textContent=(uf?ufs[uf][1]:"Brasil")+" · "+(year||"2023 a 2025")+(road!==""?" · "+br(+road):"");
 $("metrics").innerHTML=totals.map((v,i)=>'<button aria-pressed="'+(metric===i)+'" data-index="'+i+'">'+labels[i]+'<b>'+fmt(v)+'</b></button>').join("");
 $("save").disabled=!totals[0];$("empty").hidden=!!totals[0];$("charts").hidden=!totals[0];
 if(!totals[0])return;
 const cities=Array.from(byCity).sort((a,b)=>b[1][metric]-a[1][metric]||a[0]-b[0]);
 tableRows=cities.map(([i,t])=>[data.sites[i][1],data.sites[i][0],...t]);
 $("table").innerHTML="";
 if(document.querySelector("details").open) drawTable();
 chart(timeline,false,year);chart(hours,true,year);
 $("roadTitle").textContent=labels[metric]+" por rodovia";
 $("causeTitle").textContent=labels[metric]+" por causa registrada";
 rank("roads",entries(byRoad),br);rank("causes",entries(byCause),i=>data.causes[i]);
 map(uf,cities,entries(byState));
}
function drawTable(){
 $("table").innerHTML="<table><thead><tr>"+["Município","UF",...labels].map(s=>"<th>"+s+"</th>").join("")+"</tr></thead><tbody>"+tableRows.map(r=>"<tr>"+r.map((x,i)=>"<td>"+(i<2?esc(x):fmt(x))+"</td>").join("")+"</tr>").join("")+"</tbody></table>";
}
function rank(id,list,label){
 const top=list[0][1]||1;
 $(id).innerHTML=list.filter(a=>a[1]>0).slice(0,5).map(([k,n])=>'<div class="rank"><div class="row"><span>'+esc(label(k))+'</span><b>'+fmt(n)+'</b></div><div class="track"><i style="width:'+100*n/top+'%"></i></div></div>').join("")||"Sem registros para este indicador.";
}
function chart(values,hour,year){
 const peak=Math.max(...values),at=values.indexOf(peak);
 const tag=$(hour?"maxHour":"maxMonth"),el=$(hour?"hours":"timeline");
 const label=i=>hour?code(i):months[i%12]+(year?"":"/"+(23+Math.floor(i/12)));
 tag.textContent=peak?"Pico em "+label(at)+" · "+fmt(peak):"Sem registros";
 const max=Math.ceil((peak||1)/3)*3, width=514/values.length;
 const x=i=>49+(i+.5)*width, y=v=>175-145*v/max;
 let svg='<svg role="img" aria-label="'+labels[metric]+(hour?" por hora":" por mês")+'" viewBox="0 0 575 210">';
 for(let k=0;k<=3;k++){
  const v=k*max/3;
  svg+='<path stroke="#dce6e7" d="M49 '+y(v)+'H563"/><text x="42" y="'+(y(v)+4)+'" text-anchor="end">'+fmt(v)+'</text>';
 }
 if(!hour){
  const line=values.map((v,i)=>x(i)+","+y(v)).join(" ");
  svg+='<polygon fill="#e2f3ee" points="'+x(0)+',175 '+line+' '+x(values.length-1)+',175"/><polyline points="'+line+'" stroke="#00796c" fill="none" stroke-width="3" stroke-linejoin="round"/>';
 }
 values.forEach((v,i)=>{
  const color=v===peak&&peak?"#dd772d":"#108479";
  const title=label(i)+" · "+fmt(v)+" "+labels[metric].toLowerCase();
  svg+=hour?'<rect rx="3" x="'+(x(i)-width*.38)+'" width="'+(width*.76)+'" y="'+y(v)+'" height="'+(175-y(v))+'" fill="'+color+'"/>':'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="'+(i===at?5:3.6)+'" fill="'+color+'" stroke="white" stroke-width="1.4"/>';
  if(i%(hour?3:year?1:6)===0)svg+='<text text-anchor="middle" x="'+x(i)+'" y="198">'+label(i)+'</text>';
  svg+='<rect '+tip(title)+' x="'+(x(i)-width*.5)+'" y="9" width="'+width+'" height="172" fill="transparent"><title>'+title+'</title></rect>';
 });
 el.innerHTML=svg+"</svg>";
}
function map(uf,cities,states){
 const shape=k=>data.shapes[ufs[k][0]];
 const paths=k=>shape(k).type==="Polygon"?[shape(k).coordinates[0]]:shape(k).coordinates.map(poly=>poly[0]);
 const keys=uf?[uf]:Object.keys(ufs),coords=keys.flatMap(paths).flat();
 const xs=coords.map(p=>p[0]),ys=coords.map(p=>p[1]);
 const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
 const aspect=Math.cos((minY+maxY)*Math.PI/360);
 const scale=Math.min(470/((maxX-minX)*aspect),265/(maxY-minY));
 const X=x=>250+(x-(minX+maxX)/2)*scale*aspect,Y=y=>150-(y-(minY+maxY)/2)*scale;
 const stateData=new Map(states),peak=uf?cities[0][1][metric]:states[0][1];
 let svg='<svg viewBox="0 0 500 300" aria-label="'+labels[metric]+(uf?" por município":" por estado")+'">';
 for(const k of keys){
  const d=paths(k).map(points=>"M"+points.map(([x,y])=>X(x).toFixed(1)+","+Y(y).toFixed(1)).join(" ")+"Z").join("");
  const v=stateData.get(k)||0;
  const fill=uf?"#d8e9e4":"hsl(172 55% "+(92-63*Math.sqrt(v/(peak||1)))+"%)";
  const name=ufs[k][1]+" · "+fmt(v);
  svg+='<path d="'+d+'" fill="'+fill+'" stroke="'+(uf?"#8cb7ac":"white")+'" stroke-width="1.2" '+(uf?"":tip(name)+' data-uf="'+k+'" tabindex="0" role="button" aria-label="'+name+'"')+'/>';
 }
 if(uf){
  for(const [i,t] of cities.slice().reverse()){
   const [,name,lat,lon]=data.sites[i];
   if(!t[metric]||lat==null||lon==null)continue;
   const size=2.1+11*Math.sqrt(t[metric]/peak);
   svg+='<circle cx="'+X(lon)+'" cy="'+Y(lat)+'" r="'+size+'" fill="'+(t[metric]===peak?"#dc7024":"#087a70")+'" fill-opacity=".78" stroke="white" stroke-width=".75" '+tip(name+" · "+fmt(t[metric]))+'/>';
  }
  const used=[];
  for(const [i,t] of cities){
   if(used.length===4||!t[metric])break;
   const [,name,lat,lon]=data.sites[i];
   if(lat==null||lon==null)continue;
   const px=X(lon),py=Y(lat),cx=Math.max(84,Math.min(418,px)),cy=py>41?py-17:py+26;
   if(px<0||px>500||py<0||py>300||name.length>21||used.some(([x,y])=>Math.abs(cx-x)<147&&Math.abs(cy-y)<41))continue;
   svg+='<text x="'+cx+'" y="'+cy+'" style="font-size:13px;font-weight:650;paint-order:stroke;stroke:#f1f6f5;stroke-width:4px;fill:#163e43;pointer-events:none" text-anchor="middle">'+esc(name)+'</text>';
   used.push([cx,cy]);
  }
 }
 $("map").innerHTML=svg+"</svg>";
 $("mapTitle").textContent=labels[metric]+(uf?" por município":" por estado");
 $("mapHint").textContent=uf?"O tamanho do círculo indica o total no município.":"Selecione uma UF no mapa para ver os municípios.";
 $("peak").textContent=peak?"Maior total: "+fmt(peak):"Sem registros";
 $("back").hidden=!uf;
 const list=uf?cities.map(([i,t])=>[data.sites[i][1],t[metric]]):states.map(([k,n])=>[ufs[k][1],n]);
 $("top").innerHTML=list.filter(x=>x[1]).slice(0,3).map(([name,n])=>"<div><span>"+esc(name)+"</span><b>"+fmt(n)+"</b></div>").join("");
}
function save(){
 const records=[["Município","UF",...labels],...tableRows];
 const csv=records.map(row=>row.map(v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(";")).join("\r\n");
 const link=document.createElement("a");
 link.href=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}));
 link.download="prf-"+($("state").value||"Brasil")+"-"+($("year").value||"2023-2025")+".csv";
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}
async function init(){
 const raw=Uint8Array.from(atob($("source").textContent.trim()),s=>s.charCodeAt(0));
 data=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).json();
 $("source").remove();
 options("state","Brasil",Object.keys(ufs).sort().map(k=>[k,k+" · "+ufs[k][1]]));
 options("year","Todos os anos",[2025,2024,2023].map(k=>[k,k]));
 options("cause","Todas as causas",data.causes.map((v,k)=>[k,v]));
 for(const id of ["state","year","road","cause"])$(id).onchange=update;
 $("reset").onclick=()=>reset();
 $("back").onclick=()=>{$("state").value="";update()};
 $("metrics").onclick=e=>{
  const btn=e.target.closest("button");if(btn){metric=+btn.dataset.index;update();$("metrics").children[metric].focus({preventScroll:true})}
 };
 const open=e=>{if(e.target.dataset.uf){$("state").value=e.target.dataset.uf;update();$("tip").hidden=true}};
 $("map").onclick=open;
 $("map").onkeydown=e=>{if(e.key==="Enter")open(e)};
 $("save").onclick=save;
 document.querySelector("details").ontoggle=drawTable;
 document.addEventListener("pointermove",e=>{
   const value=e.target.dataset.tip,box=$("tip");
   box.hidden=!value;if(!value)return;
   box.textContent=value;
   box.style.left=Math.max(2,Math.min(innerWidth-box.offsetWidth-6,e.clientX+10))+"px";
   box.style.top=Math.max(4,e.clientY-box.offsetHeight-12)+"px";
 });
 window.addEventListener("scroll",()=>{$("tip").hidden=true});
 reset();$("loading").hidden=true;$("dashboard").hidden=false;
}
init().catch(e=>{$("loading").textContent="Não foi possível abrir o painel. Use uma versão recente do navegador.";console.error(e)});
