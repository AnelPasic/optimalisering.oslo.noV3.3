interface MenuLink { label: string; href: string }
interface MenuColumn { links: readonly MenuLink[] }
interface MenuItem extends MenuLink {
  children?: readonly MenuLink[];
  links?: readonly MenuLink[];
  columns?: readonly MenuColumn[];
  mega?: { columns: readonly MenuColumn[] };
}

export function navigationLabel(items: readonly MenuItem[], href: string): string | undefined {
  const path = (value: string) => value.replace(/\/$/, '') || '/';
  const matches = (link: MenuLink) => !/[?#]/.test(link.href) && path(link.href) === path(href);
  const primary = items.find(matches);
  if (primary) return primary.label;

  for (const item of items) {
    const columns = item.mega?.columns ?? item.columns;
    const links = columns?.flatMap(column => column.links) ?? item.children ?? item.links;
    const child = links?.find(matches);
    if (child) return child.label;
  }
}
