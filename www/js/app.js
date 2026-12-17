import { registerPlugin } from '@capacitor/core';

const PKApps = registerPlugin('PKApps');
const $ = id => document.getElementById(id);
const STORE_KEY = 'pknova.settings.v4';
const PROFILE_NAMES = ['Personal', 'Trabajo', 'Juego'];
const emptyProfile = () => ({ favorites: [], dock: [], folders: [] });
const defaults = () => ({
  profile: 'Personal',
  profiles: { Personal: emptyProfile(), Trabajo: emptyProfile(), Juego: emptyProfile() },
  hidden: [], recent: [], accent: '#087CFF', iconSize: 52,
  wallpaper: 'nova', customWallpaper: ''
});

let state = loadState();
let apps = [];
let currentFolder = -1;
let pendingPackage = null;
let drawerFilter = 'all';
let gesture = null;
let pressTimer = null;
let longPressed = false;
let toastTimer = null;

function loadState() {
  try {
    const current = JSON.parse(localStorage.getItem(STORE_KEY) || 'null') || {};
    const v3 = JSON.parse(localStorage.getItem('pknova.settings.v3') || 'null') || {};
    const v2 = JSON.parse(localStorage.getItem('pknova.settings.v2') || 'null') || {};
    const s = defaults();
    s.profile = PROFILE_NAMES.includes(current.profile || v3.profile || v2.profile)
      ? (current.profile || v3.profile || v2.profile) : 'Personal';
    s.profiles = { ...s.profiles, ...(current.profiles || v3.profiles || {}) };
    if (!current.profiles && !v3.profiles) {
      s.profiles.Personal = {
        favorites: v3.favorites || v2.favorites || [],
        dock: v3.dock || v2.dock || [],
        folders: v3.folders || v2.folders || []
      };
    }
    PROFILE_NAMES.forEach(n => s.profiles[n] = { ...emptyProfile(), ...(s.profiles[n] || {}) });
    s.hidden = Array.isArray(current.hidden) ? current.hidden : [];
    s.recent = Array.isArray(current.recent) ? current.recent : [];
    s.accent = current.accent || v3.accent || v2.accent || s.accent;
    s.iconSize = Number(current.iconSize || v3.iconSize || v2.iconSize || s.iconSize);
    s.wallpaper = current.wallpaper || v3.wallpaper || 'nova';
    s.customWallpaper = current.customWallpaper || '';
    return s;
  } catch (error) {
    console.warn('No se pudo leer la configuración; se usarán valores iniciales.', error);
    return defaults();
  }
}
const activeProfile = () => state.profiles[state.profile];
const saveState = () => {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); return true; }
  catch (error) { console.error(error); showToast('No hay espacio para guardar los cambios'); return false; }
};
const findApp = packageName => apps.find(app => app.packageName === packageName);
const visibleApps = () => apps.filter(app => !state.hidden.includes(app.packageName));

