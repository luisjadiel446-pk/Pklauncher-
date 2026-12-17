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
const WALLPAPERS = ['nova', 'midnight', 'aurora', 'sunset', 'forest', 'amoled'];
const SHAPES = { rounded: '24%', circle: '50%', original: '0' };
const ACCENTS = [
  ['Azul', '#087CFF'], ['Cian', '#00B8D9'], ['Verde', '#2ECC71'],
  ['Ámbar', '#FFB020'], ['Rosa', '#FF4D8D'], ['Violeta', '#8B5CF6']
];
const HEX = /^#[0-9a-f]{6}$/i;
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
    return {
      apps: names.map((name, i) => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="24" fill="${colors[i % colors.length]}"/><text x="48" y="62" font-size="44" font-family="Arial" text-anchor="middle" fill="#fff">${name[0]}</text></svg>`;
        return { name, packageName: `demo.app${i}`, icon: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` };
      })
    };
  },
  async launchApp({ packageName }) { console.info('[demo] abrir', packageName); }
};
const PKApps = Capacitor.isNativePlatform() ? registerPlugin('PKApps') : demoPlugin;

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
const hiddenSet = () => new Set(state.hidden);
const visibleApps = () => { const hidden = hiddenSet(); return apps.filter(app => !hidden.has(app.packageName)); };
const resolveApps = (packages, hidden = hiddenSet()) =>
  packages.map(findApp).filter(app => app && !hidden.has(app.packageName));

function setApps(list) {
  const seen = new Map();
  (Array.isArray(list) ? list : []).forEach(item => {
    if (!item || typeof item.packageName !== 'string' || !item.packageName || seen.has(item.packageName)) return;
    const name = String(item.name || item.packageName);
    seen.set(item.packageName, {
      packageName: item.packageName,
      name,
      icon: typeof item.icon === 'string' && item.icon.startsWith('data:image/') ? item.icon : '',
      key: norm(name)
    });
  });
  apps = [...seen.values()].sort((a, b) => a.key.localeCompare(b.key, 'es'));
  appMap = new Map(apps.map(app => [app.packageName, app]));
}

