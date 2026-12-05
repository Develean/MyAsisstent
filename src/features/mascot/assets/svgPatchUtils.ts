/**
 * Pure cross-platform zero-rerender SVG mutation helpers for AikoVectorRig:
 * - On Web (react-native-svg WebShape / SVGElement): unwraps `node.elementRef.current`
 *   and mutates DOM attributes directly at locked 60-120fps (bypassing WebShape.setNativeProps
 *   which ignores top-level non-style props like `d`, `matrix`, `opacity`, `cx`, `cy`, `r`).
 * - On Native (react-native-svg Fabric/Paper): calls `setNativeProps` with properly typed
 *   numbers and affine `[a, b, c, d, e, f]` transform matrices.
 */

export function buildAffineMatrix(
  tx: number,
  ty: number,
  rotDeg = 0,
  sx = 1,
  sy = 1,
  ox = 0,
  oy = 0
): [number, number, number, number, number, number] {
  const rad = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const a = cos * sx;
  const b = sin * sx;
  const c = -sin * sy;
  const d = cos * sy;
  const e = tx + ox - (a * ox + c * oy);
  const f = ty + oy - (b * ox + d * oy);
  return [a, b, c, d, e, f];
}

export function resolveSvgDomElement(
  node: any
): { setAttribute: (k: string, v: string) => void } | null {
  if (!node) return null;
  if (typeof node.setAttribute === 'function') return node;
  if (node.elementRef?.current && typeof node.elementRef.current.setAttribute === 'function') {
    return node.elementRef.current;
  }
  return null;
}

export function patchSvgNode(node: any, props: Record<string, string | number>): void {
  if (!node) return;
  const domEl = resolveSvgDomElement(node);
  if (domEl) {
    for (const key in props) {
      domEl.setAttribute(key, String(props[key]));
    }
    return;
  }
  if (typeof node.setNativeProps === 'function') {
    node.setNativeProps(props);
  }
}

export function patchSvgTransform(
  node: any,
  tx: number,
  ty: number,
  rotDeg = 0,
  sx = 1,
  sy = 1,
  ox = 0,
  oy = 0,
  extra?: Record<string, string | number>
): void {
  if (!node) return;
  const m = buildAffineMatrix(tx, ty, rotDeg, sx, sy, ox, oy);
  const domEl = resolveSvgDomElement(node);
  if (domEl) {
    domEl.setAttribute(
      'transform',
      `matrix(${m[0].toFixed(4)} ${m[1].toFixed(4)} ${m[2].toFixed(4)} ${m[3].toFixed(4)} ${m[4].toFixed(2)} ${m[5].toFixed(2)})`
    );
    if (extra) {
      for (const k in extra) domEl.setAttribute(k, String(extra[k]));
    }
    return;
  }
  if (typeof node.setNativeProps === 'function') {
    node.setNativeProps({ matrix: m, ...extra });
  }
}

