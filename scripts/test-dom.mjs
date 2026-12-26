// A page just big enough for the app's screens to run in Node, for scripts/test-app.mjs: elements, classes,
// events that bubble, focus, the keyboard's Enter on a focused button. It lays nothing out and paints nothing.

class Classes {
  constructor(el) {
    this.el = el;
  }
  get list() {
    return this.el.className.split(/\s+/).filter(Boolean);
  }
  contains(c) {
    return this.list.includes(c);
  }
  add(...cs) {
    this.el.className = [...new Set([...this.list, ...cs])].join(' ');
  }
  remove(...cs) {
    this.el.className = this.list.filter((c) => !cs.includes(c)).join(' ');
  }
  toggle(c, on = !this.contains(c)) {
    this[on ? 'add' : 'remove'](c);
    return on;
  }
}

class Target {
  handlers = [];
  parentNode = null;
  addEventListener(type, fn, o) {
    this.handlers.push({ type, fn, once: !!o?.once });
  }
  removeEventListener(type, fn) {
    this.handlers = this.handlers.filter((x) => x.type !== type || x.fn !== fn);
  }
  dispatchEvent(e) {
    e.target ??= this;
    for (let n = this; n && !e.stopped; n = n.parentNode) {
      n[`on${e.type}`]?.(e);
      for (const x of [...n.handlers]) {
        if (x.type !== e.type) continue;
        if (x.once) n.removeEventListener(x.type, x.fn);
        x.fn.call(n, e);
      }
    }
    return !e.defaultPrevented;
  }
}

const event = (type, more = {}) => ({
  type,
  defaultPrevented: false,
  button: 0,
  preventDefault() {
    this.defaultPrevented = true;
  },
  stopPropagation() {
    this.stopped = true;
  },
  ...more,
});

