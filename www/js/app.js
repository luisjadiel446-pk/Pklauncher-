import { Capacitor, registerPlugin } from '@capacitor/core';

/* ────────────────────────────────────────────────────────────
   PKLauncher Nova — lógica del launcher
   Compatible con el plugin nativo PKApps (getApps / launchApp).
   ──────────────────────────────────────────────────────────── */

const $ = id => document.getElementById(id);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const STORE_KEY = 'pknova.settings.v5';
const WALLPAPER_KEY = 'pknova.wallpaper.v1';
const LEGACY_KEYS = ['pknova.settings.v4', 'pknova.settings.v3', 'pknova.settings.v2'];
const PROFILE_NAMES = ['Personal', 'Trabajo', 'Juego'];
const MAX_DOCK = 5;
const MAX_RECENT = 15;
const MAX_FOLDERS = 24;
const MAX_FOLDER_NAME = 24;
const THEMES = [
  { id: 'nova', name: 'Nova', desc: 'El estilo original: limpio y azul', accent: '#087CFF', wallpaper: 'nova' },
  { id: 'code', name: 'Code', desc: 'Terminal de programador: monoespaciado y comentarios //', accent: '#3FB950', wallpaper: 'terminal' },
  { id: 'glass', name: 'Cristal', desc: 'Vidrio translúcido con desenfoque', accent: '#7AA2FF', wallpaper: 'mesh' },
  { id: 'neon', name: 'Neón', desc: 'Synthwave con brillos de neón', accent: '#FF2BD6', wallpaper: 'synthwave' },
  { id: 'retro', name: 'Retro', desc: 'Monitor CRT ámbar con líneas de barrido', accent: '#FFB000', wallpaper: 'crt' },
  { id: 'sakura', name: 'Sakura', desc: 'Suave, redondeado y rosado', accent: '#FF8FB8', wallpaper: 'sakura' }
];
const WALLPAPER_LIST = [
  ['nova', 'Nova'], ['midnight', 'Medianoche'], ['aurora', 'Aurora'], ['sunset', 'Atardecer'], ['forest', 'Bosque'],
  ['amoled', 'AMOLED'], ['ocean', 'Océano'], ['lava', 'Lava'], ['nebula', 'Nebulosa'], ['mesh', 'Cristal'],
  ['terminal', 'Terminal'], ['circuit', 'Circuito'], ['carbon', 'Carbono'], ['matrix', 'Matrix', true], ['stars', 'Estrellas', true],
  ['synthwave', 'Synthwave'], ['sakura', 'Sakura'], ['crt', 'CRT'], ['mono', 'Mono'], ['dunes', 'Dunas']
];
const WALLPAPERS = WALLPAPER_LIST.map(item => item[0]);
const ANIMATED = new Set(WALLPAPER_LIST.filter(item => item[2]).map(item => item[0]));
const SHAPES = { rounded: '24%', circle: '50%', original: '0' };
const ACCENTS = [
  ['Azul', '#087CFF'], ['Cian', '#00B8D9'], ['Verde', '#2ECC71'],
  ['Ámbar', '#FFB020'], ['Rosa', '#FF4D8D'], ['Violeta', '#8B5CF6']
];
const HEX = /^#[0-9a-f]{6}$/i;
const APP_VERSION = '2.1.0';
const SORTS = ['az', 'recent', 'top'];
const CLOCK_SIZES = ['large', 'medium', 'small'];
const SWIPES = ['notifications', 'search', 'none'];
const ENGINES = {
  google: 'https://www.google.com/search?q=',
  duckduckgo: 'https://duckduckgo.com/?q=',
  bing: 'https://www.bing.com/search?q='
};
const NEW_APP_DAYS = 14;
const MAX_PIN_FAILS = 5;
const SEED_DOCK = [
  ['com.google.android.dialer', 'com.samsung.android.dialer', 'com.android.dialer'],
  ['com.google.android.apps.messaging', 'com.samsung.android.messaging', 'com.android.mms'],
  ['com.android.chrome', 'com.sec.android.app.sbrowser', 'org.mozilla.firefox'],
  ['com.google.android.GoogleCamera', 'com.sec.android.app.camera', 'com.android.camera2', 'com.android.camera'],
  ['com.android.settings']
];

