import { registerPlugin } from '@capacitor/core';

const PKApps = registerPlugin('PKApps');
const $ = (id) => document.getElementById(id);
const STORAGE_KEY = 'pknova.settings.v2';
let apps = [];
let state = loadState();
let toastTimer;

function defaultState() {
  return { favorites: [], dock: [], folders: [], accent: '#087CFF', iconSize: 52, profile: 'Personal' };
}
function loadState() {
  try { return { ...defaultState(), ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') }; }
  catch { return defaultState(); }
}
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
function notify(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2100);
}
function safeText(value) { return String(value ?? 'Aplicación'); }

function updateClock() {
  const now = new Date();
  $('hora').textContent = now.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' });
  $('fecha').textContent = now.toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long' });
}
async function loadApps() {
  $('appList').innerHTML = '<p class="empty-state">Cargando aplicaciones...</p>';
  try {
    const response = await PKApps.getApps();
    apps = Array.isArray(response.apps) ? response.apps : [];
    renderAll();
    notify(`${apps.length} aplicaciones cargadas`);
  } catch (error) {
    console.error('No se pudieron obtener las aplicaciones:', error);
    $('appList').innerHTML = '<p class="empty-state">No se pudieron cargar. Comprueba que PKApps esté registrado en Android.</p>';
  }
}
function appByPackage(packageName) {
  return apps.find(app => app.packageName === packageName);
}
function createAppButton(app, compact = false) {
  const button = document.createElement('button');
  button.className = 'app-item';
  button.type = 'button';
  button.title = safeText(app.name);
  const img = document.createElement('img');
  img.className = 'app-icon';
  img.alt = '';
  img.src = app.icon || '';
  const label = document.createElement('span');
  label.textContent = safeText(app.name);
  button.append(img, label);
  button.addEventListener('click', () => launchApp(app));
  let holdTimer;
  button.addEventListener('contextmenu', event => { event.preventDefault(); showAppMenu(app); });
  button.addEventListener('touchstart', () => { holdTimer = setTimeout(() => showAppMenu(app), 550); }, { passive: true });
  ['touchend', 'touchmove', 'touchcancel'].forEach(name => button.addEventListener(name, () => clearTimeout(holdTimer), { passive: true }));
  if (compact) button.classList.add('compact-app');
  return button;
}
async function launchApp(app) {
  try { await PKApps.launchApp({ packageName: app.packageName }); }
  catch (error) { console.error('Error al abrir aplicación:', error); notify('No se pudo abrir esta aplicación'); }
}
function renderGrid(container, list, emptyText) {
  container.replaceChildren();
  if (!list.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = emptyText;
    container.append(empty);
    return;
  }
  list.forEach(app => container.append(createAppButton(app)));
}
function renderAll() {
  const favoriteApps = state.favorites.map(appByPackage).filter(Boolean);
  const dockApps = state.dock.map(appByPackage).filter(Boolean);
  renderGrid($('favorites'), favoriteApps, 'Mantén pulsada una aplicación en la biblioteca para añadirla a favoritos.');
  $('dock').replaceChildren();
  dockApps.slice(0, 5).forEach(app => $('dock').append(createAppButton(app, true)));
  renderFolders();
  renderDrawer($('appSearch').value);
}
function renderDrawer(query = '') {
  const normalized = query.trim().toLocaleLowerCase('es');
  const filtered = apps.filter(app => safeText(app.name).toLocaleLowerCase('es').includes(normalized));
  $('appCount').textContent = `${filtered.length} de ${apps.length} aplicaciones`;
  renderGrid($('appList'), filtered, normalized ? 'No hay resultados para esa búsqueda.' : 'No se encontraron aplicaciones.');
}
function renderFolders() {
  const container = $('folders');
  container.replaceChildren();
  state.folders.forEach((folder, index) => {
    const button = document.createElement('button');
    button.className = 'folder-chip';
    const icon = document.createElement('span');
    icon.className = 'folder-symbol';
    icon.textContent = '▣';
    const name = document.createElement('span');
    name.textContent = `${folder.name} (${folder.apps.length})`;
    button.append(icon, name);
    button.addEventListener('click', () => openFolder(index));
    button.addEventListener('contextmenu', event => { event.preventDefault(); if (confirm(`¿Eliminar la carpeta "${folder.name}"?`)) { state.folders.splice(index, 1); saveState(); renderFolders(); } });
    container.append(button);
  });
}
function showAppMenu(app) {
  const menu = $('contextMenu');
  menu.replaceChildren();
  const actions = [
    ['Añadir / quitar favorito', () => toggleList('favorites', app.packageName)],
    ['Añadir / quitar del dock', () => toggleList('dock', app.packageName)],
    ['Añadir a una carpeta', () => addToFolder(app.packageName)]
  ];
  actions.forEach(([label, action]) => {
    const button = document.createElement('button');
    button.textContent = label;
    button.addEventListener('click', () => { menu.classList.add('hidden'); action(); });
    menu.append(button);
  });
  menu.classList.remove('hidden');
}
function toggleList(key, packageName) {
  const list = state[key];
  const index = list.indexOf(packageName);
  if (index >= 0) list.splice(index, 1);
  else if (key !== 'dock' || list.length < 5) list.push(packageName);
  else { notify('El dock admite hasta 5 aplicaciones'); return; }
  saveState(); renderAll();
  notify(index >= 0 ? 'Aplicación retirada' : 'Aplicación añadida');
}
function addToFolder(packageName) {
  if (!state.folders.length) { createFolder(packageName); return; }
  const names = state.folders.map((folder, i) => `${i + 1}. ${folder.name}`).join('\n');
  const answer = prompt(`Escribe el número de la carpeta:\n${names}`);
  const index = Number(answer) - 1;
  if (!Number.isInteger(index) || !state.folders[index]) return;
  if (!state.folders[index].apps.includes(packageName)) state.folders[index].apps.push(packageName);
  saveState(); renderFolders(); notify('Aplicación añadida a la carpeta');
}
function createFolder(packageName = null) {
  const name = prompt('Nombre de la nueva carpeta:');
  if (!name || !name.trim()) return;
  const folder = { name: name.trim().slice(0, 24), apps: packageName ? [packageName] : [] };
  state.folders.push(folder); saveState(); renderFolders(); notify('Carpeta creada');
}
function openFolder(index) {
  const folder = state.folders[index];
  const available = folder.apps.map(appByPackage).filter(Boolean);
  const names = available.map((app, i) => `${i + 1}. ${app.name}`).join('\n');
  const choice = prompt(`${folder.name}\n${names}\n\nEscribe el número para abrir o deja vacío para cerrar:`);
  if (!choice) return;
  const app = available[Number(choice) - 1];
  if (app) launchApp(app);
  else notify('Número no válido');
}
function openDrawer() {
  $('homeScreen').classList.add('hidden');
  $('drawerScreen').classList.remove('hidden');
  $('appSearch').focus();
}
function closeDrawer() {
  $('drawerScreen').classList.add('hidden');
  $('homeScreen').classList.remove('hidden');
  $('appSearch').value = '';
}
function openOverlay(id) { $(id).classList.remove('hidden'); }
function closeOverlays() { $('settingsScreen').classList.add('hidden'); $('quickPanel').classList.add('hidden'); $('contextMenu').classList.add('hidden'); }
function applySettings() {
  document.documentElement.style.setProperty('--blue', state.accent);
  document.documentElement.style.setProperty('--icon-size', `${state.iconSize}px`);
  $('accentPicker').value = state.accent;
  $('iconSize').value = String(state.iconSize);
  $('profileSelect').value = state.profile;
}
function exportBackup() {
  const data = { app: 'PKLauncher Nova', version: 2, exportedAt: new Date().toISOString(), settings: state };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = 'pklauncher-nova-backup.json'; link.click();
  URL.revokeObjectURL(url);
  notify('Copia de seguridad exportada');
}
function importBackup(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      const incoming = parsed.settings || parsed;
      if (!incoming || !Array.isArray(incoming.favorites) || !Array.isArray(incoming.dock)) throw new Error('Formato inválido');
      state = { ...defaultState(), ...incoming };
      saveState(); applySettings(); renderAll(); notify('Copia restaurada');
    } catch (error) { notify('El archivo de copia no es válido'); }
  };
  reader.readAsText(file);
}
function changeProfile(profile) {
  state.profile = profile; saveState(); $('profileSelect').value = profile; notify(`Perfil ${profile} seleccionado`);
}

