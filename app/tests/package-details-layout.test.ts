import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {groupPackageServices} from '../src/lib/package-service-groups.ts';

const markup=readFileSync('src/components/PackageSection.astro','utf8');
const data=JSON.parse(readFileSync('src/content/global-elements/priser.json','utf8')).content;

test('Bestill is followed by one native Mer om pakken disclosure containing all lower copy',()=>{
  const tokens=[".filter(group => group.label !== 'Systemer')","<PackageOrder item={item}",'<details class="package-details">','class="package-situations"','class="package-fit-goals"',"group.label === 'Systemer'",'Systemer inkludert'];
  const positions=tokens.map(token=>markup.indexOf(token));
  assert.ok(positions.every((x,i)=>x>=0&&(i===0||x>positions[i-1])),JSON.stringify(positions));
  const details=markup.match(/<details class="package-details">([\s\S]+?)<\/details>/)?.[1];
  assert.ok(details,'Mer om pakken starts closed in the shared package renderer');
  assert.match(details,/\{item\.scope && <div class="package-scope">/);
  assert.match(details,/\{item\.priceNote && <EditorialText class="package-price-note" text=\{item\.priceNote\} \/>/);
  assert.equal(data.items.length,3);
  for(const item of data.items)assert.ok(item.detailLink.label.trim(), 'CMS controls the new disclosure heading');
});
test('Systemer flyttes bare i visningen, uten å miste eller kopiere ikondata',()=>{
  for(const item of data.items){
    const groups=groupPackageServices(item.iconItems);
    const visible=groups.filter(group=>group.label!=='Systemer');
    const hidden=groups.filter(group=>group.label==='Systemer');
    assert.equal(visible.flatMap(group=>group.items).length+hidden.flatMap(group=>group.items).length,item.iconItems.length);
    assert.equal(new Set([...visible,...hidden].flatMap(group=>group.items)).size,item.iconItems.length);
    assert.equal(hidden.length,1,'Each current package has a Systemer group');
    assert.equal(hidden[0].items.length,4);
  }
});

test('Accordion CSS does not override the original goal and service icon list styling',()=>{
  const css=readFileSync('src/styles/compositions/package.css','utf8');
  assert.ok(css.includes('.package-detail > ul { padding-left: 18px; }'),'Generic indent is limited to direct detail lists');
  assert.ok(css.includes('.package-detail > ul li + li { margin-top: 12px; }'),'Generic spacing excludes nested goals and icons');
  assert.ok(css.includes('.package-situations ul { padding-left: 0; list-style: none;'),'Goals retain no indentation');
  assert.ok(css.includes('.package-situations li + li { margin-top: 7px; }'),'Goals retain original vertical rhythm');
  assert.ok(css.includes('.package-icon-items { list-style: none; padding: 0; display: flex; flex-wrap: wrap;'),'Icons retain original two-column flex layout');
  assert.ok(css.includes('.package-detail .package-block-heading { color: var(--ink); }'),'Expanded headings retain card text color');
  assert.ok(css.includes('.package-detail .package-icon-items { color: var(--ink); }'),'Expanded service labels retain card text color');
});
