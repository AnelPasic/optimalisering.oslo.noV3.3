/** MWS #26 / Oslo pilot: native daisyUI PageList media card geometry and semantics.
 * Uses the existing design-system specimen and local build, never CMS writes or page changes.
 */
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {createAppServer} from '../server/http.mjs';
import {pageSchema} from '../src/lib/content-schema.ts';

const server=createAppServer({config:{enabled:false},staticRoot:resolve('dist')});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const browser=await chromium.launch({headless:true});
const origin='http://127.0.0.1:'+server.address().port;
const savedFooterSurface=JSON.parse(readFileSync(new URL('../src/content/site-chrome/footer.json',import.meta.url),'utf8')).footerSurface || 'secondary';
const synlighet=pageSchema.parse(JSON.parse(readFileSync(new URL('../src/content/pages/synlighet.json',import.meta.url),'utf8')));
const serviceCards=synlighet.sections.find(section=>section._block==='content'&&section.id==='behov').items;
const serviceActions=serviceCards.map(item=>item.href&&item.label ? [{href:item.href,label:item.label}] : []);
assert.ok(['secondary','neutral','primary','accent','info'].includes(savedFooterSurface),'Approved CMS footer surface has a semantic content token');

try {
 // A late .project primitive rule used to defeat ordinary per-element utilities.
 const probe=await browser.newPage();
 await probe.goto(origin+'/design-system/',{waitUntil:'networkidle'});
 const sizes=await probe.evaluate(()=>{
  const host=document.createElement('div');
  host.innerHTML='<span class="text-2xl" data-ref-large>x</span><span class="text-(length:--type-body)" data-ref-body>x</span><button class="btn text-2xl">x</button><input class="input text-2xl"><h3 class="card-title text-(length:--type-body)">x</h3><output class="stat-value text-(length:--type-body)">1</output>';
  document.body.append(host);
  const size=selector=>getComputedStyle(host.querySelector(selector)).fontSize;
  const values={large:size('[data-ref-large]'),body:size('[data-ref-body]'),button:size('.btn'),input:size('.input'),title:size('.card-title'),stat:size('.stat-value')};
  host.remove();return values;
 });
 assert.equal(sizes.button,sizes.large,'Button utility must override approved default typography');
 assert.equal(sizes.input,sizes.large,'Input utility must override approved default typography');
 assert.equal(sizes.title,sizes.body,'Card title utility must override approved default typography');
 assert.equal(sizes.stat,sizes.body,'Stat value utility must override approved default typography');
 await probe.close();
 console.log('PASS native primitive utility overrides');
 for(const width of [390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const response=await page.goto(origin+'/design-system/',{waitUntil:'networkidle'});
  assert.equal(response.status(),200,'design-system route');
  await page.evaluate(()=>document.fonts.ready);
  for(const theme of ['optimalisering','sunset']){
   const data=await page.evaluate(theme=>{
    document.documentElement.dataset.theme=theme;
    const grid=document.querySelector('.page-list-mediaCards[data-columns="3"]');
    const cards=[...document.querySelectorAll('.page-list-mediaCards[data-columns="3"] > li > article')];
    const list=document.querySelector('.page-list-alternating');
    const first=cards[0];
    if(!grid||!first)return null;
    const body=first.querySelector('.card-body');
    const heading=first.querySelector('.card-title');
    const action=first.querySelector('.card-actions');
    const titleStyle=heading?getComputedStyle(heading):null;
    return {
     count:cards.length,
     gridColumns:getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length,
     classes:cards.every(card=>card.classList.contains('card')&&card.classList.contains('card-border')&&!card.classList.contains('info-item')),
     body:!!body,
     heading:!!heading,
     titleSize:titleStyle?parseFloat(titleStyle.fontSize):0,
     titleLine:titleStyle?parseFloat(titleStyle.lineHeight):0,
     action:!!action,
     visuals:[...first.querySelectorAll('figure.listing-media .listing-visual')].length,
     border:getComputedStyle(first).borderTopWidth,
     pad:body?parseFloat(getComputedStyle(body).paddingLeft):0,
     listStillEditorial:!!list&&[...list.querySelectorAll('article')].every(card=>!card.classList.contains('card')),
     overflow:document.documentElement.scrollWidth-innerWidth,
    };
   },theme);
   assert.ok(data,'No media card specimen at '+width);
   assert.ok(data.count>0,'Media cards fixture is empty');
   assert.equal(data.classes,true,'Native daisyUI card/card-border classes missing');
   assert.equal(data.body,true,'card-body missing');
   assert.equal(data.heading,true,'card-title missing');
   assert.ok(data.action,'card-actions missing for the specimen');
   assert.ok(data.border==='1px'||parseFloat(data.border)>=1,'Native border was overridden');
   assert.ok(data.pad>=16,'DaisyUI card-body missing padding');
   const h3=width<=1100?Math.min(26,Math.max(22,1.8*width/100)):Math.min(32,Math.max(24,2.2*width/100));
   assert.ok(Math.abs(data.titleSize-h3)<.5,'PageList H3 changed: '+width+'/'+theme+' '+data.titleSize+' vs '+h3);
   assert.ok(Math.abs(data.titleLine-h3*(width<=1100?1.25:1.2))<.9,'PageList H3 line height changed: '+data.titleLine);
   assert.equal(data.listStillEditorial,true,'Alternating list was converted to cards');
   assert.ok(data.overflow<=2,'Page overflow '+width+'/'+theme+' '+data.overflow);
   const desired=Math.min(data.count,width<=700?1:width<=1100?2:3);
   assert.equal(data.gridColumns,desired,'Unexpected media grid columns '+width+'/'+theme);
   console.log('PASS #26 mediaCards',width,theme,data.count,'cards',data.gridColumns,'columns',data.titleSize,'h3');
  }
  await page.close();
 }

 // Native cards on live business sections and pricing retain presentation and behavior.
 for(const width of [390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  for(const route of ['/synlighet/','/priser/']){
   const response=await page.goto(origin+route,{waitUntil:'networkidle'});
   assert.equal(response.status(),200,route);
   await page.evaluate(()=>document.fonts.ready);
   for(const theme of ['optimalisering','sunset']){
    const state=await page.evaluate(theme=>{
     document.documentElement.dataset.theme=theme;
     const section=document.querySelector('.home-section-behov');
     const packages=[...document.querySelectorAll('.package-offer .package-card')];
     const cardNodes=section?[...section.querySelectorAll('.section-items > article')]:[];
     const regular=packages.filter(p=>!p.classList.contains('is-recommended'));
     const featured=packages.find(p=>p.classList.contains('is-recommended'));
     const sample=packages[0];
     const rects=packages.map(p=>p.getBoundingClientRect());
     return {
      route:location.pathname,
      count:cardNodes.length,
      sectionCards:cardNodes.length>0&&cardNodes.every(x=>x.classList.contains('card')&&!x.classList.contains('info-item')&&!!x.querySelector('.card-body')),
      sectionActions:cardNodes.map(card=>[...card.querySelectorAll('.card-actions a')]
       .map(link=>({href:link.getAttribute('href'),label:link.textContent.trim()}))),
      legacyMixed:document.querySelectorAll('.info-item.card').length,
      packageCount:packages.length,
      packageNative:packages.every(p=>p.classList.contains('card')&&p.classList.contains('card-border')&&p.querySelector(':scope > .card-body')!==null),
      packageBodyPadding:sample?parseFloat(getComputedStyle(sample.querySelector('.card-body')).paddingLeft):0,
      packageBorder:regular.map(p=>parseFloat(getComputedStyle(p).borderTopWidth)),
      featuredBorder:featured?parseFloat(getComputedStyle(featured).borderTopWidth):0,
      expandedDetails:packages.filter(p=>p.querySelector('.package-details')).length,
      orderForms:packages.filter(p=>p.querySelector('[data-package-order-form]')).length,
      columnCount:rects.length>1?new Set(rects.map(r=>Math.round(r.top))).size:0,
      overflow:document.documentElement.scrollWidth-innerWidth
     };
    },theme);
    assert.equal(state.legacyMixed,0,'Mixed legacy info-item.card remains '+route);
    if(route==='/synlighet/'){
     assert.equal(state.count,serviceCards.length,'Cards match the current service section');
     assert.equal(state.sectionCards,true,'Service visual cards must use native ContentCard');
     assert.deepEqual(state.sectionActions,serviceActions,'Card actions match the CMS links and labels');
    }
    if(route==='/priser/'){
     assert.equal(state.packageCount,3,'Three approved offers remain visible');
     assert.equal(state.packageNative,true,'Pricing packages need native card-body and card-border');
     assert.ok(state.packageBodyPadding>=16,'daisyUI card-body padding missing');
     assert.ok(state.packageBorder.every(v=>v>=1),'Regular package borders missing');
     assert.ok(state.featuredBorder===0||state.featuredBorder>=2,'Recommended package distinction lost');
     assert.equal(state.expandedDetails,3,'Package details lost');
     assert.equal(state.orderForms,3,'Package order forms lost');
     const expectedRows=width<=900?3:1;
     assert.equal(state.columnCount,expectedRows,'Package grid responsive layout changed '+width);
    }
    assert.ok(state.overflow<=2,'Horizontal overflow '+route+' '+width+' '+theme);
    console.log('PASS #26 sections/packages',route,width,theme,state.count,state.packageCount);
   }
  }
  await page.close();
 }

 // OWNER 30.10: the three home choice cards use native daisyUI Card.
 const selectorItems=JSON.parse(readFileSync(new URL('../src/content/global-elements/behov.json',import.meta.url),'utf8')).content.items;
 for(const width of [390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const response=await page.goto(origin+'/',{waitUntil:'networkidle'});
  assert.equal(response.status(),200,'homepage selector route');
  await page.evaluate(()=>document.fonts.ready);
  for(const theme of ['optimalisering','sunset']){
   const data=await page.evaluate(theme=>{
    document.documentElement.dataset.theme=theme;
    const cards=[...document.querySelectorAll('[data-home-selector-card]')];
    const grid=cards[0]?.parentElement;
    return {
     count:cards.length,
     columns:grid?getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length:0,
     native:cards.every(c=>c.classList.contains('card')&&!!c.querySelector(':scope > .card-body')&&!!c.querySelector('.card-actions')),
     noLegacy:document.querySelectorAll('.need-card, [class*="need-card-"], .need-grid').length===0,
     links:cards.map(c=>c.querySelector('[data-card-detail-link]')?.getAttribute('href')),
     colors:cards.map(c=>getComputedStyle(c).backgroundColor),
     expectedColors:['--color-info','--color-base-300','--color-secondary'].map(token=>{const x=document.createElement('span');x.style.backgroundColor='var('+token+')';document.body.append(x);const bg=getComputedStyle(x).backgroundColor;x.remove();return bg;}),
     foregrounds:cards.map(c=>getComputedStyle(c).color),
     expectedForegrounds:['--color-info-content','--color-base-content','--color-secondary-content'].map(token=>{
      const x=document.createElement('span');x.style.color='var('+token+')';document.body.append(x);
      const fg=getComputedStyle(x).color;x.remove();return fg;
     }),
     childForegrounds:cards.map(c=>[
      c.querySelector('h3'),c.querySelector('p'),c.querySelector('.text-link'),c.querySelector('svg'),
      c.querySelector('[data-card-topline]')
     ].map(el=>el?getComputedStyle(el).color:null)),
     padding:cards.map(c=>parseFloat(getComputedStyle(c.querySelector(':scope > .card-body')).paddingLeft)),
     titles:cards.map(c=>parseFloat(getComputedStyle(c.querySelector('h3')).fontSize)),
     iconSizes:cards.map(c=>c.querySelector('svg')?.getBoundingClientRect().width??0),
     rounded:cards.map(c=>parseFloat(getComputedStyle(c).borderTopLeftRadius)),
     overflow:document.documentElement.scrollWidth-innerWidth
    };
   },theme);
   assert.equal(data.count,3,'Three homepage entry choices remain');
   assert.equal(data.native,true,'DaisyUI card/body/actions required');
   assert.equal(data.noLegacy,true,'Legacy selector card classes remain');
   assert.deepEqual(data.links,selectorItems.map(item=>item.link.href),'Card links must follow the CMS package choices');
   assert.deepEqual(data.colors,data.expectedColors,'Semantic theme surfaces differ from approved info/base-300/secondary mapping');
   assert.deepEqual(data.foregrounds,data.expectedForegrounds,'Home selector text must pair with daisyUI surface content tokens');
   for(let i=0;i<3;i++) for(const [k,fg] of data.childForegrounds[i].entries())
    assert.equal(fg,data.expectedForegrounds[i],'Home selector '+i+' child '+k+' overrides semantic text color in '+theme);

   assert.ok(data.padding.every(v=>Math.abs(v-(width>1100?32:24))<.6),'Approved 32/24px responsive padding changed');
   assert.ok(data.iconSizes.every(v=>Math.abs(v-34)<.6),'Original 34px selector icons changed');
   assert.ok(data.rounded.every(v=>v>0),'DaisyUI rounded cards missing');
   assert.equal(data.columns,width<=900?1:3,'Three/one column selector layout changed');
   assert.ok(data.overflow<=2,'Homepage overflow '+width+'/'+theme);
   console.log('PASS homepage native selector',width,theme,data.colors.join(' / '));
  }
  await page.close();
 }


 // Synlighet organic choice cards must share the homepage selector's native layout,
 // spacing, contrast and one-click package path at all review breakpoints.
 const organicSource=JSON.parse(readFileSync(new URL('../src/content/global-content/kanaler.json',import.meta.url),'utf8'));
 const organicItems=organicSource.items;
 const expectedBadges=organicItems.map(item=>item.badge);
 const badgeClasses = value => value?.trim().split(/\s+/).sort().join(' ');
 const includedBadgeClass=badgeClasses('badge badge-success badge-sm h-auto min-h-5 max-w-full whitespace-normal border-current py-1');
 const outlinedBadgeClass=badgeClasses('badge badge-outline badge-sm h-auto min-h-5 max-w-full whitespace-normal border-current py-1 text-inherit');
 for(const width of [390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  assert.equal((await page.goto(origin+'/synlighet/',{waitUntil:'networkidle'})).status(),200);
  await page.evaluate(()=>document.fonts.ready);
  for(const theme of ['optimalisering','sunset']){
   const cards=await page.evaluate(theme=>{
    document.documentElement.dataset.theme=theme;
    const nodes=[...document.querySelectorAll('#kanaler [data-home-selector-card]')];
    const grid=nodes[0]?.parentElement;
    return {
     count:nodes.length,
     columns:grid?getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length:0,
     title:nodes.map(n=>n.querySelector('h3')?.textContent?.trim()),
     icons:nodes.map(n=>n.querySelector('svg[data-phosphor-icon]')?.getAttribute('data-phosphor-icon')),
     iconSizes:nodes.map(n=>n.querySelector('svg[data-phosphor-icon]')?.getBoundingClientRect().width),
     iconAccessibility:nodes.map(n=>n.querySelector('svg[data-phosphor-icon]')?.getAttribute('aria-hidden')),
     top:nodes.map(n=>n.querySelector('[data-card-topline]')?.textContent?.trim().replace(/\s+/g,' ')),
     badges:nodes.map(n=>n.querySelector('.badge')?.textContent?.trim()),
     badgeCheckIcons:nodes.map(n=>{
       const icon=n.querySelector('.badge svg');
       return icon ? {size:icon.classList.contains('size-[1em]'),hidden:icon.getAttribute('aria-hidden'),circle:!!icon.querySelector('circle'),check:icon.querySelector('polyline')?.getAttribute('points')} : null;
     }),
     badgeClasses:nodes.map(n=>n.querySelector('.badge')?.getAttribute('class')),
     badgeColors:nodes.map(n=>n.querySelector('.badge') ? {color:getComputedStyle(n.querySelector('.badge')).color,bg:getComputedStyle(n.querySelector('.badge')).backgroundColor} : null),
     priceVisible:nodes.some(n=>/4\s?500\s?kr/.test(n.textContent||'')),
     href:nodes.map(n=>n.querySelector('[data-card-detail-link]')?.getAttribute('href')),
     actions:nodes.map(n=>n.querySelector('[data-card-order-link]')?.getAttribute('href')),
     linkCount:nodes.map(n=>n.querySelectorAll('a').length),
     semantic:nodes.map(n=>n.tagName.toLowerCase()),
     targetExists:!!document.querySelector('#bestill'),
     buttons:nodes.map(n=>n.querySelector('.card-actions .text-link')?.textContent?.trim()),
     styles:nodes.map(n=>({native:n.classList.contains('card')&&!!n.querySelector(':scope > .card-body'),color:getComputedStyle(n).backgroundColor,
       padding:parseFloat(getComputedStyle(n.querySelector('.card-body')).paddingLeft),icon:n.querySelector('svg[data-phosphor-icon]')?.getBoundingClientRect().width})),
     expectedColors:['--color-info','--color-base-300','--color-secondary'].map(token=>{
       const span=document.createElement('span');span.style.backgroundColor='var('+token+')';document.body.append(span);const color=getComputedStyle(span).backgroundColor;span.remove();return color;
     }),
     overflow:document.documentElement.scrollWidth-innerWidth
    };
   },theme);
   assert.equal(cards.count,3,'Three organic selector cards required');
   assert.equal(cards.columns,width<=900?1:3,'Synlighet must use homepage 3/1 selector grid');
   assert.deepEqual(cards.title,organicItems.map(i=>i.headline));
   assert.deepEqual(cards.icons,organicItems.map(i=>i.iconName),'Icon identity must follow the CMS item rather than its index');
   assert.ok(cards.iconSizes.every(n=>n===34),'All service icons must keep native 34px size');
   assert.ok(cards.iconAccessibility.every(a=>a==='true'),'Icons are decorative; card text supplies the accessible name');
   assert.deepEqual(cards.href,organicItems.map(i=>i.href));
   assert.deepEqual(cards.actions,['#bestill','#bestill','#bestill'],'Each select CTA must use this page\'s local order anchor');
   assert.ok(cards.linkCount.every(count=>count===2),'Each card has two sibling links, never nested anchors');
   assert.ok(cards.semantic.every(tag=>tag==='article'),'Cards must remain semantic articles');
   assert.ok(cards.targetExists,'The local price/order section must expose #bestill');
   assert.deepEqual(cards.top,organicItems.map(i=>i.title),'Card top line must show only service name');
   assert.deepEqual(cards.badges,expectedBadges,'DaisyUI badges must match global CMS copy');
   assert.ok(cards.badgeCheckIcons.every((icon,i)=>organicItems[i].badge==='Inkludert i alle pakker'
     ? icon?.size&&icon.hidden==='true'&&icon.circle&&icon.check==='7 13 10 16 17 8'
     : icon===null),'Only inclusion success badges get the DaisyUI check-circle icon');
   assert.deepEqual(cards.badgeClasses.map(badgeClasses),organicItems.map(i=>i.badge==='Inkludert i alle pakker'?includedBadgeClass:outlinedBadgeClass),'Only included-in-all-packages badges use exact success classes');
   assert.ok(cards.badgeColors.every(c=>c&&c.color!==c.bg),'Badge must have distinguishable text and background');
   assert.equal(cards.priceVisible,false,'Price must not be displayed on organic choice cards');
   assert.deepEqual(cards.styles.map(x=>x.color),cards.expectedColors);
   assert.ok(cards.styles.every(x=>x.native&&Math.abs(x.padding-(width>1100?32:24))<.6&&Math.abs(x.icon-34)<.6));
   assert.ok(cards.overflow<=2,'No horizontal overflow in organic choice cards');
   console.log('PASS Synlighet organic/home selector parity',width,theme);
  }
  await page.locator('#kanaler [data-card-order-link]').first().click();
  assert.equal(new URL(page.url()).hash,'#bestill','CTA click must stay on Synlighet and scroll to local order');
  await page.locator('#kanaler [data-card-detail-link]').first().click();
  assert.equal(new URL(page.url()).pathname,'/seo/','Clicking the card surface should open the SEO detail page');
  await page.close();
 }
 for(const [index,destination] of ['/seo/','/lokal-seo/','/aio-optimalisering/'].entries()){
  assert.equal(organicItems[index].href,destination,'Organic card should lead to its matching service detail page');
  const response=await browser.newPage();
  assert.equal((await response.goto(origin+destination,{waitUntil:'domcontentloaded'})).status(),200,'Service destination must exist: '+destination);
  await response.close();
 }

 // Paid visibility uses the exact same card UI as organic, immediately below it.
 // Paid cards only link to detail pages configured in CMS.
 const paidSource=JSON.parse(readFileSync(new URL('../src/content/global-content/betalt-synlighet.json',import.meta.url),'utf8'));
 const synlighetPage=JSON.parse(readFileSync(new URL('../src/content/pages/synlighet.json',import.meta.url),'utf8'));
 assert.deepEqual(synlighetPage.sections.slice(0,2),[
  {_block:'sharedContent',entry:'kanaler'},
  {_block:'sharedContent',entry:'betalt-synlighet'}
 ],'Paid cards must follow organic cards directly in Pages CMS');
 assert.deepEqual(paidSource.items.map(item=>item.title),['Google Ads','ChatGPT Ads','Meta Ads']);
 assert.ok(paidSource.body.some(text=>typeof text==='string'&&text.trim()),'Paid section must have CMS-authored description');
 for(const width of [390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  assert.equal((await page.goto(origin+'/synlighet/',{waitUntil:'networkidle'})).status(),200);
  for(const theme of ['optimalisering','sunset']){
   const paid=await page.evaluate(theme=>{
    document.documentElement.dataset.theme=theme;
    const a=document.querySelector('#kanaler');
    const b=document.querySelector('#betalt-synlighet');
    const cards=[...b?.querySelectorAll('[data-home-selector-card]')??[]];
    const grid=cards[0]?.parentElement;
    const cardData=cards.map(node=>({
     title:node.querySelector('h3')?.textContent?.trim(),
     icon:node.querySelector('svg[data-phosphor-icon]')?.getAttribute('data-phosphor-icon'),
     iconSize:node.querySelector('svg[data-phosphor-icon]')?.getBoundingClientRect().width,
     iconAccessibility:node.querySelector('svg[data-phosphor-icon]')?.getAttribute('aria-hidden'),
     service:node.querySelector('[data-card-topline]')?.textContent?.trim(),
     badge:node.querySelector('.badge')?.textContent?.trim(),
     badgeCheckIcon:(()=>{
       const icon=node.querySelector('.badge svg');
       return icon ? {size:icon.classList.contains('size-[1em]'),hidden:icon.getAttribute('aria-hidden'),circle:!!icon.querySelector('circle'),check:icon.querySelector('polyline')?.getAttribute('points')} : null;
     })(),
     badgeClass:node.querySelector('.badge')?.getAttribute('class'),
     badgeTextColor:node.querySelector('.badge')?getComputedStyle(node.querySelector('.badge')).color:null,
     badgeBackgroundColor:node.querySelector('.badge')?getComputedStyle(node.querySelector('.badge')).backgroundColor:null,
     cardTextColor:getComputedStyle(node).color,
     cardColor:getComputedStyle(node).backgroundColor,
     link:node.querySelector('[data-card-detail-link]')?.getAttribute('href')??null,
     order:node.querySelector('[data-card-order-link]')?.getAttribute('href'),
     linkCount:node.querySelectorAll('a').length,
     tag:node.tagName.toLowerCase(),
     padding:parseFloat(getComputedStyle(node.querySelector('.card-body')).paddingLeft)
    }));
    return {
     consecutive:a?.nextElementSibling===b,
     columns:grid?getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length:0,
     cards:cardData,hasAnchor:!!document.querySelector('#bestill'),
     surfaceMatches:cardData.every((item,i)=>{
      const token=['--color-info','--color-base-300','--color-secondary'][i];
      const sample=document.createElement('span');sample.style.backgroundColor='var('+token+')';document.body.append(sample);
      const expected=getComputedStyle(sample).backgroundColor;sample.remove();
      return item.cardColor===expected;
     }),
     overflow:document.documentElement.scrollWidth-innerWidth
    };
   },theme);
   assert.equal(paid.consecutive,true,'Organic and paid sections must render adjacent');
   assert.equal(paid.cards.length,3,'Paid cards must have three choices');
   assert.equal(paid.columns,width<=900?1:3,'Paid cards must use same 3/1 responsive grid');
   assert.deepEqual(paid.cards.map(c=>c.title),paidSource.items.map(i=>i.headline));
   assert.deepEqual(paid.cards.map(c=>c.icon),paidSource.items.map(i=>i.iconName),'Paid icons must match Phosphor names');
   assert.ok(paid.cards.every(c=>c.iconSize===34&&c.iconAccessibility==='true'));
   assert.deepEqual(paid.cards.map(c=>c.service),paidSource.items.map(i=>i.title));
   assert.deepEqual(paid.cards.map(c=>c.badge),paidSource.items.map(i=>i.badge));
   assert.ok(paid.cards.every((card,i)=>paidSource.items[i].badge==='Inkludert i alle pakker'
     ? card.badgeCheckIcon?.size&&card.badgeCheckIcon.hidden==='true'&&card.badgeCheckIcon.circle&&card.badgeCheckIcon.check==='7 13 10 16 17 8'
     : card.badgeCheckIcon===null),'Paid badges get the check icon only with inclusion success copy');
   assert.deepEqual(paid.cards.map(c=>badgeClasses(c.badgeClass)),paidSource.items.map(i=>i.badge==='Inkludert i alle pakker'?includedBadgeClass:outlinedBadgeClass));
   assert.ok(paid.cards.every(c=>c.badgeTextColor!==c.badgeBackgroundColor),'Paid badge text and background must differ');
   assert.deepEqual(paid.cards.map(c=>c.link),paidSource.items.map(item=>item.href??null));
   assert.ok(paid.cards.every(c=>c.linkCount===(c.link ? 2 : 1)),'Only configured detail links are added to the order action');
   assert.deepEqual(paid.cards.map(c=>c.order),['#bestill','#bestill','#bestill']);
   assert.ok(paid.cards.every(c=>c.tag==='article'&&Math.abs(c.padding-(width>1100?32:24))<.6));
   assert.equal(paid.hasAnchor,true,'Order anchor must exist on local Synlighet page');
   assert.equal(paid.surfaceMatches,true,'Paid and organic card colors must be identical');
   assert.ok(paid.overflow<=2,'Paid cards must have no horizontal overflow');
   console.log('PASS Synlighet paid/organic card parity',width,theme);
  }
  await page.locator('#betalt-synlighet [data-card-order-link]').first().click();
  assert.equal(new URL(page.url()).hash,'#bestill','Paid CTA must stay on page at local order');
  await page.close();
 }

 // Regression: the OWNER CMS-selected footer semantic surface must have matched content contrast.
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  assert.equal((await page.goto(origin+'/',{waitUntil:'networkidle'})).status(),200);
  for(const theme of ['optimalisering','sunset']){
   const d=await page.evaluate(({theme,surface})=>{
    document.documentElement.dataset.theme=theme;
    const el=document.querySelector('.site-footer');
    const expected=document.createElement('span');
    expected.style.background=`var(--color-${surface})`;
    expected.style.color=`var(--color-${surface}-content)`;
    document.body.append(expected);
    const bg=getComputedStyle(expected).backgroundColor,fg=getComputedStyle(expected).color;
    expected.remove();
    const sample=sel=>{const node=el?.querySelector(sel);return node?getComputedStyle(node).color:null;};
    return {bg,fg,actualBg:getComputedStyle(el).backgroundColor,
      colors:[getComputedStyle(el).color,sample('.footer-about p'),sample('.footer-link-group a'),sample('.footer-bottom'),sample('.footer-bottom nav a')],
      overflow:document.documentElement.scrollWidth-innerWidth};
   },theme);
   assert.equal(d.actualBg,d.bg,'footer background mismatch '+theme);
   for(const value of d.colors) assert.equal(value,d.fg,'footer text contrast pair mismatch '+theme);
   assert.ok(d.overflow<=2,'footer horizontal overflow '+width+'/'+theme);
   console.log('PASS footer semantic CMS surface/content',width,theme,savedFooterSurface);
  }
  await page.close();
 }

 // OWNER 30.10: calculator must preserve semantic background+text pairs in
 // both active themes, including inputs, result cards and SVG chart labels.
 for(const width of [390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const response=await page.goto(origin+'/priser/',{waitUntil:'networkidle'});
  assert.equal(response.status(),200,'calculator now lives on the pricing route');
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForFunction(()=>!document.querySelector('[data-scenario-chart]')?.hidden);
  for(const theme of ['optimalisering','sunset']){
   const d=await page.evaluate(theme=>{
    document.documentElement.dataset.theme=theme;
    const root=document.querySelector('#regneeksempel');
    const by=sel=>root.querySelector(sel);
    const token=(name,kind)=>{
     const sample=document.createElement('span');
     sample.style[kind]='var('+name+')';document.body.append(sample);
     const out=getComputedStyle(sample)[kind];sample.remove();return out;
    };
    const pairs=[
     {sel:'.leverage-section',elem:root,bg:'--color-secondary',fg:'--color-secondary-content'},
     {sel:'.leverage-result',elem:by('.leverage-result'),bg:'--color-base-200',fg:'--color-base-content'},
     {sel:'.leverage-comparison',elem:by('.leverage-comparison'),bg:'--color-accent',fg:'--color-accent-content'},
     {sel:'.scenario-chart',elem:by('.scenario-chart'),bg:'--color-base-200',fg:'--color-base-content'}
    ].map(x=>({name:x.sel,bg:getComputedStyle(x.elem).backgroundColor,fg:getComputedStyle(x.elem).color,expectedBg:token(x.bg,'backgroundColor'),expectedFg:token(x.fg,'color')}));
    const secFg=token('--color-secondary-content','color');
    const baseFg=token('--color-base-content','color');
    const accentFg=token('--color-accent-content','color');
    const read=sel=>getComputedStyle(by(sel)).color;
    const svgFill=sel=>getComputedStyle(by(sel)).fill;
    return {pairs,
     heading:read('.calculator-introduction h2'),
     intro:read('.calculator-introduction .body-copy'),
     eyebrow:read('.calculator-introduction .eyebrow'),
     formula:read('.calculator-introduction .calculator-formula'),
     label:read('.calculator-field label'),
     multiplier:read('.calculator-multiplier [data-percentage]'),
     multiplierBg:getComputedStyle(by('.calculator-multiplier')).backgroundColor,
     inputColor:read('.calculator-field input[type=number]'),
     inputBg:getComputedStyle(by('.calculator-field input[type=number]')).backgroundColor,
     resultValue:read('.leverage-result output'),
     comparisonValue:read('.leverage-comparison output'),
     chartCaption:read('.scenario-chart figcaption'),
     chartMonth:svgFill('.scenario-month'),
     chartValue:svgFill('.scenario-current-value'),
     currentLine:getComputedStyle(by('.scenario-current-line')).stroke,
     improvedLine:getComputedStyle(by('.scenario-improved-line')).stroke,
     secFg,baseFg,accentFg,baseBg:token('--color-base-200','backgroundColor'),
     badgeBg:token('--color-base-100','backgroundColor'),
     overflow:document.documentElement.scrollWidth-innerWidth
    };
   },theme);
   for(const pair of d.pairs){
    assert.equal(pair.bg,pair.expectedBg,'calculator '+pair.name+' background mismatch at '+width+'/'+theme);
    assert.equal(pair.fg,pair.expectedFg,'calculator '+pair.name+' text mismatch at '+width+'/'+theme);
   }
   for(const part of ['heading','intro','eyebrow','formula','label'])
    assert.equal(d[part],d.secFg,'calculator '+part+' uses mismatched foreground '+theme);
   assert.equal(d.multiplierBg,d.badgeBg,'Multiplier badge uses the native base surface');
   assert.equal(d.multiplier,d.baseFg,'Multiplier text pairs with the badge surface');
   for(const part of ['resultValue','chartCaption'])
    assert.equal(d[part],d.baseFg,'calculator '+part+' uses mismatched foreground '+theme);
   assert.equal(d.comparisonValue,d.accentFg,'Scenario value text contrast '+theme);
   assert.equal(d.inputColor,d.baseFg,'Input text must pair with base-200');
   assert.equal(d.inputBg,d.baseBg,'Input surface must match text theme');
   assert.equal(d.chartMonth,d.baseFg,'Month labels must be legible in '+theme);
   assert.equal(d.chartValue,d.baseFg,'Chart values must be legible in '+theme);
   assert.ok(d.currentLine&&d.improvedLine,'Chart strokes must render');
   assert.ok(d.overflow<=2,'Calculator page overflow '+width+'/'+theme);
   console.log('PASS calculator semantic contrast',width,theme);
  }
  await page.close();
 }
}finally{
 await browser.close();
 await new Promise(r=>server.close(r));
}
