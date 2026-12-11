const sectionNames = [
  "Equipment",
  "Process",
  "People",
  "Materials",
  "Environment",
  "Management",
];

const defaultState = {
  effect: "",
  analysisDate: new Date().toISOString().slice(0, 10),
  sections: Object.fromEntries(
    sectionNames.map((name) => [
      name,
      {
        notes: "",
        causes: Array.from({ length: 3 }, () => ({ cause: "", subcauses: [""] })),
      },
    ]),
  ),
};

const storageKey = "cause-effect-diagram-state";

const form = document.querySelector("#diagramForm");
const sectionsContainer = document.querySelector("#sectionsContainer");
const sectionTemplate = document.querySelector("#sectionTemplate");
const causeRowTemplate = document.querySelector("#causeRowTemplate");
const diagramCanvas = document.querySelector("#diagramCanvas");

const saveButton = document.querySelector("#saveButton");
const exportButton = document.querySelector("#exportButton");
const importInput = document.querySelector("#importInput");
const resetButton = document.querySelector("#resetButton");
const printButton = document.querySelector("#printButton");

const diagramFont = 'Arial, sans-serif';
let state = loadState();

buildSections();
syncFormFromState();
renderDiagram();

form.addEventListener("input", handleInput);
saveButton.addEventListener("click", persistState);
exportButton.addEventListener("click", exportState);
importInput.addEventListener("change", importState);
resetButton.addEventListener("click", resetState);
printButton.addEventListener("click", () => window.print());

function buildSections() {
  sectionsContainer.innerHTML = "";

  sectionNames.forEach((name, index) => {
    const fragment = sectionTemplate.content.cloneNode(true);
    const card = fragment.querySelector(".category-card");
    const title = fragment.querySelector(".category-title");
    const kicker = fragment.querySelector(".category-kicker");
    const notes = fragment.querySelector(".category-notes");
    const addButton = fragment.querySelector(".add-cause");
    const causeList = fragment.querySelector(".cause-list");

    card.dataset.section = name;
    title.textContent = name;
    kicker.textContent = `Section ${index + 1}`;
    notes.name = `${name}-notes`;
    notes.dataset.section = name;

    addButton.dataset.section = name;
    addButton.addEventListener("click", () => addCauseRow(name));

    sectionsContainer.appendChild(fragment);
    renderCauseRows(name, causeList);
  });
}

function renderCauseRows(sectionName, listElement) {
  const card = listElement || sectionsContainer.querySelector(`[data-section="${sectionName}"] .cause-list`);
  card.innerHTML = "";

  state.sections[sectionName].causes.forEach((item, index) => {
    const fragment = causeRowTemplate.content.cloneNode(true);
    const row = fragment.querySelector(".cause-row");
    const causeField = fragment.querySelector(".cause-text");
    const subcauseList = fragment.querySelector(".subcause-list");
    const addSubcause = fragment.querySelector(".add-subcause");
    const removeButton = fragment.querySelector(".remove-cause");

    row.dataset.section = sectionName;
    row.dataset.index = String(index);
    causeField.value = item.cause;

    causeField.dataset.section = sectionName;
    causeField.dataset.index = String(index);
    causeField.dataset.field = "cause";
    item.subcauses.forEach((detail, detailIndex) => {
      const detailRow = document.createElement('div');
      detailRow.className = 'subcause-row';
      const label = document.createElement('label');
      label.className = 'field';
      const caption = document.createElement('span');
      caption.textContent = 'Sub-cause / detail ' + (detailIndex + 1);
      const input = document.createElement('input');
      input.type = 'text'; input.className = 'subcause-text';
      input.placeholder = 'Add supporting detail'; input.value = detail;
      input.dataset.section = sectionName; input.dataset.index = String(index);
      input.dataset.detailIndex = String(detailIndex); input.dataset.field = 'subcauses';
      label.append(caption,input);
      const remove = document.createElement('button');
      remove.type = 'button'; remove.className = 'button button-inline remove-subcause';
      remove.textContent = 'Remove detail';
      remove.setAttribute('aria-label','Remove detail ' + (detailIndex + 1) + ' from cause ' + (index + 1) + ' in ' + sectionName);
      remove.onclick = () => {
        if (item.subcauses.length === 1) item.subcauses[0] = '';
        else item.subcauses.splice(detailIndex,1);
        renderCauseRows(sectionName); renderDiagram();
      };
      detailRow.append(label,remove); subcauseList.append(detailRow);
    });
    addSubcause.onclick = () => {
      item.subcauses.push(''); renderCauseRows(sectionName); renderDiagram();
      const inputs = sectionsContainer.querySelectorAll(`[data-section="${sectionName}"] .cause-row[data-index="${index}"] .subcause-text`);
      inputs[inputs.length - 1].focus();
    };

    removeButton.addEventListener("click", () => removeCauseRow(sectionName, index));
    card.appendChild(fragment);
  });
}

