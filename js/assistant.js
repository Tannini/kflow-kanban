/* Kflow task assistant: local board help with optional browser speech. */
(function () {
  const STORE_KEY = "kflow_assistant_settings_v1";
  const state = { open: false, speaking: true, voiceURI: "", recognition: null, listening: false, messages: [] };
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (value) => String(value || "").toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    state.speaking = saved.speaking !== false;
    state.voiceURI = saved.voiceURI || "";
  } catch { /* Keep defaults when storage is unavailable. */ }

  function board() { return window.KflowStore.getActiveWorkspace(); }
  function findStage(text, ws) {
    const q = norm(text);
    const exact = ws.columns.find((column) => q.includes(norm(column.name)));
    if (exact) return exact;
    if (/\b(ideas?|solicitudes iniciales|sin compromiso|pendientes?)\b/.test(q)) return ws.columns[0];
    if (/\b(objetivo definido|idea desarrollada|brief definido)\b/.test(q)) return ws.columns[1];
    if (/\b(en desarrollo|trabajando|produccion|diseno en curso)\b/.test(q)) return ws.columns[2];
    if (/\b(terminad[ao]s?|completad[ao]s?|finalizad[ao]s?|list[ao]s?)\b/.test(q)) return ws.columns[3];
    const number = q.match(/\bcolumna\s*([1-4])\b/);
    return number ? ws.columns[Number(number[1]) - 1] : null;
  }
  function memberFromText(text, ws) {
    const q = norm(text);
    return ws.team.find((member) => q.includes(norm(member.name)));
  }
  function cardById(text, ws) {
    const match = text.match(/\b[A-Z]{2,5}-\d{3,5}\b/i);
    return match ? ws.cards.find((card) => card.id.toLowerCase() === match[0].toLowerCase()) : null;
  }
  function stageName(ws, card) { return ws.columns.find((column) => column.id === card.columnId)?.name || "sin etapa"; }
  function personName(ws, card) { return ws.team.find((person) => person.id === card.assigneeId)?.name || "sin asignar"; }

  function summarize(ws) {
    return ws.columns.map((column) => {
      const cards = ws.cards.filter((card) => card.columnId === column.id);
      const names = cards.slice(0, 3).map((card) => card.title);
      return `${column.name}: ${cards.length}${names.length ? ` — ${names.join("; ")}` : ""}.`;
    }).join(" ");
  }

  function process(text) {
    const ws = board();
    const q = norm(text);
    const card = cardById(text, ws);
    const person = memberFromText(text, ws);
    const stage = findStage(text, ws);

    const create = text.match(/^(?:crear|crea|agregar|agrega|añadir|anadir|añade|anade|nueva)\s*(?:una?\s+)?tarea\s*:?\s*(.+)$/i);
    if (create) {
      const parts = create[1].split(/[|;]/).map((part) => part.trim()).filter(Boolean);
      const title = parts[0].replace(/\s+(?:responsable|asignad[ao]\s+a|etapa|columna)\s*[:=]?\s*.*$/i, "").trim();
      const assignee = memberFromText(parts.slice(1).join(" "), ws) || person;
      const targetStage = findStage(parts.slice(1).join(" "), ws) || ws.columns[0];
      if (!title) return "Dime el título de la tarea. Puedes añadir responsable y etapa separados con barras verticales.";
      const created = window.KflowStore.addCard({ title, columnId: targetStage.id, assigneeId: assignee?.id || null });
      return `Creé ${created.id}: “${created.title}”, en “${targetStage.name}”, asignada a ${assignee?.name || "nadie todavía"}.`;
    }

    if (card && /\b(asigna|asignar|responsable|asignale|asignarla)\b/.test(q)) {
      if (!person) return `No encontré el nombre de una persona del equipo. Responsables: ${ws.team.map((item) => item.name).join(", ")}.`;
      window.KflowStore.updateCard(card.id, { assigneeId: person.id });
      return `Asignada ${card.id} a ${person.name}.`;
    }

    if (card && stage && /\b(mueve|mover|cambia|cambiar|pasa|pasar|etapa|estado)\b/.test(q)) {
      window.KflowStore.moveCard(card.id, stage.id);
      return `Moví ${card.id} a “${stage.name}”.`;
    }

    if (card && /\b(quien|responsable|asignad[ao]|etapa|estado|detalle)\b/.test(q)) {
      return `${card.id}: “${card.title}”. Etapa: ${stageName(ws, card)}. Responsable: ${personName(ws, card)}.`;
    }
    if (card) return `${card.id}: “${card.title}”. Etapa: ${stageName(ws, card)}. Responsable: ${personName(ws, card)}.`;

    if (person && /\b(tarea|tarjeta|asignad[ao]|trabajo|pendiente|tiene)\b/.test(q)) {
      const cards = ws.cards.filter((item) => item.assigneeId === person.id);
      return cards.length ? `${person.name} tiene ${cards.length}: ${cards.map((item) => `${item.id} “${item.title}” (${stageName(ws, item)})`).join("; ")}.` : `${person.name} no tiene tareas asignadas.`;
    }

    if (stage && /\b(tarea|tarjeta|lista|muestra|cuales|que hay|en)\b/.test(q)) {
      const cards = ws.cards.filter((item) => item.columnId === stage.id);
      return cards.length ? `En “${stage.name}” hay ${cards.length}: ${cards.map((item) => `${item.id} “${item.title}” — ${personName(ws, item)}`).join("; ")}.` : `La etapa “${stage.name}” está vacía.`;
    }

    if (/\b(resumen|estado del tablero|como va|avance|cuantas tareas)\b/.test(q)) return summarize(ws);
    if (/\b(ayuda|que puedes hacer|como te uso|comandos)\b/.test(q)) {
      return "Puedo resumir las etapas, buscar tareas o responsables, crear una tarea y asignar o mover una tarjeta. Ejemplos: “Crear tarea: campaña de invierno | responsable: Sofía Herrera | etapa: Ideas y solicitudes sin compromiso”; “Asigna MKT-001 a Paula Ríos”; “Mueve MKT-002 a Solicitudes en desarrollo”.";
    }
    return `Puedo ayudarte con el tablero “${ws.name}”. ${summarize(ws)} Prueba “ayuda” para ver ejemplos de comandos.`;
  }

  function addMessage(role, text) {
    state.messages.push({ role, text });
    const list = document.getElementById("assistant-messages");
    if (!list) return;
    const bubble = document.createElement("div");
    bubble.className = `assistant-message ${role}`;
    bubble.textContent = text;
    list.appendChild(bubble);
    list.scrollTop = list.scrollHeight;
  }

  function speak(text, force = false) {
    if ((!state.speaking && !force) || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "es-CL";
    const voices = window.speechSynthesis.getVoices();
    utterance.voice = voices.find((voice) => voice.voiceURI === state.voiceURI) || voices.find((voice) => voice.lang.toLowerCase().startsWith("es")) || null;
    window.speechSynthesis.speak(utterance);
  }

  function send(text) {
    const value = String(text || "").trim();
    if (!value) return;
    addMessage("user", value);
    const reply = process(value);
    addMessage("assistant", reply);
    speak(reply);
  }

  function saveSettings() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ speaking: state.speaking, voiceURI: state.voiceURI })); } catch { /* Settings remain in memory. */ }
  }

  function refreshVoices() {
    const select = document.getElementById("assistant-voice");
    if (!select) return;
    const voices = window.speechSynthesis?.getVoices?.() || [];
    const preferred = voices.filter((voice) => voice.lang.toLowerCase().startsWith("es"));
    const options = preferred.length ? preferred : voices;
    select.innerHTML = options.length
      ? options.map((voice) => `<option value="${esc(voice.voiceURI)}">${esc(voice.name)} · ${esc(voice.lang)}</option>`).join("")
      : `<option value="">Voces no disponibles en este navegador</option>`;
    if (options.some((voice) => voice.voiceURI === state.voiceURI)) select.value = state.voiceURI;
    else if (options.length) {
      select.value = options[0].voiceURI;
      state.voiceURI = options[0].voiceURI;
      saveSettings();
    }
    const note = document.getElementById("assistant-voice-note");
    if (note) note.textContent = preferred.length ? `${preferred.length} voces en español disponibles` : voices.length ? `${voices.length} voces disponibles` : "El navegador no informó voces instaladas";
  }

  function close() {
    state.open = false;
    document.getElementById("assistant-panel")?.classList.remove("open");
    document.querySelector('[data-action="open-assistant"]')?.setAttribute("aria-expanded", "false");
    if (state.listening) state.recognition?.stop();
  }

  function open() {
    const panel = document.getElementById("assistant-panel");
    if (!panel) return;
    state.open = true;
    panel.classList.add("open");
    document.querySelector('[data-action="open-assistant"]')?.setAttribute("aria-expanded", "true");
    refreshVoices();
    if (!state.messages.length) {
      addMessage("assistant", "Hola, soy Kflow. Puedo consultar las tareas y ayudarte a crear, asignar o cambiar de etapa. Escribe “ayuda” para ver ejemplos.");
    }
    document.getElementById("assistant-input")?.focus();
  }

  function init() {
    const panel = document.getElementById("assistant-panel");
    if (!panel) return;
    panel.innerHTML = `
      <header class="assistant-header">
        <div class="assistant-heading"><span class="assistant-mark">✦</span><div><strong>Asistente Kflow</strong><small>Conectado a las tareas del tablero</small></div></div>
        <button class="btn btn-icon btn-ghost" data-assistant-close aria-label="Cerrar asistente">${window.KflowIcons.close}</button>
      </header>
      <div class="assistant-voice-settings">
        <label class="assistant-select-label">Voz de respuesta<select id="assistant-voice" class="select" aria-label="Voz de respuesta"></select><small id="assistant-voice-note"></small></label>
        <button class="btn btn-secondary btn-sm" type="button" id="assistant-test-voice">Probar</button>
        <label class="assistant-speak-toggle"><input type="checkbox" id="assistant-speak" ${state.speaking ? "checked" : ""}/> Leer respuestas</label>
      </div>
      <div class="assistant-messages" id="assistant-messages" aria-live="polite" aria-relevant="additions"></div>
      <form class="assistant-composer" id="assistant-form">
        <button class="btn btn-icon btn-secondary" type="button" id="assistant-mic" aria-label="Hablar con el asistente" title="Hablar con el asistente">🎙</button>
        <input class="input" id="assistant-input" type="text" autocomplete="off" placeholder="Pregunta o indica un cambio…" aria-label="Mensaje para el asistente" />
        <button class="btn btn-primary" type="submit">Enviar</button>
      </form>
      <div class="assistant-hint" id="assistant-hint">Ej.: «Asigna MKT-001 a Paula Ríos» · «Mueve MKT-002 a Solicitudes en desarrollo»</div>
    `;

    panel.addEventListener("click", (event) => {
      if (event.target.closest("[data-assistant-close]")) close();
    });
    document.getElementById("assistant-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const input = document.getElementById("assistant-input");
      send(input.value);
      input.value = "";
      input.focus();
    });
    document.getElementById("assistant-speak").addEventListener("change", (event) => {
      state.speaking = event.target.checked;
      if (!state.speaking) window.speechSynthesis?.cancel();
      saveSettings();
    });
    document.getElementById("assistant-voice").addEventListener("change", (event) => {
      state.voiceURI = event.target.value;
      saveSettings();
    });
    document.getElementById("assistant-test-voice").addEventListener("click", () => speak("Hola, soy el asistente de Kflow. Esta es una muestra de voz.", true));
    const mic = document.getElementById("assistant-mic");
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      mic.disabled = true;
      mic.title = "El reconocimiento de voz no está disponible en este navegador";
      document.getElementById("assistant-hint").textContent = "La respuesta hablada está disponible si el navegador ofrece voces. El dictado necesita reconocimiento de voz compatible.";
    } else {
      state.recognition = new Recognition();
      state.recognition.lang = "es-CL";
      state.recognition.interimResults = false;
      state.recognition.maxAlternatives = 1;
      state.recognition.onstart = () => { state.listening = true; mic.classList.add("listening"); mic.title = "Escuchando… pulsa para detener"; };
      state.recognition.onend = () => { state.listening = false; mic.classList.remove("listening"); mic.title = "Hablar con el asistente"; };
      state.recognition.onerror = (event) => {
        state.listening = false;
        mic.classList.remove("listening");
        document.getElementById("assistant-hint").textContent = event.error === "not-allowed" ? "Activa el permiso del micrófono en el navegador para dictar." : `No pude usar el micrófono (${event.error}). Puedes escribir el mensaje.`;
      };
      state.recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || "";
        document.getElementById("assistant-input").value = transcript;
        send(transcript);
        document.getElementById("assistant-input").value = "";
      };
      mic.addEventListener("click", () => {
        if (state.listening) state.recognition.stop();
        else {
          document.getElementById("assistant-hint").textContent = "Escuchando… habla ahora.";
          try { state.recognition.start(); } catch { state.recognition.stop(); }
        }
      });
    }
    window.speechSynthesis?.addEventListener?.("voiceschanged", refreshVoices);
    refreshVoices();
  }

  window.KflowAssistant = { init, open, close, isOpen: () => state.open, toggle: () => state.open ? close() : open(), send };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
