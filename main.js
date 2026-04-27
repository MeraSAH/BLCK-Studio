/* ═══════════════════════════════════════════════
   BLCK Studio — main.js
   ═══════════════════════════════════════════════ */

// ─── CONFIG ──────────────────────────────────────────────────────────────────
const VENDOR_WA  = '593981676646';
const ADMIN_PASS = 'blck2025admin';
const LS_MIKEL   = 'blck_mikel_config';
// ↓ Pega tu URL de Google Apps Script aquí
const SCRIPT_URL  = 'https://script.google.com/macros/s/AKfycbx_XJWgexcKGJ01y0ALyzmEAJoyZW3SWIeRPzSUzqBy_4__8jNIaTW9Xwdw6YDuK6-96Q/exec';

// Costos: diseño + impresión por separado
const COSTS = {
  digital:   { design: 3.00,  print: 0    },
  fisico:    { design: 3.00,  print: 4.00 },
  folleto:   { design: 1.50,  print: 0    },
  recuerdos: { design: 1.00,  print: 0    },
  kit:       { design: 5.00,  print: 0    },
};

const SVC_LABELS = {
  digital:   '📄 Diseño Digital',
  fisico:    '📦 Paquete Físico Premium',
  folleto:   '📃 Folleto Adicional',
  recuerdos: '🏷️ Recuerdos (Diseño)',
  kit:       '🎯 Kit Casa Abierta',
};

const FREE_NAMES = [
  'jostin sebastian portilla ortega', 'jostin portilla',
  'maiquel jayr casa lasinquiza',     'maiquel casa',
  'jhonny jandry heras arcentales',   'jhonny heras',
];

const MIKEL_NAMES = [
  'mikel eduardo granja palma', 'mikel granja',
];

// ─── STATE ────────────────────────────────────────────────────────────────────
let selectedService = 'digital';
let mikelMode       = false;
let adminUnlocked   = false;
let truenoSlide     = 1;
let truenoInterval  = null;

// ─── UTILS ────────────────────────────────────────────────────────────────────
function norm(str) {
  return str.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// Guarda pedido en Google Sheets (y en localStorage como respaldo)
async function saveOrder(order) {
  // Respaldo local inmediato
  try {
    const local = JSON.parse(localStorage.getItem('blck_orders_cache') || '[]');
    local.unshift(order);
    localStorage.setItem('blck_orders_cache', JSON.stringify(local));
  } catch {}

  // Enviar a Google Sheets
  if (SCRIPT_URL && SCRIPT_URL !== 'PEGA_TU_URL_AQUI') {
    try {
      await fetch(SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(order),
      });
    } catch (err) {
      console.warn('No se pudo guardar en Sheets:', err);
    }
  }
}

// Carga pedidos desde Google Sheets
async function fetchOrders() {
  if (!SCRIPT_URL || SCRIPT_URL === 'PEGA_TU_URL_AQUI') {
    // Sin script configurado — usar caché local
    try { return JSON.parse(localStorage.getItem('blck_orders_cache') || '[]'); }
    catch { return []; }
  }
  try {
    const res  = await fetch(SCRIPT_URL + '?t=' + Date.now());
    const data = await res.json();
    if (data.ok && data.orders) {
      // Mapear campos del Sheet a estructura interna
      return data.orders.map(o => ({
        date:        o.fecha        || '',
        nombre:      o.nombre       || '',
        institucion: o['institución'] || o.institucion || '',
        tematica:    o['temática']  || o.tematica || '',
        servicio:    o.servicio     || '',
        total:       parseFloat(o['total_($)'] || o.total || 0),
        whatsapp:    o.whatsapp     || '',
        nota:        o.nota         || '',
        status:      o.estado       || 'pendiente',
      })).reverse(); // más recientes primero
    }
  } catch (err) {
    console.warn('Error leyendo Sheets:', err);
  }
  // Fallback a caché local
  try { return JSON.parse(localStorage.getItem('blck_orders_cache') || '[]'); }
  catch { return []; }
}

function getMikelConfig() {
  try { return JSON.parse(localStorage.getItem(LS_MIKEL)) || {}; }
  catch { return {}; }
}