$('openDrawer').addEventListener('click', openDrawer);
$('closeDrawer').addEventListener('click', closeDrawer);
$('reloadApps').addEventListener('click', loadApps);
$('appSearch').addEventListener('input', event => renderDrawer(event.target.value));
$('newFolder').addEventListener('click', () => createFolder());
$('manageFavorites').addEventListener('click', () => { openDrawer(); notify('Mantén pulsada una app para organizarla'); });
$('quickButton').addEventListener('click', () => openOverlay('quickPanel'));
document.querySelectorAll('.close-overlay').forEach(button => button.addEventListener('click', closeOverlays));
$('quickSearch').addEventListener('click', () => { closeOverlays(); openDrawer(); });
$('quickSettings').addEventListener('click', () => { $('quickPanel').classList.add('hidden'); openOverlay('settingsScreen'); });
$('quickProfile').addEventListener('click', () => { const profiles = ['Personal', 'Trabajo', 'Juego']; const next = profiles[(profiles.indexOf(state.profile) + 1) % profiles.length]; changeProfile(next); });
$('accentPicker').addEventListener('input', event => { state.accent = event.target.value; saveState(); applySettings(); });
$('iconSize').addEventListener('change', event => { state.iconSize = Number(event.target.value); saveState(); applySettings(); });
$('profileSelect').addEventListener('change', event => changeProfile(event.target.value));
$('exportBackup').addEventListener('click', exportBackup);
$('importBackup').addEventListener('click', () => $('backupFile').click());
$('backupFile').addEventListener('change', event => { if (event.target.files[0]) importBackup(event.target.files[0]); event.target.value = ''; });
$('contextMenu').addEventListener('click', event => { if (event.target === $('contextMenu')) $('contextMenu').classList.add('hidden'); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') { closeDrawer(); closeOverlays(); }
});
document.addEventListener('click', event => {
  if (!$('contextMenu').contains(event.target) && !event.target.closest('.app-item')) $('contextMenu').classList.add('hidden');
});

updateClock();
setInterval(updateClock, 1000);
applySettings();
loadApps();
