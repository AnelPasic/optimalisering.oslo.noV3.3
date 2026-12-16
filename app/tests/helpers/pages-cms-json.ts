import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
// JSON-only Pages-CMS-equivalent fixture, not an authenticated save.
// Verified against pages-cms/pages-cms 6f4e860a35d934406580287e7042e5e111e207a1:
// files/[path]/route.ts validates declared fields, merges objects, replaces arrays,
// sanitizes empty values, and serializes JSON with two-space indentation.
export function resolveField(field: any, components: any): any {
  return field.component ? { ...components[field.component], ...field } : field;
}

function cmsEntries(items: any[]): any[] {
  return items.flatMap(entry => entry.type === 'group' ? cmsEntries(entry.items) : [entry]);
}

export function homepageBlockEditor(cms: any, type: string): any {
  const block = cmsEntries(cms.content).find(entry =>
    entry.type === 'file' && entry.path?.startsWith('app/src/content/global-elements/') &&
    entry.fields?.find((field: any) => field.name === '_block')?.default === type
  );
  if (!block) throw new Error('Missing global Pages CMS editor for ' + type);
  return resolveField(block.fields.find((f: any) => f.name === 'content'), cms.components);
}

// Only real page-local data: a global placement is deliberately not an editable master.
export function sectionRecords(page:any):any[]{return Object.values<any>(page.sections??[]);}
export function localHomeFixture(){
 const page=JSON.parse(readFileSync('src/content/pages/home.json','utf8'));
 const content=JSON.parse(readFileSync('src/content/global-elements/mekanisme.json','utf8'));
 Object.assign(content,{id:'cms-local-fixture',uid:randomUUID()});
 page.sections=[content,...page.sections];
 return page;
}

const empty = (value: any): boolean => value == null || value === '' ||
  (typeof value === 'object' && Object.values(value).every(empty));

// Independent raw-content oracle: schema parsing must not hide lost unknown keys.
export function assertPreservedContent(expected: any, actual: any, path = '$'): void {
  if (actual === undefined && empty(expected)) return; // documented CMS empty cleanup
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object' || Array.isArray(actual) !== Array.isArray(expected)) throw new Error(path + ': nonempty content lost');
    if (Array.isArray(expected) && actual.length !== expected.length) throw new Error(path + ': list length changed');
    for (const key of Object.keys(expected)) assertPreservedContent(expected[key], actual[key], path + '.' + key);
    for (const key of Object.keys(actual)) if (!(key in expected)) throw new Error(path + '.' + key + ': unexpected content');
  } else if (expected !== actual) throw new Error(path + ': content changed');
}

// Supported JSON field subset: required values, optional empty objects, list bounds.
// Pages CMS performs its full field-type validation in the authenticated save.
export function validateCmsForm(value: any, fields: any[], components: any, path = '$'): void {
  for (const definition of fields) {
    const field = resolveField(definition, components), input = value[field.name], fieldPath = path + '.' + field.name;
    if (field.required && (input == null || input === '' || (Array.isArray(input) && input.length === 0))) throw new Error(fieldPath + ': required');
    if (input == null || (!field.required && field.type === 'object' && empty(input))) continue;
    if (field.pattern && typeof input === 'string' && !new RegExp(field.pattern).test(input)) throw new Error(fieldPath + ': pattern');
    if (field.type === 'select' && input !== '' && !field.options.values.some((choice: any) => (typeof choice === 'string' ? choice : choice.name) === input)) throw new Error(fieldPath + ': select choice');
    if (field.list) {
      if (!Array.isArray(input)) throw new Error(fieldPath + ': expected list');
      const min = field.list.min ?? 0, max = field.list.max ?? Infinity;
      if (input.length < min || input.length > max) throw new Error(fieldPath + ': list bounds');
      input.forEach((item: any, index: number) => {
        if (field.required && empty(item)) throw new Error(fieldPath + '.' + index + ': required');
        if (field.type === 'object' && !empty(item)) validateCmsForm(item, field.fields, components, fieldPath + '.' + index);
        if (field.type === 'block' && !empty(item)) validateCmsForm(item, blockFields(item, field, components), components, fieldPath + '.' + index);
      });
    } else if (field.type === 'object') validateCmsForm(input, field.fields, components, fieldPath);
    else if (field.type === 'block') validateCmsForm(input, blockFields(input, field, components), components, fieldPath);
  }
}

function blockFields(value: any, field: any, components: any): any[] {
  const key = field.blockKey ?? '_block';
  const block = field.blocks.find((block: any) => block.name === value[key]);
  if (!block) throw new Error(field.name + ': unknown block type');
  return resolveField(block, components).fields;
}

function project(value: any, fields: any[], components: any): any {
  return Object.fromEntries(fields.filter(field => value[field.name] !== undefined).map(definition => {
    const field = resolveField(definition, components), input = value[field.name];
    const item = (value: any) => field.type === 'block' && value ? { [field.blockKey ?? '_block']: value[field.blockKey ?? '_block'], ...project(value, blockFields(value, field, components), components) }
      : field.type === 'object' && value ? project(value, field.fields, components)
      : field.type === 'reference' && field.options?.multiple ? (Array.isArray(value) ? value : [value]) : value;
    return [field.name, field.list ? input.map(item) : item(input)];
  }));
}

function merge(original: any, edit: any): any {
  const result = structuredClone(original);
  for (const [key, value] of Object.entries(edit)) {
    result[key] = value && typeof value === 'object' && !Array.isArray(value)
      ? merge(result[key] ?? {}, value) : structuredClone(value);
  }
  return result;
}

function sanitize(value: any): any {
  const empty = (value: any) => value == null || value === '';
  if (Array.isArray(value)) return value.map(sanitize).filter(value => !empty(value));
  if (value && typeof value === 'object') {
    const result = Object.fromEntries(Object.entries(value).map(([key, value]) => [key, sanitize(value)]));
    return Object.fromEntries(Object.entries(result).filter(([, value]) => !empty(value) && !(typeof value === 'object' && Object.keys(value).length === 0)));
  }
  return value;
}

export function cmsJsonSave(original: any, form: any, entry: any, cms: any): string {
  validateCmsForm(form, entry.fields, cms.components);
  const declared = project(form, entry.fields, cms.components);
  const saved = cms.settings.content.merge ? merge(original, declared) : declared;
  return JSON.stringify(sanitize(saved), null, 2);
}

export function entryForFile(cms: any, path: string): any {
  return cmsEntries(cms.content).filter((entry: any) => entry.type === 'file' ? entry.path === path
    : entry.type === 'collection' && path.startsWith(entry.path + '/') &&
      (entry.subfolders !== false || !path.slice(entry.path.length+1).includes('/')) &&
      !(entry.exclude ?? []).includes(path.slice(entry.path.length + 1)))
   .sort((a:any,b:any)=>(b.path?.length??0)-(a.path?.length??0))[0];
}
