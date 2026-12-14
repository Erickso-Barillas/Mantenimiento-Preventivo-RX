function buildSingleRecordHTML(record, indexLabel = "") {
  const checklistHTML = CHECKLIST_SECTIONS.map((sec) => {
    const rows = sec.items
      .map((itemText, idx) => {
        const status = (record.checklist && record.checklist[`s${sec.id}_i${idx}`]) || "No Revisado";
        let statusColor = "text-slate-500";
        if (status === "Realizado") statusColor = "text-emerald-700 font-bold";
        if (status === "Falla") statusColor = "text-red-600 font-bold";

        return `
          <div class="flex justify-between py-1 border-b border-slate-100 last:border-0 text-[11px]">
            <span class="text-slate-800">${itemText}</span>
            <span class="${statusColor}">${status}</span>
          </div>
        `;
      })
      .join("");

    return `
      <div class="border border-slate-200 rounded p-2.5 bg-white break-inside-avoid">
        <p class="font-bold text-slate-900 border-b border-slate-300 pb-1 mb-1 bg-slate-100 px-1 text-[11px]">${sec.title}</p>
        ${rows}
      </div>
    `;
  }).join("");

  let fallaHTML = "";
  if (record.tieneFalla && record.falla) {
    fallaHTML = `
      <div class="mb-4 break-inside-avoid">
        <h3 class="text-xs font-bold uppercase tracking-wider text-red-700 mb-1.5 border-b border-red-200 pb-1">Registro de Fallas y Diagnóstico</h3>
        <div class="bg-red-50/50 border border-red-200 rounded-lg p-3 text-xs space-y-1.5">
          <div class="grid grid-cols-2 gap-2">
            <p><strong>Síntoma:</strong> ${record.falla.sintoma || "-"}</p>
            <p><strong>Categoría:</strong> ${record.falla.categoria || "-"}</p>
            <p><strong>Subcategoría:</strong> ${record.falla.subcategoria || "-"}</p>
            <p><strong>¿Resuelto?:</strong> <span class="font-bold">${record.falla.resuelto || "-"}</span></p>
          </div>
          <p><strong>Descripción:</strong> ${record.falla.descripcion || "-"}</p>
          <p><strong>Diagnóstico:</strong> ${record.falla.diagnostico || "-"}</p>
          <p><strong>Acción Correctiva:</strong> ${record.falla.accion || "-"}</p>
        </div>
      </div>
    `;
  }

  let photosHTML = "";
  if (record.photos && record.photos.length > 0) {
    const imgs = record.photos
      .map(
        (imgBase64) => `
          <div class="border border-slate-300 rounded p-1 text-center bg-slate-50 break-inside-avoid">
            <img src="${imgBase64}" class="max-h-48 w-full object-contain mx-auto rounded">
          </div>
        `
      )
      .join("");
    photosHTML = `
      <div class="mt-4 break-inside-avoid">
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 border-b border-slate-300 pb-1">Anexo - Evidencia Fotográfica</h3>
        <div class="grid grid-cols-2 gap-3">${imgs}</div>
      </div>
    `;
  }

  return `
    <div class="pdf-inspection-block">
      <div class="flex justify-between items-start border-b-2 border-slate-800 pb-3 mb-4">
        <div>
          <h2 class="text-lg font-bold uppercase tracking-tight text-slate-900">Mantenimiento Preventivo Equipos RX ${indexLabel}</h2>
          <p class="text-xs text-slate-600">Reporte Ejecutivo de Auditoría y Verificación Técnica - 2026</p>
        </div>
        <div class="text-right">
          <span class="text-xs font-mono font-bold px-2 py-1 bg-slate-100 border border-slate-300 rounded">DOC-${record.numeroSerie}</span>
          <p class="text-[10px] text-slate-500 mt-1">Emitido: ${new Date().toLocaleDateString("es-ES")}</p>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4 mb-4 text-xs bg-slate-50 p-3.5 rounded-lg border border-slate-200">
        <div>
          <p><strong class="text-slate-700">Modelo de la Unidad:</strong> ${record.unidadModelo || "N/A"}</p>
          <p class="mt-1"><strong class="text-slate-700">N.º de Serie de la Unidad:</strong> <span class="font-mono font-bold">${record.numeroSerie || "N/A"}</span></p>
          <p class="mt-1"><strong class="text-slate-700">Fecha de Inspección:</strong> ${record.fecha || "N/A"}</p>
        </div>
        <div>
          <p><strong class="text-slate-700">Técnico Certificado / Responsable:</strong> ${record.tecnico || "N/A"}</p>
          <p class="mt-1"><strong class="text-slate-700">Ubicación del Equipo:</strong> ${record.ubicacion || "N/A"}</p>
        </div>
      </div>

      <h3 class="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 border-b border-slate-300 pb-1">Resultados de Verificación</h3>
      <div class="space-y-3 mb-4 text-xs">${checklistHTML}</div>

      ${fallaHTML}

      <div class="mb-3 text-xs break-inside-avoid">
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 border-b border-slate-300 pb-1">Observaciones Generales</h3>
        <p class="bg-slate-50 p-2.5 rounded border border-slate-200 min-h-[36px] italic text-slate-700">${record.observaciones || "Sin observaciones adicionales."}</p>
      </div>

      ${photosHTML}
    </div>
  `;
}

async function renderAndDownloadPDF(htmlContent, filename, toastMsg) {
  const element = document.getElementById("pdfTemplate");
  element.innerHTML = htmlContent;
  element.style.display = "block";

  const opt = {
    margin: [0.4, 0.4, 0.4, 0.4],
    filename,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: "in", format: "letter", orientation: "portrait" },
    pagebreak: { mode: ["css", "legacy"], after: ".pdf-page-break" }
  };

  try {
    await html2pdf().set(opt).from(element).save();
    showToast(toastMsg || "PDF descargado correctamente.");
  } catch (err) {
    console.error("Error al generar PDF:", err);
    showToast("Error al exportar PDF.", "error");
  } finally {
    element.style.display = "none";
    element.innerHTML = "";
  }
}

async function exportToPDF(id) {
  const records = await getAllInspections();
  const record = records.find((r) => r.id === id);
  if (!record) return;

  showToast("Generando reporte PDF de la verificación...", "info");
  const htmlContent = buildSingleRecordHTML(record);
  await renderAndDownloadPDF(
    htmlContent,
    `Reporte_Mantenimiento_RX_${record.numeroSerie}_${record.fecha || "2026"}.pdf`,
    "PDF de verificación descargado."
  );
}

async function exportFilteredHistoryPDF() {
  const records = getFilteredHistoryRecordsCache();
  if (!records || records.length === 0) {
    showToast("No hay verificaciones en el historial actual para exportar.", "error");
    return;
  }

  const selectedDate = document.getElementById("historyDateFilter").value;
  showToast(`Generando PDF con ${records.length} verificación(es)...`, "info");

  const combinedHTML = records
    .map((rec, idx) => {
      const pageBreakClass = idx < records.length - 1 ? "pdf-page-break" : "";
      const label = records.length > 1 ? `(${idx + 1} de ${records.length})` : "";
      return `<div class="${pageBreakClass}">${buildSingleRecordHTML(rec, label)}</div>`;
    })
    .join("");

  const suffix = selectedDate ? `Dia_${selectedDate}` : `Historial_${records.length}_Reg`;
  await renderAndDownloadPDF(
    combinedHTML,
    `Auditoria_Mantenimiento_RX_${suffix}.pdf`,
    `PDF generado (${records.length} verificación(es)).`
  );
}