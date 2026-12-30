import { assetUrl } from '@dekui/ui-framework/theme';

const NS = 'http://www.w3.org/2000/svg';

/** One Tabler icon out of assets/icons.svg, drawn in the colour and size of the text. */
export function glyph(name: string): SVGSVGElement {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'glyph');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(NS, 'use');
    use.setAttribute('href', `${assetUrl('icons.svg')}#${name}`);
    svg.append(use);
    return svg;
}
