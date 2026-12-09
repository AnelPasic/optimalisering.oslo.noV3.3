import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { pageSchema } from './lib/content-schema';
import { authorSchema } from './lib/article';
import { proofContentSchema } from './lib/proof';
import {readFileSync,readdirSync} from 'node:fs';
import {withContentDependencies} from './lib/content-dependencies';
import {readSharedContentSources} from './lib/shared-content.ts';

const pages = defineCollection({
  loader: withContentDependencies(glob({ pattern: '**/*.json', base: './src/content/pages' }),()=>{
    const directory=new URL('./content/global-elements/',import.meta.url);
    return [...readdirSync(directory).filter(file=>file.endsWith('.json')).sort().map(file=>[file,readFileSync(new URL(file,directory),'utf8')]),...readSharedContentSources()];
  }),
  schema: pageSchema,
});

const proofCases = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/proof' }),
  schema: proofContentSchema,
});

const authors = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/authors' }),
  schema: authorSchema,
});

export const collections = { pages, proofCases, authors };