function showToast(message) {
  const toast = $('toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 2200);
}
function updateClock() {
  const now = new Date();
  const time = now.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' });
  const date = now.toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long' });
  $('clock').textContent = time;
  $('date').textContent = date;
  $('homeDate').textContent = date;
  const hour = now.getHours();
  $('greeting').textContent = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
}
async function loadApps() {
  try {
    const result = await PKApps.getApps();
    apps = Array.isArray(result?.apps) ? result.apps : [];
    renderAll();
  } catch (error) {
    console.error('PKApps.getApps falló:', error);
    $('appList').innerHTML = '<p class="empty-state">No se pudieron cargar las aplicaciones. Comprueba el plugin PKApps.</p>';
    showToast('Error al cargar aplicaciones');
  }
}
async function launchApp(app) {
  if (!app?.packageName) return;
  try {
    await PKApps.launchApp({ packageName: app.packageName });
    state.recent = [app.packageName, ...state.recent.filter(p => p !== app.packageName)].slice(0, 15);
    saveState();
  } catch (error) {
    console.error('PKApps.launchApp falló:', error);
    showToast('No se pudo abrir la aplicación');
  }
}
function createAppButton(app, compact = false, onLongPress = null) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `app-item${compact ? ' compact' : ''}`;
  button.title = app.name || 'Aplicación';
  const icon = document.createElement('img');
  icon.className = 'app-icon';
  icon.alt = '';
  icon.loading = 'lazy';
  icon.src = app.icon || '';
  const label = document.createElement('span');
  label.textContent = app.name || 'Aplicación';
  button.append(icon, label);

  const start = () => {
    longPressed = false;
    clearTimeout(pressTimer);
    pressTimer = setTimeout(() => {
      longPressed = true;
      if (onLongPress) onLongPress();
      else openAppMenu(app, button);
    }, 550);
  };
  const cancel = () => clearTimeout(pressTimer);
  button.addEventListener('touchstart', start, { passive: true });
  ['touchend', 'touchmove', 'touchcancel'].forEach(type => button.addEventListener(type, cancel, { passive: true }));
  button.addEventListener('contextmenu', event => {
    event.preventDefault();
    longPressed = true;
    if (onLongPress) onLongPress();
    else openAppMenu(app, button);
  });
  button.addEventListener('click', () => {
    if (longPressed) { longPressed = false; return; }
    launchApp(app);
  });
  return button;
}
function renderGrid(host, list, emptyText) {
  host.replaceChildren();
  if (!list.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = emptyText;
    host.append(empty);
    return;
  }
  list.forEach(app => host.append(createAppButton(app)));
}
function renderHome() {
  const profile = activeProfile();
  renderGrid($('favorites'), profile.favorites.map(findApp).filter(Boolean), 'Añade favoritos desde el cajón.');
  $('dock').replaceChildren();
  profile.dock.map(findApp).filter(Boolean).slice(0, 5)
    .forEach(app => $('dock').append(createAppButton(app, true)));
}
function renderFolders() {
  const host = $('folders');
  host.replaceChildren();
  activeProfile().folders.forEach((folder, index) => {
    const button = document.createElement('button');
    button.className = 'folder-tile';
    const preview = document.createElement('span');
    preview.className = 'folder-preview';
    folder.apps.slice(0, 4).forEach(packageName => {
      const img = document.createElement('img');
      img.alt = '';
      img.src = findApp(packageName)?.icon || '';
      preview.append(img);
    });
    const name = document.createElement('span');
    name.textContent = folder.name;
    button.append(preview, name);
    button.onclick = () => openFolder(index);
    host.append(button);
  });
}
function renderDrawer() {
  const query = $('appSearch').value.trim().toLocaleLowerCase('es');
  let list = visibleApps();
  if (drawerFilter === 'favorites') {
    const favorites = activeProfile().favorites;
    list = list.filter(app => favorites.includes(app.packageName));
  } else if (drawerFilter === 'recent') {
    list = state.recent.map(findApp).filter(Boolean).filter(app => !state.hidden.includes(app.packageName));
  }
  if (query) list = list.filter(app => (app.name || '').toLocaleLowerCase('es').includes(query));
  $('appCount').textContent = `${list.length} aplicaciones`;
  renderGrid($('appList'), list, query ? 'No hay resultados.' : 'No hay aplicaciones en esta sección.');
}
function renderAll() {
  renderHome();
  renderFolders();
  renderDrawer();
  renderHiddenList();
}
function openDrawer() {
  $('drawerScreen').classList.remove('hidden');
  $('appSearch').value = '';
  drawerFilter = 'all';
  updateFilterTabs();
  renderDrawer();
}
function closeDrawer() { $('drawerScreen').classList.add('hidden'); }
function updateFilterTabs() {
  document.querySelectorAll('.filter-tab').forEach(tab =>
    tab.classList.toggle('active', tab.dataset.filter === drawerFilter));
}
function openAppMenu(app, anchor) {
  const menu = $('contextMenu');
  menu.replaceChildren();
  const profile = activeProfile();
  const actions = [
    [profile.favorites.includes(app.packageName) ? 'Quitar de favoritos' : 'Añadir a favoritos', () => toggleProfileList('favorites', app.packageName)],
    [profile.dock.includes(app.packageName) ? 'Quitar del dock' : 'Añadir al dock', () => toggleProfileList('dock', app.packageName)],
    ['Mover a carpeta', () => { pendingPackage = app.packageName; openFolderManager(); }],
    ['Ocultar aplicación', () => hideApplication(app.packageName)]
  ];
  actions.forEach(([label, action]) => {
    const item = document.createElement('button');
    item.textContent = label;
    item.onclick = () => { menu.classList.add('hidden'); action(); };
    menu.append(item);
  });
  const rect = anchor.getBoundingClientRect();
  menu.style.left = `${Math.max(10, Math.min(rect.left, innerWidth - 225))}px`;
  menu.style.top = `${Math.max(10, Math.min(rect.bottom, innerHeight - 210))}px`;
  menu.classList.remove('hidden');
}
function toggleProfileList(key, packageName) {
  const list = activeProfile()[key];
  const index = list.indexOf(packageName);
  if (index >= 0) list.splice(index, 1);
  else if (key !== 'dock' || list.length < 5) list.push(packageName);
  else return showToast('El dock admite hasta cinco aplicaciones');
  saveState();
  renderAll();
}
function openFolderManager(index = -1) {
  const folders = activeProfile().folders;
  currentFolder = index >= 0 ? index : (pendingPackage && folders.length ? 0 : -1);
  $('folderName').value = currentFolder >= 0 ? (folders[currentFolder]?.name || '') : '';
  renderFolderContents();
  $('folderScreen').classList.remove('hidden');
}
function renderFolderContents() {
  const host = $('folderApps');
  const selector = $('folderSelect');
  host.replaceChildren();
  selector.replaceChildren();
  activeProfile().folders.forEach((folder, index) => {
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = folder.name;
    selector.append(option);
  });
  selector.classList.toggle('hidden', !activeProfile().folders.length);
  if (currentFolder >= 0) selector.value = String(currentFolder);
  const folder = activeProfile().folders[currentFolder];
  if (!folder) {
    host.innerHTML = '<p class="empty-state">Crea una carpeta o selecciona una aplicación para moverla.</p>';
    return;
  }
  folder.apps.map(findApp).filter(Boolean).forEach(app => {
    host.append(createAppButton(app, false, () => {
      folder.apps = folder.apps.filter(p => p !== app.packageName);
      saveState(); renderFolderContents(); renderFolders();
      showToast('Aplicación retirada de la carpeta');
    }));
  });
  if (!host.children.length) host.innerHTML = '<p class="empty-state">Esta carpeta está vacía.</p>';
}
function saveFolder() {
  const name = $('folderName').value.trim();
  if (!name) return showToast('Escribe un nombre para la carpeta');
  const folders = activeProfile().folders;
  if (currentFolder < 0) {
    folders.push({ name: name.slice(0, 24), apps: pendingPackage ? [pendingPackage] : [] });
    currentFolder = folders.length - 1;
    pendingPackage = null;
  } else folders[currentFolder].name = name.slice(0, 24);
  saveState(); renderAll(); renderFolderContents();
  showToast('Carpeta guardada');
}
function deleteFolder() {
  if (currentFolder < 0) return;
  activeProfile().folders.splice(currentFolder, 1);
  currentFolder = -1; saveState(); renderAll(); closeSheets();
  showToast('Carpeta eliminada');
}
function renderHiddenList() {
  const host = $('hiddenList');
  if (!host) return;
  const query = ($('hiddenSearch')?.value || '').trim().toLocaleLowerCase('es');
  host.replaceChildren();
  apps.filter(app => (app.name || '').toLocaleLowerCase('es').includes(query)).forEach(app => {
    const row = document.createElement('label');
    row.className = 'management-row';
    const name = document.createElement('span');
    name.textContent = app.name;
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = state.hidden.includes(app.packageName);
    checkbox.onchange = () => {
      if (checkbox.checked && !state.hidden.includes(app.packageName)) state.hidden.push(app.packageName);
      else state.hidden = state.hidden.filter(p => p !== app.packageName);
      saveState(); renderAll();
    };
    row.append(name, checkbox);
    host.append(row);
  });
}
function hideApplication(packageName) {
  if (!state.hidden.includes(packageName)) state.hidden.push(packageName);
  saveState(); renderAll(); showToast('Aplicación ocultada del cajón');
}
function renderProfiles() {
  const host = $('profileList');
  host.replaceChildren();
  PROFILE_NAMES.forEach(name => {
    const button = document.createElement('button');
    button.className = `profile-option${state.profile === name ? ' selected' : ''}`;
    button.textContent = `${name}${state.profile === name ? '  ✓' : ''}`;
    button.onclick = () => {
      state.profile = name; saveState(); renderAll(); renderProfiles(); showToast(`Perfil ${name} activado`);
    };
    host.append(button);
  });
}
function applyAppearance() {
  document.documentElement.style.setProperty('--accent', state.accent);
  document.documentElement.style.setProperty('--icon-size', `${state.iconSize}px`);
  document.body.classList.remove('wallpaper-midnight', 'wallpaper-aurora', 'wallpaper-custom');
  if (state.customWallpaper) {
    document.body.classList.add('wallpaper-custom');
    document.body.style.setProperty('--custom-wallpaper', `url("${state.customWallpaper}")`);
  } else {
    document.body.style.removeProperty('--custom-wallpaper');
    if (state.wallpaper !== 'nova') document.body.classList.add(`wallpaper-${state.wallpaper}`);
  }
  $('accentInput').value = state.accent;
  $('iconSize').value = String(state.iconSize);
  $('wallpaper').value = state.wallpaper;
}
function closeSheets() {
  document.querySelectorAll('.sheet, .folder-overlay').forEach(el => el.classList.add('hidden'));
  $('contextMenu').classList.add('hidden');
  pendingPackage = null;
}
function exportBackup() {
  const blob = new Blob([JSON.stringify({ app: 'PKLauncher Nova', version: 4, settings: state }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = 'pklauncher-nova-backup.json'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function importBackup(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      const value = data.settings || data;
      const fresh = defaults();
      fresh.profile = PROFILE_NAMES.includes(value.profile) ? value.profile : 'Personal';
      fresh.profiles = { ...fresh.profiles, ...(value.profiles || {}) };
      PROFILE_NAMES.forEach(n => fresh.profiles[n] = { ...emptyProfile(), ...(fresh.profiles[n] || {}) });
      if (!value.profiles) fresh.profiles.Personal = {
        favorites: value.favorites || [], dock: value.dock || [], folders: value.folders || []
      };
      fresh.hidden = Array.isArray(value.hidden) ? value.hidden : [];
      fresh.recent = Array.isArray(value.recent) ? value.recent : [];
      fresh.accent = value.accent || fresh.accent;
      fresh.iconSize = Number(value.iconSize || fresh.iconSize);
      fresh.wallpaper = value.wallpaper || fresh.wallpaper;
      fresh.customWallpaper = value.customWallpaper || '';
      state = fresh; saveState(); applyAppearance(); renderAll(); showToast('Copia restaurada');
    } catch (error) { console.error(error); showToast('Archivo de copia no válido'); }
  };
  reader.readAsText(file);
}
function selectGalleryImage(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) return showToast('Selecciona una imagen válida');
  if (file.size > 2 * 1024 * 1024) return showToast('Elige una imagen de menos de 2 MB');
  const reader = new FileReader();
  reader.onload = () => {
    state.customWallpaper = String(reader.result);
    saveState(); applyAppearance(); showToast('Fondo actualizado');
  };
  reader.onerror = () => showToast('No se pudo leer la imagen');
  reader.readAsDataURL(file);
}

// Gestos del cajón: swipe up en el escritorio y swipe down dentro del cajón.
$('homeScreen').addEventListener('touchstart', event => {
  const t = event.changedTouches[0]; gesture = { x: t.clientX, y: t.clientY };
}, { passive: true });
$('homeScreen').addEventListener('touchend', event => {
  if (!gesture) return;
  const t = event.changedTouches[0], dy = gesture.y - t.clientY, dx = Math.abs(gesture.x - t.clientX);
  if (dy > 65 && dy > dx * 1.25) openDrawer();
  gesture = null;
}, { passive: true });
$('drawerScreen').addEventListener('touchstart', event => {
  const t = event.changedTouches[0]; gesture = { x: t.clientX, y: t.clientY };
}, { passive: true });
$('drawerScreen').addEventListener('touchend', event => {
  if (!gesture) return;
  const t = event.changedTouches[0], dy = t.clientY - gesture.y, dx = Math.abs(t.clientX - gesture.x);
  if (dy > 75 && dy > dx * 1.2 && $('appSearch') !== document.activeElement) closeDrawer();
  gesture = null;
}, { passive: true });

$('drawerHint').onclick = openDrawer;
$('closeDrawer').onclick = closeDrawer;
$('refreshApps').onclick = loadApps;
$('appSearch').oninput = renderDrawer;
document.querySelectorAll('.filter-tab').forEach(tab => tab.onclick = () => {
  drawerFilter = tab.dataset.filter; updateFilterTabs(); renderDrawer();
});
function updateFilterTabs() {
  document.querySelectorAll('.filter-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.filter === drawerFilter));
}
$('settingsButton').onclick = () => $('settingsScreen').classList.remove('hidden');
$('appearanceButton').onclick = () => { $('settingsScreen').classList.add('hidden'); $('appearanceScreen').classList.remove('hidden'); };
$('hiddenButton').onclick = () => { $('settingsScreen').classList.add('hidden'); $('hiddenScreen').classList.remove('hidden'); renderHiddenList(); };
$('profilesButton').onclick = () => { $('settingsScreen').classList.add('hidden'); $('profilesScreen').classList.remove('hidden'); renderProfiles(); };
$('editFavorites').onclick = () => { openDrawer(); showToast('Mantén pulsada una aplicación para organizarla'); };
$('createFolder').onclick = () => openFolderManager();
$('saveFolderName').onclick = saveFolder;
$('folderSelect').onchange = event => {
  currentFolder = Number(event.target.value);
  $('folderName').value = activeProfile().folders[currentFolder]?.name || '';
  renderFolderContents();
};
$('deleteFolder').onclick = deleteFolder;
$('addToFolder').onclick = () => {
  if (!pendingPackage) return showToast('Primero selecciona una aplicación desde el cajón');
  if (currentFolder < 0) return showToast('Crea una carpeta con Guardar primero');
  const folder = activeProfile().folders[currentFolder];
  if (!folder.apps.includes(pendingPackage)) folder.apps.push(pendingPackage);
  pendingPackage = null; saveState(); renderFolderContents(); renderFolders(); showToast('Aplicación añadida');
};
document.querySelectorAll('.close-sheet').forEach(button => button.onclick = closeSheets);
$('accentInput').oninput = event => { state.accent = event.target.value; saveState(); applyAppearance(); };
$('iconSize').onchange = event => { state.iconSize = Number(event.target.value); saveState(); applyAppearance(); };
$('wallpaper').onchange = event => { state.wallpaper = event.target.value; state.customWallpaper = ''; saveState(); applyAppearance(); };
$('galleryButton').onclick = () => $('galleryInput').click();
$('galleryInput').onchange = event => { selectGalleryImage(event.target.files[0]); event.target.value = ''; };
$('resetWallpaper').onclick = () => { state.customWallpaper = ''; state.wallpaper = 'nova'; saveState(); applyAppearance(); showToast('Fondo restablecido'); };
$('backupExport').onclick = exportBackup;
$('backupImport').onclick = () => $('backupInput').click();
$('backupInput').onchange = event => { if (event.target.files[0]) importBackup(event.target.files[0]); event.target.value = ''; };
$('hiddenSearch').oninput = renderHiddenList;
$('folderScreen').addEventListener('click', event => { if (event.target === $('folderScreen')) closeSheets(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape') { closeSheets(); closeDrawer(); } });
document.addEventListener('click', event => {
  if (!event.target.closest('#contextMenu') && !event.target.closest('.app-item')) $('contextMenu').classList.add('hidden');
});

updateClock();
setInterval(updateClock, 30000);
applyAppearance();
loadApps();