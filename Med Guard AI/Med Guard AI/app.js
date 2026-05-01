// ─── STATE ───────────────────────────────────
const state = {
  step: 1,
  files: [],
  history: JSON.parse(localStorage.getItem('medigude_history') || '[]'),
  currentResult: null
};

// ─── NAVIGATION ──────────────────────────────
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const section = btn.dataset.section;
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const mainEl    = document.querySelector('.app-main');
    const historyEl = document.getElementById('historySection');
    const aboutEl   = document.getElementById('aboutSection');

    mainEl.style.display    = 'none';
    historyEl.classList.add('hidden');
    aboutEl.classList.add('hidden');

    if (section === 'assess') {
      mainEl.style.display = '';
    } else if (section === 'history') {
      historyEl.classList.remove('hidden');
      renderHistory();
    } else if (section === 'about') {
      aboutEl.classList.remove('hidden');
    }
  });
});

// ─── STEP NAVIGATION ─────────────────────────
function goToStep(n) {
  document.querySelectorAll('.form-step').forEach(s => s.classList.remove('active'));
  document.getElementById(`step${n}`).classList.add('active');

  document.querySelectorAll('.step').forEach(s => {
    const num = parseInt(s.dataset.step);
    s.classList.remove('active', 'done');
    if (num === n) s.classList.add('active');
    else if (num < n) s.classList.add('done');
  });

  state.step = n;
}

// ─── PAIN LABEL ──────────────────────────────
function updatePainLabel(v) {
  document.getElementById('painValue').textContent = v;
}

// ─── FILE HANDLING ───────────────────────────
function handleDragOver(e) {
  e.preventDefault();
  document.getElementById('uploadArea').classList.add('drag-over');
}
function handleDragLeave(e) {
  document.getElementById('uploadArea').classList.remove('drag-over');
}
function handleDrop(e) {
  e.preventDefault();
  document.getElementById('uploadArea').classList.remove('drag-over');
  handleFileSelect(e.dataTransfer.files);
}
function handleFileSelect(files) {
  Array.from(files).forEach(f => {
    if (f.size > 10 * 1024 * 1024) {
      alert(`${f.name} exceeds 10MB limit.`); return;
    }
    if (!state.files.find(x => x.name === f.name && x.size === f.size)) {
      state.files.push(f);
    }
  });
  renderFilePreviews();
}
function removeFile(idx) {
  state.files.splice(idx, 1);
  renderFilePreviews();
}
function renderFilePreviews() {
  const list = document.getElementById('filePreviewList');
  list.innerHTML = '';
  state.files.forEach((f, i) => {
    const item = document.createElement('div');
    item.className = 'file-preview-item';
    const isImg = f.type.startsWith('image/');
    const size  = f.size < 1024*1024 ? `${(f.size/1024).toFixed(0)} KB` : `${(f.size/(1024*1024)).toFixed(1)} MB`;
    if (isImg) {
      const url = URL.createObjectURL(f);
      item.innerHTML = `
        <img src="${url}" class="fp-thumb" alt="${f.name}" />
        <div class="fp-info">
          <div class="fp-name">${f.name}</div>
          <div class="fp-size">${size}</div>
        </div>
        <button class="fp-remove" onclick="removeFile(${i})">✕</button>`;
    } else {
      item.innerHTML = `
        <div class="fp-icon">📄</div>
        <div class="fp-info">
          <div class="fp-name">${f.name}</div>
          <div class="fp-size">${size}</div>
        </div>
        <button class="fp-remove" onclick="removeFile(${i})">✕</button>`;
    }
    list.appendChild(item);
  });
}

// ─── FILE → BASE64 ────────────────────────────
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload  = () => resolve(r.result.split(',')[1]);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

// ─── BMI CALCULATION ─────────────────────────
function calcBMI(h, w) {
  if (!h || !w) return null;
  const bmi = w / ((h / 100) ** 2);
  let cat = '';
  if (bmi < 18.5) cat = 'Underweight';
  else if (bmi < 25) cat = 'Normal';
  else if (bmi < 30) cat = 'Overweight';
  else cat = 'Obese';
  return { value: bmi.toFixed(1), category: cat };
}

