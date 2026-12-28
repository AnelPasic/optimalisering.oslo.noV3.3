import { z } from 'astro/zod';
import { safeCmsHref } from './cms-link-choice.ts';

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(value => value == null || (typeof value === 'string' && !value.trim()) ? undefined : value, schema.optional());

export const aiDisclosureSchema = z.object({
  enabled: z.boolean().optional(),
  label: optional(z.string().trim().min(1).max(120)),
  text: optional(z.string().trim().min(1).max(500)),
  href: optional(z.string().refine(value => value.startsWith('/') && safeCmsHref(value), 'Velg en intern side.')),
  article: optional(z.string().regex(/^innsikt\/[a-z0-9]+(?:-[a-z0-9]+)*$/)),
}).strict().refine(disclosure => !disclosure.enabled || Boolean(disclosure.href || disclosure.article), {
  path: ['href'], message: 'Velg en side eller artikkel for AI-informasjonen.',
}).optional();

export type AiDisclosureConfig = z.output<typeof aiDisclosureSchema>;