// ─── TRUENO BACKGROUND ───────────────────────────────────────────────────────
function activateTruenoBg() {
  const bg = document.getElementById('truenoBg');
  bg.classList.add('visible');
  // Iniciar crossfade cada 5s
  if (!truenoInterval) {
    truenoInterval = setInterval(() => {
      truenoSlide = truenoSlide === 1 ? 2 : 1;
      bg.classList.toggle('img2', truenoSlide === 2);
    }, 5000);
  }
}

function deactivateTruenoBg() {
  const bg = document.getElementById('truenoBg');
  bg.classList.remove('visible', 'img2');
  clearInterval(truenoInterval);
  truenoInterval = null;
  truenoSlide = 1;
}

// ─── TRUENO MODE ─────────────────────────────────────────────────────────────
function applyTruenoMode(on) {
  if (on === mikelMode) return; // sin cambio
  mikelMode = on;
  document.body.classList.toggle('trueno-mode', on);
  document.getElementById('mikelPanel').classList.toggle('visible', on);
  on ? activateTruenoBg() : deactivateTruenoBg();
  if (on) loadMikelConfig();
}

// ─── SERVICE SELECTION ───────────────────────────────────────────────────────
function selectService(id) {
  const el = document.getElementById('svc-' + id);
  if (!el || el.classList.contains('disabled')) return;
  selectedService = id;
  document.querySelectorAll('.service-card').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
  calcPrice();
}

// ─── PRICE CALCULATION ───────────────────────────────────────────────────────
function calcPrice() {
  const nombre      = norm(document.getElementById('nombre').value);
  const institucion = norm(document.getElementById('institucion').value);
  const curso       = norm(document.getElementById('curso')?.value || '');

  // Condición 1 — Cornejo / curso
  const esCornejo = institucion.includes('cornejo');
  document.getElementById('cursoWrap').classList.toggle('hidden', !esCornejo);

  const esSuSeccion = esCornejo &&
    (curso.includes('1ero bgu b') || curso.includes('1ro bgu b') || curso.includes('primero bgu b'));
  const fisicoCard = document.getElementById('svc-fisico');
  const lockBadge  = document.getElementById('fisicoLockBadge');

  if (esSuSeccion) {
    fisicoCard.classList.remove('disabled');
    lockBadge.textContent   = '✅ Disponible para tu sección';
    lockBadge.style.cssText = 'background:rgba(34,197,94,.15);color:#4ade80;border:1px solid rgba(34,197,94,.3)';
  } else {
    fisicoCard.classList.add('disabled');
    if (selectedService === 'fisico') selectedService = 'digital';
    lockBadge.textContent   = 'Solo para tu sección';
    lockBadge.style.cssText = 'background:rgba(239,68,68,.15);color:#f87171;border:1px solid rgba(239,68,68,.3)';
    document.querySelectorAll('.service-card').forEach(c => c.classList.remove('selected'));
    document.getElementById('svc-' + selectedService).classList.add('selected');
  }

  const { design, print } = COSTS[selectedService];
  let precio = design + print;
  let modo   = 'normal';
  let nota   = '';
  let desc   = {
    digital:   'Archivo PDF en alta resolución',
    fisico:    'Diseño + Impresión Cartulina + Bond',
    folleto:   'Volante informativo de una sola cara',
    recuerdos: 'Etiquetas o tarjetas personalizadas',
    kit:       'Tríptico + Folleto + Etiquetas',
  }[selectedService];
  let hintMsg = '', hintColor = '';

  const primerNombre = document.getElementById('nombre').value.trim().split(' ')[0];

  // Condición 3 — Exoneración socios
  if (FREE_NAMES.includes(nombre)) {
    precio    = 0;
    modo      = 'free';
    nota      = '🤝 Precio de socio de grupo';
    desc      = `Exoneración completa — precio original $${(design + print).toFixed(2)}`;
    hintMsg   = `🤝 Hola ${primerNombre}, es un placer que seas parte de mi grupo`;
    hintColor = '#4ade80';
    applyTruenoMode(false);
  }
  // Condición 2 — Mikel: 100% descuento en diseño, impresión se respeta
  else if (MIKEL_NAMES.includes(nombre)) {
    precio  = print;
    modo    = 'dudu';
    nota    = print > 0
      ? `⚡ Diseño gratis · Solo impresión $${print.toFixed(2)}`
      : '⚡ 100% descuento en diseño';
    desc    = `Diseño: GRATIS · Impresión: $${print.toFixed(2)}`;
    hintMsg   = '⚡ Hola Dudu 🎤';
    hintColor = '#c084fc';
    applyTruenoMode(true);
  }
  else {
    applyTruenoMode(false);
  }

  // Estilos del total box
  const box = document.getElementById('totalBox');
  if (modo === 'free') {
    box.style.cssText = 'background:rgba(34,197,94,.08);border:1px solid rgba(34,197,94,.3);border-radius:16px;transition:all .5s';
  } else if (modo === 'dudu') {
    box.style.cssText = `
      background:linear-gradient(135deg,rgba(88,28,135,.2),rgba(168,85,247,.1));
      border:1px solid rgba(168,85,247,.55);
      border-radius:16px;
      box-shadow:0 0 28px rgba(168,85,247,.22),0 0 60px rgba(88,28,135,.12);
      transition:all .5s;
    `;
  } else {
    box.style.cssText = 'background:rgba(0,123,255,.08);border:1px solid rgba(0,123,255,.25);border-radius:16px;transition:all .5s';
  }

  const priceColor = modo === 'free' ? '#4ade80' : modo === 'dudu' ? '#c084fc' : '#60a5fa';
  document.getElementById('totalPrice').style.color = priceColor;
  document.getElementById('totalPrice').textContent = `$${precio.toFixed(2)}`;
  document.getElementById('totalNote').textContent  = nota;
  document.getElementById('totalDesc').textContent  = desc;

  const hint = document.getElementById('nombreHint');
  if (hintMsg) {
    hint.textContent = hintMsg;
    hint.style.color = hintColor;
    hint.classList.remove('hidden');
  } else {
    hint.classList.add('hidden');
  }
}

