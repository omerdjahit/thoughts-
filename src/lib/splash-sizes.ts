/** iPhone launch screens in public/brand/splash/ (portrait): css width, css height, pixel ratio. */
export const SPLASH_SIZES: [number, number, number][] = [
  [440, 956, 3],
  [402, 874, 3],
  [420, 912, 3],
  [430, 932, 3],
  [393, 852, 3],
  [428, 926, 3],
  [390, 844, 3],
  [375, 812, 3],
  [414, 896, 3],
  [414, 896, 2],
  [414, 736, 3],
  [375, 667, 2],
];

export const startupImages = SPLASH_SIZES.map(([w, h, r]) => ({
  url: `/brand/splash/${w * r}x${h * r}.jpg`,
  media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)`,
}));
