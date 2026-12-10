// ==UserScript==
// @name         MusicBrainz: Aadam Jacobs Collection Importer
// @namespace    ajc-mb-importer
// @version      0.2.1
// @license      MIT
// @description  Review AJC concert metadata and seed the MusicBrainz release editor. No automatic edits.
// @match        https://archive.org/details/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setClipboard
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      musicbrainz.org
// @run-at       document-idle
// @noframes
// ==/UserScript==
// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Clifton Stuckey
(function () {
'use strict';
const VERSION = '0.2.1';
const DEFAULT_COMMENT = 'Aadam Jacobs Collection';
const MB = 'https://musicbrainz.org';
const SERIES = '1d4cc25e-c941-4ef5-82e6-64601c96bce7';
const STATES = Object.fromEntries('AL:Alabama|AK:Alaska|AZ:Arizona|AR:Arkansas|CA:California|CO:Colorado|CT:Connecticut|DE:Delaware|DC:District of Columbia|FL:Florida|GA:Georgia|HI:Hawaii|ID:Idaho|IL:Illinois|IN:Indiana|IA:Iowa|KS:Kansas|KY:Kentucky|LA:Louisiana|ME:Maine|MD:Maryland|MA:Massachusetts|MI:Michigan|MN:Minnesota|MS:Mississippi|MO:Missouri|MT:Montana|NE:Nebraska|NV:Nevada|NH:New Hampshire|NJ:New Jersey|NM:New Mexico|NY:New York|NC:North Carolina|ND:North Dakota|OH:Ohio|OK:Oklahoma|OR:Oregon|PA:Pennsylvania|RI:Rhode Island|SC:South Carolina|SD:South Dakota|TN:Tennessee|TX:Texas|UT:Utah|VT:Vermont|VA:Virginia|WA:Washington|WV:West Virginia|WI:Wisconsin|WY:Wyoming'.split('|').map(x=>x.split(':')));
const str = x => Array.isArray(x) ? x.join(' & ') : String(x ?? '');
const clean = x => str(x).replace(/\s+/g,' ').trim();
const key = x => clean(x).toLowerCase().replace(/^the /,'').replace(/[^a-z0-9]/g,'');
function textOf(html) {
  // Convert archive description formatting to plain text, never insert untrusted HTML into the live page.
  return str(html).replace(/<(?:br\b[^>]*|\/(?:div|p|li|h[1-6])\s*)>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp|ndash|mdash|rsquo|lsquo|ldquo|rdquo);/gi, (all,e)=>{
    if(e[0]==='#'){const n=e[1].toLowerCase()==='x'?parseInt(e.slice(2),16):parseInt(e.slice(1),10);return n>0&&n<=0x10ffff?String.fromCodePoint(n):all;}
    return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—',rsquo:'’',lsquo:'‘',ldquo:'“',rdquo:'”'})[e.toLowerCase()]||all;
  }).replace(/\r/g,'').split('\n').map(s=>s.trim()).filter(Boolean).join('\n');
}
function loc(line) {
  const l=clean(line).replace(/,?\s*(?:USA|U\.S\.A\.|United States(?: of America)?)$/i,'').replace(/\s+\d{5}(?:-\d{4})?$/,'');
  for(const [abbr,name] of Object.entries(STATES)) {
    const m=l.match(new RegExp('^(.+?)[, ]+('+name+'|'+abbr+')$','i'));
    if(m && !/\d/.test(m[1]) && !/\b(?:street|avenue|road|blvd)\b/i.test(m[1])) return {city:m[1].trim().replace(/^St Paul$/i,'St. Paul'),state:abbr,country:'USA'};
  }
  return null;
}
const dateLine = s => /\b(?:jan(?:uary)?|feb(?:ruary|urary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i.test(s)&&/\b\d{4}\b/.test(s)||/^\d{4}-\d{2}-\d{2}$/.test(s);
const addressLine = s => /^\d+\s+\S/.test(s)&&/\b(?:street|st\.?|avenue|ave\.?|road|rd\.?|blvd|boulevard|way|drive)\b/i.test(s);
const showRx = /\b(early show|late show|matin[ée]e|matinee|first show|second show)\b/i;
function venueKey(v){return key(v).replace(/7thstreetentry|7thstentry/g,'7thstentry').replace(/wnurradiostation/g,'wnur');}
function trackTitle(s,tag,seq){let t=clean(s);const prefix=t.match(/^(\d{1,3})(?:\s*[.)-]\s+|\s+)(.+)$/);if(prefix&&(Number(prefix[1])===tag||Number(prefix[1])===seq)&&(prefix[1].length>1||/^\d+[.)-]/.test(t)))t=prefix[2].trim();if(!t||/^(?:\[?unknown\]?|\?+)$/i.test(t))return '[unknown]';if(/^(intro|introduction|banter|tuning|talking|applause|outro)$/i.test(t))return '['+({talking:'banter',introduction:'intro'}[t.toLowerCase()]||t.toLowerCase())+']';return t.replace(/\[(soundcheck|aborted|false start|improvised)\]/gi,'($1)');}
function filenameIndex(s){let m=s.match(/(?:^|[_ -]|t|e)(\d{1,3})\.(?:flac|wav|aiff?|mp3|ogg|m4a|shn)$/i);if(!m)m=s.match(/^(\d{1,3})[ ._-]/);return m?Number(m[1]):null;}
function parse(data) {
  const m=data.metadata||{}, id=clean(m.identifier), warnings=[];
  const flag=(message,required=false,severity=required?'error':'warning')=>warnings.push({message,required,severity});
  const description=textOf(m.description), lines=description.split('\n');
  const boundary=lines.findIndex(l=>/recording generously loaned/i.test(l));
  const header=lines.slice(0,boundary<0?Math.min(8,lines.length):boundary);
  const artist=clean(m.creator), date=clean(m.date).slice(0,10), pub=clean(m.publicdate).slice(0,10);
  const number=id.match(/^ajc(\d+)/i)?.[1]||'', descNum=description.match(/\bRecording\s+(\d+)\s+from the Aadam Jacobs/i)?.[1]||'';
  const isAJC=/^ajc\d+/i.test(id)||/aadamjacobs/i.test(str(m.collection))||/Aadam Jacobs Collection Project/i.test(description);
  const locations=header.map(loc).filter(Boolean), coverage=loc(m.coverage), location=locations[0]||coverage||{city:'',state:'',country:'USA'};
  if(!location.city)flag('Location missing: enter city and state.',true);
  if(coverage && (key(coverage.city)!==key(location.city)||coverage.state!==location.state))flag(`Location conflict: description ${location.city}, ${location.state}; coverage ${coverage.city}, ${coverage.state}.`,true);
  if(locations.some(l=>key(l.city)!==key(location.city)||l.state!==location.state))flag('Conflicting locations in description.',true);
  if(!locations.length&&!coverage)flag('USA is only a proposed default. Verify country.',true,'warning');
  if(!/\b(?:USA|United States|U\.S\.A\.)\b/i.test(header.join(' '))&&location.state) {/* state provides country inference */}
  const title=clean(m.title);let titleVenue=title.match(/\bLive at\s+(.+?)\s+\d{4}-\d{2}-\d{2}/i)?.[1]?.trim().replace(/\s+on$/i,'')||'';
  const candidates=header.slice(1).filter(s=>!loc(s)&&!dateLine(s)&&!addressLine(s)&&!showRx.test(s)&&!/^(?:USA|United States|\*+.*\*+|\d+\s*bit)$/i.test(s));
  let struct=clean(m.venue); if(location.city)struct=struct.replace(new RegExp(',\\s*'+location.city.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s*,?\\s*'+location.state+'$','i'),'');
  if(location.city){const suffix=titleVenue.lastIndexOf(',');if(suffix>=0&&loc(titleVenue.slice(titleVenue.indexOf(',')+1))?.state===location.state)titleVenue=titleVenue.slice(0,titleVenue.indexOf(',')).trim();}
  const venue=struct||candidates[0]||titleVenue;
  if(!venue)flag('Venue missing.',true);
  for(const [source,v] of [['description',candidates[0]],['title',titleVenue]]) if(v&&venue&&venueKey(v)!==venueKey(venue))flag(`Venue differs: ${venue} vs ${source}: ${v}.`,true);
  if(candidates.length>1)flag('Multiple venue/header lines: '+candidates.join(' / '));
  if(!artist||!/^\d{4}-\d{2}-\d{2}$/.test(date))flag('Missing artist or performance date.',true);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(pub))flag('Publication date unavailable; leave blank unless independently confirmed.');
  if(!number)flag('No AJC number found.',false,'info'); if(number&&descNum&&number!==descNum)flag('AJC number conflicts with description: '+descNum,true);
  const show=(header.join(' ')+' '+title+' '+id.replace(/_/g,' ')).match(showRx)?.[1].toLowerCase()||(/\bearly\b/i.test(id.replace(/_/g,' '))?'early show':/\blate\b/i.test(id.replace(/_/g,' '))?'late show':'');
  const audio=(data.files||[]).filter(f=>f.source==='original'&&/\.(flac|wav|aiff?|mp3|ogg|m4a|shn|opus)$/i.test(f.name));
  if(!audio.length)flag('No original audio files found. Import blocked.',true);
  const tracks=audio.map(f=>({file:f.name,tag:Number.parseInt(f.track,10)||null,seq:filenameIndex(f.name),raw:clean(f.title),title:trackTitle(f.title,Number.parseInt(f.track,10),filenameIndex(f.name)),ms:Number.isFinite(Number(f.length))&&Number(f.length)>0?Math.round(Number(f.length)*1000):null,artist:clean(f.artist||f.creator)}));
  const complete=field=>tracks.length>0&&tracks.every(t=>Number.isInteger(t[field])&&t[field]>0)&&new Set(tracks.map(t=>t[field])).size===tracks.length;
  const filenameComplete=complete('seq')&&Math.min(...tracks.map(t=>t.seq))===1&&Math.max(...tracks.map(t=>t.seq))===tracks.length;
  if(filenameComplete){tracks.sort((a,b)=>a.seq-b.seq);if(tracks.some((t,i)=>t.tag!==i+1))flag('Track tags disagree with consecutive filename order. Filename order proposed; verify against setlist.',true);}
  else if(complete('tag')){tracks.sort((a,b)=>a.tag-b.tag);if(tracks.some((t,i)=>t.tag!==i+1))flag('Embedded track numbering has gaps. Verify sequence.',true);}
  else {tracks.sort((a,b)=>a.file.localeCompare(b.file,undefined,{numeric:true}));flag('No reliable track order. Natural filename order proposed; verify.',true,'warning');}
  if(tracks.some(t=>!t.raw||t.ms===null))flag('Missing title or duration in original audio tags.',true);
  if(tracks.some(t=>t.artist&&key(t.artist)!==key(artist)))flag('Embedded track artist differs from release creator. Review track credits.');
  if(/\s[&,]\s|,\s|\btribute\b/i.test(artist)||/various artists/i.test(header.join(' ')))flag('Possible multiple artists or tribute; verify artist credits.',true,'warning');
  if(tracks.some(t=>/\s\[[^\]]+\]$/.test(t.title)))flag('Bracketed track details retained for review (may be cover or performer credits).');
  const fileVenue=audio[0]?.name.match(/\d{4}-\d{2}-\d{2}_([a-z]+)_([^]+?)_t\d+\.flac$/i);
  if(fileVenue&&key(fileVenue[1])===key(location.city)){
    let v=fileVenue[2].replace(/_\([^)]*\)$/,'').replace(/_/g,' ');
    if(v&&key(v).length>4&&!venueKey(venue).includes(venueKey(v))&&!venueKey(v).includes(venueKey(venue)))flag(`Venue in filename (${v}) differs from proposed venue (${venue}).`,true);
  }
  const interview=/\b(?:interview|radio interview)\b/i.test(title)||tracks.every(t=>/interview/i.test(t.title));if(interview)flag('Interview/broadcast: review release title and secondary type.',true,'warning');
  const total=tracks.reduce((a,t)=>a+(t.ms||0),0), stated=description.match(/total running time\s*[:\[]?\s*(\d+):(\d{2})(?::(\d{2}))?/i);
  if(stated){const seconds=stated[3]?+stated[1]*3600+ +stated[2]*60+ +stated[3]:+stated[1]*60+ +stated[2];if(Math.abs(seconds-total/1000)>5)flag('Reported total time differs from actual file durations. Verify completeness.',false,'error');}
  return {id,isAJC,number,descNum,artist,date,pub,venue,...location,show,tracks,total,warnings,description,header,title,interview,url:'https://archive.org/details/'+encodeURIComponent(id)};
}
// Correction identity deliberately differs from the parser's loose comparison key.
const LOCATION_FIELDS = ['venue','city','state','country'];
const DICTIONARY_KEY = 'ajc-location-corrections-v1';
const locationValues = r => Object.fromEntries(LOCATION_FIELDS.map(k=>[k,str(r[k]).trim()]));
const locationEqual = (a,b) => LOCATION_FIELDS.every(k=>a[k]===b[k]);
const normalized = v => clean(v).toLowerCase();
function correctionKey(r){
  const v=locationValues(r), country=normalized(v.country);
  const us=/^(?:usa|u\.s\.a\.|us|u\.s\.|united states(?: of america)?)$/.test(country);
  let state=normalized(v.state);
  if(us)state=Object.entries(STATES).find(([a,n])=>normalized(a)===state||normalized(n)===state)?.[0].toLowerCase()||state;
  // Do not learn from unidentified venues/cities/countries, or incomplete US locations.
  const known=x=>Boolean(x)&&! /^(?:unknown|\[unknown\]|n\/?a|\?+|not known)$/i.test(x);
  if(!known(v.venue)||!known(v.city)||!known(v.country)||(us&&!known(v.state))||(v.state&&!known(v.state)))return null;
  return JSON.stringify([normalized(v.venue),normalized(v.city),state,us?'usa':country]);
}
function validateCorrection(e){
  if(!e||typeof e!=='object'||!e.original||!e.corrected)throw Error('Invalid correction entry');
  for(const obj of [e.original,e.corrected])for(const k of LOCATION_FIELDS)if(typeof obj[k]!=='string'||obj[k].length>500||/[\x00-\x1f]/.test(obj[k]))throw Error('Invalid location field: '+k);
  const original=locationValues(e.original),corrected=locationValues(e.corrected);
  if(!correctionKey(original)||!correctionKey(corrected)||locationEqual(original,corrected))throw Error('Incomplete or unchanged correction');
  return {original,corrected,sourceItem:typeof e.sourceItem==='string'?e.sourceItem.slice(0,500):'',createdAt:typeof e.createdAt==='string'?e.createdAt.slice(0,50):''};
}
function validateDictionary(d){
  if(!d||d.schemaVersion!==1||!Array.isArray(d.entries)||d.entries.length>10000)throw Error('Expected a schemaVersion 1 correction dictionary (maximum 10,000 entries)');
  const result=new Map();
  for(const raw of d.entries){const e=validateCorrection(raw),k=correctionKey(e.original);if(result.has(k)&&!locationEqual(result.get(k).corrected,e.corrected))throw Error('Conflicting entries inside dictionary: '+e.original.venue);if(!result.has(k))result.set(k,e);}
  return result;
}
function dictionaryData(map){return {schemaVersion:1,entries:[...map.values()]};}
function mergeDictionaries(local,incoming){let added=0,identical=0;const conflicts=[];const merged=new Map(local);for(const [k,e] of incoming){const old=merged.get(k);if(!old){merged.set(k,e);added++;}else if(locationEqual(old.corrected,e.corrected))identical++;else conflicts.push(e);}return {merged,added,identical,conflicts};}
function releaseTitle(r){return [r.date+(r.show?', '+r.show:''),[r.venue,r.city,r.state,r.country].filter(Boolean).join(', ')].filter(Boolean).join(': ');}
function annotation(r){return `Performance: ${releaseTitle(r)}\n${r.number?'AJC recording '+r.number+'\n':''}${r.pub?'Archive publication date: '+r.pub+'\n':''}\nSource: ${r.url}\n\nInternet Archive description (source transcription):\n${r.description}`;}
function seed(r){const pairs=[];const put=(k,v)=>{if(v!==undefined&&v!==null&&v!=='')pairs.push([k,String(v)]);};
  put('name',r.releaseName||releaseTitle(r));put('comment',r.disambiguation??DEFAULT_COMMENT);put('type',r.primary||'Album');put('type',r.secondary||'Live');put('status',r.status||'bootleg');put('language','eng');put('script','Latn');put('packaging','None');put('barcode','none');put('events.0.country','XW');
  if(/^\d{4}-\d{2}-\d{2}$/.test(r.pub)){const [y,m,d]=r.pub.split('-');put('events.0.date.year',+y);put('events.0.date.month',+m);put('events.0.date.day',+d);}
  put('labels.0.mbid','157afde4-4bf5-4039-8ad2-5a15acc85176');put('labels.0.catalog_number','[none]');
  function credits(prefix,value){const artists=value.split('|').map(clean).filter(Boolean);artists.forEach((a,i)=>{let p=prefix+'.names.'+i;put(p+'.name',a);put(p+'.artist.name',a);if(i<artists.length-1)put(p+'.join_phrase',' & ');});}
  credits('artist_credit',r.artist);put('mediums.0.format','Digital Media');
  r.tracks.forEach((t,i)=>{const p='mediums.0.track.'+i;put(p+'.name',t.title);put(p+'.number',i+1);put(p+'.length',t.ms);if(t.credit)credits(p+'.artist_credit',t.credit);});
  put('urls.0.url',r.url);put('urls.0.link_type',75);put('urls.1.url',r.url);put('urls.1.link_type',85);
  put('annotation',r.annotation??annotation(r));put('edit_note',`Source: ${r.url}\nImported from Internet Archive metadata with AJC MusicBrainz Importer ${VERSION}. Original audio-file tags provide track titles and durations; release date from Archive publicdate when available.${r.number?'\nAJC series recording number: '+r.number:''}`);return pairs;
}
if(typeof module!=='undefined'&&module.exports){module.exports={parse,seed,releaseTitle,annotation,locationValues,locationEqual,correctionKey,validateCorrection,validateDictionary,dictionaryData,mergeDictionaries};return;}
const item=location.pathname.match(/^\/details\/([^/]+)/)?.[1]; if(!item)return;
const make=(tag,text,attrs={})=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
const link=(text,url)=>make('a',text,{href:url,target:'_blank',rel:'noopener noreferrer'});
function request(url){return new Promise((resolve,reject)=>GM_xmlhttpRequest({method:'GET',url,anonymous:true,timeout:20000,headers:{Accept:'application/json'},onload:r=>{try{if(r.status===404)return resolve(null);if(r.status!==200){const e=Error('HTTP '+r.status);e.retryable=[502,503,504].includes(r.status);const hint=(r.responseHeaders||'').match(/^retry-after:\s*(.+)$/im)?.[1];if(hint){const seconds=Number(hint);e.retryDelay=Number.isFinite(seconds)?seconds*1000:Date.parse(hint)-Date.now();}throw e;}resolve(JSON.parse(r.responseText));}catch(e){reject(e);}},onerror:()=>reject(Object.assign(Error('Network error'),{retryable:true})),ontimeout:()=>reject(Object.assign(Error('Timeout'),{retryable:true}))}));}
async function lookupRequest(url,onRetry){try{return await request(url);}catch(e){if(!e.retryable||e.retryDelay>10000)throw e;onRetry();await new Promise(resolve=>setTimeout(resolve,Math.max(2500,e.retryDelay||0)));return request(url);}}
function openSeed(r,root){const form=make('form',undefined,{method:'POST',action:MB+'/release/add',target:'_blank',rel:'noopener',enctype:'multipart/form-data'});form.style.display='none';for(const [name,value] of seed(r)){const inp=make('input',undefined,{type:'hidden',name});inp.value=value;form.append(inp);}root.append(form);form.submit();setTimeout(()=>form.remove(),1000);}
// Archive audio layout: insert between the title/creator row and the metadata body.
function mount(host,r){
  const scope=document.querySelector('main')||document.querySelector('#maincontent')||document.body;
  const metadataBody=scope.querySelector(':scope > .container.container-ia.relative-row-wrap');
  if(metadataBody){metadataBody.before(host);return;}
  const titleColumn=scope.querySelector('.relative-row.row > .thats-left.item-details-metadata');
  const titleContainer=titleColumn?.closest('.container.container-ia');
  if(titleContainer&&titleContainer!==scope&&!titleContainer.matches('.relative-row-wrap')){titleContainer.after(host);return;}
  const headings=[...scope.querySelectorAll('h1, .item-title, [itemprop="name"]')];
  const titleKey=key(r.title);
  const heading=(titleKey&&headings.find(e=>key(e.textContent).includes(titleKey)))||scope.querySelector('h1.item-title, .item-title, h1[itemprop="name"]');
  const header=heading?.closest('.metadata-header, .item-title-header, .item-header')||scope.querySelector('.metadata-header');
  if(header&&header!==scope&&header.parentElement){header.after(host);return;}
  if(heading&&heading.parentElement){
    const title=heading.closest('h1')||heading;
    let after=title;
    while(after.nextElementSibling?.matches('.byline, .creator, .item-creator, [itemprop="creator"], [itemprop="author"]'))after=after.nextElementSibling;
    after.after(host);return;
  }
  scope.prepend(host);
}
async function start(){
  let data;try{const res=await fetch('/metadata/'+item);if(!res.ok)throw Error(res.status);data=await res.json();}catch(e){console.warn('[AJC importer] metadata failed',e);return;}
  const r=parse(data);if(!r.isAJC||!r.id)return;
  if(document.getElementById('ajc-mb-importer'))return;
  const host=make('div');host.id='ajc-mb-importer';mount(host,r);
  const original=locationValues(r), originalKey=correctionKey(original);
  const readDictionary=()=>validateDictionary(GM_getValue(DICTIONARY_KEY,{schemaVersion:1,entries:[]}));
  function writeDictionary(map){const d=dictionaryData(map);validateDictionary(d);GM_setValue(DICTIONARY_KEY,d);}
  let dictionary=new Map(), storageError='';
  try{dictionary=readDictionary();}catch(e){storageError=e.message;}
  let applied=originalKey?dictionary.get(originalKey):null, baseline=applied?applied.corrected:original;
  const root=host.attachShadow({mode:'open'});
  const style=make('style',`
    :host{display:block;max-width:1050px;margin:14px auto;color:#272332;font:14px/1.5 system-ui,sans-serif;text-align:left}
    *{box-sizing:border-box} .shell{background:#fff1e5;border:1px solid #e7c8ad;border-radius:8px;padding:12px 15px}
    .bar,.actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap} .bar{justify-content:flex-start} .bar-status{font-size:12px;overflow-wrap:anywhere} .ajc-number{border-left:1px solid #e7c8ad;padding-left:10px;white-space:nowrap}
    button{font:inherit;font-weight:600;border:1px solid #9e91ad;border-radius:5px;padding:7px 12px;background:white;color:#41334f;cursor:pointer}
    button.primary{background:#624581;color:white;border-color:#624581} button.primary:hover:not(:disabled){background:#4d326b} button.secondary:hover:not(:disabled){background:#eee7f5}
    button:disabled{opacity:.5;cursor:not-allowed} :focus-visible{outline:2px solid #7856a3;outline-offset:2px} a{color:#543875;text-decoration:underline}
    .panel{padding-top:14px;margin-top:12px;border-top:1px solid #e7c8ad} .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,185px),1fr));gap:10px 12px}
    .field{min-width:0} .field-label{display:flex;align-items:center;gap:5px;margin-bottom:4px} label{font-size:12px;font-weight:600}
    .help{position:relative;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;flex:0 0 16px;border:1px solid #9384a5;border-radius:50%;color:#5e447c;font-size:11px;font-weight:700;cursor:help;background:transparent}
    .tip{display:none;position:absolute;z-index:20;top:calc(100% + 5px);left:50%;transform:translateX(-50%);width:220px;max-width:65vw;background:#30263d;color:white;font-size:12px;font-weight:400;line-height:1.4;padding:8px 10px;border-radius:5px;box-shadow:0 3px 12px #0003;overflow-wrap:anywhere}
    .help:hover .tip,.help:focus .tip{display:block}
    input:not([type=checkbox]),select,textarea{width:100%;border:1px solid #cbbcaf;background:white;color:#222;padding:8px;border-radius:4px;font:inherit} textarea{min-height:100px;resize:vertical}
    .section{margin:14px 0} .section-title{font-size:14px;font-weight:700;margin:0 0 8px;color:#463455}
    .preview,.lookup,.warnings{padding:11px 12px;background:#fff;border:1px solid #e6cfbc;border-radius:5px;margin:10px 0;overflow-wrap:anywhere}
    .preview strong{font-size:16px} .lookup .actions{margin-bottom:8px} .lookup-result{padding-top:8px;border-top:1px solid #eee0d4}
    .warn{color:#855000} .warning-info{color:#595959} .warning-label{font-weight:600} .bad{color:#9b2020} .ok{color:#21632d} .warnings{background:#fffaf0;border-color:#e2cfa6} .warnings ul{margin:5px 0 0;padding-left:20px}
    .small{font-size:12px;color:#5d5665} details{margin:10px 0;padding:9px 11px;background:#fffaf6;border:1px solid #e6cfbc;border-radius:5px} summary{cursor:pointer;font-weight:600;color:#463455}
    .track{display:grid;grid-template-columns:32px minmax(0,1fr) 60px;gap:8px;align-items:center;margin:8px 0;padding-bottom:8px;border-bottom:1px solid #eadbd0} .track small{grid-column:2/4;color:#666;overflow-wrap:anywhere} .scroll{max-height:420px;overflow:auto}
    .full{grid-column:1/-1} .footer{border-top:1px solid #e7c8ad;padding-top:12px;margin-top:12px} .footer p{margin:6px 0 0} .ack{display:flex;align-items:center;gap:7px;margin:10px 0} .ack input{margin:0} [hidden]{display:none!important}
    .settings-button{margin-left:auto;padding:5px 9px;font-size:19px;line-height:1.2;color:#624581} .settings-panel{margin-top:12px;border-top:1px solid #e7c8ad;padding-top:12px} .correction-notice{background:white;border:1px solid #e6cfbc;padding:9px 11px;border-radius:5px;margin-top:10px;overflow-wrap:anywhere} .remember-row{display:flex;gap:7px;align-items:center;margin-top:9px;font-size:13px;font-weight:700} .correction-entry{border-bottom:1px solid #eadbd0;padding:9px 0;overflow-wrap:anywhere} .correction-entry:last-child{border-bottom:0} .correction-entry p{margin:3px 0} .dictionary-list{max-height:420px;overflow:auto} .dictionary-list button,.correction-notice button{font-size:12px;padding:4px 8px} .dictionary-edit{padding:8px;background:white;border:1px solid #e6cfbc;border-radius:5px;margin:8px 0} .dictionary-edit label{display:block} .dictionary-edit .actions{margin-top:8px}
    @media(max-width:600px){.tip{left:0;transform:none}.bar{justify-content:flex-start}.shell{padding:10px}}
  `);root.append(style);
  const shell=make('div',undefined,{class:'shell'}), bar=make('div',undefined,{class:'bar'}), toggle=make('button','Import to MusicBrainz ▾',{class:'primary',type:'button','aria-expanded':'false','aria-controls':'review-panel'}), status=make('span','MB not checked',{class:'bar-status small',role:'status'}), number=make('span','AJC '+(r.number||'(unnumbered)'),{class:'small ajc-number'}), panel=make('div',undefined,{class:'panel',id:'review-panel',hidden:''});bar.append(toggle);shell.append(bar,panel);root.append(shell);
  let checked='pending', matches=[];let lookupRunning=false;
  const lookupBox=make('section',undefined,{class:'lookup','aria-label':'Duplicate check'}), lookupActions=make('div',undefined,{class:'actions'}), check=make('button','Check MusicBrainz',{class:'secondary',type:'button'}), search=link('Search MB by artist / date',MB+'/search'), lookupInfo=make('div','Not checked yet.',{class:'lookup-result small',role:'status'});
  const settingsButton=make('button','⚙',{class:'settings-button secondary',type:'button','aria-label':'Importer settings','aria-expanded':'false','aria-controls':'ajc-settings'});
  const settings=make('section',undefined,{class:'settings-panel',id:'ajc-settings',hidden:''});shell.append(settings);
  bar.append(check,status,number,settingsButton);lookupActions.append(search);lookupBox.append(make('h3','Check for existing releases',{class:'section-title'}),lookupActions,lookupInfo);panel.append(lookupBox);
  const warnings=make('ul');
  const warningStyles={error:{className:'bad',label:'Conflict / critical'},warning:{className:'warn',label:'Review'},info:{className:'warning-info',label:'Info'}};
  r.warnings.forEach(w=>{const style=warningStyles[w.severity];const li=make('li',undefined,{class:style.className,'data-severity':w.severity});li.append(make('span',style.label+': ',{class:'warning-label'}),document.createTextNode(w.message));warnings.append(li);});
  if(r.warnings.length){const warningBox=make('section',undefined,{class:'warnings'});warningBox.append(make('strong',`Review notes (${r.warnings.length})`),warnings);panel.append(warningBox);}
  const fields={};
  function section(label){const wrap=make('section',undefined,{class:'section'}), grid=make('div',undefined,{class:'grid'});wrap.append(make('h3',label,{class:'section-title'}),grid);panel.append(wrap);return grid;}
  const performanceGrid=section('Performance details');
  function field(grid,name,label,value,options,full=false,help=''){
    const wrap=make('div',undefined,{class:full?'field full':'field'}), heading=make('div',undefined,{class:'field-label'}), id='ajc-field-'+name, l=make('label',label,{for:id});heading.append(l);
    if(help){const tipId=id+'-help', icon=make('span','i',{class:'help',tabindex:'0','aria-label':help}),tip=make('span',help,{class:'tip',id:tipId,role:'tooltip'});icon.append(tip);heading.append(icon);}
    let e;if(options){e=make('select');options.forEach(([v,t])=>e.append(make('option',t,{value:v})));}else e=make('input',undefined,{type:'text'});e.id=id;if(help)e.setAttribute('aria-describedby',id+'-help');e.value=value;wrap.append(heading,e);grid.append(wrap);fields[name]=e;return e;
  }
  field(performanceGrid,'artist','Artist',r.artist,null,true,'Use | between distinct artists, e.g. Artist A | Artist B. A band name containing & does not need to be split.');
  field(performanceGrid,'venue','Venue',baseline.venue,null,false,'Use the venue name as it was known at the time of the performance.');
  field(performanceGrid,'city','City',baseline.city);field(performanceGrid,'state','State / province',baseline.state);field(performanceGrid,'country','Performance country',baseline.country,null,false,'Where the concert happened, not the distribution territory.');
  field(performanceGrid,'date','Performance date',r.date,null,false,'Date the concert took place, in YYYY-MM-DD format.');
  field(performanceGrid,'show','Show designation',r.show,null,false,'Use only when needed to identify a particular performance, e.g. early show, late show, or matinee. Leave blank for an ordinary show.').placeholder='e.g. early show';
  const correctionNotice=make('div',undefined,{class:'correction-notice',hidden:''});
  const correctionText=make('div'), originalText=make('div',undefined,{class:'small'}), correctionActions=make('div',undefined,{class:'actions'});
  const useOriginal=make('button','Use original for this release',{type:'button'}), forget=make('button','Forget correction',{type:'button'});
  correctionActions.append(useOriginal,forget);correctionNotice.append(correctionText,originalText,correctionActions);
  const remember=make('input',undefined,{type:'checkbox','aria-label':'Remember this venue and location correction'}), rememberText=make('span','Remember this venue and location correction'), rememberLabel=make('label',undefined,{class:'remember-row',hidden:''});rememberLabel.append(remember,rememberText);
  const correctionFeedback=make('div','',{class:'small',role:'status'});
  performanceGrid.parentElement.append(correctionNotice,rememberLabel,correctionFeedback);
  const formatLocation=v=>LOCATION_FIELDS.map(k=>v[k]).filter(Boolean).join(', ');
  const formLocation=()=>locationValues(Object.fromEntries(LOCATION_FIELDS.map(k=>[k,fields[k].value])));
  function fillLocation(v){for(const k of LOCATION_FIELDS)fields[k].value=v[k];remember.checked=false;update();}
  function updateCorrection(){
    const v=formLocation(),changed=!locationEqual(v,baseline),canSave=Boolean(originalKey&&correctionKey(v)&&!locationEqual(v,original)&&!storageError);
    correctionNotice.hidden=!applied;correctionText.textContent='Remembered venue correction applied';correctionText.className='ok';originalText.textContent='Original: '+formatLocation(original);
    rememberLabel.hidden=!(changed&&canSave);if(rememberLabel.hidden)remember.checked=false;
    rememberText.textContent=(dictionary.has(originalKey)?'Update saved venue and location correction':'Remember this venue and location correction');remember.setAttribute('aria-label',rememberText.textContent);
    correctionFeedback.textContent=storageError?'Correction storage unavailable: '+storageError:changed&&!canSave&&!locationEqual(v,original)?'This incomplete or unidentified location can only be corrected for this release.':'';
  }
  useOriginal.onclick=()=>{applied=null;baseline=original;fillLocation(original);};
  forget.onclick=()=>{try{const latest=readDictionary();const e=latest.get(originalKey);if(e&&confirm('Forget the saved correction for '+formatLocation(original)+'?')){latest.delete(originalKey);writeDictionary(latest);dictionary=latest;applied=null;baseline=original;fillLocation(original);renderDictionary();}}catch(e){correctionFeedback.textContent='Could not forget correction: '+e.message;}};
  const dictionaryTitle=make('h3','Venue & location corrections',{class:'section-title'}), dictionaryCount=make('div','',{class:'small'}), filter=make('input',undefined,{type:'search',placeholder:'Search saved corrections…','aria-label':'Search saved corrections'}), dictionaryList=make('div',undefined,{class:'dictionary-list'}), dictionaryMessage=make('div','',{class:'small',role:'status'}), dictActions=make('div',undefined,{class:'actions'});
  const exportButton=make('button','Export JSON',{type:'button'}), importButton=make('button','Import JSON',{type:'button'}), clearButton=make('button','Clear all',{type:'button'}), fileInput=make('input',undefined,{type:'file',accept:'.json,application/json',hidden:''});dictActions.append(exportButton,importButton,clearButton,fileInput);
  settings.append(dictionaryTitle,dictionaryCount,filter,dictionaryList,dictActions,dictionaryMessage,make('p','Saved corrections apply only to matching original metadata. Shared dictionaries are imported manually; existing local entries win conflicts. MusicBrainz lookup uses the official server.',{class:'small'}));
  function refreshDictionary(){dictionary=readDictionary();storageError='';renderDictionary();updateCorrection();}
  function renderDictionary(){
    dictionaryCount.textContent=dictionary.size+' saved correction'+(dictionary.size===1?'':'s');dictionaryList.replaceChildren();
    const q=normalized(filter.value);let displayed=0;
    for(const [k,e] of [...dictionary].sort((a,b)=>formatLocation(a[1].original).localeCompare(formatLocation(b[1].original)))){
      if(q&&!normalized(formatLocation(e.original)+' '+formatLocation(e.corrected)).includes(q))continue;displayed++;
      const row=make('div',undefined,{class:'correction-entry'}), buttons=make('div',undefined,{class:'actions'}), edit=make('button','Edit',{type:'button'}), del=make('button','Delete',{type:'button'});
      row.append(make('p','Original: '+formatLocation(e.original),{class:'small'}),make('strong',formatLocation(e.corrected)),buttons);buttons.append(edit,del);dictionaryList.append(row);
      del.onclick=()=>{try{const latest=readDictionary();if(!confirm('Delete correction for '+formatLocation(e.original)+'?'))return;if(!latest.has(k)||!locationEqual(latest.get(k).corrected,e.corrected))throw Error('Entry changed elsewhere; reopen settings');latest.delete(k);writeDictionary(latest);refreshDictionary();dictionaryMessage.textContent='Correction deleted. Reopen the importer page to apply manager changes to the current form.';}catch(err){dictionaryMessage.textContent=err.message;}};
      edit.onclick=()=>{edit.disabled=true;const editor=make('div',undefined,{class:'dictionary-edit'}), grid=make('div',undefined,{class:'grid'}), inputs={};for(const field of LOCATION_FIELDS){const label=make('label',field==='state'?'State / province':field[0].toUpperCase()+field.slice(1));const input=make('input',undefined,{type:'text'});input.value=e.corrected[field];label.append(input);grid.append(label);inputs[field]=input;}const a=make('div',undefined,{class:'actions'}), save=make('button','Save correction',{type:'button'}), cancel=make('button','Cancel',{type:'button'});a.append(save,cancel);editor.append(grid,a);row.append(editor);cancel.onclick=()=>{editor.remove();edit.disabled=false;};save.onclick=()=>{try{const latest=readDictionary();if(!latest.has(k)||!locationEqual(latest.get(k).corrected,e.corrected))throw Error('Entry changed elsewhere; reopen settings');const corrected=locationValues(Object.fromEntries(LOCATION_FIELDS.map(f=>[f,inputs[f].value])));latest.set(k,validateCorrection({...e,corrected}));writeDictionary(latest);refreshDictionary();dictionaryMessage.textContent='Correction updated. Refresh the page to apply manager changes to the current form.';}catch(err){dictionaryMessage.textContent=err.message;}};};
    }
    if(!displayed)dictionaryList.append(make('p',dictionary.size?'No matching corrections.':'No saved corrections yet.',{class:'small'}));
    clearButton.disabled=!dictionary.size||Boolean(storageError);exportButton.disabled=Boolean(storageError);importButton.disabled=Boolean(storageError);
  }
  settingsButton.onclick=()=>{settings.hidden=!settings.hidden;settingsButton.setAttribute('aria-expanded',String(!settings.hidden));if(!settings.hidden){try{refreshDictionary();}catch(e){storageError=e.message;dictionaryMessage.textContent='Could not read dictionary: '+storageError;renderDictionary();updateCorrection();}}};
  filter.addEventListener('input',renderDictionary);
  exportButton.onclick=()=>{try{const d=dictionaryData(readDictionary()),url=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)+'\n'],{type:'application/json'})),a=make('a',undefined,{href:url,download:'ajc-location-corrections.json'});root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);dictionaryMessage.textContent='Export prepared ('+d.entries.length+' corrections).';}catch(e){dictionaryMessage.textContent='Export failed: '+e.message;}};
  importButton.onclick=()=>fileInput.click();
  fileInput.onchange=async()=>{const f=fileInput.files?.[0];fileInput.value='';if(!f)return;try{if(f.size>10000000)throw Error('Dictionary file exceeds 10 MB');const incoming=validateDictionary(JSON.parse(await f.text())),result=mergeDictionaries(readDictionary(),incoming);writeDictionary(result.merged);refreshDictionary();dictionaryMessage.textContent=`Imported ${result.added}; ${result.identical} identical; ${result.conflicts.length} conflicts kept local.`+(result.conflicts.length?' Conflicts: '+result.conflicts.map(e=>formatLocation(e.original)).join('; '):'')+' Refresh the page to apply imported corrections to the current form.';}catch(e){dictionaryMessage.textContent='Import rejected: '+e.message;}};
  clearButton.onclick=()=>{try{const latest=readDictionary();if(confirm('Delete all '+latest.size+' saved corrections? Export a backup first.')){writeDictionary(new Map());refreshDictionary();dictionaryMessage.textContent='Dictionary cleared. Refresh the page to reset the current form.';}}catch(e){dictionaryMessage.textContent='Clear failed: '+e.message;}};
  const releaseGrid=section('MusicBrainz release details');
  field(releaseGrid,'pub','Archive publication date',r.pub,null,false,'When the recording became publicly available on Internet Archive. Used as the release date, not the performance date.');
  field(releaseGrid,'status','Release status','bootleg',[['bootleg','Bootleg (verify authorization)'],['official','Official']],false,'Bootleg is the proposed default. Change to Official only if supported by the release authorization.');
  field(releaseGrid,'primary','Primary type','Album',[['Album','Album'],['EP','EP'],['Single','Single'],['Other','Other']],false,'MusicBrainz release-group primary type.');
  field(releaseGrid,'secondary','Secondary type',r.interview?'Interview':'Live',[['Live','Live'],['Interview','Interview'],['Spokenword','Spokenword']],false,'Live for a concert, Interview for an interview recording.');
  field(releaseGrid,'disambiguation','Release disambiguation',DEFAULT_COMMENT,null,true,'Distinguishes the AJC edition from other releases of the same concert. Applies to the release, not its release group. Clear to omit.');
  const custom=field(releaseGrid,'releaseName','Optional title override','',null,true,'Only use if the generated concert title below needs to be replaced.');custom.placeholder='Leave blank to use generated title';
  const preview=make('div',undefined,{class:'preview'}), titlePreview=make('strong'), info=make('div',undefined,{class:'small'}), commentPreview=make('div',undefined,{class:'small'});preview.append(make('div','Release title preview',{class:'section-title'}),titlePreview,commentPreview,info);panel.append(preview);
  const trackDetails=make('details'), trackSummary=make('summary',`${r.tracks.length} tracks · ${duration(r.total)}`), trackBox=make('div',undefined,{class:'scroll'});trackDetails.append(trackSummary,trackBox);panel.append(trackDetails);
  const trackInputs=r.tracks.map((t,i)=>{const row=make('div',undefined,{class:'track'}), inp=make('input',undefined,{type:'text','aria-label':'Track '+(i+1)+' title'});inp.value=t.title;row.append(make('span',String(i+1)),inp,make('span',t.ms===null?'?':duration(t.ms)));if(t.raw!==t.title||t.artist&&key(t.artist)!==key(r.artist))row.append(make('small',`Source: ${t.raw}${t.artist?' · '+t.artist:''}`));const credit=make('input',undefined,{type:'text',placeholder:'Optional track artist override (| separates artists)','aria-label':'Track '+(i+1)+' artist'});credit.style.gridColumn='2/4';row.append(credit);trackBox.append(row);return {inp,credit};});
  const sourceDetails=make('details');sourceDetails.append(make('summary','Original archive description'),make('pre',r.description,{style:'white-space:pre-wrap;overflow-wrap:anywhere;max-height:280px;overflow:auto;font:inherit'}));panel.append(sourceDetails);
  const noteDetails=make('details'), note=make('textarea');noteDetails.append(make('summary','Annotation (editable)'),note);panel.append(noteDetails);
  const seriesRow=make('div',undefined,{class:'actions'}), copy=make('button','Copy AJC number'), series=link('AJC series',MB+'/series/'+SERIES);copy.disabled=!r.number;copy.onclick=()=>{GM_setClipboard(r.number);copy.textContent='Copied '+r.number;};seriesRow.append(series,make('span',r.number||'No number'),copy);panel.append(seriesRow,make('p','After submission, add the numbered series relationship in the MusicBrainz relationship editor (manual in this build).',{class:'small'}));
  const acknowledge=make('input',undefined,{type:'checkbox'}), ackLabel=make('label',undefined,{class:'ack'});ackLabel.append(acknowledge,document.createTextNode(' I reviewed the warnings and checked for existing releases.'));panel.append(ackLabel);
  const footer=make('div',undefined,{class:'footer'}), actions=make('div',undefined,{class:'actions'}), submit=make('button','Open in MB editor ↗',{class:'primary',type:'button'}), readyInfo=make('span','',{class:'small',role:'status'});actions.append(submit,readyInfo);footer.append(actions,make('p','v'+VERSION+' · Opens a draft only; never submits database edits. Review all metadata and artist matches in MusicBrainz.',{class:'small'}));panel.append(footer);
  function current(){const values=Object.fromEntries(Object.entries(fields).map(([k,e])=>[k,e.value.trim()]));return {...r,...values,tracks:r.tracks.map((t,i)=>({...t,title:trackInputs[i].inp.value.trim(),credit:trackInputs[i].credit.value.trim()}))};}
  let lastAnnotation='';function update(){const v=current();titlePreview.textContent=v.releaseName||releaseTitle(v);commentPreview.textContent=v.disambiguation?'Disambiguation: '+v.disambiguation:'No release disambiguation';info.textContent=`${v.artist} · ${r.tracks.length} tracks · ${duration(r.total)} · ${v.primary} + ${v.secondary} · ${v.status} · ${v.pub||'date unknown'} · Worldwide`;const next=annotation(v);if(note.value===lastAnnotation)note.value=next;lastAnnotation=next;search.href=MB+'/search?'+new URLSearchParams({query:`artist:"${v.artist.split('|')[0].replace(/["\\]/g,'')}" AND release:"${v.date.replace(/["\\]/g,'')}"`,type:'release',method:'advanced'});const valid=v.artist&&v.venue&&v.city&&v.country&&/^\d{4}-\d{2}-\d{2}$/.test(v.date)&&r.tracks.length&&v.tracks.every(t=>t.title);const reason=matches.length?'Existing release found; use its link above.':checked==='pending'||checked==='running'?'Waiting for MusicBrainz duplicate check.':!valid?'Complete the required performance details and track titles.':(r.warnings.some(w=>w.required)||checked==='failed')&&!acknowledge.checked?'Acknowledge the review notes before continuing.':'';submit.disabled=Boolean(reason);readyInfo.textContent=reason||'Ready to open a draft.';updateCorrection();}
  async function lookup(){if(lookupRunning)return;lookupRunning=true;checked='running';status.className='bar-status small';status.textContent='Checking MusicBrainz…';lookupInfo.className='lookup-result small';check.disabled=true;lookupInfo.textContent='Checking exact Archive URL…';update();try{const d=await lookupRequest(MB+'/ws/2/url?'+new URLSearchParams({resource:r.url,inc:'release-rels',fmt:'json'}),()=>{status.textContent='Retrying MusicBrainz…';lookupInfo.textContent='Temporary lookup failure; retrying once…';});if(d&&!Array.isArray(d.relations))throw Error('Unexpected API response');matches=[...new Map((d?.relations||[]).filter(x=>x.release?.id).map(x=>[x.release.id,x.release])).values()];checked='done';lookupInfo.replaceChildren();if(matches.length){status.className='bar-status bad';status.replaceChildren(document.createTextNode('Already linked: '),link(matches[0].title||'View release',MB+'/release/'+matches[0].id));if(matches.length>1)status.append(document.createTextNode(' (+'+(matches.length-1)+' more; open panel)'));lookupInfo.className='lookup-result bad';lookupInfo.append(make('strong','Existing MusicBrainz releases: '));for(const m of matches){lookupInfo.append(link(m.title||m.id,MB+'/release/'+m.id),document.createTextNode(' '),link('Edit relationships',MB+'/release/'+m.id+'/edit-relationships'),make('br'));}}else{status.className='bar-status ok';status.textContent='No exact URL match';lookupInfo.className='lookup-result ok';lookupInfo.textContent='No exact URL match found. Use Search MB to look for unlinked releases before submitting.';}}catch(e){checked='failed';status.className='bar-status bad';status.textContent='MB lookup failed: '+e.message+(matches.length?' (previous match retained)':'');lookupInfo.className='lookup-result bad';lookupInfo.textContent='Lookup failed: '+e.message+'. Search manually and acknowledge before opening the editor.';}finally{lookupRunning=false;check.disabled=false;update();}}
  toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden));toggle.textContent='Import to MusicBrainz '+(panel.hidden?'▾':'▴');if(!panel.hidden&&checked==='pending')lookup();};check.onclick=lookup;panel.addEventListener('input',update);submit.onclick=()=>{const v=current();if(submit.disabled)return;v.annotation=note.value;
    if(remember.checked&&!rememberLabel.hidden){try{const latest=readDictionary(),previous=latest.get(originalKey),known=dictionary.get(originalKey),corrected=formLocation();if(previous&&(!known||!locationEqual(previous.corrected,known.corrected))&&!locationEqual(previous.corrected,corrected))throw Error('The saved correction changed in another tab. Review it in settings first.');if(previous&&!locationEqual(previous.corrected,corrected)&&!confirm('Replace the saved correction for '+formatLocation(original)+'?'))return;const entry=validateCorrection({original,corrected,sourceItem:r.id,createdAt:new Date().toISOString()});latest.set(originalKey,entry);writeDictionary(latest);dictionary=latest;applied=entry;baseline=entry.corrected;remember.checked=false;updateCorrection();renderDictionary();}catch(e){correctionFeedback.textContent='Correction not saved: '+e.message+' Uncheck Remember to continue without saving.';return;}}
    openSeed(v,root);};update();
}
function duration(ms){const sec=Math.round(ms/1000);return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');}
start().catch(e=>console.error('[AJC importer]',e));
})();
