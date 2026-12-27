import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import YAML from 'yaml';
import { homeSectionDataSchema } from '../src/lib/home-section-data.ts';
import { sectionDefaultsAt } from '../src/lib/section-appearance.ts';
import { actionClasses, buttonChoice } from '../src/lib/section-buttons.ts';
import { resolveHeadingAlignment } from '../src/lib/heading-alignment.ts';
import { resolveSectionSurface } from '../src/lib/surface.ts';
import { projectSelectedLinks } from '../src/lib/cms-link-choice.ts';
import { assertPreservedContent, cmsJsonSave, entryForFile } from './helpers/pages-cms-json.ts';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const header = read('src/content/site-chrome/header.json');
const footer = read('src/content/site-chrome/footer.json');
const appearance = read('src/content/site-chrome/appearance.json');
const home = read('src/content/pages/home.json');
const cms = YAML.parse(readFileSync('../.pages.yml', 'utf8'));
const headerEntry = entryForFile(cms, 'app/src/content/site-chrome/header.json');
const footerEntry = entryForFile(cms, 'app/src/content/site-chrome/footer.json');
const appearanceEntry = entryForFile(cms, 'app/src/content/site-chrome/appearance.json');
const schema = homeSectionDataSchema.shape.chrome;
const combined = (h: typeof header = header, f: typeof footer = footer, a: typeof appearance = appearance) =>
  projectSelectedLinks({...h, ...f, themes: a.themes, headerOptions: {...h.headerOptions, showThemeSwitch: a.showThemeSwitch}});

test('Global CMS editors are distinct from home and content masters', () => {
  const group = cms.content.find((x: any) => x.name === 'globalUi');
  assert.equal(group.label, 'Globale Elementer');
  assert.deepEqual(group.items.map((x:any)=>x.label), ['URL-viderekoblinger', 'Toppmeny', 'Tema og utseende', 'Footer']);
  assert.equal(cms.content.find((x:any)=>x.name==='globalElements')?.label,'Global Innhold');
  for (const entry of [headerEntry, footerEntry, appearanceEntry]) assert.equal(entry?.type, 'file');
  assert.equal(entryForFile(cms,'app/src/content/pages/home.json').fields.some((x:any)=>x.name==='homepage'),false);
  assert.equal(Object.hasOwn(home, 'homepage'), false);
  assert.ok(schema.safeParse(combined()).success);
});

test('Header keeps current navigation controls and CTA, but no theme code or toggle', () => {
  assert.equal(Object.hasOwn(header, 'themes'), false);
  assert.equal(Object.hasOwn(header.headerOptions, 'showThemeSwitch'),false);
  const options = headerEntry.fields.find((x:any)=>x.name==='headerOptions');
  for (const key of ['sticky','showLanguageSwitch','showSearch','showCta'])
    assert.equal(options.fields.find((x:any)=>x.name===key)?.type,'boolean');
  assert.equal(options.fields.some((x:any)=>x.name==='showThemeSwitch'), false);
  assert.equal(headerEntry.fields.some((x:any)=>x.name==='themes'),false);
  const cta = headerEntry.fields.find((x:any)=>x.name==='assessmentLink');
  assert.deepEqual(cta.fields.map((x:any)=>x.name), ['label','suggestedHref','href','iconName','buttonRadius','variant']);
  const edited = {...header, assessmentLink: {...header.assessmentLink, buttonRadius: 'rounded-full'}};
  const saved = JSON.parse(cmsJsonSave(header,edited,headerEntry,cms));
  assert.equal(schema.parse(combined(saved)).assessmentLink.buttonRadius, 'rounded-full');
});

test('CMS chrome color pairs are optional and survive a save in their own files', () => {
  const options = headerEntry.fields.find((field:any)=>field.name==='headerOptions');
  assert.equal(options.fields.find((field:any)=>field.name==='surface')?.component,'surfaceChoice');
  assert.equal(footerEntry.fields.find((field:any)=>field.name==='footerSurface')?.component,'surfaceChoice');
  const editedHeader = {...header, headerOptions: {...header.headerOptions, surface:'primary'}};
  const editedFooter = {...footer, footerSurface:'info'};
  const savedHeader = JSON.parse(cmsJsonSave(header,editedHeader,headerEntry,cms));
  const savedFooter = JSON.parse(cmsJsonSave(footer,editedFooter,footerEntry,cms));
  const chrome = schema.parse(combined(savedHeader,savedFooter));
  assert.equal(chrome.headerOptions.surface,'primary');
  assert.equal(chrome.footerSurface,'info');
  const legacyFooter = {...footer};
  delete legacyFooter.footerSurface;
  assert.equal(schema.parse(combined(header,legacyFooter)).footerSurface,undefined);
  assert.equal(schema.safeParse(combined(savedHeader,{...savedFooter,footerSurface:'#fff'})).success,false);
});

