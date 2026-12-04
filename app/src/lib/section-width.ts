import { z } from 'astro/zod';

export const sectionWidthSchema = z.preprocess(
  value => value === '' || value == null ? undefined : value,
  z.enum(['full', 'golden']).optional(),
);
export type SectionWidth = z.infer<typeof sectionWidthSchema>;
