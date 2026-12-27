/** Paths of folders or documents (without `.md`) under `src/content/blog`. */
export type SidebarItem = string | { path: string; items: SidebarItem[] };

export const sidebar: SidebarItem[] = [{ path: '개발', items: ['개발/블로그 만들기'] }, '회고'];