test('CMS saves the grouped position controls and preserves other saved slot values', () => {
  const field=appearanceEntry.fields.find((field:any)=>field.name==='sectionDefaults');
  assert.equal(field.label,'Standardfarge - Justering og Knapper');
  assert.deepEqual(field.fields.map((item:any)=>item.name),['first','second','third','fourth','fifth']);
  assert.ok(field.fields.every((item:any)=>item.component==='sectionPositionAppearance'));
  assert.deepEqual(cms.components.sectionPositionAppearance.fields.map((item:any)=>item.name),['surface','headingAlign','buttonStyle','boxButtonStyle']);
  const second={...appearance.sectionDefaults?.second,surface:'accent',headingAlign:'left',buttonStyle:'btn-primary',boxButtonStyle:'btn-outline'};
  const edited={...appearance,sectionDefaults:{...appearance.sectionDefaults,second}};
  const saved=JSON.parse(cmsJsonSave(appearance,edited,appearanceEntry,cms));
  assertPreservedContent(edited.sectionDefaults,saved.sectionDefaults);
  const chrome=schema.parse({...combined(),sectionDefaults:saved.sectionDefaults});
  const defaults=sectionDefaultsAt(chrome,1);
  assert.equal(resolveSectionSurface('default',defaults?.surface),second.surface);
  assert.equal(resolveHeadingAlignment('default',defaults?.headingAlign),'left');
  assert.equal(actionClasses(buttonChoice('default',defaults?.buttonStyle) ?? 'link'),'btn btn-primary');
  assert.equal(buttonChoice('btn-info',defaults?.boxButtonStyle),'btn-info');
  assert.equal(sectionDefaultsAt(chrome,5),undefined);
  assert.equal(schema.safeParse({...combined(),sectionDefaults:{second:{buttonStyle:'custom'}}}).success,false);
});

test('Legacy color and alignment fill missing fields and explicit Standard clears their effect', () => {
  const legacy={sectionSurfaceDefaults:{second:'info'},sectionAlignmentDefaults:{second:'left'}};
  const old=sectionDefaultsAt(schema.parse({...combined(),...legacy}),1);
  assert.equal(old?.surface,'info');
  assert.equal(old?.headingAlign,'left');
  const current=sectionDefaultsAt(schema.parse({...combined(),...legacy,sectionDefaults:{second:{surface:'default',headingAlign:'default'}}}),1);
  assert.equal(current?.surface,'default');
  assert.equal(current?.headingAlign,'default');
});

test('Independent header CMS edit preserves OWNER menu and separate appearance and footer', () => {
  const edited = structuredClone(header);
  edited.headerOptions.sticky = !header.headerOptions.sticky;
  edited.assessmentLink = {...edited.assessmentLink,label:'Kontakt oss',suggestedHref:'',href:'/kontakt/',variant:'secondary'};
  const saved = JSON.parse(cmsJsonSave(header,edited,headerEntry,cms));
  assertPreservedContent(edited, saved);
  const chrome = schema.parse(combined(saved));
  assert.equal(chrome.headerOptions.sticky, edited.headerOptions.sticky);
  assert.equal(chrome.assessmentLink.label, edited.assessmentLink.label);
  assert.equal(chrome.assessmentLink.href, edited.assessmentLink.href);
  assert.equal(chrome.assessmentLink.variant, edited.assessmentLink.variant);
  assert.equal(chrome.assessmentLink.iconName, header.assessmentLink.iconName || undefined);
  assert.deepEqual(read('src/content/site-chrome/appearance.json'), appearance);
  assert.deepEqual(read('src/content/site-chrome/footer.json'), footer);
  assert.deepEqual(read('src/content/pages/home.json'), home);
});

