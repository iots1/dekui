import { assetUrl } from '@dekui/ui-framework/theme';

import { SVG_NAMESPACE } from './constants/glyph.constants.ts';

/** One Tabler icon out of assets/icons.svg, drawn in the colour and size of the text. */
export function glyph(name: string): SVGSVGElement {
    const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
    svg.setAttribute('class', 'glyph');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(SVG_NAMESPACE, 'use');
    use.setAttribute('href', `${assetUrl('icons.svg')}#${name}`);
    svg.append(use);
    return svg;
}