// ─── MIKEL CUSTOMIZATION ─────────────────────────────────────────────────────
function toggleMikelCustom() {
  const ed  = document.getElementById('mikelEditor');
  const btn = document.getElementById('mikelCustomBtn');
  const showing = !ed.classList.contains('hidden');
  ed.classList.toggle('hidden', showing);
  btn.textContent = showing ? '✏️ Editar' : '✕ Cerrar';
  if (!showing) prefillEditor();
}

function prefillEditor() {
  const cfg = getMikelConfig();
  document.getElementById('cHeroTitle').value = cfg.heroTitle || '';
  document.getElementById('cHeroSub').value   = cfg.heroSub   || '';
  document.getElementById('cAccent').value     = cfg.accent    || '#00d4ff';
  document.getElementById('cAccentHex').value  = cfg.accent    || '#00d4ff';
  document.getElementById('cBgTheme').value    = cfg.bgTheme   || 'trueno';
}

function saveMikelConfig() {
  const cfg = {
    heroTitle: document.getElementById('cHeroTitle').value.trim(),
    heroSub:   document.getElementById('cHeroSub').value.trim(),
    accent:    document.getElementById('cAccent').value,
    bgTheme:   document.getElementById('cBgTheme').value,
    savedAt:   new Date().toISOString(),
  };
  localStorage.setItem(LS_MIKEL, JSON.stringify(cfg));
  applyMikelConfig(cfg);
  const btn = document.querySelector('[onclick="saveMikelConfig()"]');
  btn.textContent = '✅ Guardado';
  setTimeout(() => btn.textContent = '💾 Guardar', 1600);
}

function loadMikelConfig() {
  const cfg = getMikelConfig();
  if (Object.keys(cfg).length > 0) applyMikelConfig(cfg);
}