async function loadApps({ silent = false } = {}) {
  if (loadingApps) return;
  loadingApps = true;
  $('refreshApps').classList.add('spinning');
  if (!silent) { appsLoaded = false; appsError = false; if (isOpen('drawerScreen')) renderDrawer(); }
  try {
    const before = apps.map(a => a.packageName).join('|');
    const result = await PKApps.getApps();
    setApps(result?.apps);
    appsLoaded = true;
    appsError = false;
    lastLoad = Date.now();
    seedDock();
    if (!silent || before !== apps.map(a => a.packageName).join('|')) renderAll();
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
function haptic() { try { navigator.vibrate?.(12); } catch { /* sin vibración */ } }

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
}

/* ── Pulsación corta y larga ── */
function bindPress(element, { onTap, onLong }) {
  let timer = null, startX = 0, startY = 0, fired = false;
  const clear = () => { clearTimeout(timer); timer = null; };
  element.addEventListener('pointerdown', event => {
    if (event.button > 0) return;
    fired = false; startX = event.clientX; startY = event.clientY; clear();
    timer = setTimeout(() => { timer = null; fired = true; haptic(); onLong(); }, 480);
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
    if (!fired) { fired = true; clear(); haptic(); onLong(); }
  });
}

/* ── Menú contextual ── */
function closeMenu() { $('contextMenu').classList.add('hidden'); }
function showMenu(items, anchor) {
  const menu = $('contextMenu');
  menu.replaceChildren();
  items.forEach(({ label, action, danger }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'menuitem');
    button.textContent = label;
    if (danger) button.classList.add('danger');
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
  menu.style.top = `${top}px`;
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
  items.push({ label: 'Ocultar aplicación', action: () => hideApplication(pkg), danger: true });
  showMenu(items, anchor);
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

function renderFavorites() {
  const host = $('favorites');
  host.replaceChildren();
  if (!appsLoaded && !apps.length) { host.append(appsError ? emptyState('No se pudieron cargar las aplicaciones.', { label: 'Reintentar', run: () => loadApps() }) : skeletons(4)); return; }
  const frag = document.createDocumentFragment();
  resolveApps(activeProfile().favorites).forEach(app => {
    frag.append(makeAppButton(app, editing ? {
      onTap: () => {},
      badge: { text: '−', label: `Quitar ${app.name} de favoritos`, action: () => toggleProfileList('favorites', app.packageName) }
    } : {}));
  });
  if (editing) {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'app-item add-tile';
    add.innerHTML = '<span class="app-icon">＋</span><span class="app-label">Añadir</span>';
    add.addEventListener('click', openFavoritesPicker);
    frag.append(add);
  }
  host.append(frag);
  if (!host.children.length) host.append(emptyState('Aún no hay favoritos. Pulsa Editar para añadir.'));
}
function renderDock() {
  const dock = $('dock');
  dock.replaceChildren();
  resolveApps(activeProfile().dock).slice(0, MAX_DOCK).forEach(app => dock.append(makeAppButton(app)));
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
  const { list, query } = drawerList();
  $('appCount').textContent = plural(list.length, 'aplicación', 'aplicaciones');
  if (!list.length) {
    host.append(emptyState(query ? 'No hay resultados.' : 'No hay aplicaciones en esta sección.'));
    rail.classList.add('hidden');
    return;
  }
  const frag = document.createDocumentFragment();
  const grouped = drawerFilter === 'all' && !query;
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
}

/* ── Apariencia ── */
function applyAppearance() {
  const root = document.documentElement.style;
  root.setProperty('--accent', state.accent);
  root.setProperty('--icon-size', `${state.iconSize}px`);
  root.setProperty('--icon-radius', SHAPES[state.iconShape]);
  root.setProperty('--cols', String(state.columns));
  root.setProperty('--dim', (state.dim / 100).toFixed(2));
  const body = document.body;
  body.classList.toggle('hide-labels', !state.labels);
  WALLPAPERS.forEach(name => body.classList.remove(`wallpaper-${name}`));
  body.classList.remove('wallpaper-custom');
  if (customWallpaper) {
    body.classList.add('wallpaper-custom');
    body.style.setProperty('--custom-wallpaper', `url("${customWallpaper}")`);
  } else {
    body.style.removeProperty('--custom-wallpaper');
    if (state.wallpaper !== 'nova') body.classList.add(`wallpaper-${state.wallpaper}`);
  }
  $('accentInput').value = state.accent;
  $('iconSize').value = String(state.iconSize);
  $('iconShape').value = state.iconShape;
  $('columns').value = String(state.columns);
  $('labelsToggle').checked = state.labels;
  $('clock24Toggle').checked = state.clock24;
  $('wallpaper').value = state.wallpaper;
  $('dimRange').value = String(state.dim);
  $$('.swatch').forEach(s => s.classList.toggle('selected', s.dataset.color.toLowerCase() === state.accent.toLowerCase()));
  updateClock();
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
  const json = JSON.stringify(backupObject());
  try { await navigator.clipboard.writeText(json); }
  catch {
    const area = document.createElement('textarea');
    area.value = json; area.style.cssText = 'position:fixed;opacity:0';
    document.body.append(area); area.select();
    const ok = document.execCommand?.('copy'); area.remove();
    if (!ok) return showToast('No se pudo copiar la copia');
  }
  showToast('Copia copiada al portapapeles');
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
$('homeScreen').addEventListener('touchstart', event => {
  const t = event.changedTouches[0];
  swipe = { x: t.clientX, y: t.clientY, bottom: atBottom($('homeScreen')) };
}, { passive: true });
$('homeScreen').addEventListener('touchend', event => {
  if (!swipe) return;
  const t = event.changedTouches[0];
  const dy = swipe.y - t.clientY, dx = Math.abs(swipe.x - t.clientX);
  if (dy > 60 && dy > dx * 1.3 && swipe.bottom && !layers.length) openDrawer();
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
  const first = drawerList().list[0];
  if (first) launchApp(first);
});
$$('.filter-tab').forEach(tab => tab.addEventListener('click', () => {
  drawerFilter = tab.dataset.filter; updateFilterTabs(); renderDrawer(); $('appList').scrollTop = 0;
}));

$('settingsButton').addEventListener('click', () => { updateSettingsSummaries(); openLayer('settingsScreen'); });
$('appearanceButton').addEventListener('click', () => openLayer('appearanceScreen'));
$('dockButton').addEventListener('click', openDockPicker);
$('hiddenButton').addEventListener('click', openHiddenPicker);
$('profilesButton').addEventListener('click', () => { renderProfiles(); openLayer('profilesScreen'); });
$('profileChip').addEventListener('click', () => setProfile(PROFILE_NAMES[(PROFILE_NAMES.indexOf(state.profile) + 1) % PROFILE_NAMES.length]));
$('editFavorites').addEventListener('click', () => { editing = !editing; renderHome(); });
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
$('labelsToggle').addEventListener('change', event => change('labels', event.target.checked));
$('clock24Toggle').addEventListener('change', event => change('clock24', event.target.checked));
$('wallpaper').addEventListener('change', event => {
  customWallpaper = ''; persistWallpaper(); change('wallpaper', event.target.value);
});
$('dimRange').addEventListener('input', event => { state.dim = Number(event.target.value); applyAppearance(); });
$('dimRange').addEventListener('change', saveState);
$('galleryButton').addEventListener('click', () => $('galleryInput').click());
$('galleryInput').addEventListener('change', event => { selectGalleryImage(event.target.files[0]); event.target.value = ''; });
$('resetWallpaper').addEventListener('click', () => {
  customWallpaper = ''; persistWallpaper(); change('wallpaper', 'nova'); showToast('Fondo restablecido');
});

$('backupExport').addEventListener('click', exportBackup);
$('backupCopy').addEventListener('click', copyBackup);
$('backupImport').addEventListener('click', () => $('backupInput').click());
$('backupInput').addEventListener('change', event => { if (event.target.files[0]) importBackup(event.target.files[0]); event.target.value = ''; });
$('resetAll').addEventListener('click', event => armConfirm(event.currentTarget, 'Toca otra vez para confirmar', resetAll));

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
applyAppearance();
scheduleClock();
renderAll();
loadApps();