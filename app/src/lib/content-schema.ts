import { sectionCardFields } from './section-cards.ts';
import { buttonChoice, buttonStyleSchema } from './section-buttons.ts';
import { z } from 'astro/zod';
import { advancedScriptsSchema } from './advanced-scripts.ts';
import {projectSelectedLinks,safeCmsHref} from './cms-link-choice.ts';
import { surfaceSchema, sectionModel } from './surface.ts';
import { headingAlignSchema } from './heading-alignment.ts';
import { sectionWidthSchema } from './section-width.ts';
import {contentLayoutSchema} from './content-presentation.ts';
import { articleSchema, articleSummarySchema, serviceBylineSchema } from './article.ts';
import { listingSchema, pageListSchema } from './page-list.ts';
import {proofListSchema} from './proof-list.ts';
import { compositionSchema, resolveRouteFamily, routeKindSchema } from './route-family.ts';

import { heroSchema, resolveHomepageSections, sectionVisibilitySchema, validateHomepagePublicLinks } from './home-builder.ts';
import {heroPresentationSchema} from './hero-presentation.ts';
import { validateSynlighetSections, resolveSynlighetSections, resolvePageSections, serviceGlobalIds, pricingModuleIds } from './service-sections.ts';
import {synlighetHeroSchema,legacyHeroKeys} from './synlighet-hero.ts';
import { contentItemSchema } from './shared-content.ts';
import {dataComparisonSchema} from './data-comparison.ts';
import {timelineSchema} from './timeline.ts';