function applyMikelConfig(cfg) {
  if (cfg.heroTitle) document.getElementById('heroTitleAccent').textContent = cfg.heroTitle;
  if (cfg.heroSub)   document.getElementById('heroTitleSub').textContent   = cfg.heroSub;
  if (cfg.accent) {
    document.documentElement.style.setProperty('--accent', cfg.accent);
    document.documentElement.style.setProperty('--accent-glow', cfg.accent + '55');
  }
  if (cfg.bgTheme === 'purple') {
    document.documentElement.style.setProperty('--bg', '#06020f');
    document.documentElement.style.setProperty('--grid-color', 'rgba(168,85,247,0.05)');
  } else if (cfg.bgTheme === 'default') {
    document.documentElement.style.setProperty('--bg', '#000');
  }
}

function syncColorFromText() {
  const val = document.getElementById('cAccentHex').value;
  if (/^#[0-9a-fA-F]{6}$/.test(val)) {
    document.getElementById('cAccent').value = val;
  }
}

// Sync code (cross-device)
function showSyncCode() {
  const cfg  = getMikelConfig();
  const code = btoa(JSON.stringify(cfg));
  document.getElementById('syncCodeBox').textContent = code;
  document.getElementById('syncCodeWrap').classList.toggle('hidden');
}

function copySyncCode() {
  const code = document.getElementById('syncCodeBox').textContent;
  navigator.clipboard.writeText(code).then(() => {
    document.getElementById('syncCodeBox').textContent = '✅ ¡Copiado!';
    setTimeout(showSyncCode, 1200);
  });
}

function loadSyncCode() {
  try {
    const code = document.getElementById('syncInput').value.trim();
    const cfg  = JSON.parse(atob(code));
    localStorage.setItem(LS_MIKEL, JSON.stringify(cfg));
    applyMikelConfig(cfg);
    prefillEditor();
    document.getElementById('syncInput').value = '';
    document.getElementById('syncInput').placeholder = '✅ Configuración cargada';
  } catch {
    document.getElementById('syncInput').placeholder = '❌ Código inválido';
  }
}

// ─── ADMIN PANEL ─────────────────────────────────────────────────────────────
function toggleAdmin() {
  const panel  = document.getElementById('adminPanel');
  const isOpen = panel.classList.contains('open');
  panel.classList.toggle('open', !isOpen);
  if (!isOpen && adminUnlocked) renderAdmin();
}

function checkAdmin() {
  const pass = document.getElementById('adminPass').value;
  if (pass === ADMIN_PASS) {
    adminUnlocked = true;
    document.getElementById('adminLogin').classList.add('hidden');
    document.getElementById('adminDash').classList.remove('hidden');
    renderAdmin();
  } else {
    document.getElementById('adminErr').classList.remove('hidden');
    document.getElementById('adminPass').style.borderColor = '#ef4444';
  }
}

