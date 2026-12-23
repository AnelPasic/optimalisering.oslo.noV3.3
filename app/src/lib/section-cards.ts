import { z } from 'astro/zod';
import { surfaceSchema } from './surface.ts';

const blank = (value: unknown) => value == null || value === '' ? undefined : value;
const optionalText = z.preprocess(blank, z.string().trim().min(1).optional());
export const cardGapSchema = z.preprocess(blank, z.enum(['default', 'none']).optional());

export const cardPriceSchema = z.preprocess(value => {
  if (value && typeof value === 'object' && !Array.isArray(value) && !Object.keys(value).length) return undefined;
  return blank(value);
}, z.object({
  amount: z.string().trim().min(1),
  period: optionalText,
}).strict().optional());

const httpsLink = z.url({ protocol: /^https$/ }).refine(value => {
  const url = URL.parse(value);
  return Boolean(url && !url.username && !url.password && value.startsWith('https://'));
});
const logoPath = /^\/images\/branding\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:svg|png|webp|jpg|jpeg|avif)$/i;
const logos = z.array(z.object({
  name: z.string().trim().min(1),
  image: z.preprocess(blank, z.string().regex(logoPath).optional()),
  href: z.preprocess(blank, httpsLink.optional()),
  tooltip: z.preprocess(blank, z.string().trim().min(1).max(150).optional()),
  tooltipPlacement: z.preprocess(blank, z.enum(['bottom', 'top', 'left', 'right']).optional()),
  tooltipAlignment: z.preprocess(blank, z.enum(['start', 'center', 'end']).optional()),
}).strict()).max(24).optional();

const cardDecorationAlignmentSchema = z.preprocess(blank, z.enum(['default', 'left', 'right', 'icon-left-badge-right']).optional());
export const sectionCardFields = {
  cardGap: cardGapSchema,
  cardDecorationAlignment: cardDecorationAlignmentSchema,
  cardSurface: surfaceSchema.optional(),
  cardHoverSurface: surfaceSchema.optional(),
  logos: z.preprocess(blank, logos),
};
export type CardDecorationAlignment = z.infer<typeof cardDecorationAlignmentSchema>;
export type CardGap = z.infer<typeof cardGapSchema>;
export type CardPrice = z.infer<typeof cardPriceSchema>;
export type SectionLogos = NonNullable<z.infer<typeof logos>>;