// ─── ANALYSIS ────────────────────────────────
async function startAnalysis() {
  const name       = document.getElementById('userName').value.trim();
  const age        = document.getElementById('userAge').value;
  const gender     = document.getElementById('userGender').value;
  const height     = document.getElementById('userHeight').value;
  const weight     = document.getElementById('userWeight').value;
  const conditions = document.getElementById('userConditions').value.trim();
  const symptoms   = document.getElementById('userSymptoms').value.trim();
  const duration   = document.getElementById('symptomDuration').value;
  const pain       = document.getElementById('painLevel').value;
  const temp       = document.getElementById('userTemp').value;
  const bp         = document.getElementById('userBP').value;
  const reportNotes= document.getElementById('reportNotes').value.trim();

  if (!symptoms) {
    alert('Please describe your symptoms before analysing.');
    goToStep(2); return;
  }

  // Show results panel loading
  document.getElementById('resultsEmpty').style.display   = 'none';
  document.getElementById('resultsLoading').style.display = 'flex';
  document.getElementById('resultsContent').style.display = 'none';

  // Build message content
  const userContent = [];

  // Add uploaded images
  for (const f of state.files) {
    if (f.type.startsWith('image/')) {
      const b64 = await fileToBase64(f);
      userContent.push({
        type: 'image',
        source: { type: 'base64', media_type: f.type, data: b64 }
      });
    }
  }

  const bmi = calcBMI(height, weight);

  const promptText = `You are MediGuide AI — a responsible, empathetic, and thorough AI health assistant. Your role is to provide personalised, safe, and actionable health guidance based on the user's symptoms and reports.

PATIENT PROFILE:
- Name: ${name || 'Anonymous'}
- Age: ${age || 'Not provided'} years
- Gender: ${gender || 'Not specified'}
- Height: ${height ? height + ' cm' : 'Not provided'} | Weight: ${weight ? weight + ' kg' : 'Not provided'}
- BMI: ${bmi ? `${bmi.value} (${bmi.category})` : 'Not calculated'}
- Known conditions / allergies: ${conditions || 'None mentioned'}

CURRENT COMPLAINT:
- Symptoms: ${symptoms}
- Duration: ${duration || 'Not specified'}
- Pain level: ${pain}/10
- Temperature: ${temp ? temp + ' °F' : 'Not measured'}
- Blood Pressure: ${bp || 'Not provided'}
- Additional report notes: ${reportNotes || 'None'}
${state.files.length ? `- Uploaded ${state.files.length} file(s) for analysis (images above if any)` : ''}

INSTRUCTIONS:
Return a JSON object ONLY (no markdown, no explanation outside the JSON) with this exact structure:

{
  "urgency": "mild" | "moderate" | "critical",
  "urgencyMessage": "One sentence summary for the urgency banner",
  "showDoctorModal": true | false,
  "doctorModalReason": "Reason to show modal if urgency is critical",
  "possibleConditions": [
    { "name": "Condition name", "likelihood": "likely" | "possible" | "minor", "description": "Brief description" }
  ],
  "overview": {
    "assessment": "2–3 paragraph personalised assessment of the patient's situation",
    "warningSignsToWatch": ["sign1", "sign2"],
    "immediateActions": ["action1", "action2"]
  },
  "diet": {
    "recommended": [
      { "emoji": "🥗", "item": "Food/drink name", "reason": "Why it helps" }
    ],
    "avoid": [
      { "emoji": "🚫", "item": "Food/drink to avoid", "reason": "Why to avoid" }
    ],
    "hydration": "Specific hydration advice",
    "mealPlan": "Brief 1–2 sentence meal plan suggestion"
  },
  "medicines": [
    {
      "emoji": "💊",
      "name": "Medicine name (generic)",
      "dosage": "Dose and frequency",
      "purpose": "What it treats",
      "warning": "Key caution or contraindication"
    }
  ],
  "prescriptionNote": "Paragraph about consulting a doctor before taking any medication",
  "doctorSpecialty": "Which type of doctor to consult if needed",
  "followUpIn": "When to follow up (e.g. '3 days' or 'immediately')"
}

Be medically accurate, compassionate, and thorough. Always include the prescriptionNote advising to consult a real doctor. For critical cases, always set showDoctorModal to true.`;

  userContent.push({ type: 'text', text: promptText });

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        messages: [{ role: 'user', content: userContent }]
      })
    });

    const data = await response.json();
    const raw  = data.content.map(i => i.text || '').join('');

    let result;
    try {
      const cleaned = raw.replace(/```json|```/g, '').trim();
      result = JSON.parse(cleaned);
    } catch {
      result = buildFallbackResult(symptoms, pain);
    }

    state.currentResult = result;
    saveToHistory({ name, age, gender, symptoms, duration, urgency: result.urgency });
    renderResults(result, { name, age, gender, height, weight, conditions });

  } catch (err) {
    console.error(err);
    const result = buildFallbackResult(symptoms, pain);
    state.currentResult = result;
    saveToHistory({ name, age, gender, symptoms, duration, urgency: result.urgency });
    renderResults(result, { name, age, gender, height, weight, conditions });
  }
}