function syncFormFromState() {
  document.querySelector("#effect").value = state.effect;
  document.querySelector("#analysisDate").value = state.analysisDate;

  sectionNames.forEach((name) => {
    const notesField = sectionsContainer.querySelector(`[data-section="${name}"] .category-notes`);
    notesField.value = state.sections[name].notes;
    renderCauseRows(name);
  });
}

function handleInput(event) {
  const target = event.target;

  if (target.id === "effect" || target.id === "analysisDate") {
    state[target.id] = target.value;
    renderDiagram();
    return;
  }

  if (target.classList.contains("category-notes")) {
    state.sections[target.dataset.section].notes = target.value;
    renderDiagram();
    return;
  }

  if (target.dataset.section && target.dataset.index && target.dataset.field) {
    const item = state.sections[target.dataset.section].causes[Number(target.dataset.index)];
    if (target.dataset.field === 'subcauses') item.subcauses[Number(target.dataset.detailIndex)] = target.value;
    else item.cause = target.value;
    renderDiagram();
  }
}

function addCauseRow(sectionName) {
  state.sections[sectionName].causes.push({ cause: "", subcauses: [""] });
  renderCauseRows(sectionName);
}

function removeCauseRow(sectionName, index) {
  if (state.sections[sectionName].causes.length === 1) {
    state.sections[sectionName].causes[0] = { cause: "", subcauses: [""] };
  } else {
    state.sections[sectionName].causes.splice(index, 1);
  }

  renderCauseRows(sectionName);
  renderDiagram();
}

function persistState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
  flashStatus("Saved locally");
}

