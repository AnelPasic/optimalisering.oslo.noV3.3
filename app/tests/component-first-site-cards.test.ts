import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=(path:string)=>readFileSync(path,'utf8');
test('MWS #26 Oslo pilot: all ordinary section items use native ContentCard',()=>{
 const home=read('src/components/HomeSection.astro');
 const card=read('src/components/ContentCard.astro');
 const content=read('src/components/CardContent.astro');
 const decorations=read('src/components/CardDecorations.astro');
 assert.match(card,/<CardContent \{\.\.\.contentProps\}/,'the shared heading/description must be rendered');
 assert.match(card,/Astro\.slots\.has\('icon'\)/);
 assert.match(card,/<slot name="icon" slot="icon"\s*\/>/);
 assert.match(content,/<slot name="icon" slot="icon"\s*\/>/);
 for(const part of [content,decorations])assert.match(part,/: <slot name="icon"\s*\/>/);
 const ordinary=read('src/components/ContentSection.astro');
 assert.match(ordinary,/section.items.map\(\(item, i\) => <ContentCard/,'section cards must share the native renderer');
 const project=read('src/styles/project.css');
 assert.match(home,/section.items.map\(\(item, index\) => \{/);
 assert.match(home,/<ContentCard[^>]+linkVariant=\{boxLinkVariant/);
 assert.doesNotMatch(home,/\{card:cards&&/);
 assert.doesNotMatch(project,/\.info-item\.card\s*\{/,'legacy duplicate card padding must retire');
 for(const part of ['card-body','card-actions','linkVariant','actionClasses(action)','transparent'])assert.ok(card.includes(part),part);
 assert.match(content,/<h3\b[^>]*'card-title'/);
 assert.doesNotMatch(home,/info-item|item\.boxVariant/);
});
test('MWS #26 Oslo pilot: package shells are daisyUI and complex offer internals remain unchanged',()=>{
 const markup=read('src/components/PackageSection.astro');
 const css=read('src/styles/compositions/package.css');
 assert.match(markup,/card card-border min-w-0/);
 assert.match(markup,/\?'is-recommended bg-base-300 border-2 border-secondary':'bg-base-100 border-base-300'/);
 assert.match(markup,/is-recommended bg-base-300 border-2 border-secondary/);
 assert.match(markup,/<div class="card-body min-w-0 gap-0">/);
 for(const part of ['<PackageOrder item={item}','class="package-details"','<Visual kind={item.visual}','item.price','item.compact.situations','item.iconItems'])assert.ok(markup.includes(part),part);
 for(const bad of [
 '.site-shell .package-offer .package-card { background:',
 '.site-shell .package-offer .package-card { min-height: 770px; padding:',
 '.site-shell .package-card { background:',
 '.site-shell .package-card.is-recommended { border-top-color:',
 ])assert.ok(!css.includes(bad),'parallel card paint/padding should be removed: '+bad);
 assert.match(css,/\.site-shell \.package-offer \.package-card \{ min-height: 770px; \}/,'pricing min-height is a permitted business-specific layout');
 assert.match(css,/\.package-order-inline/,'specialized pricing behavior is preserved');
});

test('Homepage, Synlighet and ordinary sections share the same card and heading fields',()=>{
 const homepage=read('src/components/HomepageBlock.astro');
 const sections=read('src/components/HomeSection.astro')+read('src/components/ContentSection.astro');
 const card=read('src/components/ContentCard.astro')+read('src/components/CardContent.astro');
 assert.match(homepage,/<ContentCard[\s\S]*?title=\{item.discipline\}[\s\S]*?headline=\{item.title\}/);
 assert.match(homepage,/selectorSurfaces.*\['info', 'base-300', 'secondary'\]/);
 assert.equal([...sections.matchAll(/headline=\{item.headline\}/g)].length,2);
 assert.match(card,/surfaceClasses\(selected\)/);
 assert.match(card,/text=\{heading \|\| title\}/);
 assert.doesNotMatch(sections,/SynlighetChoiceCards/);
});

test('calculator uses matching daisyUI surface/content pairs, not fixed light text or chart ink',()=>{
 const view=read('src/components/HomeLeverage.astro');
 const css=read('src/styles/compositions/calculator.css');
 for(const pair of ['bg-secondary text-secondary-content','bg-base-200 text-base-content','bg-accent text-accent-content','scenario-chart bg-base-200 text-base-content'])
  assert.ok(view.includes(pair),'Missing calculator semantic color pair: '+pair);
 assert.doesNotMatch(css,/color:\s*var\(--color-base-100\)/,'section background must not use base-100 as foreground');
 assert.doesNotMatch(css,/background:\s*var\(--color-accent\)/,'result card colors should come from daisyUI');
 assert.doesNotMatch(view,/#(?:[0-9a-fA-F]{3,8})\b/,'hardcoded chart ink needs theme tokens');
 assert.doesNotMatch(view,/color:\s*#[a-fA-F0-9]+/,'hardcoded calculator text must be removed');
 for(const color of ['--color-base-content','--color-base-300','--color-primary'])
  assert.ok(view.includes(color),'missing theme-derived SVG presentation token: '+color);
});