// ─── FALLBACK RESULT ─────────────────────────
function buildFallbackResult(symptoms, pain) {
  return {
    urgency: parseInt(pain) >= 7 ? 'moderate' : 'mild',
    urgencyMessage: parseInt(pain) >= 7
      ? 'Moderate discomfort noted — monitor symptoms closely.'
      : 'Symptoms appear mild — general guidance provided below.',
    showDoctorModal: false,
    doctorModalReason: '',
    possibleConditions: [
      { name: 'General Discomfort', likelihood: 'possible', description: 'Based on described symptoms.' }
    ],
    overview: {
      assessment: `Based on your description — "${symptoms}" — you appear to be experiencing some level of discomfort. While I was unable to fully process your data at this time, below is general guidance. Please consult a doctor for an accurate diagnosis.`,
      warningSignsToWatch: ['Worsening pain', 'High fever (>102°F)', 'Difficulty breathing'],
      immediateActions: ['Rest adequately', 'Stay hydrated', 'Monitor symptoms closely']
    },
    diet: {
      recommended: [
        { emoji: '💧', item: 'Water & electrolytes', reason: 'Maintains hydration and supports recovery' },
        { emoji: '🍲', item: 'Light soups and broths', reason: 'Easy to digest and nourishing' },
        { emoji: '🍌', item: 'Bananas and mild fruits', reason: 'Gentle on the stomach, provide energy' }
      ],
      avoid: [
        { emoji: '🍔', item: 'Heavy / fried foods', reason: 'Harder to digest when unwell' },
        { emoji: '☕', item: 'Excess caffeine', reason: 'Can worsen dehydration' }
      ],
      hydration: 'Drink at least 8–10 glasses of water per day.',
      mealPlan: 'Stick to light, easily digestible meals every 3–4 hours. Avoid skipping meals.'
    },
    medicines: [
      {
        emoji: '💊', name: 'Paracetamol (Acetaminophen)',
        dosage: '500mg every 6–8 hours as needed',
        purpose: 'Relieves mild to moderate pain and fever',
        warning: 'Do not exceed 4g/day. Avoid with liver conditions.'
      }
    ],
    prescriptionNote: 'The above medicines are general OTC suggestions only. Always consult a licensed physician before starting any medication, especially if you have existing conditions or are taking other drugs.',
    doctorSpecialty: 'General Practitioner (GP)',
    followUpIn: '3 days if no improvement'
  };
}

// ─── RENDER RESULTS ───────────────────────────
function renderResults(r, profile) {
  document.getElementById('resultsLoading').style.display = 'none';
  document.getElementById('resultsContent').style.display = 'block';

  // Urgency banner
  const banner = document.getElementById('urgencyBanner');
  const icons  = { critical: '🚨', moderate: '⚠️', mild: '✅' };
  banner.className = `urgency-banner ${r.urgency}`;
  banner.innerHTML = `<span style="font-size:1.2rem">${icons[r.urgency]}</span> <strong>${r.urgency.toUpperCase()}:</strong> ${r.urgencyMessage}`;

  // Doctor modal
  if (r.showDoctorModal) {
    document.getElementById('modalReason').textContent = r.doctorModalReason;
    document.getElementById('doctorModal').style.display = 'flex';
  }

  // Summary card
  const bmi = calcBMI(profile.height, profile.weight);
  const genderEmoji = profile.gender === 'female' ? '👩' : profile.gender === 'male' ? '👨' : '🧑';
  document.getElementById('summaryCard').innerHTML = `
    <div class="summary-avatar">${genderEmoji}</div>
    <div class="summary-info">
      <div class="summary-name">${profile.name || 'Patient'}</div>
      <div class="summary-meta">
        ${profile.age ? profile.age + ' yrs' : ''} ${profile.gender ? '· ' + profile.gender : ''}
        ${profile.conditions ? '· ' + profile.conditions : ''}
      </div>
      <div class="summary-meta" style="margin-top:6px">
        🩺 Consult: <strong>${r.doctorSpecialty}</strong> &nbsp;·&nbsp; 
        📅 Follow-up: <strong>${r.followUpIn}</strong>
      </div>
    </div>
    ${bmi ? `<div class="summary-bmi-badge"><div style="font-size:.7rem;opacity:.8">BMI</div><strong>${bmi.value}</strong><div style="font-size:.68rem;opacity:.8">${bmi.category}</div></div>` : ''}
  `;

  // ── Overview Tab ──
  const conditionTags = r.possibleConditions.map(c =>
    `<span class="diagnosis-tag tag-${c.likelihood}">${c.name}</span>`
  ).join('');

  const warnings = r.overview.warningSignsToWatch.map(w => `<li>🔴 ${w}</li>`).join('');
  const actions  = r.overview.immediateActions.map(a => `<li>✅ ${a}</li>`).join('');

  document.getElementById('tab-overview').innerHTML = `
    <div class="result-card">
      <h4>🔍 Possible Conditions</h4>
      <div style="margin-bottom:10px">${conditionTags}</div>
      ${r.possibleConditions.map(c => `<p style="margin-bottom:6px"><strong>${c.name}:</strong> ${c.description}</p>`).join('')}
    </div>
    <div class="result-card">
      <h4>📋 Clinical Assessment</h4>
      <p>${r.overview.assessment.replace(/\n/g, '<br/>')}</p>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      <div class="result-card mb-0">
        <h4>⚠️ Warning Signs</h4>
        <ul>${warnings}</ul>
      </div>
      <div class="result-card mb-0">
        <h4>⚡ Immediate Actions</h4>
        <ul>${actions}</ul>
      </div>
    </div>
  `;

  // ── Diet Tab ──
  const recItems  = r.diet.recommended.map(d =>
    `<div class="diet-item"><span class="di-icon">${d.emoji}</span><div><strong>${d.item}</strong><br/><span style="font-size:.78rem;color:var(--text-muted)">${d.reason}</span></div></div>`
  ).join('');
  const avoidItems = r.diet.avoid.map(d =>
    `<div class="diet-item"><span class="di-icon">${d.emoji}</span><div><strong>${d.item}</strong><br/><span style="font-size:.78rem;color:var(--text-muted)">${d.reason}</span></div></div>`
  ).join('');

  document.getElementById('tab-diet').innerHTML = `
    <div class="diet-grid">
      <div class="diet-card">
        <h5>✅ Recommended Foods</h5>
        ${recItems}
      </div>
      <div class="diet-card">
        <h5>🚫 Foods to Avoid</h5>
        ${avoidItems}
      </div>
    </div>
    <div class="result-card" style="margin-top:14px">
      <h4>💧 Hydration</h4>
      <p>${r.diet.hydration}</p>
    </div>
    <div class="result-card">
      <h4>🍽️ Meal Plan</h4>
      <p>${r.diet.mealPlan}</p>
    </div>
  `;

  // ── Medicines Tab ──
  const medItems = r.medicines.map(m => `
    <div class="med-item">
      <div class="med-badge">${m.emoji}</div>
      <div>
        <div class="med-name">${m.name}</div>
        <div class="med-detail">📏 ${m.dosage}</div>
        <div class="med-detail">🎯 ${m.purpose}</div>
        ${m.warning ? `<div class="med-warn">⚠️ ${m.warning}</div>` : ''}
      </div>
    </div>
  `).join('');

  document.getElementById('tab-meds').innerHTML = `
    <div class="result-card">
      <h4>💊 Suggested Medicines</h4>
      ${medItems}
    </div>
    <div class="result-card" style="background:var(--warn-light);border-color:rgba(201,123,46,.3)">
      <h4 style="color:var(--warn)">🩺 Prescription Notice</h4>
      <p>${r.prescriptionNote}</p>
    </div>
  `;
}