async function renderAdmin() {
  // Mostrar spinner mientras carga
  document.getElementById('adminStats').innerHTML = '<div class="col-span-4 text-center text-gray-600 text-sm py-4">Cargando pedidos...</div>';
  document.getElementById('ordersBody').innerHTML = '';
  document.getElementById('emptyOrders').classList.add('hidden');

  const orders = await fetchOrders();
  const totalRev = orders.reduce((s, o) => s + (o.total || 0), 0);
  const pending  = orders.filter(o => o.status === 'pendiente').length;
  const done     = orders.filter(o => o.status === 'entregado').length;

  document.getElementById('adminStats').innerHTML = `
    <div class="card rounded-2xl p-4 text-center"><p class="text-2xl font-black text-blue-400">${orders.length}</p><p class="text-gray-500 text-xs mt-1">Total pedidos</p></div>
    <div class="card rounded-2xl p-4 text-center"><p class="text-2xl font-black text-green-400">$${totalRev.toFixed(2)}</p><p class="text-gray-500 text-xs mt-1">Ingresos totales</p></div>
    <div class="card rounded-2xl p-4 text-center"><p class="text-2xl font-black text-yellow-400">${pending}</p><p class="text-gray-500 text-xs mt-1">Pendientes</p></div>
    <div class="card rounded-2xl p-4 text-center"><p class="text-2xl font-black text-gray-400">${done}</p><p class="text-gray-500 text-xs mt-1">Entregados</p></div>
  `;

  const tbody = document.getElementById('ordersBody');
  const empty = document.getElementById('emptyOrders');

  if (!orders.length) {
    tbody.innerHTML = '';
    empty.classList.remove('hidden');
  } else {
    empty.classList.add('hidden');
    tbody.innerHTML = orders.map((o, i) => `
      <tr>
        <td class="px-3">${new Date(o.date).toLocaleDateString('es-EC',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</td>
        <td class="px-3 font-medium">${o.nombre}</td>
        <td class="px-3 text-gray-400">${o.institucion}</td>
        <td class="px-3 text-gray-400">${o.servicio}</td>
        <td class="px-3 font-bold ${o.total===0?'text-green-400':'text-blue-400'}">$${o.total.toFixed(2)}</td>
        <td class="px-3"><a href="https://wa.me/${o.whatsapp}" target="_blank" class="text-green-400 hover:underline text-xs">${o.whatsapp}</a></td>
        <td class="px-3">
          <select onchange="updateOrderStatus(${i},this.value)"
            class="bg-transparent border border-white/10 rounded px-2 py-1 text-xs text-gray-300 cursor-pointer">
            <option value="pendiente"   ${o.status==='pendiente'  ?'selected':''}>⏳ Pendiente</option>
            <option value="en proceso"  ${o.status==='en proceso' ?'selected':''}>🔧 En proceso</option>
            <option value="entregado"   ${o.status==='entregado'  ?'selected':''}>✅ Entregado</option>
          </select>
        </td>
      </tr>
    `).join('');
  }

  // Personalizaciones Mikel
  const cfg = getMikelConfig();
  const cfgBlock = document.getElementById('customizationsBlock');
  cfgBlock.innerHTML = Object.keys(cfg).length > 0 ? `
    <div class="grid sm:grid-cols-2 gap-4 text-sm">
      <div><span class="text-gray-500">Último guardado:</span><br/>
        <span class="text-white">${cfg.savedAt ? new Date(cfg.savedAt).toLocaleString('es-EC') : 'N/A'}</span></div>
      <div><span class="text-gray-500">Color acento:</span><br/>
        <span class="font-mono" style="color:${cfg.accent}">${cfg.accent || 'N/A'}</span></div>
      <div><span class="text-gray-500">Título:</span><br/>
        <span class="text-white">${cfg.heroTitle || '(default)'}</span></div>
      <div><span class="text-gray-500">Subtítulo:</span><br/>
        <span class="text-white">${cfg.heroSub || '(default)'}</span></div>
      <div><span class="text-gray-500">Tema fondo:</span><br/>
        <span class="text-white">${cfg.bgTheme || '(default)'}</span></div>
    </div>
  ` : '<p class="text-gray-600 text-sm">Mikel aún no ha guardado personalizaciones.</p>';
}

function updateOrderStatus(index, status) {
  // En esta versión el estado se actualiza visualmente.
  // Para persistirlo, cambia el estado directo en Google Sheets.
  console.log('Estado cambiado a:', status, 'para índice:', index);
}

function clearOrders() {
  if (confirm('Esto limpia el caché local. Los pedidos en Google Sheets NO se borran. ¿Continuar?')) {
    localStorage.removeItem('blck_orders_cache');
    renderAdmin();
  }
}

async function exportOrders() {
  const orders = await fetchOrders();
  if (!orders.length) return alert('No hay pedidos para exportar.');
  const headers = ['Fecha','Nombre','Institución','Temática','Servicio','Total','WhatsApp','Estado'];
  const rows    = orders.map(o => [
    new Date(o.date).toLocaleString('es-EC'),
    o.nombre, o.institucion, o.tematica,
    o.servicio, `$${o.total.toFixed(2)}`, o.whatsapp, o.status
  ]);
  const csv  = [headers, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], {type:'text/csv;charset=utf-8'});
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a'); a.href = url;
  a.download = `blck_pedidos_${new Date().toISOString().slice(0,10)}.csv`;
  a.click(); URL.revokeObjectURL(url);
}

