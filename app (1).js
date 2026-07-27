/**
 * app.js — Lógica de las herramientas CAE y CBAM/EUDR.
 * Consume las constantes definidas en formulas.js.
 */

(function () {
  "use strict";

  // -------------------------------------------------------------------
  // CONFIGURACIÓN — sustituir por el endpoint real de Formspree cuando
  // exista una cuenta creada (https://formspree.io -> New Form -> copiar
  // el ID). Mientras tanto, el envío del lead falla en silencio y el
  // flujo de la herramienta sigue funcionando con normalidad.
  // -------------------------------------------------------------------
  const FORMSPREE_ENDPOINT = "https://formspree.io/f/TU_ID_AQUI";

  const state = {
    tool: null, // "cae" | "cbam"
    lead: null, // { nombre, empresa, email }
    caeMedida: null,
  };

  const el = {
    views: document.querySelectorAll(".view"),
    toolCards: document.querySelectorAll(".tool-card"),
    backLinks: document.querySelectorAll("[data-back]"),

    leadForm: document.getElementById("leadForm"),
    leadNombre: document.getElementById("leadNombre"),
    leadEmpresa: document.getElementById("leadEmpresa"),
    leadEmail: document.getElementById("leadEmail"),
    leadError: document.getElementById("leadError"),

    caeMedidaOptions: document.getElementById("caeMedidaOptions"),
    caeCamposDinamicos: document.getElementById("caeCamposDinamicos"),
    caeError: document.getElementById("caeError"),
    caeCalcularBtn: document.getElementById("caeCalcularBtn"),

    cbamSector: document.getElementById("cbamSector"),
    cbamOrigen: document.getElementById("cbamOrigen"),
    cbamVolumen: document.getElementById("cbamVolumen"),
    eudrMateria: document.getElementById("eudrMateria"),
    eudrDiligencia: document.getElementById("eudrDiligencia"),
    cbamGenerarBtn: document.getElementById("cbamGenerarBtn"),

    resultCard: document.getElementById("resultCard"),
  };

  // ---------------------------------------------------------------------
  // Navegación entre vistas
  // ---------------------------------------------------------------------
  function showView(id) {
    el.views.forEach((v) => v.classList.toggle("hidden", v.id !== id));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  el.toolCards.forEach((card) => {
    card.addEventListener("click", () => {
      state.tool = card.dataset.tool;
      if (state.lead) {
        // Ya tenemos los datos de contacto de esta sesión: no volvemos a pedirlos
        showView(state.tool === "cae" ? "view-cae" : "view-cbam");
      } else {
        showView("view-lead");
      }
    });
  });

  el.backLinks.forEach((btn) => {
    btn.addEventListener("click", () => showView(btn.dataset.back));
  });

  // ---------------------------------------------------------------------
  // Formulario de contacto (lead gate)
  // ---------------------------------------------------------------------
  function enviarLeadAFormspree(lead, herramienta) {
    if (FORMSPREE_ENDPOINT.includes("TU_ID_AQUI")) {
      console.warn("Formspree no configurado todavía: el lead no se ha enviado.", lead);
      return;
    }
    const body = new FormData();
    body.append("nombre", lead.nombre);
    body.append("empresa", lead.empresa);
    body.append("email", lead.email);
    body.append("herramienta", herramienta);
    fetch(FORMSPREE_ENDPOINT, { method: "POST", body, headers: { Accept: "application/json" } }).catch((err) =>
      console.warn("No se pudo enviar el lead a Formspree:", err)
    );
  }

  el.leadForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const nombre = el.leadNombre.value.trim();
    const empresa = el.leadEmpresa.value.trim();
    const email = el.leadEmail.value.trim();
    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    if (!nombre || !empresa || !emailValido) {
      el.leadError.classList.add("visible");
      return;
    }
    el.leadError.classList.remove("visible");

    state.lead = { nombre, empresa, email };
    enviarLeadAFormspree(state.lead, state.tool);
    showView(state.tool === "cae" ? "view-cae" : "view-cbam");
  });

  // ---------------------------------------------------------------------
  // Calculadora CAE
  // ---------------------------------------------------------------------
  function renderCaeMedidaOptions() {
    el.caeMedidaOptions.innerHTML = "";
    Object.entries(CAE_MEDIDAS).forEach(([key, medida]) => {
      const card = document.createElement("label");
      card.className = "radio-card";
      card.dataset.key = key;
      card.innerHTML = `
        <input type="radio" name="caeMedida" value="${key}" />
        <div>
          <div class="radio-label">${medida.label}</div>
          <div class="radio-desc">${medida.descripcion}</div>
        </div>
      `;
      const input = card.querySelector("input");
      input.addEventListener("change", () => {
        state.caeMedida = key;
        document.querySelectorAll(".radio-card").forEach((c) => c.classList.remove("selected"));
        card.classList.add("selected");
        renderCaeCamposDinamicos(key);
      });
      el.caeMedidaOptions.appendChild(card);
    });
  }

  function renderCaeCamposDinamicos(key) {
    const medida = CAE_MEDIDAS[key];
    el.caeCamposDinamicos.innerHTML = "";
    medida.campos.forEach((campo) => {
      const field = document.createElement("div");
      field.className = "field";
      field.innerHTML = `
        <label for="cae_${campo.id}">${campo.label}</label>
        <input type="${campo.tipo}" id="cae_${campo.id}" min="${campo.min ?? ""}" step="${campo.step ?? "any"}" placeholder="${campo.placeholder ?? ""}" />
      `;
      el.caeCamposDinamicos.appendChild(field);
    });
  }

  el.caeCalcularBtn.addEventListener("click", () => {
    if (!state.caeMedida) {
      el.caeError.textContent = "Selecciona primero un tipo de actuación.";
      el.caeError.classList.add("visible");
      return;
    }
    const medida = CAE_MEDIDAS[state.caeMedida];

    if (medida.campos.length === 0) {
      // Modo "otra actuación": sin cálculo
      el.caeError.classList.remove("visible");
      mostrarResultadoCae(state.caeMedida, null);
      return;
    }

    const valores = {};
    for (const campo of medida.campos) {
      const input = document.getElementById(`cae_${campo.id}`);
      const valor = parseFloat(input.value);
      if (isNaN(valor) || valor < 0) {
        el.caeError.textContent = "Introduce valores numéricos válidos (≥ 0) en todos los campos.";
        el.caeError.classList.add("visible");
        return;
      }
      valores[campo.id] = valor;
    }
    el.caeError.classList.remove("visible");
    const resultado = medida.calcular(valores);
    mostrarResultadoCae(state.caeMedida, resultado);
  });

  function mostrarResultadoCae(medidaKey, resultado) {
    const medida = CAE_MEDIDAS[medidaKey];
    let html = `<h2>Resultado — ${medida.label}</h2>`;

    if (!resultado || resultado.kwhAhorrados === null) {
      html += `
        <div class="result-banner aplica">
          Esta herramienta no calcula automáticamente esta actuación. El catálogo oficial de medidas estandarizadas
          (Orden TED/845/2023) tiene más de 50 fichas, cada una con su propia fórmula, y existe también la vía de
          "actuaciones singulares" para casos no estandarizados.
        </div>
        <ul class="checklist">
          <li>Identifica si tu actuación está recogida en el catálogo de medidas estandarizadas del IDAE.</li>
          <li>Si no lo está, puede tramitarse como actuación singular, con metodología de cálculo específica.</li>
          <li>Contacta con un sujeto delegado o auditor energético acreditado para el cálculo y la tramitación oficial.</li>
        </ul>
      `;
    } else {
      html += `
        <div class="stat-grid">
          <div class="stat-tile">
            <div class="stat-value">${resultado.kwhAhorrados.toLocaleString("es-ES", { maximumFractionDigits: 0 })}</div>
            <div class="stat-label">kWh ahorrados / año</div>
          </div>
          <div class="stat-tile">
            <div class="stat-value">${resultado.tepAnuales.toLocaleString("es-ES", { maximumFractionDigits: 3 })}</div>
            <div class="stat-label">tep / año</div>
          </div>
        </div>
        <p class="detalle-calculo">${resultado.detalleCalculo}</p>
        <div class="result-banner aplica">
          Este resultado es una <strong>estimación orientativa</strong>. El volumen final de Certificados de Ahorro
          Energético y su valor económico dependen de la verificación por un sujeto delegado y de las condiciones
          del mercado vigente en el momento de la solicitud.
        </div>
      `;
    }

    html += `
      <p class="disclaimer">
        Estimación generada automáticamente conforme al Real Decreto 36/2023 y a la Orden TED/845/2023.
        No sustituye la verificación de un sujeto delegado o auditor energético acreditado, requisito
        indispensable para la emisión oficial de Certificados de Ahorro Energético.
      </p>
      <div class="btn-row">
        <button type="button" class="btn btn-primary" id="descargarPdfBtn">Descargar informe en PDF</button>
      </div>
    `;

    el.resultCard.innerHTML = html;
    document.getElementById("descargarPdfBtn").addEventListener("click", () => descargarPdf("cae", medida.label, resultado));
    showView("view-result");
  }

  // ---------------------------------------------------------------------
  // Diagnóstico CBAM / EUDR
  // ---------------------------------------------------------------------
  function poblarSelect(select, opciones) {
    select.innerHTML = "";
    opciones.forEach((op) => {
      const option = document.createElement("option");
      option.value = op.value;
      option.textContent = op.label;
      select.appendChild(option);
    });
  }
  poblarSelect(el.cbamSector, CBAM_SECTORES);
  poblarSelect(el.eudrMateria, EUDR_MATERIAS_PRIMAS);

  el.cbamGenerarBtn.addEventListener("click", () => {
    const sector = el.cbamSector.value;
    const origen = el.cbamOrigen.value;
    const volumen = parseFloat(el.cbamVolumen.value) || 0;
    const materia = el.eudrMateria.value;
    const tieneDiligencia = el.eudrDiligencia.checked;

    const cbamAplica = sector !== "ninguno" && origen === "fuera_ue" && volumen > CBAM_UMBRAL_MINIMIS_TONELADAS;
    const cbamExentoPorMinimis = sector !== "ninguno" && origen === "fuera_ue" && volumen > 0 && volumen <= CBAM_UMBRAL_MINIMIS_TONELADAS;
    const eudrAplica = materia !== "ninguno";

    mostrarResultadoCbam({ sector, origen, volumen, cbamAplica, cbamExentoPorMinimis, materia, eudrAplica, tieneDiligencia });
  });

  function mostrarResultadoCbam(r) {
    let html = `<h2>Diagnóstico de aplicabilidad</h2>
      <p class="subtitle">Este diagnóstico indica si la normativa te afecta y qué pasos debes dar — no calcula emisiones ni cuotas, ya que eso exige datos verificados de tu proveedor.</p>`;

    // --- CBAM ---
    html += `<h3 style="margin:18px 0 8px;font-size:14.5px;">CBAM</h3>`;
    if (r.cbamAplica) {
      html += `<div class="result-banner aplica">✅ <strong>CBAM te afecta.</strong> Importas un producto de un sector cubierto, desde fuera de la UE, por encima del umbral de minimis (${CBAM_UMBRAL_MINIMIS_TONELADAS} t/año).</div>
        <ul class="checklist">
          <li>Regístrate como declarante autorizado CBAM antes de importar (requiere EORI activo).</li>
          <li>Solicita a tu proveedor las emisiones incorporadas (directas e indirectas) calculadas conforme al Reglamento de Ejecución (UE) 2023/1773.</li>
          <li>Si tu proveedor no dispone de datos verificados, prepárate para usar los valores por defecto publicados por la Comisión Europea.</li>
          <li>Presenta la declaración CBAM y adquiere los certificados CBAM correspondientes a las emisiones declaradas.</li>
        </ul>`;
    } else if (r.cbamExentoPorMinimis) {
      html += `<div class="result-banner no-aplica">⚠️ <strong>De momento, exento por el umbral de minimis.</strong> Tu volumen declarado (${r.volumen} t/año) está por debajo de las ${CBAM_UMBRAL_MINIMIS_TONELADAS} t/año que activan las obligaciones CBAM. Vigila esta cifra si tu actividad crece.</div>`;
    } else {
      html += `<div class="result-banner no-aplica">✅ <strong>Con los datos indicados, CBAM no te afecta</strong> (sector no cubierto, origen dentro de la UE, o sin volumen indicado).</div>`;
    }

    // --- EUDR ---
    html += `<h3 style="margin:18px 0 8px;font-size:14.5px;">EUDR</h3>`;
    if (r.eudrAplica) {
      html += `<div class="result-banner aplica">✅ <strong>EUDR te afecta.</strong> Tu producto está vinculado a una materia prima cubierta por el Reglamento de Deforestación.</div>
        <ul class="checklist">
          <li>${r.tieneDiligencia ? "Ya cuentas con sistema de diligencia debida: revisa que cubra toda tu cadena de suministro." : "Implementa un sistema de diligencia debida (recopilación de información, evaluación y mitigación del riesgo)."}</li>
          <li>Recopila la geolocalización de las parcelas de origen de la materia prima.</li>
          <li>Presenta la Declaración de Diligencia Debida (DDS) en el registro de la Comisión Europea antes de comercializar el producto.</li>
          <li>Conserva la trazabilidad documental de toda la cadena de suministro.</li>
        </ul>`;
    } else {
      html += `<div class="result-banner no-aplica">✅ <strong>Con los datos indicados, EUDR no te afecta</strong> (materia prima no cubierta por el reglamento).</div>`;
    }

    html += `
      <p class="disclaimer">
        Diagnóstico orientativo de aplicabilidad conforme al Reglamento (UE) 2023/956 (CBAM) y al Reglamento (UE)
        2023/1115 (EUDR). No constituye una declaración oficial ni sustituye el cálculo de emisiones verificado por
        un organismo acreditado, ni el asesoramiento de un agente de aduanas o consultor especializado.
      </p>
      <div class="btn-row">
        <button type="button" class="btn btn-primary" id="descargarPdfBtn">Descargar informe en PDF</button>
      </div>
    `;

    el.resultCard.innerHTML = html;
    document.getElementById("descargarPdfBtn").addEventListener("click", () => descargarPdf("cbam", "Diagnóstico CBAM/EUDR", r));
    showView("view-result");
  }

  // ---------------------------------------------------------------------
  // Generación de PDF (jsPDF, vía CDN)
  // ---------------------------------------------------------------------
  function descargarPdf(tipo, titulo, datos) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const lead = state.lead || { nombre: "", empresa: "", email: "" };
    let y = 20;

    doc.setFontSize(16);
    doc.text("Informe — " + titulo, 14, y);
    y += 10;
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Generado para: ${lead.nombre} — ${lead.empresa} (${lead.email})`, 14, y);
    y += 6;
    doc.text(`Fecha: ${new Date().toLocaleDateString("es-ES")}`, 14, y);
    y += 10;
    doc.setTextColor(0);
    doc.setFontSize(11);

    // Extrae el texto plano del panel de resultado ya renderizado en pantalla
    const texto = el.resultCard.innerText.replace(/\n{2,}/g, "\n\n");
    const lineas = doc.splitTextToSize(texto, 180);
    doc.text(lineas, 14, y);

    doc.save(`informe-${tipo}-${Date.now()}.pdf`);
  }

  // ---------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------
  renderCaeMedidaOptions();
  showView("view-selector");
})();
