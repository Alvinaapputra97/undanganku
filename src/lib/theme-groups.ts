export function groupThemesByCategory<T extends { category: { name: string } }>(
  themes: T[],
) {
  return themes.reduce<Record<string, T[]>>((groups, theme) => {
    (groups[theme.category.name] ??= []).push(theme);
    return groups;
  }, {});
}
