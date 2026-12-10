import {heroLayoutChoiceSchema,heroLayoutValues} from './hero-defaults.ts';
import {surfaceSchema} from './surface.ts';
import {z} from 'astro/zod';
export {heroLayoutValues};
export const heroPresetLabels={'split-right':'Tekst venstre / bilde høyre','split-left':'Bilde venstre / tekst høyre','centered':'Sentrert med bilde','centered-none':'Sentrert uten bilde','stack-first':'Venstrestilt - bilde først','stack-last':'Venstrestilt - bilde sist'} as const;
export const heroLayoutSchema=z.preprocess(value=>value==null||value===''?undefined:value,z.enum(heroLayoutValues).default('split-right'));
/** Normal pages retain their existing owned copy/media; this object is presentation only. */
export const heroPresentationSchema=z.object({layout:heroLayoutChoiceSchema,surface:surfaceSchema.optional()}).strict();
