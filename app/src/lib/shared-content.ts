import { cardPriceSchema, sectionCardFields } from './section-cards.ts';
import { cardMediaFields } from './card-media.ts';
import { cardVideoSchema } from './media-video.ts';
import { cardDecorationFields } from './card-decoration.ts';
import { cardImageSchema } from './card-image.ts';
import {cardDescriptionDisplaySchema} from './card-description.ts';
import { buttonStyleSchema } from './section-buttons.ts';
import {z} from 'astro/zod';
import {projectSelectedLinks,safeCmsHref} from './cms-link-choice.ts';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve,basename} from 'node:path';
import {surfaceSchema} from './surface.ts';
import {headingAlignSchema} from './heading-alignment.ts';
import {sectionWidthSchema} from './section-width.ts';
import {contentLayoutSchema,boxVariantSchema} from './content-presentation.ts';
import {optionalInternalHref} from './optional-internal-href.ts';
import {isSeoCalculatorAnchor} from './seo-keyword-calculator-content.ts';
// Keep the shared library independent of home-builder to avoid circular imports.
const sectionVisibilitySchema=z.preprocess(value=>value==null||value===''?undefined:value,z.literal('hidden').optional());

// Accept older saved content while exposing only Phosphor names to renderers.
const legacyServiceIcons = {
  seo: 'magnifying-glass',
  'local-seo': 'map-pin',
  'ai-search': 'sparkle',
  'google-ads': 'target',
  'chatgpt-ads': 'chat-circle-text',
  'meta-ads': 'megaphone',
} as const;
const legacyServiceIconNames = Object.keys(legacyServiceIcons) as (keyof typeof legacyServiceIcons)[];

export const contentItemSchema = z.object({
  image: cardImageSchema, video: cardVideoSchema, ...cardMediaFields, price: cardPriceSchema,
  title: z.string().default(''),
  headline: z.preprocess(value => typeof value === 'string' && !value.trim() ? undefined : value, z.string().trim().min(1).optional()),
  ...cardDecorationFields,
  icon: z.preprocess(value => value === '' || value == null ? undefined : value, z.enum(legacyServiceIconNames).optional()),
  text: z.string().default(''),
  descriptionDisplay: cardDescriptionDisplaySchema,
  href: optionalInternalHref,
  label: z.string().optional(),
  surface: surfaceSchema,
  boxVariant: boxVariantSchema,
  buttonStyle: buttonStyleSchema,
}).superRefine((item, context)=>{
  if (!item.title.trim() && !item.headline && !item.image && !item.video && !item.youtube && !item.mobileMedia && !item.desktopMedia) {
    context.addIssue({code:'custom',path:['title'],message:'Enter a card title or choose media'});
  }
}).transform(({icon, ...item}) => icon && !item.iconName ? { ...item, iconName: legacyServiceIcons[icon] } : item);

// One editable JSON section, never a copied Page section or a protected commercial master.
const key=z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const reserved=new Set(['behov','regneeksempel','sjekk','priser','resultater','mekanisme','passer','sporsmal','skjema','main','mobile-menu','site-menu','order-package','website','email','message']);
export const sharedContentSchema=z.object({
 ...sectionCardFields,
 _block:z.literal('content'),uid:z.string().uuid(),id:key,name:z.string().trim().min(1),
 eyebrow:z.string().optional(),heading:z.string().trim().min(1),body:z.array(z.string()).default([]),
 headingAlign:headingAlignSchema,sectionWidth:sectionWidthSchema,layout:contentLayoutSchema,surface:surfaceSchema,buttonStyle:buttonStyleSchema,boxButtonStyle:buttonStyleSchema,
 items:z.array(contentItemSchema).optional(),
 afterCards:z.array(z.string()).optional(),
 links:z.array(z.object({label:z.string(),href:z.string().refine(safeCmsHref)})).optional(),
}).strict().superRefine((section,ctx)=>{
 if(isSeoCalculatorAnchor(section.id)||reserved.has(section.id)||/^(?:calc-|scenario-|package-home-|term-|header-(?:desktop|mobile)-submenu-)/.test(section.id))
  ctx.addIssue({code:'custom',path:['id'],message:'Reservert eller beskyttet lenkeanker'});
});
export const sharedContentPlacementSchema=z.object({
 _block:z.literal('sharedContent'),entry:key,visibility:sectionVisibilitySchema,
}).strict();
const defaultDirectory=()=>resolve(process.cwd(),'src/content/global-content');
export function readSharedContent(id:string,directory=defaultDirectory()){
 const safeId=key.parse(id);
 const path=resolve(directory,safeId+'.json');
 const data=sharedContentSchema.parse(projectSelectedLinks(JSON.parse(readFileSync(path,'utf8'))));
 if(data.id!==safeId)throw new Error('Global seksjon har forskjellig filnavn og ID: '+safeId);
 return data;
}
export function readSharedContentSources(directory=defaultDirectory()){
 return readdirSync(directory).filter(file=>file.endsWith('.json')).sort().map(file=>{
  const id=basename(file,'.json');
  // Also validate every existing global entry, not only currently referenced entries.
  const data=readSharedContent(id,directory);
  return [file,JSON.stringify(data)] as const;
 });
}
export function resolveSharedContentPlacement(value:unknown,directory=defaultDirectory()){
 const placement=sharedContentPlacementSchema.parse(value);
 const source=readSharedContent(placement.entry,directory);
 return {...source,...(placement.visibility?{visibility:placement.visibility}:{})};
}
