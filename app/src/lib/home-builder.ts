import {dataComparisonSectionSchema} from './data-comparison.ts';
import {timelineSectionSchema} from './timeline.ts';
import {isSeoCalculatorAnchor,seoCalculatorContentSchema,seoCalculatorId} from './seo-keyword-calculator-content.ts';
import { buttonStyleSchema } from './section-buttons.ts';
import { z } from 'astro/zod';
import {safeCmsHref,projectSelectedLinks} from './cms-link-choice.ts';
import { surfaceSchema } from './surface.ts';
import { homeSectionDataSchema } from './home-section-data.ts';
import { siteChrome } from './site-chrome-data.ts';
import { headingAlignSchema } from './heading-alignment.ts';
import { sectionWidthSchema } from './section-width.ts';
import {contentLayoutSchema} from './content-presentation.ts';
import {heroLayoutChoiceSchema,heroActionAppearanceFields,optionalHeroActionSchema} from './hero-defaults.ts';
import {heroToneOverridesSchema} from './hero-tone-overrides.ts';
import {assessmentLayoutSchema} from './assessment-layout.ts';
import {pageListSchema} from './page-list.ts';
import {proofListSchema,proofListAnchorSchema} from './proof-list.ts';
import {contentItemSchema,sharedContentPlacementSchema,resolveSharedContentPlacement} from './shared-content.ts';
import seoCalculatorMaster from '../content/global-elements/seo-kalkulator.json' with {type:'json'};
import calculatorMaster from '../content/global-elements/regneeksempel.json' with {type:'json'};
import selectorMaster from '../content/global-elements/behov.json' with {type:'json'};
import assessmentMaster from '../content/global-elements/sjekk.json' with {type:'json'};
import packagesMaster from '../content/global-elements/priser.json' with {type:'json'};
import proofMaster from '../content/global-elements/resultater.json' with {type:'json'};
import mechanismMaster from '../content/global-elements/mekanisme.json' with {type:'json'};
import fitMaster from '../content/global-elements/passer.json' with {type:'json'};
import faqMaster from '../content/global-elements/sporsmal.json' with {type:'json'};

