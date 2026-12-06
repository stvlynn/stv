import type { Locale } from '@stv/i18n';
import type { Font } from 'satori-worker/standalone';

/**
 * The site's faces, cut by Google Fonts to the characters a card uses. The
 * site self-hosts these families from fontsource; Google serves the same
 * upstream fonts, subset per request (`text=`), which keeps the Worker free
 * of the multi-megabyte CJK files. Variable axes are pinned in the request,
 * since satori draws a variable font at its default instance.
 */
interface Face {
  name: string;
  /** The `family` parameter of the css2 API, axes included. */
  family: string;
}

const facesFor = (locale: Locale): Record<Role, Face[]> => {
  const serif =
    locale === 'ja'
      ? [
          { name: 'Noto Serif JP', family: 'Noto Serif JP:wght@500' },
          { name: 'Noto Serif SC', family: 'Noto Serif SC:wght@500' },
        ]
      : [
          { name: 'Noto Serif SC', family: 'Noto Serif SC:wght@500' },
          { name: 'Noto Serif JP', family: 'Noto Serif JP:wght@500' },
        ];
  const sans =
    locale === 'ja'
      ? [
          { name: 'Noto Sans JP', family: 'Noto Sans JP:wght@500' },
          { name: 'Noto Sans SC', family: 'Noto Sans SC:wght@500' },
        ]
      : [
          { name: 'Noto Sans SC', family: 'Noto Sans SC:wght@500' },
          { name: 'Noto Sans JP', family: 'Noto Sans JP:wght@500' },
        ];
  return {
    display: [{ name: 'Fraunces', family: 'Fraunces:opsz,wght,SOFT,WONK@72,400,40,0' }, ...serif],
    label: [{ name: 'IBM Plex Sans', family: 'IBM Plex Sans:wght@500' }, ...sans],
  };
};

export type Role = 'display' | 'label';

const CSS_API = 'https://fonts.googleapis.com/css2';
/** A day: the files behind a css2 URL do not change. */
const CACHE_SECONDS = 86_400;

async function faceFiles(face: Face, text: string): Promise<ArrayBuffer[]> {
  const url = `${CSS_API}?${new URLSearchParams({ family: face.family, text })}`;
  // Without a browser user agent the API answers with TrueType, which satori reads.
  const css = await fetch(url, { cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true } });
  if (!css.ok) throw new Error(`fonts: ${face.name} answered ${css.status}`);
  const sources = [...(await css.text()).matchAll(/src: url\(([^)]+)\) format\('truetype'\)/g)].map((match) => match[1]);
  if (!sources.length) return [];
  return Promise.all(
    sources.map(async (source) => {
      const file = await fetch(source, { cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true } });
      if (!file.ok) throw new Error(`fonts: ${face.name} file answered ${file.status}`);
      return file.arrayBuffer();
    }),
  );
}

/** Fonts for each role's text, and the `font-family` list naming them in order. */
export async function loadFonts(text: Record<Role, string>, locale: Locale): Promise<{ fonts: Font[]; family: Record<Role, string> }> {
  const faces = facesFor(locale);
  const fonts: Font[] = [];
  const family = {} as Record<Role, string>;
  for (const role of Object.keys(faces) as Role[]) {
    const chars = [...new Set(text[role].replace(/\s/g, ''))].join('');
    const names: string[] = [];
    await Promise.all(
      faces[role].map(async (face, order) => {
        const name = `${role} ${face.name}`;
        const loaded = await faceFiles(face, chars);
        if (!loaded.length) return;
        for (const data of loaded) fonts.push({ name, data, weight: 400, style: 'normal' });
        names[order] = JSON.stringify(name);
      }),
    );
    family[role] = names.filter(Boolean).join(', ');
  }
  return { fonts, family };
}