/* ── Plugin nativo (con demostración al abrir en un navegador) ── */
const demoPlugin = {
  async getApps() {
    const names = ['Teléfono', 'Mensajes', 'Chrome', 'Cámara', 'Ajustes', 'Galería', 'Reloj', 'Calculadora',
      'Mapas', 'Música', 'Notas', 'Correo', 'Calendario', 'Archivos', 'Vídeo', 'Tienda', 'WhatsApp', 'Fotos',
      'Álbum', 'Ñandú', 'Zona', 'Banco', 'Juegos', 'Radio', 'Clima', 'Voz', 'Wallet', 'Yoga'];
    const colors = ['#087CFF', '#2ECC71', '#FFB020', '#FF4D8D', '#8B5CF6', '#00B8D9', '#E5484D'];
    const now = Date.now();
    return {
      apps: names.map((name, i) => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="24" fill="${colors[i % colors.length]}"/><text x="48" y="62" font-size="44" font-family="Arial" text-anchor="middle" fill="#fff">${name[0]}</text></svg>`;
        return {
          name, packageName: `demo.app${i}`, icon: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
          installTime: now - i * 3 * 86400000, updateTime: now, isGame: name === 'Juegos' || name === 'Yoga', isSystem: i < 6
        };
      })
    };
  },
  async launchApp({ packageName }) { console.info('[demo] abrir', packageName); },
  async openAppInfo({ packageName }) { console.info('[demo] info', packageName); },
  async uninstallApp({ packageName }) { console.info('[demo] desinstalar', packageName); },
  async getShortcuts({ packageName }) {
    return { shortcuts: packageName === 'demo.app2' ? [{ id: 'new-tab', label: 'Nueva pestaña' }, { id: 'incognito', label: 'Pestaña de incógnito' }] : [] };
  },
  async startShortcut({ packageName, id }) { console.info('[demo] atajo', packageName, id); },
  async openUrl({ url }) { window.open(url, '_blank', 'noopener'); },
  async openHomeSettings() { console.info('[demo] ajustes de inicio'); },
  async isDefaultHome() { return { value: false }; },
  async getBattery() { return { level: 76, charging: false }; },
  async expandNotifications() { throw new Error('not implemented'); },
  async addListener() { return { remove() {} }; }
};
const PKApps = Capacitor.isNativePlatform() ? registerPlugin('PKApps') : demoPlugin;

/** Llama al plugin nativo; si el APK es antiguo y no tiene el método, avisa sin romper nada. */
async function native(method, args, { quiet = false } = {}) {
  try {
    return await PKApps[method](args);
  } catch (error) {
    const message = String(error?.message || error || '');
    if (!quiet) showToast(/not implemented|unimplemented/i.test(message) ? 'Actualiza la app para usar esta función' : (message || 'No se pudo completar la acción'));
    return null;
  }
}

/* Registro de errores para el diagnóstico */
const errorLog = [];
const logError = text => { errorLog.push(`${new Date().toISOString()} ${String(text).slice(0, 300)}`); if (errorLog.length > 10) errorLog.shift(); };
window.addEventListener('error', event => logError(event.message));
window.addEventListener('unhandledrejection', event => logError(event.reason?.message || event.reason));

/* ── Estado ── */
const uniqueStrings = value => Array.isArray(value)
  ? [...new Set(value.filter(item => typeof item === 'string' && item))] : [];
const clamp = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const isImageData = value => typeof value === 'string' && /^data:image\/(png|jpe?g|webp);base64,/i.test(value);

function cleanProfile(profile) {
  const p = profile && typeof profile === 'object' ? profile : {};
  return {
    favorites: uniqueStrings(p.favorites),
    dock: uniqueStrings(p.dock).slice(0, MAX_DOCK),
    folders: (Array.isArray(p.folders) ? p.folders : [])
      .filter(f => f && typeof f === 'object').slice(0, MAX_FOLDERS)
      .map((f, i) => ({
        name: String(f.name || `Carpeta ${i + 1}`).trim().slice(0, MAX_FOLDER_NAME) || `Carpeta ${i + 1}`,
        apps: uniqueStrings(f.apps)
      }))
  };
}

/** Valida cualquier objeto (almacenamiento local, versiones antiguas o copias importadas). */
function sanitize(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const s = { version: 5 };
  s.profile = PROFILE_NAMES.includes(r.profile) ? r.profile : 'Personal';
  const source = r.profiles && typeof r.profiles === 'object' ? r.profiles : null;
  s.profiles = {};
  PROFILE_NAMES.forEach(name => {
    s.profiles[name] = cleanProfile(source ? source[name] : (name === 'Personal' ? r : null));
  });
  s.hidden = uniqueStrings(r.hidden);
  s.recent = uniqueStrings(r.recent).slice(0, MAX_RECENT);
  s.usage = Object.create(null);
  if (r.usage && typeof r.usage === 'object') {
    Object.entries(r.usage).slice(0, 600).forEach(([key, value]) => {
      const n = Math.floor(Number(value));
      if (Number.isFinite(n) && n > 0) s.usage[key] = n;
    });
  }
  s.accent = HEX.test(r.accent) ? r.accent : '#087CFF';
  s.iconSize = clamp(r.iconSize, 40, 68, 52);
  s.iconShape = r.iconShape in SHAPES ? r.iconShape : 'rounded';
  s.columns = Number(r.columns) === 5 ? 5 : 4;
  s.labels = r.labels !== false;
  s.clock24 = r.clock24 === true;
  s.wallpaper = WALLPAPERS.includes(r.wallpaper) ? r.wallpaper : 'nova';
  s.dim = clamp(r.dim, 0, 70, 25);
  s.seeded = r.seeded === true;
  s.renames = Object.create(null);
  if (r.renames && typeof r.renames === 'object') {
    Object.entries(r.renames).slice(0, 300).forEach(([key, value]) => {
      if (typeof value === 'string' && value.trim()) s.renames[key] = value.trim().slice(0, 30);
    });
  }
  const pinOk = /^[0-9a-f]{64}$/.test(r.pinHash) && /^[0-9a-f]{16,64}$/.test(r.pinSalt);
  s.pinHash = pinOk ? r.pinHash : '';
  s.pinSalt = pinOk ? r.pinSalt : '';
  s.note = typeof r.note === 'string' ? r.note.slice(0, 600) : '';
  s.drawerCols = [4, 5, 6].includes(Number(r.drawerCols)) ? Number(r.drawerCols) : 4;
  s.sort = SORTS.includes(r.sort) ? r.sort : 'az';
  s.clockSize = CLOCK_SIZES.includes(r.clockSize) ? r.clockSize : 'large';
  s.swipeDown = SWIPES.includes(r.swipeDown) ? r.swipeDown : 'notifications';
  s.engine = r.engine in ENGINES ? r.engine : 'google';
  s.showBattery = r.showBattery !== false;
  s.showNote = r.showNote === true;
  s.haptics = r.haptics !== false;
  s.theme = THEMES.some(t => t.id === r.theme) ? r.theme : 'nova';
  s.wpCycle = r.wpCycle === true;
  s.wpDay = typeof r.wpDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.wpDay) ? r.wpDay : '';
  s.distractions = uniqueStrings(r.distractions).slice(0, 100);
  s.focusUntil = Number(r.focusUntil) > 0 ? Math.floor(Number(r.focusUntil)) : 0;
  return s;
}

function readJSON(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return value && typeof value === 'object' ? value : null;
  } catch { return null; }
}

let toastTimer = null;
let customWallpaper = '';
let state = loadState();

function loadState() {
  const raw = [STORE_KEY, ...LEGACY_KEYS].map(readJSON).find(Boolean) || {};
  try {
    const stored = localStorage.getItem(WALLPAPER_KEY);
    customWallpaper = isImageData(stored) ? stored : '';
  } catch { customWallpaper = ''; }
  if (!customWallpaper && isImageData(raw.customWallpaper)) {
    customWallpaper = raw.customWallpaper; // migración desde versiones anteriores
    persistWallpaper();
  }
  return sanitize(raw);
}
function saveState() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); return true; }
  catch (error) { console.error(error); showToast('No hay espacio para guardar los cambios'); return false; }
}
function persistWallpaper() {
  try {
    if (customWallpaper) localStorage.setItem(WALLPAPER_KEY, customWallpaper);
    else localStorage.removeItem(WALLPAPER_KEY);
    return true;
  } catch (error) { console.error(error); showToast('No hay espacio para guardar el fondo'); return false; }
}
const activeProfile = () => state.profiles[state.profile];
const folders = () => activeProfile().folders;

/* ── Aplicaciones ── */
let apps = [];
let appMap = new Map();
let appsLoaded = false;
let appsError = false;
let loadingApps = false;
let lastLoad = 0;

const norm = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const findApp = packageName => appMap.get(packageName);
const focusActive = () => state.focusUntil > Date.now();
const hiddenSet = () => {
  const set = new Set(state.hidden);
  if (focusActive()) state.distractions.forEach(pkg => set.add(pkg));
  return set;
};
const visibleApps = () => { const hidden = hiddenSet(); return apps.filter(app => !hidden.has(app.packageName)); };
const resolveApps = (packages, hidden = hiddenSet()) =>
  packages.map(findApp).filter(app => app && !hidden.has(app.packageName));

function setApps(list) {
  const seen = new Map();
  (Array.isArray(list) ? list : []).forEach(item => {
    if (!item || typeof item.packageName !== 'string' || !item.packageName || seen.has(item.packageName)) return;
    const baseName = String(item.name || item.packageName);
    seen.set(item.packageName, {
      packageName: item.packageName,
      baseName,
      name: baseName,
      icon: typeof item.icon === 'string' && item.icon.startsWith('data:image/') ? item.icon : '',
      installTime: Number(item.installTime) || 0,
      updateTime: Number(item.updateTime) || 0,
      isGame: item.isGame === true,
      isSystem: item.isSystem === true,
      key: ''
    });
  });
  apps = [...seen.values()];
  refreshNames();
}
/** Aplica los nombres personalizados y reordena la lista A–Z. */
function refreshNames() {
  apps.forEach(app => { app.name = state.renames[app.packageName] || app.baseName; app.key = norm(app.name); });
  apps.sort((a, b) => a.key.localeCompare(b.key, 'es'));
  appMap = new Map(apps.map(app => [app.packageName, app]));
}

async function loadApps({ silent = false } = {}) {
  if (loadingApps) return;
  loadingApps = true;
  $('refreshApps').classList.add('spinning');
  if (!silent) { appsLoaded = false; appsError = false; if (isOpen('drawerScreen')) renderDrawer(); }
  try {
    const signature = () => apps.map(a => `${a.packageName}:${a.updateTime}`).join('|');
    const before = signature();
    const result = await PKApps.getApps();
    setApps(result?.apps);
    appsLoaded = true;
    appsError = false;
    lastLoad = Date.now();
    seedDock();
    if (!silent || before !== signature()) renderAll();
  } catch (error) {
    console.error('PKApps.getApps falló:', error);
    appsError = true;
    if (!silent) { renderAll(); showToast('Error al cargar aplicaciones'); }
  } finally {
    loadingApps = false;
    $('refreshApps').classList.remove('spinning');
  }
}

/** Primera ejecución: rellena el dock con apps comunes si existen. */
function seedDock() {
  if (state.seeded || !apps.length) return;
  state.seeded = true;
  const personal = state.profiles.Personal;
  if (!personal.dock.length) {
    SEED_DOCK.forEach(group => {
      const found = group.find(pkg => appMap.has(pkg));
      if (found && personal.dock.length < MAX_DOCK) personal.dock.push(found);
    });
  }
  saveState();
}

async function launchApp(app) {
  if (!app?.packageName) return;
  closeMenu();
  try {
    await PKApps.launchApp({ packageName: app.packageName });
  } catch (error) {
    console.error('PKApps.launchApp falló:', error);
    showToast('No se pudo abrir la aplicación');
    return;
  }
  state.recent = [app.packageName, ...state.recent.filter(p => p !== app.packageName)].slice(0, MAX_RECENT);
  state.usage[app.packageName] = (state.usage[app.packageName] || 0) + 1;
  saveState();
  resetLayers();
}

/* ── Avisos ── */
function showToast(message, ms = 2200) {
  const toast = $('toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), ms);
}
function haptic(ms = 12) { if (state.haptics) { try { navigator.vibrate?.(ms); } catch { /* sin vibración */ } } }

/** Botón de dos pasos para acciones destructivas. */
function armConfirm(button, armedText, action) {
  if (button.dataset.armed) {
    clearTimeout(Number(button.dataset.timer));
    button.textContent = button.dataset.orig;
    delete button.dataset.armed;
    action();
    return;
  }
  button.dataset.orig = button.innerHTML;
  button.dataset.armed = '1';
  button.textContent = armedText;
  button.dataset.timer = String(setTimeout(() => {
    button.innerHTML = button.dataset.orig;
    delete button.dataset.armed;
  }, 3000));
}

/* ── Reloj ── */
let clockTimer = null;
function updateClock() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('es-DO', {
    hour: state.clock24 ? '2-digit' : 'numeric', minute: '2-digit', hour12: !state.clock24
  }).formatToParts(now);
  const get = type => parts.find(p => p.type === type)?.value || '';
  $('clock').textContent = `${get('hour')}:${get('minute')}`;
  $('clockPeriod').textContent = state.clock24 ? '' : get('dayPeriod');
  $('date').textContent = now.toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long' });
  const hour = now.getHours();
  $('greeting').textContent = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
}
function scheduleClock() {
  clearTimeout(clockTimer);
  updateClock();
  updateBattery();
  if (state.focusUntil && !focusActive()) endFocus(false);
  updateFocusChip();
  clockTimer = setTimeout(scheduleClock, 60000 - (Date.now() % 60000) + 50);
}

/* ── Capas (cajón, hojas, carpetas) y botón Atrás ── */
const layers = [];
const isOpen = id => layers.includes(id);
const isSheet = id => $(id).classList.contains('sheet');

function openLayer(id) {
  closeMenu();
  const existing = layers.indexOf(id);
  if (existing >= 0) layers.splice(existing, 1);
  const previous = layers.at(-1);
  if (previous && isSheet(previous) && isSheet(id)) $(previous).classList.add('hidden');
  layers.push(id);
  $(id).classList.remove('hidden');
}
function closeLayer(id) {
  const index = layers.indexOf(id);
  if (index < 0) return;
  const wasTop = index === layers.length - 1;
  layers.splice(index, 1);
  $(id).classList.add('hidden');
  closeMenu();
  if (wasTop && layers.length) $(layers.at(-1)).classList.remove('hidden');
  onLayerClosed(id);
}
function closeTopLayer() {
  if (!layers.length) return false;
  closeLayer(layers.at(-1));
  return true;
}
function resetLayers() {
  [...layers].reverse().forEach(id => { $(id).classList.add('hidden'); onLayerClosed(id); });
  layers.length = 0;
  closeMenu();
}
function onLayerClosed(id) {
  if (id === 'drawerScreen') $('appSearch').blur();
  if (id === 'folderScreen') { commitFolderName(); currentFolder = -1; renderFolders(); }
  if (id === 'pickerScreen') { picker = null; renderAll(); }
  if (id === 'promptScreen' && promptResolve) { const resolve = promptResolve; promptResolve = null; resolve(null); }
}

/* ── Pulsación corta y larga ── */
let dragging = false;
function bindPress(element, { onTap, onLong }) {
  let timer = null, startX = 0, startY = 0, fired = false;
  const clear = () => { clearTimeout(timer); timer = null; };
  element.addEventListener('pointerdown', event => {
    if (event.button > 0) return;
    fired = false; startX = event.clientX; startY = event.clientY; clear();
    timer = setTimeout(() => { timer = null; if (dragging) return; fired = true; haptic(); onLong(); }, 480);
  });
  element.addEventListener('pointermove', event => {
    if (timer && Math.hypot(event.clientX - startX, event.clientY - startY) > 10) clear();
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(type => element.addEventListener(type, clear));
  element.addEventListener('click', event => {
    if (fired) { fired = false; event.preventDefault(); return; }
    onTap(event);
  });
  element.addEventListener('contextmenu', event => {
    event.preventDefault();
    if (!fired && !dragging) { fired = true; clear(); haptic(); onLong(); }
  });
}

/* ── Menú contextual ── */
let menuApp = null;
function closeMenu() { menuApp = null; $('contextMenu').classList.add('hidden'); }
function pointAnchor(x, y) {
  return { getBoundingClientRect: () => ({ left: x, top: y, bottom: y, width: 0, height: 0 }) };
}
function showMenu(items, anchor) {
  const menu = $('contextMenu');
  menu.replaceChildren();
  items.forEach(({ label, action, danger, shortcut, separator }) => {
    if (separator) { menu.append(document.createElement('hr')); return; }
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'menuitem');
    button.textContent = label;
    if (danger) button.classList.add('danger');
    if (shortcut) button.classList.add('shortcut');
    button.addEventListener('click', () => { closeMenu(); action(); });
    menu.append(button);
  });
  menu.classList.remove('hidden');
  const rect = anchor.getBoundingClientRect();
  const width = menu.offsetWidth, height = menu.offsetHeight;
  const left = Math.min(Math.max(10, rect.left + rect.width / 2 - width / 2), innerWidth - width - 10);
  let top = rect.bottom + 6;
  if (top + height > innerHeight - 10) top = Math.max(10, rect.top - height - 6);
  menu.style.left = `${left}px`;
  menu.style.top = `${Math.max(10, top)}px`;
}

function openAppMenu(app, anchor, { folderIndex = -1 } = {}) {
  const profile = activeProfile();
  const pkg = app.packageName;
  const items = [{ label: 'Abrir', action: () => launchApp(app) }];
  if (folderIndex >= 0) items.push({ label: 'Quitar de la carpeta', action: () => removeFromFolder(folderIndex, pkg) });
  const favIndex = profile.favorites.indexOf(pkg);
  items.push({
    label: favIndex >= 0 ? 'Quitar de favoritos' : 'Añadir a favoritos',
    action: () => toggleProfileList('favorites', pkg)
  });
  if (favIndex > 0) items.push({ label: 'Mover al principio', action: () => moveFavoriteFirst(pkg) });
  items.push({
    label: profile.dock.includes(pkg) ? 'Quitar del dock' : 'Añadir al dock',
    action: () => toggleProfileList('dock', pkg)
  });
  items.push({ label: 'Añadir a carpeta…', action: () => openFolderChooser(app, anchor) });
  items.push({ label: 'Renombrar…', action: () => renameApp(app) });
  items.push({
    label: state.distractions.includes(pkg) ? 'Quitar de distracciones' : 'Marcar como distracción',
    action: () => {
      state.distractions = state.distractions.includes(pkg) ? state.distractions.filter(p => p !== pkg) : [...state.distractions, pkg];
      saveState(); renderAll();
      showToast(state.distractions.includes(pkg) ? 'Se ocultará durante el enfoque' : 'Ya no es una distracción');
    }
  });
  items.push({ label: 'Información de la app', action: () => native('openAppInfo', { packageName: pkg }) });
  if (!app.isSystem) items.push({ label: 'Desinstalar', action: () => native('uninstallApp', { packageName: pkg }), danger: true });
  items.push({ label: 'Ocultar aplicación', action: () => hideApplication(pkg), danger: true });
  showMenu(items, anchor);
  menuApp = pkg;

  // Atajos de la app (p. ej. «Nueva pestaña»): llegan después y se añaden arriba.
  native('getShortcuts', { packageName: pkg }, { quiet: true }).then(result => {
    const list = Array.isArray(result?.shortcuts) ? result.shortcuts : [];
    if (!list.length || menuApp !== pkg || $('contextMenu').classList.contains('hidden')) return;
    const shortcutItems = list.slice(0, 5).map(item => ({
      label: String(item.label || '').slice(0, 40), shortcut: true,
      action: async () => { if ((await native('startShortcut', { packageName: pkg, id: item.id })) !== null) resetLayers(); }
    }));
    showMenu([...shortcutItems, { separator: true }, ...items], anchor);
    menuApp = pkg;
  });
}

async function renameApp(app) {
  const value = await askText({
    kicker: 'RENOMBRAR', title: app.baseName, value: state.renames[app.packageName] || app.baseName,
    hint: 'Deja el campo vacío para restaurar el nombre original.', maxLength: 30
  });
  if (value === null) return;
  const name = value.trim();
  if (!name || name === app.baseName) delete state.renames[app.packageName];
  else state.renames[app.packageName] = name.slice(0, 30);
  saveState(); refreshNames(); renderAll();
  showToast('Nombre actualizado');
}

/* ── Diálogo de texto reutilizable ── */
let promptResolve = null;
let promptValidate = null;
function askText({ kicker = '', title, hint = '', value = '', type = 'text', inputMode = 'text', maxLength = 40, confirmLabel = 'Guardar', validate = null }) {
  return new Promise(resolve => {
    if (promptResolve) { const previous = promptResolve; promptResolve = null; previous(null); }
    promptResolve = resolve;
    promptValidate = validate;
    $('promptKicker').textContent = kicker;
    $('promptTitle').textContent = title;
    $('promptHint').textContent = hint;
    $('promptError').textContent = '';
    $('promptOk').textContent = confirmLabel;
    const input = $('promptInput');
    input.type = type;
    input.setAttribute('inputmode', inputMode);
    input.maxLength = maxLength;
    input.value = value;
    openLayer('promptScreen');
    setTimeout(() => { input.focus(); input.select?.(); }, 90);
  });
}
function submitPrompt() {
  const value = $('promptInput').value;
  const error = promptValidate ? promptValidate(value) : '';
  if (error) { $('promptError').textContent = error; haptic(40); return; }
  const resolve = promptResolve;
  promptResolve = null;
  closeLayer('promptScreen');
  resolve?.(value);
}

/* ── PIN de privacidad (aplicaciones ocultas) ── */
let pinFails = 0;
let pinLockUntil = 0;
const randomHex = bytes => [...crypto.getRandomValues(new Uint8Array(bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
async function hashPin(pin, salt) {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function requirePin(reason) {
  if (!state.pinHash) return true;
  if (Date.now() < pinLockUntil) {
    showToast(`Demasiados intentos. Espera ${Math.ceil((pinLockUntil - Date.now()) / 1000)} s`);
    return false;
  }
  const pin = await askText({
    kicker: 'PRIVACIDAD', title: 'Introduce tu PIN', hint: reason, type: 'password', inputMode: 'numeric',
    maxLength: 8, confirmLabel: 'Desbloquear', validate: v => /^\d{4,8}$/.test(v) ? '' : 'El PIN tiene de 4 a 8 dígitos'
  });
  if (pin === null) return false;
  if ((await hashPin(pin, state.pinSalt)) === state.pinHash) { pinFails = 0; return true; }
  haptic(70);
  if (++pinFails >= MAX_PIN_FAILS) { pinFails = 0; pinLockUntil = Date.now() + 30000; showToast('Demasiados intentos. Espera 30 s'); }
  else showToast('PIN incorrecto');
  return false;
}
async function managePin() {
  if (!globalThis.crypto?.subtle) return showToast('Este dispositivo no admite el bloqueo con PIN');
  const enabled = !!state.pinHash;
  if (enabled && !(await requirePin('Confirma tu PIN actual para cambiarlo.'))) return;
  const first = await askText({
    kicker: 'PRIVACIDAD', title: enabled ? 'Nuevo PIN' : 'Crear PIN',
    hint: enabled ? 'Escribe el nuevo PIN o deja el campo vacío para desactivarlo.' : 'De 4 a 8 dígitos. Protegerá las aplicaciones ocultas.',
    type: 'password', inputMode: 'numeric', maxLength: 8, confirmLabel: 'Continuar',
    validate: v => (enabled && v === '') || /^\d{4,8}$/.test(v) ? '' : 'Usa de 4 a 8 dígitos'
  });
  if (first === null) return;
  if (first === '') {
    state.pinHash = ''; state.pinSalt = ''; saveState(); updateSettingsSummaries();
    return showToast('PIN desactivado');
  }
  const again = await askText({
    kicker: 'PRIVACIDAD', title: 'Repite el PIN', type: 'password', inputMode: 'numeric', maxLength: 8,
    confirmLabel: 'Guardar', validate: v => v === first ? '' : 'Los PIN no coinciden'
  });
  if (again === null) return;
  state.pinSalt = randomHex(16);
  state.pinHash = await hashPin(first, state.pinSalt);
  saveState(); updateSettingsSummaries();
  showToast('PIN guardado');
}

function openFolderChooser(app, anchor) {
  const pkg = app.packageName;
  const items = folders().map((folder, index) => ({
    label: `${folder.apps.includes(pkg) ? '✓ ' : ''}${folder.name}`,
    action: () => {
      if (folder.apps.includes(pkg)) folder.apps = folder.apps.filter(p => p !== pkg);
      else folder.apps.push(pkg);
      saveState(); renderAll();
      showToast(folder.apps.includes(pkg) ? `Añadida a ${folders()[index].name}` : 'Aplicación retirada');
    }
  }));
  items.push({ label: '＋ Nueva carpeta', action: () => createFolder(pkg) });
  showMenu(items, anchor);
}

function toggleProfileList(key, pkg) {
  const list = activeProfile()[key];
  const index = list.indexOf(pkg);
  if (index >= 0) list.splice(index, 1);
  else if (key === 'dock' && list.length >= MAX_DOCK) return showToast('El dock admite hasta cinco aplicaciones');
  else list.push(pkg);
  saveState(); renderAll();
  showToast(index >= 0 ? 'Quitada' : (key === 'dock' ? 'Añadida al dock' : 'Añadida a favoritos'));
}
function moveFavoriteFirst(pkg) {
  const list = activeProfile().favorites;
  list.splice(list.indexOf(pkg), 1);
  list.unshift(pkg);
  saveState(); renderAll();
}
function hideApplication(pkg) {
  if (!state.hidden.includes(pkg)) state.hidden.push(pkg);
  saveState(); renderAll(); showToast('Aplicación ocultada · puedes restaurarla en Ajustes');
}

/* ── Elementos de interfaz ── */
function makeAppButton(app, { onTap, onLong, badge } = {}) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'app-item';
  button.dataset.pkg = app.packageName;
  button.setAttribute('aria-label', app.name);
  const icon = new Image();
  icon.className = 'app-icon';
  icon.alt = '';
  icon.decoding = 'async';
  icon.draggable = false;
  icon.src = app.icon;
  const label = document.createElement('span');
  label.className = 'app-label';
  label.textContent = app.name;
  button.append(icon, label);
  if (badge) {
    const mark = document.createElement('span');
    mark.className = 'badge';
    mark.textContent = badge.text;
    mark.setAttribute('role', 'button');
    mark.setAttribute('aria-label', badge.label);
    mark.addEventListener('pointerdown', event => event.stopPropagation());
    mark.addEventListener('click', event => { event.stopPropagation(); badge.action(); });
    button.append(mark);
  }
  bindPress(button, {
    onTap: onTap || (() => launchApp(app)),
    onLong: onLong ? () => onLong(button) : () => openAppMenu(app, button)
  });
  return button;
}
function emptyState(text, action) {
  const box = document.createElement('div');
  box.className = 'empty-state';
  box.append(text);
  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip';
    button.textContent = action.label;
    button.addEventListener('click', action.run);
    box.append(document.createElement('br'), button);
  }
  return box;
}
function skeletons(count) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const item = document.createElement('div');
    item.className = 'app-item skeleton';
    item.innerHTML = '<div class="app-icon"></div><span class="app-label">.</span>';
    frag.append(item);
  }
  return frag;
}

/* ── Escritorio ── */
let editing = false;

function addTile(label, onClick) {
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'app-item add-tile';
  add.innerHTML = '<span class="app-icon">＋</span><span class="app-label"></span>';
  add.lastChild.textContent = label;
  add.addEventListener('click', onClick);
  return add;
}
function editBadge(app, key, text) {
  return { text: '−', label: `Quitar ${app.name} ${text}`, action: () => toggleProfileList(key, app.packageName) };
}
function renderFavorites() {
  const host = $('favorites');
  host.replaceChildren();
  host.classList.toggle('editing', editing);
  if (!appsLoaded && !apps.length) { host.append(appsError ? emptyState('No se pudieron cargar las aplicaciones.', { label: 'Reintentar', run: () => loadApps() }) : skeletons(4)); return; }
  const frag = document.createDocumentFragment();
  resolveApps(activeProfile().favorites).forEach(app => {
    frag.append(makeAppButton(app, editing ? { onTap: () => {}, badge: editBadge(app, 'favorites', 'de favoritos') } : {}));
  });
  if (editing) frag.append(addTile('Añadir', openFavoritesPicker));
  host.append(frag);
  if (!host.children.length) host.append(emptyState('Aún no hay favoritos. Pulsa Editar para añadir.'));
}
function renderDock() {
  const dock = $('dock');
  dock.replaceChildren();
  dock.classList.toggle('editing', editing);
  const list = resolveApps(activeProfile().dock).slice(0, MAX_DOCK);
  list.forEach(app => dock.append(makeAppButton(app, editing ? { onTap: () => {}, badge: editBadge(app, 'dock', 'del dock') } : {})));
  if (editing && list.length < MAX_DOCK) dock.append(addTile('Dock', openDockPicker));
}

/** Reordena por arrastre los elementos de un contenedor (solo en modo edición). */
const mergeOrder = (list, order) => { const set = new Set(order); return [...order, ...list.filter(pkg => !set.has(pkg))]; };
function attachReorder(host, commit) {
  let drag = null;
  host.addEventListener('pointerdown', event => {
    if (!editing || event.button > 0 || event.target.closest('.badge')) return;
    const item = event.target.closest('.app-item[data-pkg]');
    if (item && item.parentElement === host) drag = { item, id: event.pointerId, x: event.clientX, y: event.clientY, active: false, cool: 0 };
  });
  host.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.active) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 8) return;
      drag.active = true;
      dragging = true;
      try { host.setPointerCapture(event.pointerId); } catch { /* sin captura */ }
      drag.item.classList.add('dragging');
      haptic();
    }
    event.preventDefault();
    if (performance.now() > drag.cool) {
      const target = document.elementsFromPoint(event.clientX, event.clientY)
        .find(el => el !== drag.item && el.parentElement === host && el.matches('.app-item[data-pkg]'));
      if (target) {
        const kids = [...host.children];
        host.insertBefore(drag.item, kids.indexOf(target) > kids.indexOf(drag.item) ? target.nextSibling : target);
        drag.cool = performance.now() + 120;
      }
    }
    drag.item.style.transform = 'none';
    const rect = drag.item.getBoundingClientRect();
    drag.item.style.transform = `translate(${event.clientX - (rect.left + rect.width / 2)}px,${event.clientY - (rect.top + rect.height / 2)}px) scale(1.1)`;
  });
  const end = event => {
    if (!drag || event.pointerId !== drag.id) return;
    const done = drag;
    drag = null;
    if (!done.active) return;
    done.item.classList.remove('dragging');
    done.item.style.transform = '';
    dragging = false;
    try { host.releasePointerCapture(event.pointerId); } catch { /* ya liberado */ }
    commit($$('.app-item[data-pkg]', host).map(el => el.dataset.pkg));
  };
  host.addEventListener('pointerup', end);
  host.addEventListener('pointercancel', end);
}
function renderFolders() {
  const host = $('folders');
  host.replaceChildren();
  const list = folders();
  if (!list.length) { host.append(emptyState('Organiza tus aplicaciones en carpetas.')); return; }
  list.forEach((folder, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'folder-tile';
    const members = resolveApps(folder.apps);
    button.setAttribute('aria-label', `Carpeta ${folder.name}, ${plural(members.length, 'aplicación', 'aplicaciones')}`);
    const preview = document.createElement('span');
    preview.className = 'folder-preview';
    members.slice(0, 4).forEach(app => {
      const img = new Image();
      img.alt = ''; img.decoding = 'async'; img.src = app.icon;
      preview.append(img);
    });
    const name = document.createElement('span');
    name.textContent = folder.name;
    button.append(preview, name);
    button.addEventListener('click', () => openFolder(index));
    host.append(button);
  });
}
function renderHome() {
  $('profileChip').textContent = state.profile;
  $('editFavorites').textContent = editing ? 'Listo' : 'Editar';
  renderFavorites();
  renderDock();
}
function renderAll() {
  renderHome();
  renderFolders();
  if (isOpen('drawerScreen')) renderDrawer();
  if (isOpen('folderScreen')) renderFolderScreen();
  if (isOpen('profilesScreen')) renderProfiles();
  updateSettingsSummaries();
}

/* ── Cajón de aplicaciones ── */
let drawerFilter = 'all';
let searchTimer = null;
const letterHeads = new Map();

function drawerList() {
  const query = norm($('appSearch').value.trim());
  const hidden = hiddenSet();
  let list = apps.filter(app => !hidden.has(app.packageName));
  if (drawerFilter === 'favorites') {
    const favorites = new Set(activeProfile().favorites);
    list = list.filter(app => favorites.has(app.packageName));
  } else if (drawerFilter === 'recent') {
    list = resolveApps(state.recent, hidden);
  } else if (drawerFilter === 'top') {
    list = list.filter(app => state.usage[app.packageName])
      .sort((a, b) => state.usage[b.packageName] - state.usage[a.packageName]).slice(0, 24);
  } else if (drawerFilter === 'games') {
    list = list.filter(app => app.isGame);
  } else if (drawerFilter === 'new') {
    const limit = Date.now() - NEW_APP_DAYS * 86400000;
    list = list.filter(app => app.installTime > limit).sort((a, b) => b.installTime - a.installTime).slice(0, 30);
  } else if (!query && state.sort === 'recent') {
    list = [...list].sort((a, b) => b.installTime - a.installTime);
  } else if (!query && state.sort === 'top') {
    list = [...list].sort((a, b) => (state.usage[b.packageName] || 0) - (state.usage[a.packageName] || 0));
  }
  if (query) {
    const rank = app => app.key.startsWith(query) ? 0 : app.key.includes(` ${query}`) ? 1 : 2;
    list = list.filter(app => app.key.includes(query)).sort((a, b) => rank(a) - rank(b));
  }
  return { list, query };
}
const letterOf = app => {
  const c = app.key.charAt(0).toUpperCase();
  return c >= 'A' && c <= 'Z' ? c : '#';
};

/** Calculadora segura (sin eval): + − × ÷ ^ % y paréntesis. Devuelve {text, raw} o null. */
function evalMath(input) {
  const src = String(input).replace(/,/g, '.').replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (src.length > 80 || !/^[\d.+\-*/^%()]+$/.test(src) || !/\d/.test(src) || !/[+\-*/^%]/.test(src.replace(/^[+-]/, ''))) return null;
  let i = 0;
  const fail = () => { throw new Error('expresión'); };
  const parseExpr = () => {
    let value = parseTerm();
    while (src[i] === '+' || src[i] === '-') { const op = src[i++]; const right = parseTerm(); value = op === '+' ? value + right : value - right; }
    return value;
  };
  const parseTerm = () => {
    let value = parsePow();
    while (src[i] === '*' || src[i] === '/' || src[i] === '%') {
      const op = src[i++]; const right = parsePow();
      value = op === '*' ? value * right : op === '/' ? value / right : value % right;
    }
    return value;
  };
  const parsePow = () => { const base = parseUnary(); if (src[i] === '^') { i++; return base ** parsePow(); } return base; };
  const parseUnary = () => {
    if (src[i] === '-') { i++; return -parseUnary(); }
    if (src[i] === '+') { i++; return parseUnary(); }
    return parseAtom();
  };
  const parseAtom = () => {
    if (src[i] === '(') { i++; const value = parseExpr(); if (src[i] !== ')') fail(); i++; return value; }
    const match = /^(\d+\.?\d*|\.\d+)/.exec(src.slice(i));
    if (!match) fail();
    i += match[0].length;
    return parseFloat(match[0]);
  };
  try {
    const result = parseExpr();
    if (i !== src.length || !Number.isFinite(result)) return null;
    const n = Number(result.toPrecision(12));
    return { text: n.toLocaleString('es-DO', { maximumFractionDigits: 10 }), raw: String(n) };
  } catch { return null; }
}
function searchRow(icon, title, subtitle, onTap) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'search-row';
  const mark = document.createElement('span');
  mark.className = 'sr-icon';
  mark.textContent = icon;
  const text = document.createElement('span');
  text.className = 'sr-text';
  const strong = document.createElement('b');
  strong.textContent = title;
  const small = document.createElement('small');
  small.textContent = subtitle;
  text.append(strong, small);
  button.append(mark, text);
  button.addEventListener('click', onTap);
  return button;
}
async function webSearch(query) {
  const url = ENGINES[state.engine] + encodeURIComponent(query);
  if ((await native('openUrl', { url })) !== null) resetLayers();
}
async function copyText(text, okMessage = 'Copiado') {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const area = document.createElement('textarea');
    area.value = text; area.style.cssText = 'position:fixed;opacity:0';
    document.body.append(area); area.select();
    const ok = document.execCommand?.('copy'); area.remove();
    if (!ok) return showToast('No se pudo copiar');
  }
  showToast(okMessage);
}

function renderDrawer() {
  const host = $('appList');
  const rail = $('alphaRail');
  host.replaceChildren();
  rail.replaceChildren();
  letterHeads.clear();
  if (!appsLoaded && !apps.length) {
    $('appCount').textContent = appsError ? 'Error al cargar' : 'Cargando…';
    host.append(appsError ? emptyState('No se pudieron cargar las aplicaciones.', { label: 'Reintentar', run: () => loadApps() }) : skeletons(16));
    rail.classList.add('hidden');
    return;
  }
  const raw = $('appSearch').value.trim();
  if (/^[:>]/.test(raw)) {
    const rows = commandRows(raw);
    $('appCount').textContent = 'Paleta de comandos';
    rail.classList.add('hidden');
    if (!rows.length) host.append(emptyState('Comando no encontrado. Escribe «:help» para ver la lista.'));
    rows.forEach(row => host.append(searchRow(row.icon, row.title, row.sub, row.run)));
    return;
  }
  const { list, query } = drawerList();
  $('appCount').textContent = plural(list.length, 'aplicación', 'aplicaciones');
  const frag = document.createDocumentFragment();
  const result = query ? evalMath(raw) : null;
  if (result !== null) frag.append(searchRow('＝', result.text, 'Toca para copiar el resultado', () => copyText(result.raw, 'Resultado copiado')));
  const grouped = drawerFilter === 'all' && !query && state.sort === 'az';
  let current = '';
  list.forEach(app => {
    if (grouped) {
      const letter = letterOf(app);
      if (letter !== current) {
        current = letter;
        const head = document.createElement('h3');
        head.className = 'letter';
        head.textContent = letter;
        letterHeads.set(letter, head);
        frag.append(head);
      }
    }
    frag.append(makeAppButton(app));
  });
  if (!list.length && result === null) frag.append(emptyState(query ? 'No hay aplicaciones con ese nombre.' : 'No hay aplicaciones en esta sección.'));
  if (query) frag.append(searchRow('🔎', `Buscar «${raw}» en la web`, `Con ${state.engine === 'duckduckgo' ? 'DuckDuckGo' : state.engine === 'bing' ? 'Bing' : 'Google'}`, () => webSearch(raw)));
  host.append(frag);
  const showRail = grouped && list.length >= 20 && letterHeads.size > 3;
  rail.classList.toggle('hidden', !showRail);
  if (showRail) letterHeads.forEach((_, letter) => {
    const mark = document.createElement('span');
    mark.textContent = letter;
    mark.dataset.letter = letter;
    rail.append(mark);
  });
}
function openDrawer() {
  $('appSearch').value = '';
  drawerFilter = 'all';
  updateFilterTabs();
  openLayer('drawerScreen');
  renderDrawer();
  $('appList').scrollTop = 0;
}
function updateFilterTabs() {
  $$('.filter-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.filter === drawerFilter));
}
function scrubRail(event) {
  const rail = $('alphaRail');
  const marks = [...rail.children];
  if (!marks.length) return;
  const rect = rail.getBoundingClientRect();
  const index = Math.min(marks.length - 1, Math.max(0, Math.floor(((event.clientY - rect.top) / rect.height) * marks.length)));
  const letter = marks[index].dataset.letter;
  const head = letterHeads.get(letter);
  if (head) $('appList').scrollTop = head.offsetTop - 4;
  const bubble = $('letterBubble');
  bubble.textContent = letter;
  bubble.classList.add('visible');
}

/* ── Selector múltiple de aplicaciones ── */
let picker = null;
function openPicker(config) {
  picker = config;
  $('pickerKicker').textContent = config.kicker || '';
  $('pickerTitle').textContent = config.title;
  $('pickerHint').textContent = config.hint || '';
  $('pickerSearch').value = '';
  renderPicker();
  openLayer('pickerScreen');
  $('pickerList').scrollTop = 0;
}
function renderPicker() {
  if (!picker) return;
  const host = $('pickerList');
  const query = norm($('pickerSearch').value.trim());
  host.replaceChildren();
  const list = picker.source().filter(app => !query || app.key.includes(query));
  if (!list.length) { host.append(emptyState('No hay aplicaciones.')); return; }
  const frag = document.createDocumentFragment();
  list.forEach(app => {
    const row = document.createElement('label');
    row.className = 'management-row';
    const img = new Image();
    img.alt = ''; img.decoding = 'async'; img.src = app.icon;
    const name = document.createElement('span');
    name.textContent = app.name;
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.className = 'check';
    box.checked = picker.isSelected(app.packageName);
    box.addEventListener('change', () => {
      if (picker.onToggle(app, box.checked) === false) box.checked = !box.checked;
    });
    row.append(img, name, box);
    frag.append(row);
  });
  host.append(frag);
}
function openFavoritesPicker() {
  openPicker({
    kicker: 'ESCRITORIO', title: 'Favoritos', hint: 'Marca las aplicaciones que quieres en tu escritorio.',
    source: visibleApps,
    isSelected: pkg => activeProfile().favorites.includes(pkg),
    onToggle: (app, on) => {
      const list = activeProfile().favorites;
      const index = list.indexOf(app.packageName);
      if (on && index < 0) list.push(app.packageName);
      if (!on && index >= 0) list.splice(index, 1);
      saveState();
    }
  });
}
function openDockPicker() {
  openPicker({
    kicker: 'ESCRITORIO', title: 'Dock', hint: `Hasta ${MAX_DOCK} aplicaciones, en el orden en que las marques.`,
    source: visibleApps,
    isSelected: pkg => activeProfile().dock.includes(pkg),
    onToggle: (app, on) => {
      const list = activeProfile().dock;
      const index = list.indexOf(app.packageName);
      if (on && index < 0) {
        if (list.length >= MAX_DOCK) { showToast('El dock admite hasta cinco aplicaciones'); return false; }
        list.push(app.packageName);
      }
      if (!on && index >= 0) list.splice(index, 1);
      saveState();
    }
  });
}
function openHiddenPicker() {
  openPicker({
    kicker: 'PRIVACIDAD DEL LAUNCHER', title: 'Aplicaciones ocultas',
    hint: 'Las aplicaciones marcadas no aparecen en el cajón ni en el escritorio.',
    source: () => apps,
    isSelected: pkg => state.hidden.includes(pkg),
    onToggle: (app, on) => {
      state.hidden = state.hidden.filter(p => p !== app.packageName);
      if (on) state.hidden.push(app.packageName);
      saveState();
    }
  });
}
function openFolderAppsPicker() {
  const folder = folders()[currentFolder];
  if (!folder) return;
  openPicker({
    kicker: 'CARPETA', title: folder.name, hint: 'Marca las aplicaciones que quieres dentro de esta carpeta.',
    source: visibleApps,
    isSelected: pkg => folder.apps.includes(pkg),
    onToggle: (app, on) => {
      const index = folder.apps.indexOf(app.packageName);
      if (on && index < 0) folder.apps.push(app.packageName);
      if (!on && index >= 0) folder.apps.splice(index, 1);
      saveState();
    }
  });
}

/* ── Carpetas ── */
let currentFolder = -1;
function openFolder(index) {
  currentFolder = index;
  renderFolderScreen();
  openLayer('folderScreen');
}
function renderFolderScreen() {
  const folder = folders()[currentFolder];
  if (!folder) { closeLayer('folderScreen'); return; }
  if (document.activeElement !== $('folderName')) $('folderName').value = folder.name;
  const host = $('folderApps');
  host.replaceChildren();
  const members = resolveApps(folder.apps);
  members.forEach(app => host.append(makeAppButton(app, {
    onLong: button => openAppMenu(app, button, { folderIndex: currentFolder })
  })));
  if (!members.length) host.append(emptyState('Esta carpeta está vacía.'));
  $('folderCount').textContent = plural(members.length, 'aplicación', 'aplicaciones');
}
function createFolder(withPackage = null) {
  if (folders().length >= MAX_FOLDERS) return showToast('Has alcanzado el máximo de carpetas');
  let n = folders().length + 1;
  while (folders().some(f => f.name === `Carpeta ${n}`)) n++;
  folders().push({ name: `Carpeta ${n}`, apps: withPackage ? [withPackage] : [] });
  saveState();
  openFolder(folders().length - 1);
  renderFolders();
  setTimeout(() => { $('folderName').focus(); $('folderName').select(); }, 80);
}
function commitFolderName() {
  const folder = folders()[currentFolder];
  if (!folder) return;
  const name = $('folderName').value.trim().slice(0, MAX_FOLDER_NAME);
  if (name && name !== folder.name) { folder.name = name; saveState(); }
  else $('folderName').value = folder.name;
}
function removeFromFolder(index, pkg) {
  const folder = folders()[index];
  if (!folder) return;
  folder.apps = folder.apps.filter(p => p !== pkg);
  saveState(); renderAll();
  showToast('Aplicación retirada de la carpeta');
}
function deleteFolder() {
  if (currentFolder < 0) return;
  folders().splice(currentFolder, 1);
  currentFolder = -1;
  saveState();
  closeLayer('folderScreen');
  renderAll();
  showToast('Carpeta eliminada');
}

/* ── Perfiles ── */
function setProfile(name) {
  if (!PROFILE_NAMES.includes(name)) return;
  state.profile = name;
  editing = false;
  saveState(); renderAll();
  showToast(`Perfil ${name} activado`);
}
function renderProfiles() {
  const host = $('profileList');
  host.replaceChildren();
  PROFILE_NAMES.forEach(name => {
    const p = state.profiles[name];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `profile-option${state.profile === name ? ' selected' : ''}`;
    const title = document.createElement('b');
    title.textContent = `${name}${state.profile === name ? ' ✓' : ''}`;
    const info = document.createElement('small');
    info.textContent = `${p.favorites.length} fav. · ${p.folders.length} carp.`;
    button.append(title, info);
    button.addEventListener('click', () => setProfile(name));
    host.append(button);
  });
}
function updateSettingsSummaries() {
  $('dockSummary').textContent = `${activeProfile().dock.length} de ${MAX_DOCK} aplicaciones`;
  $('hiddenSummary').textContent = state.hidden.length
    ? plural(state.hidden.length, 'aplicación oculta', 'aplicaciones ocultas') : 'Ocultar o restaurar aplicaciones';
  $('pinSummary').textContent = state.pinHash ? 'Activado · protege las aplicaciones ocultas' : 'Desactivado · protege las aplicaciones ocultas';
  $('focusSummary').textContent = focusActive()
    ? `Activo · quedan ${Math.ceil((state.focusUntil - Date.now()) / 60000)} min`
    : state.distractions.length ? `${plural(state.distractions.length, 'app distractora', 'apps distractoras')}` : 'Oculta distracciones durante un tiempo';
  $('aboutText').textContent = `PKLauncher Nova v${APP_VERSION} · ${plural(apps.length, 'app', 'apps')}`;
}
async function refreshLauncherStatus() {
  const result = await native('isDefaultHome', undefined, { quiet: true });
  $('launcherSummary').textContent = typeof result?.value === 'boolean'
    ? (result.value ? 'PKLauncher es tu launcher predeterminado ✓' : 'Toca para elegir PKLauncher como predeterminado')
    : 'Toca para abrir los ajustes de inicio';
}

/* ── Apariencia ── */
function applyAppearance() {
  const root = document.documentElement.style;
  root.setProperty('--accent', state.accent);
  root.setProperty('--icon-size', `${state.iconSize}px`);
  root.setProperty('--icon-radius', SHAPES[state.iconShape]);
  root.setProperty('--cols', String(state.columns));
  root.setProperty('--dcols', String(state.drawerCols));
  root.setProperty('--dim', (state.dim / 100).toFixed(2));
  const body = document.body;
  body.classList.toggle('hide-labels', !state.labels);
  body.classList.remove('clock-medium', 'clock-small');
  if (state.clockSize !== 'large') body.classList.add(`clock-${state.clockSize}`);
  THEMES.forEach(t => body.classList.remove(`theme-${t.id}`));
  body.classList.add(`theme-${state.theme}`);
  [...body.classList].filter(name => name.startsWith('wp-')).forEach(name => body.classList.remove(name));
  if (customWallpaper) {
    body.classList.add('wp-custom');
    body.style.setProperty('--custom-wallpaper', `url("${customWallpaper}")`);
  } else {
    body.style.removeProperty('--custom-wallpaper');
    body.classList.add(`wp-${state.wallpaper}`);
  }
  syncStyleGrids();
  const fxMode = !customWallpaper && ANIMATED.has(state.wallpaper) ? state.wallpaper : '';
  if (fxMode) startFx(fxMode); else stopFx();
  $('accentInput').value = state.accent;
  $('iconSize').value = String(state.iconSize);
  $('iconShape').value = state.iconShape;
  $('columns').value = String(state.columns);
  $('labelsToggle').checked = state.labels;
  $('clock24Toggle').checked = state.clock24;
  $('drawerCols').value = String(state.drawerCols);
  $('sortOrder').value = state.sort;
  $('clockSize').value = state.clockSize;
  $('batteryToggle').checked = state.showBattery;
  $('noteToggle').checked = state.showNote;
  $('hapticsToggle').checked = state.haptics;
  $('swipeDown').value = state.swipeDown;
  $('engine').value = state.engine;
  $('wpCycleToggle').checked = state.wpCycle;
  $('dimRange').value = String(state.dim);
  $$('.swatch').forEach(s => s.classList.toggle('selected', s.dataset.color.toLowerCase() === state.accent.toLowerCase()));
  renderNote();
  updateClock();
  updateBattery();
}

/* ── Estilos y fondos ── */
function buildStyleGrids() {
  const themes = $('themeGrid');
  THEMES.forEach(theme => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `theme-card tc-${theme.id}`;
    card.dataset.theme = theme.id;
    card.style.setProperty('--tc', theme.accent);
    const preview = document.createElement('span');
    preview.className = `tc-preview wp-${theme.wallpaper}`;
    for (let i = 0; i < 3; i++) preview.append(Object.assign(document.createElement('span'), { className: 'tc-dot' }));
    const name = document.createElement('b');
    name.textContent = theme.name;
    const desc = document.createElement('small');
    desc.textContent = theme.desc;
    card.append(preview, name, desc);
    card.addEventListener('click', () => { setTheme(theme.id); showToast(`Estilo ${theme.name}`); });
    themes.append(card);
  });
  const grid = $('wpGrid');
  WALLPAPER_LIST.forEach(([id, name, animated]) => {
    const thumb = document.createElement('button');
    thumb.type = 'button';
    thumb.className = `wp-thumb wp-${id}${animated ? ' anim' : ''}`;
    thumb.dataset.wp = id;
    thumb.setAttribute('aria-label', `Fondo ${name}`);
    const label = document.createElement('span');
    label.textContent = name;
    thumb.append(label);
    thumb.addEventListener('click', () => setWallpaper(id));
    grid.append(thumb);
  });
}
function syncStyleGrids() {
  $$('.theme-card').forEach(card => card.classList.toggle('selected', card.dataset.theme === state.theme));
  $$('.wp-thumb[data-wp]').forEach(thumb => thumb.classList.toggle('selected', !customWallpaper && thumb.dataset.wp === state.wallpaper));
  $$('.wp-thumb.custom').forEach(tile => tile.remove());
  if (customWallpaper) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'wp-thumb custom selected';
    tile.style.backgroundImage = `url("${customWallpaper}")`;
    tile.setAttribute('aria-label', 'Tu imagen');
    tile.append(Object.assign(document.createElement('span'), { textContent: 'Tu imagen' }));
    $('wpGrid').append(tile);
  }
}
function setTheme(id) {
  const theme = THEMES.find(t => t.id === id);
  if (!theme) return false;
  state.theme = theme.id;
  state.accent = theme.accent;
  if (!customWallpaper) state.wallpaper = theme.wallpaper;
  saveState(); applyAppearance();
  return true;
}
function setWallpaper(id) {
  if (!WALLPAPERS.includes(id)) return false;
  customWallpaper = '';
  persistWallpaper();
  state.wallpaper = id;
  saveState(); applyAppearance();
  return true;
}
/** Con «cambiar cada día» activo, rota entre los fondos predeterminados. */
function dailyWallpaper() {
  if (!state.wpCycle || customWallpaper) return;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (state.wpDay === today) return;
  state.wpDay = today;
  state.wallpaper = WALLPAPERS[(WALLPAPERS.indexOf(state.wallpaper) + 1) % WALLPAPERS.length];
  saveState();
}

/* Fondos animados (lluvia de código y estrellas) */
const fx = { mode: '', raf: 0, last: 0 };
function stopFx() {
  if (fx.raf) cancelAnimationFrame(fx.raf);
  fx.raf = 0; fx.mode = '';
  $('fxCanvas').classList.add('hidden');
}
function startFx(mode) {
  if (fx.mode === mode && fx.raf) return;
  stopFx();
  const canvas = $('fxCanvas');
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return;
  fx.mode = mode;
  canvas.classList.remove('hidden');
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const size = 15;
  const glyphs = '01{}<>/=;$#()[]+-*ｱｲｳｴｵｶｷｸ'.split('');
  let columns = [];
  let stars = [];
  const setup = () => {
    canvas.width = Math.max(1, innerWidth);
    canvas.height = Math.max(1, innerHeight);
    columns = Array.from({ length: Math.ceil(canvas.width / size) }, () => Math.floor(Math.random() * -40));
    stars = Array.from({ length: 90 }, () => ({
      x: Math.random() * canvas.width, y: Math.random() * canvas.height,
      r: Math.random() * 1.4 + .3, a: Math.random(), d: (Math.random() * .02 + .005) * (Math.random() < .5 ? -1 : 1)
    }));
    ctx.fillStyle = '#010A04';
    if (mode === 'matrix') ctx.fillRect(0, 0, canvas.width, canvas.height);
  };
  const frame = () => {
    if (mode === 'matrix') {
      ctx.fillStyle = 'rgba(1,10,4,.16)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = `${size}px monospace`;
      columns.forEach((row, i) => {
        const x = i * size, y = row * size;
        ctx.fillStyle = '#1FE05F';
        ctx.fillText(glyphs[Math.floor(Math.random() * glyphs.length)], x, y - size);
        ctx.fillStyle = '#D6FFE0';
        ctx.fillText(glyphs[Math.floor(Math.random() * glyphs.length)], x, y);
        columns[i] = y > canvas.height && Math.random() > .975 ? 0 : row + 1;
      });
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      stars.forEach(star => {
        star.a += star.d;
        if (star.a < .12 || star.a > 1) star.d *= -1;
        ctx.fillStyle = `rgba(255,255,255,${Math.min(1, Math.max(.1, star.a))})`;
        ctx.beginPath(); ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2); ctx.fill();
      });
    }
  };
  const loop = time => {
    if (time - fx.last > (mode === 'matrix' ? 70 : 45)) { fx.last = time; frame(); }
    fx.raf = requestAnimationFrame(loop);
  };
  setup();
  if (still) { for (let i = 0; i < 40; i++) frame(); fx.raf = 0; fx.mode = mode; return; }
  fx.raf = requestAnimationFrame(loop);
}
window.addEventListener('resize', () => { const mode = fx.mode; if (mode) { stopFx(); startFx(mode); } });

/* ── Modo enfoque ── */
let focusTimer = null;
function scheduleFocus() {
  clearTimeout(focusTimer);
  if (focusActive()) focusTimer = setTimeout(() => endFocus(false), Math.min(state.focusUntil - Date.now(), 2 ** 31 - 1));
}
function updateFocusChip() {
  const chip = $('focusChip');
  if (!focusActive()) { chip.classList.add('hidden'); return; }
  chip.textContent = `◎ ${Math.ceil((state.focusUntil - Date.now()) / 60000)} min`;
  chip.classList.remove('hidden');
}
function startFocus(minutes) {
  const m = Math.round(Number(minutes));
  if (!(m > 0 && m <= 480)) return false;
  state.focusUntil = Date.now() + m * 60000;
  saveState(); scheduleFocus(); renderAll(); updateFocusChip();
  showToast(state.distractions.length ? `Enfoque activado · ${m} min` : 'Enfoque activado · marca apps como distracción para ocultarlas', 3000);
  return true;
}
function endFocus(manual) {
  state.focusUntil = 0;
  clearTimeout(focusTimer);
  saveState(); renderAll(); updateFocusChip();
  showToast(manual ? 'Enfoque desactivado' : 'Enfoque terminado · ¡buen trabajo!');
}
function openDistractionsPicker() {
  openPicker({
    kicker: 'MODO ENFOQUE', title: 'Distracciones', hint: 'Estas aplicaciones se ocultan mientras el enfoque está activo.',
    source: () => apps.filter(app => !state.hidden.includes(app.packageName)),
    isSelected: pkg => state.distractions.includes(pkg),
    onToggle: (app, on) => {
      state.distractions = state.distractions.filter(p => p !== app.packageName);
      if (on) state.distractions.push(app.packageName);
      saveState();
    }
  });
}
function openFocusMenu(anchor) {
  const items = [];
  if (focusActive()) {
    items.push({ label: 'Terminar enfoque', action: () => endFocus(true), danger: true });
    items.push({ label: '+15 minutos', action: () => {
      state.focusUntil += 15 * 60000; saveState(); scheduleFocus(); updateFocusChip(); updateSettingsSummaries(); showToast('+15 minutos');
    } });
    items.push({ separator: true });
  } else {
    [25, 50, 90].forEach(m => items.push({ label: `Enfocar ${m} minutos`, action: () => startFocus(m) }));
  }
  items.push({ label: `Elegir distracciones (${state.distractions.length})…`, action: openDistractionsPicker });
  showMenu(items, anchor);
}

/* ── Paleta de comandos (escribe «:» en el buscador del cajón) ── */
function appendNote(text) {
  state.note = `${state.note ? `${state.note}\n` : ''}${text}`.slice(0, 600);
  state.showNote = true;
  saveState(); applyAppearance();
  return true;
}
const COMMANDS = [
  { name: 'theme', icon: '🎨', hint: 'Cambiar de estilo', options: () => THEMES.map(t => [t.id, t.name]), run: v => setTheme(v) },
  { name: 'wall', icon: '🖼', hint: 'Cambiar de fondo', options: () => WALLPAPER_LIST.map(([id, name]) => [id, name]), run: v => setWallpaper(v) },
  { name: 'focus', icon: '◎', hint: 'Modo enfoque (minutos u «off»)', options: () => [['25', '25 minutos'], ['50', '50 minutos'], ['90', '90 minutos'], ['off', 'Desactivar']],
    run: v => v === 'off' ? (endFocus(true), true) : startFocus(v), numeric: true },
  { name: 'cols', icon: '▦', hint: 'Columnas del escritorio', options: () => [['4', '4 columnas'], ['5', '5 columnas']], run: v => { change('columns', Number(v)); return true; } },
  { name: 'dcols', icon: '▦', hint: 'Columnas del cajón', options: () => [['4', '4 columnas'], ['5', '5 columnas'], ['6', '6 columnas']], run: v => { change('drawerCols', Number(v)); return true; } },
  { name: 'clock', icon: '🕒', hint: 'Formato de la hora', options: () => [['24', '24 horas'], ['12', '12 horas']], run: v => { change('clock24', v === '24'); return true; } },
  { name: 'profile', icon: '👤', hint: 'Cambiar de perfil', options: () => PROFILE_NAMES.map(n => [norm(n), n]), run: v => PROFILE_NAMES.some(n => norm(n) === v) ? (setProfile(PROFILE_NAMES.find(n => norm(n) === v)), true) : false },
  { name: 'note', icon: '📝', hint: 'Añadir a la nota rápida', free: true, run: v => appendNote(v) },
  { name: 'settings', icon: '⚙', hint: 'Abrir ajustes', run: () => { updateSettingsSummaries(); refreshLauncherStatus(); openLayer('settingsScreen'); return 'keep'; } },
  { name: 'refresh', icon: '↻', hint: 'Actualizar la lista de apps', run: () => { loadApps(); return true; } },
  { name: 'help', icon: '?', hint: 'Ver todos los comandos', run: () => { $('appSearch').value = ':'; renderDrawer(); return 'keep'; } }
];
function runCommand(command, value) {
  const result = command.run(value);
  if (result === false) { showToast('Valor no válido'); return; }
  if (result === 'keep') return;
  showToast(`✔ :${command.name}${value ? ` ${value}` : ''}`);
  closeLayer('drawerScreen');
}
function commandRows(raw) {
  const body = raw.slice(1).trimStart();
  const space = body.indexOf(' ');
  const name = (space < 0 ? body : body.slice(0, space)).toLowerCase();
  const arg = space < 0 ? '' : body.slice(space + 1).trim();
  const rows = [];
  if (space < 0) {
    COMMANDS.filter(c => c.name.startsWith(name)).forEach(c => rows.push({
      icon: c.icon, title: `:${c.name}`, sub: c.hint,
      run: () => (c.options || c.free) ? (() => { $('appSearch').value = `:${c.name} `; renderDrawer(); $('appSearch').focus(); })() : runCommand(c)
    }));
    return rows;
  }
  const command = COMMANDS.find(c => c.name === name);
  if (!command) return rows;
  if (command.free) {
    if (arg) rows.push({ icon: command.icon, title: `:${name} ${arg}`, sub: command.hint, run: () => runCommand(command, arg) });
    return rows;
  }
  const query = norm(arg);
  (command.options?.() || []).filter(([id, label]) => !query || norm(id).includes(query) || norm(label).includes(query))
    .forEach(([id, label]) => rows.push({ icon: command.icon, title: `:${name} ${id}`, sub: label, run: () => runCommand(command, id) }));
  if (command.numeric && /^\d+$/.test(arg) && !rows.some(r => r.title === `:${name} ${arg}`)) {
    rows.push({ icon: command.icon, title: `:${name} ${arg}`, sub: `${arg} minutos`, run: () => runCommand(command, arg) });
  }
  return rows;
}

/* ── Nota rápida y batería ── */
let noteTimer = null;
function autosizeNote() {
  const area = $('noteInput');
  if (area.offsetParent === null) return;
  area.style.height = 'auto';
  area.style.height = `${Math.min(160, Math.max(64, area.scrollHeight))}px`;
}
function renderNote() {
  $('noteCard').classList.toggle('hidden', !state.showNote);
  if (document.activeElement !== $('noteInput')) $('noteInput').value = state.note;
  autosizeNote();
}
async function updateBattery() {
  const badge = $('battery');
  if (!state.showBattery) { badge.classList.add('hidden'); return; }
  let info = null;
  const result = await native('getBattery', undefined, { quiet: true });
  if (result && Number.isFinite(result.level)) info = result;
  else if (navigator.getBattery) {
    try { const battery = await navigator.getBattery(); info = { level: Math.round(battery.level * 100), charging: battery.charging }; }
    catch { /* sin datos */ }
  }
  if (!info) { badge.classList.add('hidden'); return; }
  badge.textContent = `${info.charging ? '⚡' : '🔋'} ${info.level}%`;
  badge.classList.remove('hidden');
}
function buildSwatches() {
  const host = $('swatches');
  ACCENTS.forEach(([name, color]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'swatch';
    button.dataset.color = color;
    button.style.setProperty('--c', color);
    button.setAttribute('aria-label', name);
    button.addEventListener('click', () => { state.accent = color; saveState(); applyAppearance(); });
    host.insertBefore(button, $('accentInput'));
  });
}
function change(key, value, { render = false } = {}) {
  state[key] = value;
  saveState();
  applyAppearance();
  if (render) renderAll();
}

async function fileToWallpaper(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('imagen no válida'));
      image.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    let quality = 0.82;
    let data = canvas.toDataURL('image/jpeg', quality);
    while (data.length > 1_200_000 && quality > 0.4) { quality -= 0.1; data = canvas.toDataURL('image/jpeg', quality); }
    return data;
  } finally { URL.revokeObjectURL(url); }
}
async function selectGalleryImage(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) return showToast('Selecciona una imagen válida');
  if (file.size > 25 * 1024 * 1024) return showToast('La imagen es demasiado grande');
  try {
    const previous = customWallpaper;
    customWallpaper = await fileToWallpaper(file);
    if (!persistWallpaper()) { customWallpaper = previous; return; }
    applyAppearance();
    showToast('Fondo actualizado');
  } catch (error) { console.error(error); showToast('No se pudo leer la imagen'); }
}

/* ── Copias de seguridad ── */
const backupObject = () => ({
  app: 'PKLauncher Nova', version: 5, exportedAt: new Date().toISOString(),
  settings: state, customWallpaper
});
async function exportBackup() {
  const json = JSON.stringify(backupObject(), null, 2);
  const name = 'pklauncher-nova-backup.json';
  try {
    const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Copia de PKLauncher Nova' });
      return;
    }
  } catch (error) { if (error?.name === 'AbortError') return; }
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url; link.download = name; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  showToast('Copia exportada · si no se descarga, usa «Copiar al portapapeles»', 3500);
}
async function copyBackup() {
  await copyText(JSON.stringify(backupObject()), 'Copia copiada al portapapeles');
}
function importBackup(file) {
  if (file.size > 8 * 1024 * 1024) return showToast('Archivo de copia demasiado grande');
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      if (!data || typeof data !== 'object') throw new Error('formato');
      const value = data.settings && typeof data.settings === 'object' ? data.settings : data;
      state = sanitize(value);
      state.seeded = true;
      const wallpaper = data.customWallpaper ?? value.customWallpaper;
      customWallpaper = isImageData(wallpaper) ? wallpaper : '';
      saveState(); persistWallpaper(); applyAppearance(); renderAll();
      showToast('Copia restaurada');
    } catch (error) { console.error(error); showToast('Archivo de copia no válido'); }
  };
  reader.onerror = () => showToast('No se pudo leer el archivo');
  reader.readAsText(file);
}
function resetAll() {
  [STORE_KEY, WALLPAPER_KEY, ...LEGACY_KEYS].forEach(key => { try { localStorage.removeItem(key); } catch { /* ignorar */ } });
  customWallpaper = '';
  state = sanitize({});
  editing = false;
  seedDock();
  applyAppearance(); renderAll();
  showToast('Launcher restablecido');
}

/* ── Gestos ── */
let swipe = null;
const atBottom = el => el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
async function swipeDownAction() {
  if (state.swipeDown === 'none') return;
  if (state.swipeDown === 'notifications' && (await native('expandNotifications', undefined, { quiet: true })) !== null) return;
  openDrawer();
  setTimeout(() => $('appSearch').focus(), 140);
}
$('homeScreen').addEventListener('touchstart', event => {
  const t = event.changedTouches[0];
  swipe = event.target.closest('textarea') ? null
    : { x: t.clientX, y: t.clientY, bottom: atBottom($('homeScreen')), top: $('homeScreen').scrollTop <= 0 };
}, { passive: true });
$('homeScreen').addEventListener('touchend', event => {
  if (!swipe || editing || dragging) { swipe = null; return; }
  const t = event.changedTouches[0];
  const up = swipe.y - t.clientY, dx = Math.abs(swipe.x - t.clientX);
  if (!layers.length) {
    if (up > 60 && up > dx * 1.3 && swipe.bottom) openDrawer();
    else if (-up > 80 && -up > dx * 1.3 && swipe.top) swipeDownAction();
  }
  swipe = null;
}, { passive: true });
$('drawerScreen').addEventListener('touchstart', event => {
  if (event.target.closest('#alphaRail')) { swipe = null; return; }
  const t = event.changedTouches[0];
  swipe = { x: t.clientX, y: t.clientY, top: $('appList').scrollTop <= 0 };
}, { passive: true });
$('drawerScreen').addEventListener('touchend', event => {
  if (!swipe) return;
  const t = event.changedTouches[0];
  const dy = t.clientY - swipe.y, dx = Math.abs(t.clientX - swipe.x);
  if (dy > 90 && dy > dx * 1.3 && swipe.top && $('appList').scrollTop <= 0 && document.activeElement !== $('appSearch')) closeLayer('drawerScreen');
  swipe = null;
}, { passive: true });

const rail = $('alphaRail');
rail.addEventListener('pointerdown', event => { rail.setPointerCapture?.(event.pointerId); scrubRail(event); });
rail.addEventListener('pointermove', event => { if (rail.hasPointerCapture?.(event.pointerId)) scrubRail(event); });
['pointerup', 'pointercancel'].forEach(type => rail.addEventListener(type, () => $('letterBubble').classList.remove('visible')));

/* ── Eventos ── */
$('drawerHint').addEventListener('click', openDrawer);
$('closeDrawer').addEventListener('click', () => closeLayer('drawerScreen'));
$('refreshApps').addEventListener('click', () => loadApps());
$('appSearch').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(renderDrawer, 90); });
$('appSearch').addEventListener('keydown', event => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  clearTimeout(searchTimer);
  const raw = $('appSearch').value.trim();
  if (/^[:>]/.test(raw)) { commandRows(raw)[0]?.run(); return; }
  const first = drawerList().list[0];
  if (first) launchApp(first);
});
$$('.filter-tab').forEach(tab => tab.addEventListener('click', () => {
  drawerFilter = tab.dataset.filter; updateFilterTabs(); renderDrawer(); $('appList').scrollTop = 0;
}));

$('settingsButton').addEventListener('click', () => { updateSettingsSummaries(); refreshLauncherStatus(); openLayer('settingsScreen'); });
$('appearanceButton').addEventListener('click', () => openLayer('appearanceScreen'));
$('dockButton').addEventListener('click', openDockPicker);
$('hiddenButton').addEventListener('click', async () => {
  if (await requirePin('Las aplicaciones ocultas están protegidas.')) openHiddenPicker();
});
$('pinButton').addEventListener('click', managePin);
$('launcherButton').addEventListener('click', () => native('openHomeSettings'));
$('diagButton').addEventListener('click', () => copyText(JSON.stringify({
  version: APP_VERSION, native: Capacitor.isNativePlatform(), apps: apps.length, profile: state.profile,
  userAgent: navigator.userAgent, errors: errorLog
}, null, 2), 'Diagnóstico copiado'));
$('promptForm').addEventListener('submit', event => { event.preventDefault(); submitPrompt(); });
$('profilesButton').addEventListener('click', () => { renderProfiles(); openLayer('profilesScreen'); });
$('profileChip').addEventListener('click', () => setProfile(PROFILE_NAMES[(PROFILE_NAMES.indexOf(state.profile) + 1) % PROFILE_NAMES.length]));
$('editFavorites').addEventListener('click', () => {
  editing = !editing;
  renderHome();
  if (editing) showToast('Arrastra para reordenar · toca − para quitar');
});
attachReorder($('favorites'), order => {
  const profile = activeProfile();
  profile.favorites = mergeOrder(profile.favorites, order);
  saveState(); renderHome();
});
attachReorder($('dock'), order => {
  const profile = activeProfile();
  profile.dock = mergeOrder(profile.dock, order).slice(0, MAX_DOCK);
  saveState(); renderHome();
});
$('createFolder').addEventListener('click', () => createFolder());

$('folderName').addEventListener('change', commitFolderName);
$('folderName').addEventListener('keydown', event => { if (event.key === 'Enter') { commitFolderName(); $('folderName').blur(); renderFolders(); } });
$('deleteFolder').addEventListener('click', event => armConfirm(event.currentTarget, '¿Seguro?', deleteFolder));
$('addToFolder').addEventListener('click', openFolderAppsPicker);
$('pickerSearch').addEventListener('input', renderPicker);
$('pickerDone').addEventListener('click', () => closeLayer('pickerScreen'));

$('accentInput').addEventListener('input', event => { state.accent = event.target.value; saveState(); applyAppearance(); });
$('iconSize').addEventListener('change', event => change('iconSize', Number(event.target.value)));
$('iconShape').addEventListener('change', event => change('iconShape', event.target.value));
$('columns').addEventListener('change', event => change('columns', Number(event.target.value)));
$('drawerCols').addEventListener('change', event => change('drawerCols', Number(event.target.value)));
$('sortOrder').addEventListener('change', event => change('sort', event.target.value, { render: true }));
$('clockSize').addEventListener('change', event => change('clockSize', event.target.value));
$('batteryToggle').addEventListener('change', event => change('showBattery', event.target.checked));
$('noteToggle').addEventListener('change', event => change('showNote', event.target.checked));
$('hapticsToggle').addEventListener('change', event => change('haptics', event.target.checked));
$('swipeDown').addEventListener('change', event => change('swipeDown', event.target.value));
$('engine').addEventListener('change', event => change('engine', event.target.value));
$('noteInput').addEventListener('input', () => {
  state.note = $('noteInput').value.slice(0, 600);
  autosizeNote();
  clearTimeout(noteTimer);
  noteTimer = setTimeout(saveState, 400);
});
$('clearNote').addEventListener('click', () => { state.note = ''; $('noteInput').value = ''; autosizeNote(); saveState(); });
$('labelsToggle').addEventListener('change', event => change('labels', event.target.checked));
$('clock24Toggle').addEventListener('change', event => change('clock24', event.target.checked));
$('wpCycleToggle').addEventListener('change', event => {
  state.wpCycle = event.target.checked; state.wpDay = '';
  dailyWallpaper(); saveState(); applyAppearance();
  if (state.wpCycle) showToast('El fondo cambiará cada día');
});
$('focusButton').addEventListener('click', event => openFocusMenu(event.currentTarget));
$('focusChip').addEventListener('click', event => openFocusMenu(event.currentTarget));
$('dimRange').addEventListener('input', event => { state.dim = Number(event.target.value); applyAppearance(); });
$('dimRange').addEventListener('change', saveState);
$('galleryButton').addEventListener('click', () => $('galleryInput').click());
$('galleryInput').addEventListener('change', event => { selectGalleryImage(event.target.files[0]); event.target.value = ''; });
$('resetWallpaper').addEventListener('click', () => {
  setTheme('nova'); setWallpaper('nova'); showToast('Estilo y fondo restablecidos');
});

$('backupExport').addEventListener('click', exportBackup);
$('backupCopy').addEventListener('click', copyBackup);
$('backupImport').addEventListener('click', () => $('backupInput').click());
$('backupInput').addEventListener('change', event => { if (event.target.files[0]) importBackup(event.target.files[0]); event.target.value = ''; });
$('resetAll').addEventListener('click', async event => {
  const button = event.currentTarget;
  if (!button.dataset.armed && state.pinHash && !(await requirePin('Confirma para restablecer el launcher.'))) return;
  armConfirm(button, 'Toca otra vez para confirmar', resetAll);
});

$$('.close-sheet').forEach(button => button.addEventListener('click', () => closeLayer(button.closest('.sheet, .folder-overlay').id)));
$$('.sheet, .folder-overlay').forEach(overlay => overlay.addEventListener('click', event => {
  if (event.target === overlay) closeLayer(overlay.id);
}));
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeTopLayer(); });
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('#contextMenu')) closeMenu();
}, true);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  scheduleClock();
  if (Date.now() - lastLoad > 15000) loadApps({ silent: true });
});

/* Pulsación larga en el fondo del escritorio: accesos rápidos. */
(() => {
  const home = $('homeScreen');
  let timer = null, sx = 0, sy = 0;
  const clear = () => { clearTimeout(timer); timer = null; };
  home.addEventListener('pointerdown', event => {
    if (editing || event.button > 0 || event.target.closest('.app-item, .folder-tile, button, textarea, input')) return;
    sx = event.clientX; sy = event.clientY; clear();
    timer = setTimeout(() => {
      timer = null; haptic();
      showMenu([
        { label: 'Apariencia', action: () => { openLayer('settingsScreen'); openLayer('appearanceScreen'); } },
        { label: 'Ajustes', action: () => { updateSettingsSummaries(); refreshLauncherStatus(); openLayer('settingsScreen'); } },
        { label: 'Editar escritorio', action: () => { editing = true; renderHome(); showToast('Arrastra para reordenar · toca − para quitar'); } },
        { label: `Perfil: ${state.profile} → siguiente`, action: () => setProfile(PROFILE_NAMES[(PROFILE_NAMES.indexOf(state.profile) + 1) % PROFILE_NAMES.length]) }
      ], pointAnchor(sx, sy));
    }, 550);
  });
  home.addEventListener('pointermove', event => { if (timer && Math.hypot(event.clientX - sx, event.clientY - sy) > 10) clear(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(type => home.addEventListener(type, clear));
})();

/* Eventos del sistema: Home pulsado y apps instaladas o eliminadas. */
window.addEventListener('pkhome', () => {
  resetLayers();
  if (editing) { editing = false; renderHome(); }
  $('homeScreen').scrollTo?.({ top: 0, behavior: 'smooth' });
});
let changeTimer = null;
try {
  Promise.resolve(PKApps.addListener?.('appsChanged', () => {
    clearTimeout(changeTimer);
    changeTimer = setTimeout(() => loadApps({ silent: true }), 800);
  })).catch(() => {});
} catch { /* sin eventos nativos */ }

/* El botón Atrás de Android cierra capas y nunca saca al usuario del launcher. */
try {
  history.replaceState({ pk: 0 }, '');
  history.pushState({ pk: 1 }, '');
  window.addEventListener('popstate', () => {
    if (!closeTopLayer() && editing) { editing = false; renderHome(); }
    history.pushState({ pk: 1 }, '');
  });
} catch (error) { console.warn('Historial no disponible', error); }

/* ── Inicio ── */
buildSwatches();
buildStyleGrids();
if (state.focusUntil && !focusActive()) state.focusUntil = 0;
dailyWallpaper();
scheduleFocus();
applyAppearance();
updateFocusChip();
scheduleClock();
renderAll();
loadApps();
