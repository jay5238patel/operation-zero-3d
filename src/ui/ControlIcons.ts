const SVG_PATHS: Record<string, string> = {
  // BGMI/PUBG-style unmistakable on-foot silhouettes
  jump: '<circle cx="12.5" cy="4.2" r="2.1"/>'
    + '<path d="M8.8 9.2 12.2 7l2.9 1.6 3.1 2.2-1.2 1.6-2.4-1.6-1 1.4 2.8 2.8-2.5 3.6-1.8-1.2 1.8-2.5-2.1-2-1.7 2.5L7.6 18l-1.5-1.4 2.5-2.9 1.4-2.3-1.4-1.1Z"/>'
    + '<path d="M4.5 21h15" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" opacity=".55"/>',
  crouch: '<circle cx="13" cy="5.6" r="2.1"/>'
    + '<path d="M9.6 10.6 12.8 8.7l2.8 1.4 2.5 3.1-1.5 1.2-1.8-2.1-1.3 1.4 2.4 2.4v4.4h-2.1v-3.3l-2.3-2.1-1.4 2.5-2.8 2.9-1.5-1.5 2.4-2.5 1-2.5-.8-1.4Z"/>'
    + '<path d="M4.5 21h15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".45"/>',
  prone: '<circle cx="4.5" cy="13.2" r="2.1"/>'
    + '<path d="M6.8 13.8h10.2l3.8-2.2 1.1 1.8-4.3 2.7H6.2l-1.4 2.2-1.8-.9 1.9-3.6h1.9Z"/>'
    + '<path d="M3 19.6h18" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" opacity=".55"/>',
  sprint: '<circle cx="15.2" cy="4.4" r="2.1"/>'
    + '<path d="M8.1 9.6 11.7 7.6h3.2l2.1 2.4 2.9.9-.7 1.8-3.4-1-1.4-1.5-1.5 1.6 3.1 2.5-1.6 5.6-2-.6 1.2-4.1-2.3-1.9-1.9 3L5.6 18.4l-1-1.7 3.3-1.9 2.2-3.4-1.8-1-1.5 1.6-1.5-1.3 2.8-1.1Z"/>'
    + '<path d="M2.5 9h3.4M1.8 12.2h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>',
  sprintLock: '<path d="M12 3.8 17.2 9h-3.1v4.2H9.9V9H6.8L12 3.8Z"/>'
    + '<rect x="7.8" y="15.2" width="8.4" height="5.6" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.8"/>'
    + '<path d="M9.6 15.2v-1.3a2.4 2.4 0 0 1 4.8 0v1.3" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  aim: '<circle cx="12" cy="12" r="7.2" fill="none" stroke="currentColor" stroke-width="1.8"/>'
    + '<path d="M12 2.2v4.6M12 17.2v4.6M2.2 12h4.6M17.2 12h4.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
    + '<circle cx="12" cy="12" r="1.6"/>',
  punch: '<path d="M6.2 9.4a1.7 1.7 0 0 1 3.4 0v1.1h.6V8a1.7 1.7 0 0 1 3.4 0v2.5h.6V8.6a1.7 1.7 0 0 1 3.4 0v2.3h.5V9.9a1.5 1.5 0 0 1 3 0v5.1c0 3.3-2.6 5.8-6.4 5.8H11c-2.9 0-5.1-1.9-5.8-4.5l-.8-3.4a1.6 1.6 0 0 1 1.8-1.9Z"/>'
    + '<path d="M5.5 13.8h10.2" stroke="#101820" stroke-width="1.1" stroke-linecap="round" opacity=".45"/>',
  use: '<path d="M9.5 4.2a1.2 1.2 0 0 1 2.4 0v6h.7V3.2a1.2 1.2 0 0 1 2.4 0v7h.7V4.9a1.2 1.2 0 0 1 2.4 0v8.6c0 4-2.5 6.8-6.4 6.8-2.8 0-5.1-1.7-6.3-4.6l-1.5-3.6a1.3 1.3 0 0 1 2.3-1.2l1.2 2V6.2a1.2 1.2 0 0 1 2.1-.7v4.7h.7v-6Z"/>',
  map: '<path d="M3.5 5.8 9 3.6l6 2.2 5.5-2.2v14.6L15 20.4l-6-2.2-5.5 2.2V5.8Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'
    + '<path d="M9 3.6v14.6M15 5.8v14.6" stroke="currentColor" stroke-width="1.6"/>',
  gear: '<circle cx="12" cy="12" r="3.1" fill="none" stroke="currentColor" stroke-width="1.9"/>'
    + '<path d="M19.4 13a7.4 7.4 0 0 0 .1-2l2-1.5-2-3.4-2.3.8a7.4 7.4 0 0 0-1.7-1L15 3.5h-4l-.5 2.4a7.4 7.4 0 0 0-1.7 1L6.5 6.1l-2 3.4 2 1.5a7.4 7.4 0 0 0 .1 2l-2 1.5 2 3.4 2.3-.8a7.4 7.4 0 0 0 1.7 1l.5 2.4h4l.5-2.4a7.4 7.4 0 0 0 1.7-1l2.3.8 2-3.4-2.2-1.5Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',

  // Preview icons for Customizer profiles (Car / Aeroplane / Joystick)
  joystick: '<circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".6"/>'
    + '<circle cx="12" cy="12" r="3.4"/>'
    + '<path d="M12 2.2v2.4M12 19.4v2.4M2.2 12h2.4M19.4 12h2.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  steerLeft: '<path d="M15 5.5 8 12l7 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  steerRight: '<path d="m9 5.5 7 6.5-7 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  gas: '<rect x="7" y="3.5" width="10" height="17" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.9"/>'
    + '<path d="M9.5 8h5M9.5 12h5M9.5 16h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  brake: '<rect x="6" y="5.5" width="12" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.9"/>'
    + '<path d="M9 9.5h6M9 14.5h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  handbrake: '<circle cx="12" cy="12" r="6.2" fill="none" stroke="currentColor" stroke-width="2"/>'
    + '<path d="M10.5 15V9h2.2a1.8 1.8 0 0 1 0 3.6h-2.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  horn: '<path d="M4.5 10.5h3.8l6.2-3.8v10.6l-6.2-3.8H4.5v-3Z"/>'
    + '<path d="M17.5 9.2a4 4 0 0 1 0 5.6M19.8 7a7 7 0 0 1 0 10" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  headlight: '<path d="M4 9.5c0-2 1.6-3.5 3.6-3.5H12a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7.6C5.6 18 4 16.5 4 14.5v-5Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>'
    + '<path d="M15.5 8h4.5M15.5 12h5.2M15.5 16h4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  exit: '<path d="M10 4.5H6a1.8 1.8 0 0 0-1.8 1.8v11.4A1.8 1.8 0 0 0 6 19.5h4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>'
    + '<path d="M9 12h10.5m-3.5-3.5L19.5 12 16 15.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  flightStick: '<circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".6"/>'
    + '<path d="M12 6 16.5 14h-3v4h-3v-4h-3L12 6Z"/>',
  throttle: '<path d="M12 4v16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity=".55"/>'
    + '<rect x="6" y="7" width="12" height="5" rx="2"/>'
    + '<path d="m9 4.5 3-2 3 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  yawLeft: '<path d="M18 14a6.5 6.5 0 0 0-11-3.6L5 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
    + '<path d="M5 7.5V12h4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  yawRight: '<path d="M6 14a6.5 6.5 0 0 1 11-3.6L19 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
    + '<path d="M19 7.5V12h-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  flaps: '<path d="M3.5 11.5h11l6 4.5-2 1.8-5.5-3.3H3.5v-3Z"/>'
    + '<path d="M6.5 8.5h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".65"/>',
  gearDown: '<circle cx="12" cy="17.5" r="3" fill="none" stroke="currentColor" stroke-width="2"/>'
    + '<path d="M12 4.5v10M8.5 7.5h7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  heart: '<path d="M12 20s-7.2-4.6-9-8.8C1.7 8 3.6 4.8 7 4.8c2 0 3.7 1.1 5 2.8 1.3-1.7 3-2.8 5-2.8 3.4 0 5.3 3.2 4 6.4-1.8 4.2-9 8.8-9 8.8Z"/>',
  wallet: '<rect x="3" y="6" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/>'
    + '<path d="M16 12h2.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  clock: '<circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="1.9"/>'
    + '<path d="M12 7v5.2l3.4 2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  stance: '<circle cx="12" cy="5.2" r="2.1"/>'
    + '<path d="M9 10.5h6l-1 5 2 5h-2.2l-1.8-4-1.8 4H8l2-5-1-5Z"/>',
  fps: '<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/>'
    + '<path d="M6.5 14.5v-5h3m-3 2.5h2.2M12 14.5v-5h2.4a1.25 1.25 0 0 1 0 2.5H12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  phone: '<rect x="7" y="2.8" width="10" height="18.4" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/>'
    + '<circle cx="12" cy="18.2" r="1"/><path d="M10.2 5.8h3.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  sit: '<circle cx="9.5" cy="5.2" r="2"/>'
    + '<path d="M8.5 8.5v5.5h6l2.5 5h-2.1l-2-3.8H6.5V8.5h2Z"/><path d="M5 14h6.5v2H5z" opacity=".55"/>',
  fullscreen: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  switches: '<rect x="4" y="4" width="16" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/>'
    + '<rect x="7.5" y="7.5" width="3.5" height="9" rx="1"/><rect x="13" y="7.5" width="3.5" height="9" rx="1" opacity=".55"/>',
  eatDrink: '<path d="M5 10h11v4.5a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 5 14.5V10Z"/>'
    + '<path d="M16 11h1.5a2 2 0 0 1 0 4H16" fill="none" stroke="currentColor" stroke-width="1.7"/>'
    + '<path d="M8.5 7.5c0-1.5 1-1.5 1-3M12.5 7.5c0-1.5 1-1.5 1-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
};

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Creates a crisp inline SVG silhouette icon styled for mobile tactical HUD buttons. */
export function createControlIcon(iconId: string, className = 'oz-icon-svg'): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.classList.add(className);
  svg.innerHTML = SVG_PATHS[iconId] ?? SVG_PATHS.aim;
  return svg;
}
