import satori from 'satori';
import sharp from 'sharp';
import { signatureArt } from '@shared/ui';
import { fitText, type TextFit } from '@shared/lib';
import { parseColor, rgba, shadowLayers, token } from '@app/styles/tokens';
import { OG_IMAGE_SIZE, type Card } from './card';
import { loadFonts, type LoadedFonts } from './fonts';
import { inset, squircle, type Box } from './squircle';
import background from './assets/background.jpg?inline';

/**
 * Renders a card as a JPEG. Text is laid out by satori; the Sunbeam
 * materials it cannot draw (continuous corners, the panel's layered shadow
 * and highlight, the signature) and the photo backdrop are a hand-written
 * SVG underneath, and sharp rasterizes the two together. Cards use the light
 * scheme: link previews are shown on surfaces the site does not control.
 */
const { width: WIDTH, height: HEIGHT } = OG_IMAGE_SIZE;
const MARGIN_X = 64;
const MARGIN_Y = 72;
const COLUMN_GAP = 56;
const FOOTER = 24;

/** Sunbeam's floating panel: 28px radius, 8px bezel around the content. */
const PANEL_RADIUS = 28;
const PANEL_INSET = 8;
const COVER = { width: 544, height: 306 };

const SIGNATURE_SMALL = 40;
const SIGNATURE_LARGE = 180;

/** Opacity of the background veil over the photo, at the text side and the far side. */
const VEIL = { text: [0.82, 0.4], site: [0.5, 0.5] } satisfies Record<string, [number, number]>;

const value = (name: string) => token('light', name);
const paint = (name: string) => rgba(parseColor(value(name)));
const fill = (name: string) => {
  const { r, g, b, alpha } = parseColor(value(name));
  return `fill="rgb(${r},${g},${b})" fill-opacity="${alpha}"`;
};
const stroke = (name: string) => {
  const { r, g, b, alpha } = parseColor(value(name));
  return `stroke="rgb(${r},${g},${b})" stroke-opacity="${alpha}"`;
};

const boxShadow = (name: string) =>
  shadowLayers(value(name))
    .map(({ x, y, blur, spread, color }) => `${x}px ${y}px ${blur}px ${spread}px ${rgba(parseColor(color))}`)
    .join(', ');

/** Sunbeam's `material-face`, raised: the topic pills on the site. */
const raisedFace = () => ({
  border: `1px solid ${paint('raised-edge')}`,
  backgroundImage: `linear-gradient(${paint('raised-face-from')}, ${paint('raised-face-to')})`,
  boxShadow: `inset 0 1px 0 ${paint('raised-highlight')}, ${boxShadow('raised-shadow')}`,
});

const titleSizes = {
  post: { sizes: [60, 54, 48, 42], lines: 3 },
  page: { sizes: [104, 88, 76, 64], lines: 2 },
};

/** A React element as a plain object, which satori takes without React. */
type Node = { type: string; key: null; props: { style?: Record<string, unknown>; children?: Node | string | Array<Node | string> } };
const div = (style: Record<string, unknown>, children?: Node['props']['children']): Node => ({
  type: 'div',
  key: null,
  props: { style: { display: 'flex', ...style }, children },
});

const footerTop = HEIGHT - MARGIN_Y - FOOTER;

function title(text: string, fit: TextFit, card: Card, fonts: LoadedFonts, width: number): Node {
  return div(
    {
      display: 'block',
      width,
      fontFamily: fonts.family.display,
      fontSize: fit.size,
      lineHeight: 1.12,
      letterSpacing: card.locale === 'en' ? -0.025 * fit.size : 0,
      color: paint('foreground'),
      lineClamp: fit.lines,
    },
    text,
  );
}

function textLayer(card: Card, fonts: LoadedFonts): Node[] {
  const label = { fontFamily: fonts.family.label, fontSize: 20 };
  if (card.kind === 'site') return [];
  if (card.kind === 'page') {
    const width = WIDTH - 2 * MARGIN_X - 120;
    return [
      div({ position: 'absolute', left: MARGIN_X, top: 0, height: HEIGHT, flexDirection: 'column', justifyContent: 'center' }, [
        title(card.title, fitText(card.title, width, titleSizes.page), card, fonts, width),
      ]),
    ];
  }
  const width = panelBox().x - COLUMN_GAP - MARGIN_X;
  return [
    div({ position: 'absolute', left: MARGIN_X, top: 0, height: HEIGHT, flexDirection: 'column', justifyContent: 'center', gap: 28 }, [
      title(card.title, fitText(card.title, width, titleSizes.post), card, fonts, width),
      div(
        { flexWrap: 'wrap', gap: 8, width },
        card.topics.map((topic) =>
          div({ height: 36, padding: '0 16px', borderRadius: 18, alignItems: 'center', ...raisedFace(), color: paint('foreground'), ...label, fontSize: 18 }, topic),
        ),
      ),
    ]),
    div(
      { position: 'absolute', left: MARGIN_X, top: footerTop, height: FOOTER, alignItems: 'center', gap: 12, ...label, color: paint('muted-foreground') },
      card.meta.flatMap((item, index) => [
        ...(index > 0 ? [div({ width: 4, height: 4, borderRadius: 2, backgroundColor: paint('faint') })] : []),
        div({}, item),
      ]),
    ),
  ];
}

