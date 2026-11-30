/**
 * The window sizes the UX walker photographs: two phones (the narrow one at twice the pixel density, as a real phone draws), two
 * desktops and a Discord pop-out window (a small landscape window, under the 60 rem break where drawers become pages).
 */
export const SIZES = {
  'phone-360': { width: 360, height: 640, dpr: 2, phone: true },
  'phone-412': { width: 412, height: 915, dpr: 1, phone: true },
  popout: { width: 800, height: 480, dpr: 1, phone: false },
  desktop: { width: 1440, height: 900, dpr: 1, phone: false },
  hd: { width: 1920, height: 1080, dpr: 1, phone: false },
};
