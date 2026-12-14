const AUTH_USER = "admin";
const AUTH_PASS = "Dgac123/";
const SESSION_AUTH_KEY = "rx_app_authenticated_v2026";
const THEME_STORAGE_KEY = "rx_app_theme_v2026";

let currentInspectionId = null;
let inspectionState = {};
let photoEvidence = [];
let filteredHistoryCache = [];

let currentPage = 1;
const itemsPerPage = 6;
let deferredInstallPrompt = null;

function getFilteredHistoryRecordsCache() {
  return filteredHistoryCache;
}

function applyTheme(mode) {
  const htmlEl = document.documentElement;
  const labelEl = document.getElementById("themeLabel");
  const iconEl = document.getElementById("themeIcon");

  if (mode === "day") {
    htmlEl.classList.remove("dark");
    htmlEl.classList.add("light-mode");
    if (labelEl) labelEl.innerText = "Modo Día";
    if (iconEl) iconEl.setAttribute("data-lucide", "sun");
  } else {
    htmlEl.classList.remove("light-mode");
    htmlEl.classList.add("dark");
    if (labelEl) labelEl.innerText = "Modo Nocturno";
    if (iconEl) iconEl.setAttribute("data-lucide", "moon");
  }

  localStorage.setItem(THEME_STORAGE_KEY, mode);
  if (typeof lucide !== "undefined") {
    lucide.createIcons();
  }
}

function toggleThemeMode() {
  const current = localStorage.getItem(THEME_STORAGE_KEY) || "night";
  applyTheme(current === "night" ? "day" : "night");
}

function checkAuthState() {
  const isAuth = sessionStorage.getItem(SESSION_AUTH_KEY) === "true";
  const loginScreen = document.getElementById("loginScreen");
  const appShell = document.getElementById("appShell");

  if (isAuth) {
    if (loginScreen) loginScreen.classList.add("hidden");
    if (appShell) appShell.classList.remove("hidden");
  } else {
    if (loginScreen) loginScreen.classList.remove("hidden");
    if (appShell) appShell.classList.add("hidden");
  }
}

function handleLoginSubmit(event) {
  event.preventDefault();
  const userInput = document.getElementById("loginUser").value.trim();
  const passInput = document.getElementById("loginPass").value;
  const errorBox = document.getElementById("loginError");

  if (userInput === AUTH_USER && passInput === AUTH_PASS) {
    sessionStorage.setItem(SESSION_AUTH_KEY, "true");
    if (errorBox) errorBox.classList.add("hidden");
    document.getElementById("loginUser").value = "";
    document.getElementById("loginPass").value = "";
    checkAuthState();
    showToast("Sesión iniciada correctamente.");
    lucide.createIcons();
  } else {
    if (errorBox) {
      errorBox.innerText = "Usuario o contraseña incorrectos.";
      errorBox.classList.remove("hidden");
    }
  }
}

function logoutSession() {
  sessionStorage.removeItem(SESSION_AUTH_KEY);
  checkAuthState();
  lucide.createIcons();
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js")
        .then((reg) => console.log("Service Worker registrado:", reg.scope))
        .catch((err) => console.warn("Error al registrar Service Worker:", err));
    });
  }
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const installBtn = document.getElementById("btnInstallApp");
  if (installBtn) installBtn.classList.remove("hidden");
});

async function installPWA() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  const installBtn = document.getElementById("btnInstallApp");
  if (installBtn) installBtn.classList.add("hidden");
}

window.onload = async function () {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || "night";
  applyTheme(savedTheme);
  checkAuthState();
  registerServiceWorker();

  try {
    await initDB();
    await updateHistoryBadge();
  } catch (err) {
    console.error(err);
  }

  setTodayDate();
  renderChecklistForm();
  lucide.createIcons();
};

function setTodayDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const localToday = `${year}-${month}-${day}`;
  document.getElementById("fechaInspeccion").value = localToday;
}