// ─── TAB SWITCHING ────────────────────────────
document.addEventListener('click', e => {
  if (!e.target.classList.contains('rtab')) return;
  activateTab(e.target.dataset.tab);
});
function activateTab(tabId) {
  document.querySelectorAll('.rtab').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tabId);
  });
  document.querySelectorAll('.rtab-content').forEach(c => {
    c.classList.toggle('active', c.id === `tab-${tabId}`);
  });
}

// ─── MODAL ───────────────────────────────────
function closeModal() {
  document.getElementById('doctorModal').style.display = 'none';
}

// ─── HISTORY ─────────────────────────────────
function saveToHistory(entry) {
  const record = {
    ...entry,
    date: new Date().toLocaleString(),
    id: Date.now()
  };
  state.history.unshift(record);
  if (state.history.length > 20) state.history.pop();
  localStorage.setItem('medigude_history', JSON.stringify(state.history));
}

function renderHistory() {
  const list = document.getElementById('historyList');
  if (!state.history.length) {
    list.innerHTML = `<p style="color:var(--text-muted);font-size:.9rem">No assessments yet. Complete your first health assessment to see history here.</p>`;
    return;
  }
  list.innerHTML = state.history.map(h => `
    <div class="history-item">
      <div class="hi-urgency ${h.urgency || 'mild'}"></div>
      <div class="hi-info">
        <div class="hi-name">${h.name || 'Anonymous'} · ${h.age ? h.age + ' yrs' : ''} ${h.gender ? '(' + h.gender + ')' : ''}</div>
        <div class="hi-date">📅 ${h.date}</div>
        <div class="hi-symptoms">${(h.symptoms || '').substring(0, 100)}${(h.symptoms || '').length > 100 ? '…' : ''}</div>
      </div>
      <span class="hi-badge ${h.urgency || 'mild'}">${(h.urgency || 'mild').toUpperCase()}</span>
    </div>
  `).join('');
}

// ─── INIT ─────────────────────────────────────
(function init() {
  const historyBtn = document.querySelector('[data-section="history"]');
  if (state.history.length && historyBtn) {
    historyBtn.textContent = `History (${state.history.length})`;
  }
})();