const link = z.object({label:z.string(),href:z.string().refine(safeCmsHref)});
const homepage = z.object({}).strict(); // Header/footer have independent global CMS sources.
export const pageSchema = z.preprocess((input,context)=>{
  let raw=projectSelectedLinks(input) as Record<string,any> & {slug?:string;kind?:string;sections:unknown;hero?:unknown};
  // Retired page-local proof is not a valid editor source on any page family.
  // Never silently discard it: tell the editor to place a shared global proof or ProofList.
  if(raw&&Object.hasOwn(raw,'proof')) context.addIssue({code:'custom',path:['proof'],message:'Lokalt proof er utgått. Bruk Globalt element → Kunderesultater eller ProofList i Innholdsseksjoner.'});
  // Native CMS Hero is now a single authored object. Legacy projections are
  // runtime-only for existing commercial/section components; they are never
  // written back as duplicate CMS fields.
  if(raw?.kind!=='home'&&raw?.slug!=='synlighet'&&raw?.hero&&typeof raw.hero==='object'&&'primaryCta' in raw.hero){
    const hero=synlighetHeroSchema.safeParse(raw.hero);
    if(!hero.success)for(const issue of hero.error.issues)context.addIssue({...issue,path:['hero',...issue.path]});
    if(legacyHeroKeys.some(key=>Object.hasOwn(raw,key)))context.addIssue({code:'custom',path:['hero'],message:'Hero is a single CMS authority; do not save duplicate top-level Hero fields'});
    if(hero.success) {
      const v=hero.data;
      raw={...raw,hero:v,eyebrow:v.eyebrow,title:v.title,intro:v.support,cta:v.primaryCta,
        ...(v.visual.kind==='image'?{heroVisual:v.visual.image}:{})};
    }
  }
  if(raw?.kind!=='home'&&raw?.slug!=='synlighet'&&raw?.hero!==undefined&&!(raw.hero&&typeof raw.hero==='object'&&'primaryCta' in raw.hero)){const hero=heroPresentationSchema.safeParse(raw.hero);if(!hero.success)for(const issue of hero.error.issues)context.addIssue({...issue,path:['hero',...issue.path]});}
  if(raw?.kind!=='home'&&Array.isArray(raw?.sections)&&raw.sections.some(section=>section&&typeof section==='object'&&'globalElement' in section)) context.addIssue({code:'custom',path:['sections'],message:'Use a global reference, not resolved master fields'});
  if(raw?.slug==='synlighet'&&raw.kind==='service') {
    try {
      const hub=raw as typeof raw&{composition?:{service?:Record<string,unknown>}};
      if(['pricingBridge','closingCta'].some(key=>Object.hasOwn(hub.composition?.service??{},key))) throw new Error('Synlighet krever CMS-plasserte seksjoner for priser og CTA, uten automatisk innsetting');
      if(legacyHeroKeys.some(key=>Object.hasOwn(raw,key))) throw new Error('Synlighet Hero must have one nested source; remove legacy top-level Hero fields');
      const hero=synlighetHeroSchema.parse(raw.hero);
      // Compatibility projections exist only in parsed collection data, never in CMS JSON.
      return {...raw,hero,eyebrow:hero.eyebrow,title:hero.title,intro:hero.support,cta:hero.primaryCta,heroVisual:hero.visual.image,sections:resolveSynlighetSections(raw.sections)};
    }
    catch(error) { context.addIssue({code:'custom',path:['sections'],message:error instanceof Error?error.message:'Invalid service placements'}); }
  }
  if(raw?.kind!=='home' && Array.isArray(raw?.sections)) {
    try { return { ...raw, sections: resolvePageSections(raw.sections) }; }
    catch(error) { context.addIssue({code:'custom',path:['sections'],message:error instanceof Error?error.message:'Invalid page section placement'}); }
  }
  if(raw?.kind==='home'){
    let blocks:ReturnType<typeof resolveHomepageSections>|undefined;
    try{blocks=resolveHomepageSections(raw);}catch(error){if(error instanceof z.ZodError)for(const issue of error.issues)context.addIssue({...issue});else context.addIssue({code:'custom',path:['sections'],message:error instanceof Error?error.message:'Invalid homepage sections'});}
    if(blocks)try{validateHomepagePublicLinks({...raw,sections:blocks},[]);}catch(error){context.addIssue({code:'custom',path:['sections'],message:error instanceof Error?error.message:'Invalid homepage anchor'});}
    const hero=heroSchema.safeParse(raw.hero);
    if(!hero.success)for(const issue of hero.error.issues)context.addIssue({...issue,path:['hero',...issue.path]});
    if(hero.success)return {...raw,eyebrow:hero.data.eyebrow,title:hero.data.title,intro:hero.data.support,cta:hero.data.primaryCta,sections:blocks?blocks.map(b=>({...b,heading:'heading' in b?b.heading:'',body:'body' in b?b.body:[]})):raw.sections};
  }
  return raw;
}, z.object({
    slug: z.string(),
    kind: routeKindSchema,
    composition: compositionSchema.optional(),
    seo: z.object({ title: z.string(), description: z.string(), noindex: z.boolean().optional() }),
    hero: z.union([heroSchema,synlighetHeroSchema,heroPresentationSchema]).optional(),
    eyebrow: z.string(), title: z.string(), intro: z.string(),
    listing: listingSchema.optional(),
    contact: z.object({
      phone: z.string().trim().regex(/^\+47 \d{2} \d{2} \d{2} \d{2}$/),
      email: z.email().max(254),
      street: z.string().trim().min(1),
      postalAddress: z.string().trim().min(1),
      organizationNumber: z.string().trim().regex(/^\d{3} \d{3} \d{3}$/),
    }).strict().optional(),
    article: articleSchema,
    serviceByline: serviceBylineSchema,
    articleSummary: articleSummarySchema,
    advanced: advancedScriptsSchema,
    sections: z.array(z.object({
      ...sectionCardFields,
      uid: z.string().optional(), name: z.string().optional(), content: z.unknown().optional(), visibility: sectionVisibilitySchema,
      globalElement: z.enum(serviceGlobalIds).optional(),
      _block: z.enum(['content', 'protected', 'pageList', 'selector', 'calculator', 'seoCalculator', 'packages', 'proof', 'assessment', 'faq', 'proofList', 'pricingModule', 'dataComparison', 'timeline']).optional(), pricingModule: z.enum(['valg','vekst','sammenligning']).optional(), surface: surfaceSchema,
      dataComparison:dataComparisonSchema.optional(), intro:z.string().optional(),
      timeline:timelineSchema.optional(),
      pageList: pageListSchema.optional(), proofList:proofListSchema.optional(),
      headingAlign: headingAlignSchema,
      sectionWidth: sectionWidthSchema,
      buttonStyle: buttonStyleSchema,
      boxButtonStyle: buttonStyleSchema,
      layout: contentLayoutSchema,
      id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), eyebrow: z.string().optional(), heading: z.string(), body: z.array(z.string()).default([]),
      items: z.array(contentItemSchema).optional(),
      afterCards: z.array(z.string()).optional(),
      links: z.array(link).optional(),
    })).default([]),
    faq: z.array(z.object({ question: z.string(), answer: z.string() })).default([]),
    cta: link,
    heroVisual: z.object({
      kind: z.enum(['photo', 'illustration']),
      src: z.string().regex(/^\/images\/services\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g|avif|svg)$/),
      alt: z.string().trim().min(1),
      positionX: z.number().min(0).max(100), positionY: z.number().min(0).max(100),
    }).optional(),
    locale: z.enum(['nb', 'en']).optional(),
    translationKey: z.string().trim().min(1).optional(),
    homepage: homepage.optional(),
  }).superRefine((page, context) => {
    if (page.contact && page.kind !== 'utility') context.addIssue({ code: 'custom', path: ['contact'], message: 'Kontaktopplysninger krever en informasjonsside' });
    if (page.article && page.kind !== 'article') context.addIssue({ code: 'custom', path: ['article'], message: 'Article metadata requires an article page' });
    if ((page.articleSummary?.summary?.text || page.articleSummary?.quickAnswer?.text) && page.kind !== 'article') context.addIssue({ code: 'custom', path: ['articleSummary'], message: 'An article summary requires an article page' });
    try { const route = resolveRouteFamily(page); validateSynlighetSections(page, route); } catch (error) { context.addIssue({code:'custom',path:['composition'],message:error instanceof Error?error.message:'Invalid composition'}); }
    if (page.kind !== 'home') page.sections.forEach((section, index) => {
      if (section.globalElement) return;
      if(section._block==='timeline'){
        if(!section.timeline||section.dataComparison||section.pageList||section.proofList||section.items||section.links||section.afterCards||section.body.length)context.addIssue({code:'custom',path:['sections',index],message:'Timeline requires its dedicated data model'});
        return;
      }
      if(section.timeline)context.addIssue({code:'custom',path:['sections',index,'timeline'],message:'Timeline data requires a Timeline block'});
      if(section._block==='dataComparison'){
        if(!section.dataComparison||section.pageList||section.proofList||section.items||section.links||section.body.length)context.addIssue({code:'custom',path:['sections',index],message:'DataComparison requires its dedicated data model'});
        return;
      }
      if(section.dataComparison)context.addIssue({code:'custom',path:['sections',index,'dataComparison'],message:'Comparison data requires a DataComparison block'});
      if(section._block==='faq'){
        if(page.kind!=='service'||section.id!=='sporsmal'||section.body.length||section.items||section.links||section.afterCards||section.pageList||section.proofList||section.pricingModule||
          page.sections.some(other=>other.globalElement==='sporsmal')||page.sections.filter(other=>other._block==='faq'&&!other.globalElement).length!==1||
          (section.visibility!=='hidden'&&!page.faq.length))
          context.addIssue({code:'custom',path:['sections',index],message:'Lokal FAQ krever egne spørsmål og én plassering uten global FAQ'});
        return;
      }
      if(section._block==='pricingModule'){
        if(page.kind!=='pricing'||!section.pricingModule||section.id!==pricingModuleIds[section.pricingModule]||section.pageList||section.proofList||section.items||section.links)
          context.addIssue({code:'custom',path:['sections',index],message:'Prismodul er bare tillatt på prissiden og må ha riktig seksjonsidentitet'});
        return;
      }
      if(section.pricingModule)context.addIssue({code:'custom',path:['sections',index,'pricingModule'],message:'Prismodulvalg krever seksjonstypen prismodul'});
      if(section._block==='proofList'){
        if(!section.proofList||section.pageList||section.items||section.links)context.addIssue({code:'custom',path:['sections',index],message:'ProofList krever bare egen case- og visningskonfigurasjon'});
        return;
      }
      if(section.proofList)context.addIssue({code:'custom',path:['sections',index,'proofList'],message:'ProofList-felt krever ProofList-seksjon'});
      const model = sectionModel(page.slug, section.id);
      const isPageList = section._block === 'pageList';
      if (isPageList && (model === 'protected' || !section.pageList || section.items || section.links)) context.addIssue({ code: 'custom', path: ['sections', index], message: 'PageList requires its dedicated configuration without duplicated items/links' });
      if (!isPageList && section.pageList) context.addIssue({ code: 'custom', path: ['sections', index, 'pageList'], message: 'PageList configuration requires its dedicated editor block' });
      if (!isPageList && section._block && section._block !== model) context.addIssue({ code: 'custom', path: ['sections', index, '_block'], message: 'Section editor model must match its protected identity' });
      if (model === 'protected' && (section.surface !== 'default' || section.items?.some(item => item.surface !== 'default'))) context.addIssue({ code: 'custom', path: ['sections', index, 'surface'], message: 'Protected CTA/form surfaces are design-system controlled' });
      if (model === 'protected' && (buttonChoice(section.buttonStyle) || buttonChoice(section.boxButtonStyle) || section.items?.some(item => buttonChoice(item.buttonStyle))))
        context.addIssue({code:'custom',path:['sections',index,'buttonStyle'],message:'Protected CTA/form buttons are design-system controlled'});
      if (model === 'protected' && (section.layout !== 'default' || section.items?.some(item => item.boxVariant === 'card'))) context.addIssue({code:'custom',path:['sections',index,'layout'],message:'Protected CTA/form layout and boxes are design-system controlled'});
    });
    if (['synlighet', 'konverteringsoptimalisering'].includes(page.slug) && page.sections.filter(section => section.id === 'sjekk').length !== 1) context.addIssue({ code: 'custom', path: ['sections'], message: 'Protected service CTA identity must remain present' });
    // The former empty homepage chrome stub is not authored in Pages CMS.
    // Global header/footer/theme now live in their own validated files.
    if (page.kind === 'home') {
      if (!page.hero) context.addIssue({code:'custom',path:['hero'],message:'Structured homepage Hero is required'});

    }
  }));
