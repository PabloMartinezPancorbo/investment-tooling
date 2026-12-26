/* Invest IQ research engine. Annual inputs are decimal rates. */
(function(root){
'use strict';
function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return (s+.5)/4294967296;};}
function normal(r){return Math.sqrt(-2*Math.log(r()))*Math.cos(2*Math.PI*r());}
function quantile(a,p){const s=[...a].sort((x,y)=>x-y),i=(s.length-1)*p,j=Math.floor(i);return s[j]+(s[Math.min(j+1,s.length-1)]-s[j])*(i-j);}
function simulate({initial=100000,monthly=500,years=30,mean=.07,vol=.18,inflation=.02,fee=.002,paths=2000,seed=42,target=500000}={}){
if(![initial,monthly,years,mean,vol,inflation,fee,paths,seed,target].every(Number.isFinite)||initial<0||monthly<0||years<1||years>60||!Number.isInteger(years)||mean<=-1||vol<0||vol>2||inflation<=-1||fee<0||fee>=1||!Number.isInteger(paths)||paths<1||paths>20000)throw Error('Invalid simulation inputs');
const r=rng(seed),columns=Array.from({length:years+1},()=>[]),mu=(Math.log1p(mean)-vol*vol/2)/12,sigma=vol/Math.sqrt(12);
let success=0;for(let i=0;i<paths;i++){let v=initial;columns[0].push(v);for(let y=1;y<=years;y++){for(let m=0;m<12;m++)v=v*Math.exp(mu+sigma*normal(r))*Math.pow(1-fee,1/12)+monthly;columns[y].push(v/Math.pow(1+inflation,y));}if(columns[years][i]>=target)success++;}
return {bands:columns.map(a=>[.05,.25,.5,.75,.95].map(p=>quantile(a,p))),success:success/paths,paths,seed};}
function portfolio(weights,means,cov){const n=weights.length;if(!n||means.length!==n||cov.length!==n||cov.some(a=>a.length!==n)||weights.some(w=>!Number.isFinite(w)||w<0)||means.some(x=>!Number.isFinite(x))||cov.some(a=>a.some(x=>!Number.isFinite(x)))||Math.abs(weights.reduce((a,b)=>a+b,0)-1)>1e-8)throw Error('Invalid portfolio');let mean=0,variance=0;for(let i=0;i<n;i++){mean+=weights[i]*means[i];for(let j=0;j<n;j++)variance+=weights[i]*weights[j]*cov[i][j];}if(variance< -1e-10)throw Error('Invalid covariance');return {mean,vol:Math.sqrt(Math.max(0,variance))};}
function frontier(means,cov,steps=100){if(means.length!==2||!Number.isInteger(steps)||steps<1||steps>10000)throw Error('Two assets required');return Array.from({length:steps+1},(_,i)=>{const w=i/steps;return {weights:[w,1-w],...portfolio([w,1-w],means,cov)};});}
const api={rng,quantile,simulate,portfolio,frontier};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.InvestIQResearch=api;
})(typeof globalThis!=='undefined'?globalThis:this);