function exportState() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = state.analysisDate || new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `cause-effect-diagram-${stamp}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function importState(event) {
  const file = event.target.files?.[0];

  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      state = normalizeState(parsed);
      syncFormFromState();
      renderDiagram();
      persistState();
      flashStatus("Imported");
    } catch (error) {
      window.alert("That file could not be imported. Please choose a valid exported JSON file.");
    }
  };
  reader.readAsText(file);
  importInput.value = "";
}

function resetState() {
  state = structuredClone(defaultState);
  syncFormFromState();
  renderDiagram();
  persistState();
}

function loadState() {
  const raw = localStorage.getItem(storageKey);
  if (!raw) {
    return structuredClone(defaultState);
  }

  try {
    return normalizeState(JSON.parse(raw));
  } catch {
    return structuredClone(defaultState);
  }
}

function normalizeState(source) {
  const next = structuredClone(defaultState);
  next.effect = source?.effect || "";
  next.analysisDate = source?.analysisDate || defaultState.analysisDate;

  sectionNames.forEach((name) => {
    next.sections[name].notes = source?.sections?.[name]?.notes || "";
    const causes = source?.sections?.[name]?.causes;
    if (Array.isArray(causes) && causes.length > 0) {
      next.sections[name].causes = causes.map((item) => ({
        cause: typeof item?.cause === 'string' ? item.cause : '',
        subcauses: Array.isArray(item?.subcauses) && item.subcauses.length
          ? item.subcauses.map(value => typeof value === 'string' ? value : '')
          : [typeof item?.subcause === 'string' ? item.subcause : ''],
      }));
    }
  });

  return next;
}

function flashStatus(text) {
  const existing = document.querySelector(".status-chip");
  if (existing) {
    existing.remove();
  }

  const chip = document.createElement("div");
  chip.className = "status-chip";
  chip.textContent = text;
  document.querySelector(".preview-header").appendChild(chip);

  window.setTimeout(() => chip.remove(), 2200);
}

// Use the same font for measurement and SVG text so wrapping stays inside each card.

function wrapDiagramText(value, maxWidth = 244) {
  const context = document.createElement('canvas').getContext('2d');
  context.font = '16px Arial';
  const paragraphs = String(value).split(/\r?\n/);
  return paragraphs.flatMap(paragraph => {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    const lines = []; let line = '';
    for (const word of words) {
      if (context.measureText((line ? line + ' ' : '') + word).width <= maxWidth) {
        line = (line ? line + ' ' : '') + word; continue;
      }
      if (line) { lines.push(line); line = ''; }
      for (const character of word) {
        if (line && context.measureText(line + character).width > maxWidth) {
          lines.push(line); line = '';
        }
        line += character;
      }
    }
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  });
}
function sectionContent(name) {
  const section = state.sections[name]; const blocks = [];
  if (section.notes.trim()) blocks.push({label:'Context',text:section.notes.trim()});
  section.causes.forEach((item,index) => {
    if (item.cause.trim()) blocks.push({label:'Cause ' + (index + 1),text:item.cause.trim()});
    item.subcauses.forEach((detail, detailIndex) => {
      if (detail.trim()) blocks.push({label:'Detail ' + (index + 1) + '.' + (detailIndex + 1),text:detail.trim()});
    });
  });
  if (!blocks.length) blocks.push({label:'',text:'Add causes here'});
  return blocks.map(block => ({...block,lines:wrapDiagramText((block.label ? block.label + ': ' : '') + block.text)}));
}
function contentHeight(blocks) { return blocks.reduce((height,block) => height + block.lines.length * 23 + 12, 0); }
function renderDiagram() {
  const top = ['Equipment','Process','People'];
  const bottom = ['Materials','Environment','Management'];
  const content = Object.fromEntries(sectionNames.map(name => [name,sectionContent(name)]));
  const rowHeight = names => Math.max(160,...names.map(name => 88 + contentHeight(content[name])));
  const topHeight = rowHeight(top), bottomHeight = rowHeight(bottom);
  const effectLines = wrapDiagramText(state.effect || 'Describe the problem',220);
  const effectHeight = Math.max(150,94 + effectLines.length * 23);
  const clearance = Math.max(90,Math.ceil(effectHeight / 2) + 20);
  const spine = 30 + topHeight + clearance;
  const bottomY = spine + clearance;
  const totalHeight = bottomY + bottomHeight + 30;
  const cards = (names,y,height,isTop) => names.map((name,index) => {
    const x = 30 + index * 316;
    let textY = y + 88;
    const texts = content[name].map(block => {
      const markup = block.lines.map(line => {
        const result = `<text x="${x+18}" y="${textY}" font-size="16" fill="#263e30">${escapeXml(line)}</text>`;
        textY += 23; return result;
      }).join(''); textY += 12; return markup;
    }).join('');
    return `<g class="diagram-category" data-category="${name}">
      <path d="M ${x+140} ${isTop?y+height:y} L ${x+220} ${spine}" stroke="#5e8b7e" stroke-width="3" fill="none"/>
      <rect class="diagram-category-box" x="${x}" y="${y}" width="280" height="${height}" rx="16" fill="#f4faf5" stroke="#9fb9a7"/>
      <text x="${x+18}" y="${y+27}" font-size="12" letter-spacing="2" fill="#467454">CATEGORY</text>
      <text class="diagram-category-title" x="${x+18}" y="${y+55}" font-size="22" font-weight="bold" fill="#163d24">${name}</text>
      ${texts}</g>`;
  }).join('');
  const effectY = spine-effectHeight/2;
  diagramCanvas.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1340 ${totalHeight}" role="img" aria-labelledby="fishbone-title" style="font-family:${diagramFont}">
    <title id="fishbone-title">Cause and effect diagram: ${escapeXml(state.effect || 'Describe the problem')}</title>
    <path d="M 30 ${spine} H 1060" stroke="#355d4f" stroke-width="5"/>
    <polygon points="1040,${spine-14} 1070,${spine} 1040,${spine+14}" fill="#355d4f"/>
    ${cards(top,30,topHeight,true)}${cards(bottom,bottomY,bottomHeight,false)}
    <g class="diagram-effect"><rect x="1070" y="${effectY}" width="250" height="${effectHeight}" rx="16" fill="#163d24"/>
    <text x="1088" y="${effectY+30}" font-size="15" font-weight="bold" fill="#98efa9">EFFECT</text>
    ${effectLines.map((line,index)=>`<text x="1088" y="${effectY+63+index*23}" font-size="16" fill="#fff">${escapeXml(line)}</text>`).join('')}
    <text x="1088" y="${effectY+effectHeight-18}" font-size="13" fill="#c5dfcc">${escapeXml(state.analysisDate)}</text></g>
  </svg>`;
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