const link=z.object({label:z.string().trim().min(1),href:z.string().refine(safeCmsHref)});
export const heroPhotoSchema=z.object({kind:z.enum(['photo','illustration']).optional(),src:z.string().regex(/^\/images\/home\/[a-z0-9][a-z0-9-]*\.webp$/),alt:z.string().optional(),positionX:z.number().min(0).max(100),positionY:z.number().min(0).max(100)});
export const heroSchema=z.object({
 surface:surfaceSchema.optional(),
 layout:heroLayoutChoiceSchema,
 eyebrow:z.string(),title:z.string().trim().min(1),support:z.string(),
 highlights:z.array(z.string().trim().min(1).max(110)).max(4).optional(),
 primaryCta:link.extend(heroActionAppearanceFields),secondaryCta:optionalHeroActionSchema(link.extend(heroActionAppearanceFields)),
 toneOverrides:heroToneOverridesSchema,
 visual:z.discriminatedUnion('kind',[z.object({kind:z.literal('none'),image:heroPhotoSchema.optional()}).strict(),z.object({kind:z.literal('image'),image:heroPhotoSchema}).strict()]),
 // A single typed project treatment, never arbitrary inline rich styling.
 featuredProofCaseId:z.string().regex(/^[a-z0-9][a-z0-9-]*$/).optional(),
 titleEmphasis:z.enum(['none','first-sentence']).default('none'),
}).strict();
export type CommercialHero=z.infer<typeof heroSchema>;
export const homepageCoreIds=['behov','regneeksempel','sjekk','priser','resultater','mekanisme','passer','sporsmal'] as const;
export const globalElementIds=[...homepageCoreIds,seoCalculatorId] as const;
export type GlobalElementId=typeof globalElementIds[number];
const masterUids:Record<GlobalElementId,string>={[seoCalculatorId]:'0fcaaede-e5b1-42e2-ad81-4f9607d5fa50',behov:'31bd8ddb-5a47-4bc4-99b5-a5461e6103f6',regneeksempel:'dc92cca5-b95c-487c-b2a2-08e296972a65',sjekk:'d6ff367f-a926-4ee2-bdcb-7731ce43c183',priser:'7b687594-17f4-4266-adf5-12b710f563af',resultater:'ac0c6119-b0b8-4739-abd0-7ad7833e5556',mekanisme:'42fceeca-61eb-49cd-b250-95060a060aa9',passer:'e46130c0-de3c-40ef-815d-c16039346d6f',sporsmal:'75bcd975-20e4-433d-809e-b43d2b104f47'};
export const sectionVisibilitySchema=z.preprocess(value=>value==null||value===''?undefined:value,z.literal('hidden').optional());
const identity={uid:z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i),id:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),name:z.string().trim().min(1),visibility:sectionVisibilitySchema};
const singleton=<T extends string,I extends string,S extends z.ZodType>(type:T,id:I,content:S)=>z.object({...identity,_block:z.literal(type),id:z.literal(id),content}).strict();
export const homepageBlockSchema=z.discriminatedUnion('_block',[
 singleton('selector','behov',homeSectionDataSchema.shape.selector),
 singleton('calculator','regneeksempel',homeSectionDataSchema.shape.calculator),
 singleton('packages','priser',homeSectionDataSchema.shape.packages),
 singleton('proof','resultater',homeSectionDataSchema.shape.proof),
 singleton('assessment','sjekk',z.object({layout:assessmentLayoutSchema,section:homeSectionDataSchema.shape.assessmentSection,form:homeSectionDataSchema.shape.form}).strict()),
 singleton('faq','sporsmal',z.object({eyebrow:z.string(),heading:z.string(),items:z.array(z.object({question:z.string(),answer:z.string()}))}).strict()),
 z.object({_block:z.literal('pageList'),id:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),name:z.string().optional(),visibility:sectionVisibilitySchema,eyebrow:z.string().optional(),heading:z.string().trim().min(1),body:z.array(z.string()).default([]),headingAlign:headingAlignSchema,sectionWidth:sectionWidthSchema,surface:surfaceSchema,boxButtonStyle:buttonStyleSchema,layout:contentLayoutSchema.optional(),pageList:pageListSchema}).strict(),
 z.object({...identity,_block:z.literal('content'),eyebrow:z.string().optional(),heading:z.string().trim().min(1),body:z.array(z.string()).default([]),surface:surfaceSchema,headingAlign:headingAlignSchema,sectionWidth:sectionWidthSchema,layout:contentLayoutSchema,buttonStyle:buttonStyleSchema,boxButtonStyle:buttonStyleSchema,
 items:z.array(contentItemSchema).optional(),afterCards:z.array(z.string()).optional(),links:z.array(link).optional()}).strict(),
 z.object({_block:z.literal('proofList'),id:proofListAnchorSchema,visibility:sectionVisibilitySchema,proofList:proofListSchema,heading:z.string().optional(),body:z.array(z.string()).default([])}).strict(),
 dataComparisonSectionSchema,
 timelineSectionSchema,
 singleton('seoCalculator',seoCalculatorId,seoCalculatorContentSchema),
]);
export const homepageBlocksSchema=z.array(homepageBlockSchema).max(56).superRefine((blocks,ctx)=>{
 for(const id of globalElementIds){const core=blocks.find(b=>b.id===id);if(core&&(!('uid' in core)||core.uid!==masterUids[id]))ctx.addIssue({code:'custom',message:'Protected master UUID: '+id});}
 const ids=new Set<string>(),uids=new Set<string>(),types=new Set<string>();
 // A content anchor also shares the DOM namespace with controls and ARIA targets.
 const reserved=new Set(['behov','regneeksempel','priser','resultater','sjekk','sporsmal','skjema','main','mobile-menu','site-menu','order-package','website','email','message','calc-visits','calc-conversion-label','calc-conversion','calc-traffic','calc-new-conversion-label','calc-new-conversion','calculator-error','scenario-illustration-label','scenario-current-label','scenario-improved-label','scenario-current-value','scenario-improved-value']);
 blocks.forEach((b,i)=>{
  if((b._block==='pageList'||b._block==='proofList')&&(isSeoCalculatorAnchor(b.id)||reserved.has(b.id)||/^(?:package-home-|term-|header-(?:desktop|mobile)-submenu-)/.test(b.id)))ctx.addIssue({code:'custom',path:[i,'id'],message:'PageList cannot take a protected anchor'});
  if(ids.has(b.id)||(b._block!=='pageList'&&b._block!=='proofList'&&b._block!=='dataComparison'&&b._block!=='timeline'&&uids.has(b.uid.toLowerCase())))ctx.addIssue({code:'custom',path:[i],message:'Block UUID and anchor must be unique'});
  if((b._block==='content'||b._block==='dataComparison'||b._block==='timeline')&&(isSeoCalculatorAnchor(b.id)||reserved.has(b.id)||/^(?:package-home-|term-|header-(?:desktop|mobile)-submenu-)/.test(b.id)))ctx.addIssue({code:'custom',path:[i,'id'],message:'Content cannot take a protected section, control or ARIA identity'});
  if(!['content','pageList','proofList','dataComparison','timeline'].includes(b._block)&&types.has(b._block))ctx.addIssue({code:'custom',path:[i,'_block'],message:'Duplicate homepage singleton'});
  ids.add(b.id);if(b._block!=='pageList'&&b._block!=='proofList'&&b._block!=='dataComparison'&&b._block!=='timeline')uids.add(b.uid.toLowerCase());types.add(b._block);
 });
});
export type HomepageBlock=z.infer<typeof homepageBlockSchema>;
const catalogue={[seoCalculatorId]:seoCalculatorMaster,behov:selectorMaster,regneeksempel:calculatorMaster,sjekk:assessmentMaster,priser:packagesMaster,resultater:proofMaster,mekanisme:mechanismMaster,passer:fitMaster,sporsmal:faqMaster};
const masterTypes={[seoCalculatorId]:'seoCalculator',behov:'selector',regneeksempel:'calculator',sjekk:'assessment',priser:'packages',resultater:'proof',mekanisme:'content',passer:'content',sporsmal:'faq'} as const;
export const globalPlacementSchema=z.object({_block:z.literal('global'),element:z.enum(globalElementIds),visibility:sectionVisibilitySchema}).strict();
export function getGlobalElement<I extends GlobalElementId>(id:I):Extract<HomepageBlock,{_block:(typeof masterTypes)[I]}>{
 if(!Object.hasOwn(catalogue,id))throw new Error(`Unknown global element: ${id}`);
 const master=homepageBlockSchema.parse(projectSelectedLinks(catalogue[id]));
 if(master._block!==masterTypes[id]||master.id!==id||master.uid!==masterUids[id]||master.visibility!==undefined)throw new Error(`Invalid global master identity: ${id}`);
 return master as Extract<HomepageBlock,{_block:(typeof masterTypes)[I]}>;
}
export function resolveGlobalPlacement(value:unknown):HomepageBlock{
 const placement=globalPlacementSchema.parse(value);
 return {...getGlobalElement(placement.element),...(placement.visibility?{visibility:placement.visibility}:{})};
}
const ordinarySchema=homepageBlockSchema.options[7];
const pageListHomeSchema=homepageBlockSchema.options[6].refine(b=>!globalElementIds.includes(b.id as GlobalElementId),'PageList cannot claim a shared module anchor');
const proofListHomeSchema=homepageBlockSchema.options[8];
export const optionalHomepageSectionSchema=ordinarySchema.refine(b=>!globalElementIds.includes(b.id as GlobalElementId)&&!Object.values(masterUids).includes(b.uid),'Use a global reference for a library master, not a copied local record');
export const pagePlacementSchema=z.union([globalPlacementSchema,sharedContentPlacementSchema,optionalHomepageSectionSchema,pageListHomeSchema,proofListHomeSchema,dataComparisonSectionSchema,timelineSectionSchema]);
export const homepageSourceSchema=z.object({sections:z.array(pagePlacementSchema).max(56)}).strict();
export function isHomepageSectionVisible(section?:{visibility?:unknown}){return !!section&&section.visibility!=='hidden';}
type Source={sections?:unknown};
/** One page-local list; library data exists independently of its placements. */
export function resolveHomepageSections(page:Source){
 if(['topSections','bottomSections','optionalSections'].some(key=>Object.hasOwn(page,key)))throw new Error('Forsiden bruker bare sections. Migrer Topp/Hoved/Bunn til én liste og last CMS på nytt før lagring.');
 for(const id of globalElementIds)getGlobalElement(id);
 const source=homepageSourceSchema.parse({sections:page.sections});
 return homepageBlocksSchema.parse(source.sections.map(p=>p._block==='global'?resolveGlobalPlacement(p):p._block==='sharedContent'?resolveSharedContentPlacement(p):p));
}
export function assertNever(value:never):never{throw new Error(`Unknown homepage block: ${JSON.stringify(value)}`);}
/** Parsed collection entries already contain the resolved render array. */
export function getHomepageBlocks(page:Source){
 if(!Array.isArray(page.sections)||['topSections','bottomSections','optionalSections'].some(key=>Object.hasOwn(page,key))||page.sections.some(value=>value?._block==='global'))return resolveHomepageSections(page);
 return homepageBlocksSchema.parse(page.sections.map((value)=>{
  const s=value as Record<string,unknown>;
  if(s._block==='timeline'){
   const {_block,id,heading,eyebrow,intro,surface,headingAlign,sectionWidth,visibility,timeline}=s;
   return {_block,id,heading,eyebrow,intro,surface,headingAlign,sectionWidth,visibility,timeline};
  }
  if(s._block==='dataComparison'){
   // Collection parsing adds ordinary section defaults; keep the authored comparison shape.
   const {_block,id,heading,eyebrow,intro,surface,headingAlign,sectionWidth,visibility,dataComparison}=s;
   return {_block,id,heading,eyebrow,intro,surface,headingAlign,sectionWidth,visibility,dataComparison};
  }
  if(s._block==='content'||s._block==='pageList'||s._block==='proofList')return s;
  const {_block,uid,id,name,content,...rest}=s;
  for(const key of ['heading','body','surface','headingAlign','layout'])delete rest[key];
  return {...rest,_block,uid,id,name,content};
 }));
}
export function getHomepageBlock<T extends HomepageBlock['_block']>(page:Source,type:T):Extract<HomepageBlock,{_block:T}>{
 const matches=getHomepageBlocks(page).filter(b=>b._block===type);
 if(matches.length===1)return matches[0] as Extract<HomepageBlock,{_block:T}>;
 if(matches.length>1)throw new Error(`Ambiguous homepage ${type} block`);
 const id=globalElementIds.find(id=>masterTypes[id]===type);
 if(!id)throw new Error(`Unknown global module type: ${type}`);
 return {...getGlobalElement(id),visibility:'hidden'} as Extract<HomepageBlock,{_block:T}>;
}
/** Preserve actual incoming homepage links, not a mandatory count of sections. */
export function validateHomepagePublicLinks(home:Source,pages:readonly unknown[]){
 const blocks=getHomepageBlocks(home),visible=new Set(blocks.filter(isHomepageSectionVisible).map(b=>b.id));
 const hidden=new Set<string>([...globalElementIds.filter(id=>!visible.has(id)),...blocks.filter(b=>!isHomepageSectionVisible(b)).map(b=>b.id)]);
 const scan=(value:unknown,path:string)=>{
  if(!value||typeof value!=='object')return;
  for(const [key,item] of Object.entries(value)){
   if(key==='href'&&typeof item==='string'&&(item.startsWith('/')||item.startsWith('#'))){
    const url=new URL(item,'https://homepage.invalid/');
    const anchor=decodeURIComponent(url.hash.slice(1));
    if(url.origin==='https://homepage.invalid'&&url.pathname==='/'&&hidden.has(anchor))throw new Error(`Skjult eller fjernet seksjon #${anchor} har en publisert lenke (${path}). Vis seksjonen eller endre lenkemålet før publisering.`);
   }else scan(item,`${path}.${key}`);
  }
 };
 scan({...home,sections:blocks.filter(isHomepageSectionVisible)},'home');
 scan(siteChrome,'global-site-chrome');
 for(const [index,page] of pages.entries())if((page as {kind?:string}).kind!=='home')scan(page,`pages.${index}`);
}
/** Shared business authority exists independently of homepage placements. */
export function resolveHomepageContent(page:Source){
 const blocks=getHomepageBlocks(page);
 const assessment=getGlobalElement('sjekk').content,faq=getGlobalElement('sporsmal').content;
 return {selector:getGlobalElement('behov').content,calculator:getGlobalElement('regneeksempel').content,packages:getGlobalElement('priser').content,proof:getGlobalElement('resultater').content,assessmentSection:assessment.section,form:assessment.form,faqHeading:faq.heading,faqEyebrow:faq.eyebrow,faq:faq.items,faqVisible:isHomepageSectionVisible(blocks.find(b=>b._block==='faq')),chrome:siteChrome};
}