const panelBox = (): Box => {
  const width = COVER.width + 2 * PANEL_INSET;
  const height = COVER.height + 2 * PANEL_INSET;
  return { x: WIDTH - MARGIN_X - width, y: (HEIGHT - height) / 2, width, height };
};

const signatureBox = (card: Card): Box => {
  const height = card.kind === 'site' ? SIGNATURE_LARGE : SIGNATURE_SMALL;
  const width = (height * signatureArt.width) / signatureArt.height;
  return card.kind === 'site'
    ? { x: (WIDTH - width) / 2, y: (HEIGHT - height) / 2, width, height }
    : { x: MARGIN_X, y: MARGIN_Y, width, height };
};

function signature(card: Card): string {
  const box = signatureBox(card);
  const scale = box.height / signatureArt.height;
  return `<g transform="translate(${box.x} ${box.y}) scale(${scale})">
    <path d="${signatureArt.ink}" ${fill('foreground')}/>
    <path d="${signatureArt.heart}" ${fill('signature-heart')}/>
  </g>`;
}

/**
 * The photo under a veil of the page background, heavier where text sits so
 * the title keeps its contrast.
 */
function backdrop(card: Card): string {
  const [textSide, farSide] = card.kind === 'site' ? VEIL.site : VEIL.text;
  return `<defs>
    <linearGradient id="og-veil" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${paint('background')}" stop-opacity="${textSide}"/>
      <stop offset="1" stop-color="${paint('background')}" stop-opacity="${farSide}"/>
    </linearGradient>
  </defs>
  <image href="${background}" width="${WIDTH}" height="${HEIGHT}" preserveAspectRatio="xMidYMid slice"/>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#og-veil)"/>`;
}

const grow = (box: Box, by: number): Box => inset(box, -by);
const move = (box: Box, x: number, y: number): Box => ({ ...box, x: box.x + x, y: box.y + y });

/** `material-panel` holding the cover: layered shadow, gradient face, edge, top highlight, image outline. */
async function coverPanel(cover: Buffer): Promise<string> {
  const panel = panelBox();
  const content = inset(panel, PANEL_INSET);
  const innerRadius = PANEL_RADIUS - PANEL_INSET;
  const image = await sharp(cover).resize(content.width, content.height, { fit: 'cover' }).png().toBuffer();

  const shadows = shadowLayers(value('panel-shadow')).map((layer, index) => {
    const shape = grow(move(panel, layer.x, layer.y), layer.spread);
    const { r, g, b, alpha } = parseColor(layer.color);
    return `<filter id="og-shadow-${index}" filterUnits="userSpaceOnUse" x="0" y="0" width="${WIDTH}" height="${HEIGHT}">
        <feGaussianBlur stdDeviation="${layer.blur / 2}"/>
      </filter>
      <path d="${squircle(shape, PANEL_RADIUS + layer.spread)}" fill="rgb(${r},${g},${b})" fill-opacity="${alpha}" filter="url(#og-shadow-${index})"/>`;
  });
  const face = squircle(panel, PANEL_RADIUS);
  const padding = inset(panel, 1);

  return `<defs>
      <linearGradient id="og-panel-face" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${paint('panel-face-from')}"/>
        <stop offset="1" stop-color="${paint('panel-face-to')}"/>
      </linearGradient>
      <clipPath id="og-panel-clip"><path d="${squircle(padding, PANEL_RADIUS - 1)}"/></clipPath>
      <clipPath id="og-cover-clip"><path d="${squircle(content, innerRadius)}"/></clipPath>
    </defs>
    ${shadows.join('\n')}
    <path d="${face}" fill="url(#og-panel-face)"/>
    <path clip-path="url(#og-panel-clip)" fill-rule="evenodd" ${fill('panel-highlight')}
      d="${squircle(padding, PANEL_RADIUS - 1)} ${squircle(move(padding, 0, 1), PANEL_RADIUS - 1)}"/>
    <path d="${squircle(inset(panel, 0.5), PANEL_RADIUS - 0.5)}" fill="none" ${stroke('panel-edge')}/>
    <image href="data:image/png;base64,${image.toString('base64')}" x="${content.x}" y="${content.y}" width="${content.width}" height="${content.height}" clip-path="url(#og-cover-clip)"/>
    <path d="${squircle(inset(content, 0.5), innerRadius - 0.5)}" fill="none" ${stroke('image-outline')}/>`;
}

async function decor(card: Card): Promise<string> {
  const layers = [backdrop(card)];
  if (card.kind === 'post') layers.push(await coverPanel(card.cover));
  layers.push(signature(card));
  return layers.join('\n');
}

function cardText(card: Card): Parameters<typeof loadFonts>[0] {
  switch (card.kind) {
    case 'site':
      return {};
    case 'page':
      return { display: card.title };
    case 'post':
      return { display: card.title, label: [...card.meta, ...card.topics].join('') };
  }
}

export async function renderOgImage(card: Card): Promise<Buffer> {
  const fonts = await loadFonts(cardText(card), card.locale);
  const text = await satori(div({ position: 'relative', width: WIDTH, height: HEIGHT }, textLayer(card, fonts)), {
    width: WIDTH,
    height: HEIGHT,
    fonts: fonts.fonts,
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
    ${await decor(card)}
    ${text}
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}