class El extends Target {
  childNodes = [];
  className = '';
  attrs = {};
  dataset = {};
  hidden = false;
  disabled = false;
  value = '';
  offsetWidth = 0;
  constructor(tag) {
    super();
    this.tagName = tag.toUpperCase();
    this.classList = new Classes(this);
    this.style = { setProperty: (k, v) => void (this.style[k] = v), removeProperty: (k) => void delete this.style[k], getPropertyValue: (k) => this.style[k] ?? '' };
  }
  get children() {
    return this.childNodes.filter((c) => c instanceof El);
  }
  get firstElementChild() {
    return this.children[0] ?? null;
  }
  get isConnected() {
    for (let n = this; n; n = n.parentNode) if (n === document.documentElement) return true;
    return false;
  }
  get textContent() {
    return this.childNodes.map((c) => (c instanceof El ? c.textContent : c)).join('');
  }
  set textContent(v) {
    this.replaceChildren(String(v));
  }
  setAttribute(k, v) {
    this.attrs[k] = v;
    if (k === 'hidden' || k === 'disabled') this[k] = true;
    if (k === 'value' || k === 'id') this[k] = v;
  }
  getAttribute(k) {
    return this.attrs[k] ?? null;
  }
  removeAttribute(k) {
    delete this.attrs[k];
  }
  append(...nodes) {
    for (const n of nodes) {
      if (n instanceof El) {
        if (n.tagName === '#FRAGMENT') {
          this.append(...n.childNodes.splice(0));
          continue;
        }
        n.remove();
        n.parentNode = this;
      }
      this.childNodes.push(n instanceof El ? n : String(n));
    }
  }
  appendChild(n) {
    this.append(n);
    return n;
  }
  remove() {
    if (!this.parentNode) return;
    this.parentNode.childNodes = this.parentNode.childNodes.filter((c) => c !== this);
    this.parentNode = null;
  }
  replaceChildren(...nodes) {
    for (const c of this.children) c.parentNode = null;
    this.childNodes = [];
    this.append(...nodes);
  }
  replaceWith(n) {
    const at = this.parentNode.childNodes.indexOf(this);
    n.parentNode = this.parentNode;
    this.parentNode.childNodes[at] = n;
    this.parentNode = null;
  }
  all() {
    return this.children.flatMap((c) => [c, ...c.all()]);
  }
  /** Only what the app asks for: tags, classes, ids and `:scope >`, one step at a time. */
  querySelectorAll(selector) {
    return [...new Set(selector.split(',').flatMap((s) => {
      const direct = s.includes(':scope >');
      const steps = s.replace(':scope >', '').trim().split(/\s+/);
      const fits = (el, step) => {
        const [, tag, rest] = step.match(/^([a-z0-9]*)(.*)$/i);
        return (!tag || el.tagName === tag.toUpperCase()) && (rest.match(/[.#][\w-]+|\[[^\]]+\]/g) ?? []).every((p) => (p[0] === '.' ? el.classList.contains(p.slice(1)) : p[0] === '#' ? el.id === p.slice(1) : p.slice(1, -1).split('=')[0] in el.attrs));
      };
      let found = [this];
      for (const step of steps) found = found.flatMap((el) => (direct ? el.children : el.all()).filter((x) => fits(x, step)));
      return found;
    }))];
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  }
  scrollIntoView() {}
  setSelectionRange() {}
  select() {}
  focus() {
    document.activeElement = this;
  }
  blur() {
    document.activeElement = document.body;
  }
  animate() {
    return { cancel() {}, finished: Promise.resolve() };
  }
  click() {
    if (this.disabled) return;
    if (this.tagName === 'BUTTON') this.focus();
    this.dispatchEvent(event('click'));
  }
}

/** Installs the page as Node's globals; localStorage starts empty. */
export function installPage() {
  const win = new Target();
  const doc = new Target();
  doc.parentNode = win;
  const root = new El('html');
  root.parentNode = doc;
  const body = new El('body');
  const app = new El('div');
  app.id = 'app';
  Object.assign(doc, {
    documentElement: root,
    body,
    head: new El('head'),
    activeElement: body,
    visibilityState: 'visible',
    title: '',
    createElement: (tag) => new El(tag),
    createElementNS: (_, tag) => new El(tag),
    createDocumentFragment: () => new El('#fragment'),
    getElementById: (id) => root.all().find((e) => e.id === id) ?? null,
    querySelector: (s) => root.querySelector(s),
    querySelectorAll: (s) => root.querySelectorAll(s),
  });
  const set = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  set('document', doc);
  root.append(doc.head, body);
  body.append(app);
  const kept = new Map();
  set('localStorage', {
    getItem: (k) => kept.get(k) ?? null,
    setItem: (k, v) => void kept.set(k, String(v)),
    removeItem: (k) => void kept.delete(k),
    clear: () => kept.clear(),
    key: (i) => [...kept.keys()][i] ?? null,
    get length() {
      return kept.size;
    },
  });
  set('window', globalThis);
  set('navigator', { language: 'en', languages: ['en'], userAgent: 'test', onLine: true });
  set('location', new URL('https://test.invalid/'));
  set('history', { state: null, pushState() {}, replaceState() {}, go() {} });
  set('matchMedia', () => ({ matches: false, addEventListener() {} }));
  set('scrollTo', () => {});
  set('confirm', () => true);
  set('requestAnimationFrame', (fn) => setTimeout(() => fn(performance.now()), 5));
  set('cancelAnimationFrame', clearTimeout);
  set('addEventListener', win.addEventListener.bind(win));
  set('removeEventListener', win.removeEventListener.bind(win));
  set('HTMLElement', El);
}

/** A key pressed where the focus is; as in a browser, Enter also clicks a focused button unless the app prevents it. */
export function pressKey(key) {
  const el = document.activeElement.isConnected ? document.activeElement : document.body;
  const go = el.dispatchEvent(event('keydown', { key }));
  if (go && key === 'Enter' && el.tagName === 'BUTTON') el.click();
}