test('Appearance owns the full owner-authored Light and sunset Dark blocks and switch visibility', async () => {
  const {parseDaisyTheme} = await import('../src/lib/site-chrome-theme.ts');
  assert.equal(typeof appearance.showThemeSwitch, 'boolean');
  assert.equal(parseDaisyTheme(appearance.themes.lightCss,'light').name,'optimalisering');
  assert.equal(parseDaisyTheme(appearance.themes.darkCss,'dark').name,'sunset');
  assert.equal(appearance.themes.defaultMode,'light');
  const show = appearanceEntry.fields.find((x:any)=>x.name==='showThemeSwitch');
  assert.equal(show.type,'boolean');
  const fields = appearanceEntry.fields.find((x:any)=>x.name==='themes').fields;
  assert.equal(fields.find((x:any)=>x.name==='lightCss')?.type,'text');
  assert.equal(fields.find((x:any)=>x.name==='darkCss')?.type,'text');
  const edited = structuredClone(appearance);
  edited.showThemeSwitch = !appearance.showThemeSwitch;
  edited.themes.lightLabel = 'Lys';
  const saved = JSON.parse(cmsJsonSave(appearance,edited,appearanceEntry,cms));
  assertPreservedContent(edited,saved);
  assert.equal(schema.parse(combined(header,footer,saved)).headerOptions.showThemeSwitch, edited.showThemeSwitch);
  assert.equal(saved.themes.darkCss,appearance.themes.darkCss);
  assert.ok(schema.safeParse(combined(header,footer,saved)).success);
  assert.deepEqual(read('src/content/site-chrome/header.json'),header);
});

test('Four optional logo uploads are isolated by Header/Footer and validate local brand assets', () => {
  const media = cms.media.find((x:any)=>x.name==='brandLogos');
  assert.equal(media.input,'app/public/images/branding');
  assert.equal(media.output,'/images/branding');
  for(const ext of ['svg','png','webp','jpg','jpeg','avif']) assert.ok(media.extensions.includes(ext),ext);
  for(const field of ['logoLight','logoDark']) {
    const x=headerEntry.fields.find((x:any)=>x.name===field);
    assert.equal(x?.type,'image');
    assert.equal(x.options.media,'brandLogos');
    assert.equal(footerEntry.fields.some((x:any)=>x.name===field),false);
  }
  for(const field of ['footerLogoLight','footerLogoDark']) {
    const x=footerEntry.fields.find((x:any)=>x.name===field);
    assert.equal(x?.type,'image');
    assert.equal(x.options.media,'brandLogos');
    assert.equal(headerEntry.fields.some((x:any)=>x.name===field),false);
  }
  const h=structuredClone(header);h.logoLight='/images/branding/header-light.svg';h.logoDark='/images/branding/header-dark.webp';
  const f=structuredClone(footer);f.footerLogoLight='/images/branding/footer-light.png';f.footerLogoDark='/images/branding/footer-dark.svg';
  assert.ok(schema.safeParse(combined(h,f)).success);
  assert.equal(schema.safeParse(combined({...h,logoDark:'https://evil.test/x.svg'},f)).success,false);
  assert.equal(schema.safeParse(combined(h,{...f,footerLogoDark:'//evil.test/x.svg'})).success,false);
  const editedHeader = JSON.parse(cmsJsonSave(header,h,headerEntry,cms));
  const editedFooter = JSON.parse(cmsJsonSave(footer,f,footerEntry,cms));
  assert.deepEqual(editedHeader.logoLight,h.logoLight);
  assert.deepEqual(editedFooter.footerLogoDark,f.footerLogoDark);
});

test('Header and Footer swap uploaded logo variants with existing theme mode and safe fallbacks', () => {
  const headerAstro=readFileSync('src/components/HomeHeader.astro','utf8');
  const footerAstro=readFileSync('src/components/HomeFooter.astro','utf8');
  const css=readFileSync('src/styles/shared.css','utf8');
  for(const x of ['logoLight','logoDark'])assert.match(headerAstro,new RegExp('content\\.'+x));
  for(const x of ['footerLogoLight','footerLogoDark'])assert.match(footerAstro,new RegExp('content\\.'+x));
  assert.match(headerAstro,/svg viewBox="0 0 42 42"/);
  assert.match(footerAstro,/content\.brand\} \{content\.brandLocation/);
  assert.match(css,/html\[data-mws-theme-mode="dark"\] \.site-brand-image--light/);
  assert.match(css,/html\[data-mws-theme-mode="dark"\] \.site-brand-image--dark/);
  assert.match(css,/\.wordmark > span:not\(\.site-brand-image-pair\)/);
});

test('DaisyUI sun/moon uses real dark name, OS preference, and persistent manual choice', () => {
  const toggle=readFileSync('src/components/SiteChromeThemeSwitch.astro','utf8');
  const head=readFileSync('src/components/SiteChromeThemeHead.astro','utf8');
  const runtime=readFileSync('src/lib/site-chrome-theme-interactions.ts','utf8');
  assert.match(toggle,/swap-rotate/);
  assert.match(toggle,/class="theme-controller"/);
  assert.match(toggle,/value=\{darkName\}/);
  assert.match(head,/prefers-color-scheme: dark/);
  assert.match(runtime,/onSystemChange/);
  assert.match(runtime,/localStorage\.setItem\(preferenceKey, mode\)/);
});