// ─── FORM VALIDATION & SUBMIT ────────────────────────────────────────────────
function validateForm() {
  const fields = ['nombre','institucion','infoKey','whatsapp'];
  for (const id of fields) {
    const el = document.getElementById(id);
    if (!el.value.trim()) {
      el.style.borderColor = '#ef4444'; el.focus(); return false;
    }
    el.style.borderColor = '';
  }
  if (!document.getElementById('tematica').value) {
    document.getElementById('tematica').style.borderColor = '#ef4444';
    return false;
  }
  return true;
}

async function handleSubmit() {
  if (!validateForm()) return;

  const btn = document.getElementById('submitBtn');
  btn.disabled = true;
  document.getElementById('btnText').textContent = 'Enviando...';
  document.getElementById('btnSpinner').classList.remove('hidden');

  const nombre      = document.getElementById('nombre').value.trim();
  const institucion = document.getElementById('institucion').value.trim();
  const tematica    = document.getElementById('tematica').value;
  const infoKey     = document.getElementById('infoKey').value.trim();
  const whatsapp    = document.getElementById('whatsapp').value.trim();
  const totalStr    = document.getElementById('totalPrice').textContent;
  const total       = parseFloat(totalStr.replace('$',''));
  const nota        = document.getElementById('totalNote').textContent;

  // Guardar pedido en localStorage
  await saveOrder({
    date: new Date().toISOString(),
    nombre, institucion, tematica,
    servicio: SVC_LABELS[selectedService],
    total, whatsapp, infoKey, nota,
    status: 'pendiente',
  });

  // Mensaje WhatsApp
  const msg = encodeURIComponent(
    `🎨 *Nuevo Pedido — BLCK Studio*\n\n` +
    `👤 *Nombre:* ${nombre}\n` +
    `🏫 *Institución:* ${institucion}\n` +
    `📋 *Temática:* ${tematica}\n` +
    `🛒 *Servicio:* ${SVC_LABELS[selectedService]}\n` +
    `💰 *Total:* ${totalStr}${nota ? ' · ' + nota : ''}\n` +
    `📝 *Detalle:* ${infoKey}\n` +
    `📱 *WhatsApp cliente:* ${whatsapp}\n\n` +
    `_blck-studio.vercel.app_`
  );
  const waLink = `https://wa.me/${VENDOR_WA}?text=${msg}`;
  document.getElementById('whatsappLink').href = waLink;

  setTimeout(() => {
    document.getElementById('theForm').classList.add('hidden');
    document.getElementById('successState').classList.remove('hidden');
    window.open(waLink, '_blank');
  }, 1400);
}

function resetForm() {
  document.getElementById('theForm').classList.remove('hidden');
  document.getElementById('successState').classList.add('hidden');
  const btn = document.getElementById('submitBtn');
  btn.disabled = false;
  document.getElementById('btnText').textContent = 'Generar Pedido 🚀';
  document.getElementById('btnSpinner').classList.add('hidden');
}

// ─── INIT ────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {

  // File input feedback
  document.getElementById('fileInput').addEventListener('change', function() {
    if (this.files?.[0]) {
      document.getElementById('fileLabel').innerHTML = `
        <p class="text-2xl mb-2">✅</p>
        <p class="text-green-400 text-sm font-medium">${this.files[0].name}</p>
        <p class="text-gray-600 text-xs mt-1">${(this.files[0].size/1024).toFixed(0)} KB</p>`;
    }
  });

  // Color picker sync
  document.getElementById('cAccent')?.addEventListener('input', function() {
    document.getElementById('cAccentHex').value = this.value;
  });

  // Smooth scroll
  document.querySelectorAll('a[href="#pedido"]').forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      document.getElementById('pedido').scrollIntoView({behavior:'smooth'});
    });
  });

  // Admin shortcut: ⚙ en nav
  document.getElementById('adminToggleBtn').addEventListener('click', toggleAdmin);

  // Enter en contraseña admin
  document.getElementById('adminPass').addEventListener('keydown', e => {
    if (e.key === 'Enter') checkAdmin();
  });

  calcPrice();
});