function renderChecklistForm() {
  const container = document.getElementById("checklistContainer");
  container.innerHTML = "";

  CHECKLIST_SECTIONS.forEach((sec) => {
    const card = document.createElement("div");
    card.className = "glass-card rounded-2xl p-5 sm:p-6 shadow-lg";

    const itemsHtml = sec.items
      .map((itemText, idx) => {
        const itemKey = `s${sec.id}_i${idx}`;
        return `
          <div class="row-theme flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-xl border gap-3 transition">
            <span class="text-xs sm:text-sm text-secondary-theme font-medium">${itemText}</span>
            <div class="flex items-center gap-1.5 self-end sm:self-auto">
              <button type="button" onclick="setItemStatus('${itemKey}', 'Realizado')" id="btn_${itemKey}_Realizado" class="status-btn text-xs px-3 py-1.5 rounded-lg border font-medium">
                Realizado
              </button>
              <button type="button" onclick="setItemStatus('${itemKey}', 'N/A')" id="btn_${itemKey}_NA" class="status-btn text-xs px-3 py-1.5 rounded-lg border font-medium">
                N/A
              </button>
              <button type="button" onclick="setItemStatus('${itemKey}', 'Falla')" id="btn_${itemKey}_Falla" class="status-btn text-xs px-3 py-1.5 rounded-lg border font-medium">
                Falla
              </button>
            </div>
          </div>
        `;
      })
      .join("");

    card.innerHTML = `
      <h3 class="text-sm font-semibold uppercase tracking-wider text-muted-theme mb-4 border-b border-theme pb-2 flex items-center justify-between">
        <span>${sec.title}</span>
        <span id="secBadge_${sec.id}" class="text-[10px] font-normal px-2 py-0.5 rounded bg-slate-800 text-slate-300">0/${sec.items.length}</span>
      </h3>
      <div class="space-y-2.5">${itemsHtml}</div>
    `;
    container.appendChild(card);
  });

  updateProgress();
}

function setItemStatus(itemKey, status) {
  inspectionState[itemKey] = status;

  ["Realizado", "NA", "Falla"].forEach((st) => {
    const btn = document.getElementById(`btn_${itemKey}_${st}`);
    if (btn) btn.classList.remove("active-realizado", "active-na", "active-falla");
  });

  const activeKey = status === "N/A" ? "NA" : status;
  const targetBtn = document.getElementById(`btn_${itemKey}_${activeKey}`);
  if (targetBtn) targetBtn.classList.add(`active-${activeKey.toLowerCase()}`);

  if (status === "Falla") {
    document.getElementById("tieneFalla").checked = true;
    toggleFallaSection();
  }

  updateProgress();
}

function updateProgress() {
  let totalItems = 0;
  CHECKLIST_SECTIONS.forEach((s) => (totalItems += s.items.length));
  const answeredItems = Object.keys(inspectionState).length;
  const percent = totalItems > 0 ? Math.round((answeredItems / totalItems) * 100) : 0;

  document.getElementById("progressPercent").innerText = `${percent}%`;
  document.getElementById("progressBar").style.width = `${percent}%`;

  CHECKLIST_SECTIONS.forEach((sec) => {
    let secAnswered = 0;
    sec.items.forEach((_, idx) => {
      if (inspectionState[`s${sec.id}_i${idx}`]) secAnswered++;
    });
    const secBadge = document.getElementById(`secBadge_${sec.id}`);
    if (secBadge) {
      secBadge.innerText = `${secAnswered}/${sec.items.length}`;
      if (secAnswered === sec.items.length) {
        secBadge.className = "text-[10px] font-normal px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-500 border border-emerald-500/30";
      }
    }
  });
}

function toggleFallaSection() {
  const isChecked = document.getElementById("tieneFalla").checked;
  const detailsDiv = document.getElementById("fallaDetails");
  if (isChecked) detailsDiv.classList.remove("hidden");
  else detailsDiv.classList.add("hidden");
}

function handleImageUpload(event) {
  const files = event.target.files;
  if (!files || files.length === 0) return;

  Array.from(files).forEach((file) => {
    const reader = new FileReader();
    reader.onload = function (e) {
      compressImage(e.target.result, 1000, 0.75, (compressedBase64) => {
        photoEvidence.push(compressedBase64);
        renderPhotoPreviews();
      });
    };
    reader.readAsDataURL(file);
  });
}

function compressImage(base64Str, maxWidth, quality, callback) {
  const img = new Image();
  img.src = base64Str;
  img.onload = () => {
    let w = img.width;
    let h = img.height;
    if (w > maxWidth) {
      h = Math.round((h * maxWidth) / w);
      w = maxWidth;
    }
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, w, h);
    callback(canvas.toDataURL("image/jpeg", quality));
  };
}