test('Mobile-specific header Light/Dark logos upload separately and preserve owner desktop assets', () => {
  const allowed = ['/images/branding/mobile-light.svg', '/images/branding/mobile-dark.webp'];
  const edited = structuredClone(header);
  edited.mobileLogoLight = allowed[0];
  edited.mobileLogoDark = allowed[1];
  assert.equal(headerEntry.fields.find((field:any)=>field.name==='mobileLogoLight')?.type, 'image');
  assert.equal(headerEntry.fields.find((field:any)=>field.name==='mobileLogoDark')?.type, 'image');
  for (const key of ['mobileLogoLight', 'mobileLogoDark']) {
    assert.equal(headerEntry.fields.find((field:any)=>field.name===key)?.options?.media, 'brandLogos');
  }
  const saved = JSON.parse(cmsJsonSave(header,edited,headerEntry,cms));
  assert.deepEqual([saved.mobileLogoLight, saved.mobileLogoDark],allowed);
  assert.equal(saved.logoLight, header.logoLight);
  assert.equal(saved.logoDark, header.logoDark);
  assertPreservedContent(edited,saved);
  const chrome = schema.parse(combined(saved));
  assert.deepEqual([chrome.mobileLogoLight, chrome.mobileLogoDark], allowed);
  assert.equal(schema.safeParse(combined({...edited,mobileLogoDark:'//example.test/fake.svg'})).success,false);
  assert.deepEqual(read('src/content/site-chrome/footer.json'), footer);
  assert.deepEqual(read('src/content/site-chrome/appearance.json'), appearance);
});

test('Compact mobile logo is independent and theme-aware, with unchanged desktop and no-upload fallbacks', () => {
  const view = readFileSync('src/components/HomeHeader.astro','utf8');
  const css = readFileSync('src/styles/shared.css','utf8');
  assert.match(view,/Boolean\(content\.mobileLogoLight \|\| content\.mobileLogoDark\)/);
  assert.match(view,/class="site-brand-image-pair site-brand-image-pair--mobile"/);
  assert.match(view,/content\.mobileLogoLight \?\? content\.mobileLogoDark/);
  assert.match(view,/content\.mobileLogoDark \?\? content\.mobileLogoLight/);
  assert.match(view,/content\.logoLight \|\| content\.logoDark/);
  assert.match(view,/wordmark--has-mobile-logo/);
  assert.match(css,/\.site-brand-image-pair--mobile \{ display: none; \}/);
  assert.match(css,/@media \(max-width: 480px\)/);
  assert.match(css,/\.wordmark--has-mobile-logo > \.site-brand-image-pair--header/);
  assert.match(css,/\.wordmark--has-mobile-logo > svg/);
  assert.match(css,/html\[data-mws-theme-mode="dark"\] \.site-brand-image--dark/);
  assert.match(css,/max-width: 58px;/);
});

test('Footer Light/Dark logos inherit desktop Header logos unless specifically overridden', () => {
  const footerAstro = readFileSync('src/components/HomeFooter.astro', 'utf8');
  const pageCms = readFileSync('../.pages.yml', 'utf8');
  const lightRule = 'content.footerLogoLight ?? content.logoLight ?? content.footerLogoDark ?? content.logoDark';
  const darkRule = 'content.footerLogoDark ?? content.logoDark ?? content.footerLogoLight ?? content.logoLight';
  assert.ok(footerAstro.includes(lightRule), 'Footer must prefer explicit Light logo, then Header Light');
  assert.ok(footerAstro.includes(darkRule), 'Footer must prefer explicit Dark logo, then Header Dark');
  assert.match(footerAstro, /src=\{footerLogoLight \?\? footerLogoDark\}/);
  assert.match(footerAstro, /src=\{footerLogoDark \?\? footerLogoLight\}/);
  assert.doesNotMatch(footerAstro, /mobileLogo(?:Light|Dark)/);
  assert.match(pageCms, /Tomt felt bruker Light-logoen fra Toppmeny automatisk/);
  assert.match(pageCms, /Tomt felt bruker Dark-logoen fra Toppmeny automatisk/);
  // Uploaded client filenames are purposely not frozen as test fixtures.
});
