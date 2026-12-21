// Delegate to the document so route changes and newly rendered controls need no setup.
const controls = [
  'button', 'a[href]', 'summary', 'label', 'input:is([type=button],[type=submit],[type=reset],[type=image])',
  '[role=button]', '[role=tab]', '[role=link]', '[role=menuitem]',
  '[data-go]', '[data-press]', '.tk[data-id]', 'tr[data-id]'
].join(',');
const excluded = ':disabled,[aria-disabled=true],[inert],[data-press="off"],[contenteditable=true],textarea,select,video,audio';

function findControl(target) {
  if (!(target instanceof Element) || target.closest(excluded)) return null;
  const control = target.closest(controls);
  if (!control) return null;
  if (control.matches('label') && !control.control?.matches('input:is([type=checkbox],[type=radio]):enabled')) return null;
  return control;
}

const motions = new WeakMap();
const timing = window.AllfdeUI.motion;

function depress(control) {
  motions.get(control)?.cancel();
  const style = getComputedStyle(control);
  const inline = style.display === 'inline';
  const rest = { boxShadow: style.boxShadow, filter: style.filter };
  const pressed = {
    boxShadow: 'inset 0 5px 12px rgba(45,29,33,.20), inset 0 -2px 3px rgba(255,255,255,.4)',
    filter: (style.filter === 'none' ? '' : style.filter + ' ') + 'brightness(.96)'
  };
  // Individual transform properties leave the site's positioning transforms intact.
  if (!inline && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const large = control.offsetHeight > 90;
    rest.scale = style.scale;
    rest.translate = style.translate;
    pressed.scale = large ? '.976 .958' : '.97 .95';
    pressed.translate = large ? '0 3px' : '0 2px';
  }
  const motion = control.animate([rest, pressed], {duration: timing.down, easing: 'ease-out', fill: 'forwards'});
  motions.set(control, motion);
  return cancelled => {
    if (cancelled || !control.isConnected) {
      motion.cancel();
      return;
    }
    // Even a quick tap should show the depressed state before springing back.
    const delay = Math.max(0, timing.hold - (motion.currentTime || 0));
    setTimeout(() => {
      if (motions.get(control) !== motion) return;
      motion.cancel();
      if (!control.isConnected) return;
      const rebound = control.animate([pressed, rest], {
        duration: timing.release, easing: 'cubic-bezier(.2,1.65,.38,1)'
      });
      motions.set(control, rebound);
    }, delay);
  };
}

export function installPressFeedback(root = document) {
  const lifecycle = new AbortController();
  const options = {capture: true, passive: true, signal: lifecycle.signal};
  let active;
  function finish(cancelled = false) {
    active?.release(cancelled);
    active = null;
  }
  function begin(control, source) {
    finish(true);
    active = {control, source, release: depress(control)};
  }
  root.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    const control = findControl(event.target);
    if (control) begin(control, event.pointerId);
  }, options);
  for (const type of ['pointerup','pointercancel','pointermove']) {
    root.addEventListener(type, event => {
      if (active?.source !== event.pointerId) return;
      if (type === 'pointermove') {
        const r = active.control.getBoundingClientRect();
        if (event.clientX >= r.left && event.clientX <= r.right &&
            event.clientY >= r.top && event.clientY <= r.bottom) return;
      }
      finish(type !== 'pointerup');
    }, options);
  }
  root.addEventListener('keydown', event => {
    if (event.repeat || event.altKey || event.metaKey || event.ctrlKey) return;
    if (!['Enter', ' '].includes(event.key)) return;
    const control = findControl(event.target);
    if (control && !(event.key === ' ' && control.matches('a[href]'))) begin(control, event.key);
  }, options);
  root.addEventListener('keyup', event => {
    if (active?.source === event.key) finish();
  }, options);
  root.addEventListener('focusout', () => {
    if (typeof active?.source === 'string') finish(true);
  }, options);
  for (const type of ['blur','hashchange','pagehide','dragstart']) {
    window.addEventListener(type, () => finish(true), {signal: lifecycle.signal});
  }
  return () => { finish(true); lifecycle.abort(); };
}