function renderPhotoPreviews() {
  const grid = document.getElementById("photoPreviewGrid");
  grid.innerHTML = "";

  photoEvidence.forEach((base64, idx) => {
    const item = document.createElement("div");
    item.className = "relative group aspect-square input-theme rounded-xl overflow-hidden border shadow-md";
    item.innerHTML = `
      <img src="${base64}" class="w-full h-full object-cover">
      <button type="button" onclick="removePhoto(${idx})" class="absolute top-1.5 right-1.5 p-1 rounded-full bg-red-600/80 hover:bg-red-600 text-white transition shadow">
        <i data-lucide="x" class="w-3.5 h-3.5"></i>
      </button>
    `;
    grid.appendChild(item);
  });
  lucide.createIcons();
}

function removePhoto(index) {
  photoEvidence.splice(index, 1);
  renderPhotoPreviews();
}

async function saveInspection() {
  const modelo = document.getElementById("unidadModelo").value.trim();
  const serie = document.getElementById("numeroSerie").value.trim();

  if (!modelo || !serie) {
    showToast("Por favor complete Modelo de la Unidad y N.º de Serie.", "error");
    return;
  }

  const record = {
    id: currentInspectionId || "INSP_" + Date.now(),
    unidadModelo: modelo,
    numeroSerie: serie,
    fecha: document.getElementById("fechaInspeccion").value,
    tecnico: document.getElementById("tecnicoNombre").value.trim(),
    ubicacion: document.getElementById("ubicacionCliente").value.trim(),
    checklist: inspectionState,
    tieneFalla: document.getElementById("tieneFalla").checked,
    falla: {
      sintoma: document.getElementById("sintomaInicial").value,
      categoria: document.getElementById("categoriaFalla").value,
      subcategoria: document.getElementById("subcategoriaFalla").value,
      resuelto: document.getElementById("fallaResuelto").value,
      descripcion: document.getElementById("descripcionFalla").value,
      diagnostico: document.getElementById("diagnosticoFalla").value,
      accion: document.getElementById("accionCorrectiva").value
    },
    observaciones: document.getElementById("observacionesGenerales").value,
    photos: photoEvidence,
    updatedAt: new Date().toISOString()
  };

  await saveInspectionRecord(record);
  showToast("Inspección guardada exitosamente.");
  await updateHistoryBadge();
  resetForm();
  switchTab("history");
}

function resetFormWithConfirm() {
  if (confirm("¿Desea limpiar el formulario actual? Se perderán los datos no guardados.")) {
    resetForm();
  }
}

function resetForm() {
  currentInspectionId = null;
  inspectionState = {};
  photoEvidence = [];

  document.getElementById("unidadModelo").value = "";
  document.getElementById("numeroSerie").value = "";
  document.getElementById("tecnicoNombre").value = "";
  document.getElementById("ubicacionCliente").value = "";
  document.getElementById("observacionesGenerales").value = "";
  document.getElementById("tieneFalla").checked = false;

  document.getElementById("sintomaInicial").value = "";
  document.getElementById("categoriaFalla").value = "";
  document.getElementById("subcategoriaFalla").value = "";
  document.getElementById("descripcionFalla").value = "";
  document.getElementById("diagnosticoFalla").value = "";
  document.getElementById("accionCorrectiva").value = "";
  toggleFallaSection();

  setTodayDate();
  document.getElementById("formTitle").innerHTML = `<i data-lucide="clipboard-check" class="text-brand-500"></i> Registro de Inspección`;

  renderChecklistForm();
  renderPhotoPreviews();
  lucide.createIcons();
}

function switchTab(tab) {
  const viewNew = document.getElementById("viewInspection");
  const viewHist = document.getElementById("viewHistory");
  const tabNew = document.getElementById("tabNew");
  const tabHistory = document.getElementById("tabHistory");

  if (tab === "new") {
    viewNew.classList.remove("hidden");
    viewHist.classList.add("hidden");
    tabNew.className = "flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-all bg-brand-600 text-white shadow-md";
    tabHistory.className = "flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg text-muted-theme transition-all";
  } else {
    viewNew.classList.add("hidden");
    viewHist.classList.remove("hidden");
    tabHistory.className = "flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-all bg-brand-600 text-white shadow-md";
    tabNew.className = "flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg text-muted-theme transition-all";
    renderHistoryTable();
  }
}

async function updateHistoryBadge() {
  const records = await getAllInspections();
  document.getElementById("historyBadge").innerText = records.length;
}

function resetPageAndRender() {
  currentPage = 1;
  renderHistoryTable();
}

function clearDateFilter() {
  document.getElementById("historyDateFilter").value = "";
  resetPageAndRender();
}

async function renderHistoryTable() {
  const records = await getAllInspections();
  const searchTerm = document.getElementById("historySearch").value.toLowerCase();
  const selectedDate = document.getElementById("historyDateFilter").value;
  const filterTerm = document.getElementById("historyFilter").value;
  const tbody = document.getElementById("historyTbody");
  const emptyState = document.getElementById("historyEmptyState");
  const exportBtn = document.getElementById("btnExportFilteredPDF");

  tbody.innerHTML = "";

  const filtered = records.filter((r) => {
    const matchSearch =
      (r.numeroSerie || "").toLowerCase().includes(searchTerm) ||
      (r.unidadModelo || "").toLowerCase().includes(searchTerm) ||
      (r.tecnico || "").toLowerCase().includes(searchTerm);

    let matchFilter = true;
    if (filterTerm === "OK") matchFilter = !r.tieneFalla;
    if (filterTerm === "FAIL") matchFilter = r.tieneFalla;

    let matchDate = true;
    if (selectedDate) {
      matchDate = r.fecha === selectedDate;
    }

    return matchSearch && matchFilter && matchDate;
  });

  filtered.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  filteredHistoryCache = filtered;

  if (exportBtn) {
    exportBtn.disabled = filtered.length === 0;
  }

  if (filtered.length === 0) {
    emptyState.classList.remove("hidden");
    document.getElementById("historyCountText").innerText = "Mostrando 0 registros";
    document.getElementById("pageIndicator").innerText = "Página 0 de 0";
    document.getElementById("btnPrevPage").disabled = true;
    document.getElementById("btnNextPage").disabled = true;
    return;
  } else {
    emptyState.classList.add("hidden");
  }

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  if (currentPage > totalPages) currentPage = totalPages;

  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedRecords = filtered.slice(startIndex, startIndex + itemsPerPage);

  document.getElementById("historyCountText").innerText = `Mostrando ${startIndex + 1}-${Math.min(startIndex + itemsPerPage, filtered.length)} de ${filtered.length} registros`;
  document.getElementById("pageIndicator").innerText = `Página ${currentPage} de ${totalPages}`;
  document.getElementById("btnPrevPage").disabled = currentPage === 1;
  document.getElementById("btnNextPage").disabled = currentPage === totalPages;

  paginatedRecords.forEach((rec) => {
    const tr = document.createElement("tr");
    tr.className = "hover:bg-slate-800/20 cursor-pointer transition";

    const statusBadge = rec.tieneFalla
      ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-500 border border-red-500/30">Con Falla</span>`
      : `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-500 border border-emerald-500/30">Correcto</span>`;

    tr.innerHTML = `
      <td class="p-3 font-mono text-muted-theme" onclick="openPreviewModal('${rec.id}')">${rec.fecha || "-"}</td>
      <td class="p-3 font-semibold app-title" onclick="openPreviewModal('${rec.id}')">${rec.unidadModelo || "-"}</td>
      <td class="p-3 font-mono text-sky-500" onclick="openPreviewModal('${rec.id}')">${rec.numeroSerie || "-"}</td>
      <td class="p-3 text-secondary-theme" onclick="openPreviewModal('${rec.id}')">${rec.tecnico || "-"}</td>
      <td class="p-3 text-center" onclick="openPreviewModal('${rec.id}')">${statusBadge}</td>
      <td class="p-3 text-right">
        <div class="flex items-center justify-end gap-1.5" onclick="event.stopPropagation()">
          <button onclick="openPreviewModal('${rec.id}')" title="Previsualizar" class="p-1.5 rounded-lg input-theme border hover:border-brand-500 transition">
            <i data-lucide="eye" class="w-4 h-4"></i>
          </button>
          <button onclick="exportToPDF('${rec.id}')" title="Exportar PDF" class="p-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white transition">
            <i data-lucide="file-text" class="w-4 h-4"></i>
          </button>
          <button onclick="editInspection('${rec.id}')" title="Editar" class="p-1.5 rounded-lg input-theme border hover:border-cyan-500 transition">
            <i data-lucide="edit-3" class="w-4 h-4"></i>
          </button>
          <button onclick="deleteInspection('${rec.id}')" title="Eliminar" class="p-1.5 rounded-lg bg-red-600/80 hover:bg-red-600 text-white transition">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });

  lucide.createIcons();
}

function changePage(direction) {
  currentPage += direction;
  renderHistoryTable();
}

async function openPreviewModal(id) {
  const records = await getAllInspections();
  const target = records.find((r) => r.id === id);
  if (!target) return;

  const modalContent = document.getElementById("previewModalContent");

  const checklistHTML = CHECKLIST_SECTIONS.map((sec) => {
    const itemsList = sec.items
      .map((itemText, idx) => {
        const status = (target.checklist && target.checklist[`s${sec.id}_i${idx}`]) || "No Registrado";
        let statusBadgeClass = "bg-slate-800 text-slate-300";
        if (status === "Realizado") statusBadgeClass = "bg-emerald-500/20 text-emerald-500 border border-emerald-500/30";
        if (status === "N/A") statusBadgeClass = "bg-slate-700 text-slate-200";
        if (status === "Falla") statusBadgeClass = "bg-red-500/20 text-red-500 border border-red-500/30";

        return `
          <div class="flex items-center justify-between py-1.5 border-b border-theme last:border-0">
            <span class="text-secondary-theme">${itemText}</span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold ${statusBadgeClass}">${status}</span>
          </div>
        `;
      })
      .join("");

    return `
      <div class="row-theme p-3 rounded-xl border">
        <h4 class="font-bold app-title border-b border-theme pb-1.5 mb-2 text-xs uppercase tracking-wider">${sec.title}</h4>
        ${itemsList}
      </div>
    `;
  }).join("");

  let fallaHTML = "";
  if (target.tieneFalla && target.falla) {
    fallaHTML = `
      <div class="bg-red-950/20 border border-red-700/50 p-4 rounded-xl space-y-2">
        <h4 class="font-bold text-red-500 uppercase text-xs tracking-wider flex items-center gap-2">
          <i data-lucide="alert-triangle" class="w-4 h-4"></i> Detalles de la Falla
        </h4>
        <div class="grid grid-cols-2 gap-2 text-xs">
          <p><strong class="text-muted-theme">Síntoma:</strong> ${target.falla.sintoma || "-"}</p>
          <p><strong class="text-muted-theme">Categoría:</strong> ${target.falla.categoria || "-"}</p>
          <p><strong class="text-muted-theme">Subcategoría:</strong> ${target.falla.subcategoria || "-"}</p>
          <p><strong class="text-muted-theme">¿Resuelto?:</strong> <span class="font-bold app-title">${target.falla.resuelto || "-"}</span></p>
        </div>
        <p><strong class="text-muted-theme">Descripción:</strong> ${target.falla.descripcion || "-"}</p>
        <p><strong class="text-muted-theme">Diagnóstico:</strong> ${target.falla.diagnostico || "-"}</p>
        <p><strong class="text-muted-theme">Acción Correctiva:</strong> ${target.falla.accion || "-"}</p>
      </div>
    `;
  }

  let photosHTML = "";
  if (target.photos && target.photos.length > 0) {
    const photosGrid = target.photos
      .map(
        (p) => `
          <div class="aspect-square rounded-lg overflow-hidden border border-theme input-theme">
            <img src="${p}" class="w-full h-full object-cover">
          </div>
        `
      )
      .join("");
    photosHTML = `
      <div>
        <h4 class="font-bold text-secondary-theme mb-2 uppercase text-xs tracking-wider">Evidencia Fotográfica</h4>
        <div class="grid grid-cols-3 sm:grid-cols-4 gap-2">${photosGrid}</div>
      </div>
    `;
  }

  modalContent.innerHTML = `
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 input-theme p-4 rounded-xl border">
      <div><span class="text-muted-theme block text-[10px]">MODELO</span> <strong class="app-title">${target.unidadModelo}</strong></div>
      <div><span class="text-muted-theme block text-[10px]">N.º SERIE</span> <strong class="text-sky-500 font-mono">${target.numeroSerie}</strong></div>
      <div><span class="text-muted-theme block text-[10px]">FECHA</span> <strong class="app-title">${target.fecha}</strong></div>
      <div><span class="text-muted-theme block text-[10px]">TÉCNICO CERTIFICADO</span> <strong class="app-title">${target.tecnico || "-"}</strong></div>
    </div>

    ${fallaHTML}

    <div>
      <h4 class="font-bold text-secondary-theme mb-2 uppercase text-xs tracking-wider">Checklist de Revisión</h4>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">${checklistHTML}</div>
    </div>

    <div>
      <h4 class="font-bold text-secondary-theme mb-1 uppercase text-xs tracking-wider">Observaciones Generales</h4>
      <p class="input-theme p-3 rounded-xl border text-secondary-theme italic">${target.observaciones || "Sin observaciones."}</p>
    </div>

    ${photosHTML}
  `;

  document.getElementById("btnModalEdit").onclick = () => {
    closePreviewModal();
    editInspection(target.id);
  };

  document.getElementById("previewModal").classList.remove("hidden");
  lucide.createIcons();
}

function closePreviewModal() {
  document.getElementById("previewModal").classList.add("hidden");
}

async function editInspection(id) {
  const records = await getAllInspections();
  const target = records.find((r) => r.id === id);
  if (!target) return;

  currentInspectionId = target.id;
  document.getElementById("unidadModelo").value = target.unidadModelo || "";
  document.getElementById("numeroSerie").value = target.numeroSerie || "";
  document.getElementById("fechaInspeccion").value = target.fecha || "";
  document.getElementById("tecnicoNombre").value = target.tecnico || "";
  document.getElementById("ubicacionCliente").value = target.ubicacion || "";
  document.getElementById("observacionesGenerales").value = target.observaciones || "";

  inspectionState = target.checklist || {};
  photoEvidence = target.photos || [];

  document.getElementById("tieneFalla").checked = !!target.tieneFalla;
  if (target.falla) {
    document.getElementById("sintomaInicial").value = target.falla.sintoma || "";
    document.getElementById("categoriaFalla").value = target.falla.categoria || "";
    document.getElementById("subcategoriaFalla").value = target.falla.subcategoria || "";
    document.getElementById("fallaResuelto").value = target.falla.resuelto || "SÍ";
    document.getElementById("descripcionFalla").value = target.falla.descripcion || "";
    document.getElementById("diagnosticoFalla").value = target.falla.diagnostico || "";
    document.getElementById("accionCorrectiva").value = target.falla.accion || "";
  }
  toggleFallaSection();

  document.getElementById("formTitle").innerHTML = `<i data-lucide="edit" class="text-cyan-500"></i> Editando Inspección: <span class="text-sky-500 font-mono text-sm">${target.numeroSerie}</span>`;

  renderChecklistForm();
  Object.keys(inspectionState).forEach((itemKey) => {
    setItemStatus(itemKey, inspectionState[itemKey]);
  });
  renderPhotoPreviews();

  switchTab("new");
}

async function deleteInspection(id) {
  if (confirm("¿Está seguro de eliminar esta inspección del historial local?")) {
    await deleteInspectionRecord(id);
    showToast("Registro eliminado.");
    await updateHistoryBadge();
    renderHistoryTable();
  }
}

function showToast(msg, type = "success") {
  const toast = document.getElementById("toast");
  const toastMsg = document.getElementById("toastMessage");
  const toastIcon = document.getElementById("toastIcon");

  toastMsg.innerText = msg;
  if (type === "error") {
    toastIcon.className = "text-red-500";
    toastIcon.innerHTML = `<i data-lucide="alert-circle" class="w-5 h-5"></i>`;
  } else {
    toastIcon.className = "text-emerald-500";
    toastIcon.innerHTML = `<i data-lucide="check-circle" class="w-5 h-5"></i>`;
  }
  lucide.createIcons();

  toast.classList.remove("translate-y-20", "opacity-0");
  setTimeout(() => {
    toast.classList.add("translate-y-20", "opacity-0");
  }, 3500);
}