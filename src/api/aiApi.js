// ==============================================================================
// HealthSync AI API Layer
// Connects to FastAPI Gemini Vision OCR & Clinical Safety endpoints
// with automatic local fallback if the Python backend is offline.
// ==============================================================================

const runLocalSafetyRules = (allergies = [], conditions = [], medicines = []) => {
  const alerts = [];
  const allergyStr = (Array.isArray(allergies) ? allergies.join(' ') : String(allergies || '')).toLowerCase();
  const condStr = (Array.isArray(conditions) ? conditions.join(' ') : String(conditions || '')).toLowerCase();

  for (const med of medicines) {
    const rawName = med.medicineName || med.medicine_name || '';
    const lower = rawName.toLowerCase().trim();
    if (!lower) continue;

    if (allergyStr.includes('penicillin') && ['amoxicillin', 'ampicillin', 'augmentin', 'penicillin', 'piperacillin'].some(k => lower.includes(k))) {
      alerts.push({
        severity: 'HIGH',
        medicine: rawName,
        title: `Penicillin Cross-Allergy Alert (${rawName})`,
        reason: 'Patient has a documented Penicillin allergy. Beta-lactam antibiotics pose a high hypersensitivity risk.',
        alternative: 'Consider Azithromycin 500mg or Doxycycline.',
      });
    }

    if ((allergyStr.includes('aspirin') || allergyStr.includes('nsaid')) && ['aspirin', 'ecosprin', 'ibuprofen', 'diclofenac', 'naproxen', 'aceclofenac'].some(k => lower.includes(k))) {
      alerts.push({
        severity: 'HIGH',
        medicine: rawName,
        title: `Aspirin / NSAID Hypersensitivity (${rawName})`,
        reason: 'Patient has a documented Aspirin intolerance. Risk of bronchospasm or severe allergic reaction.',
        alternative: 'Use Paracetamol (Acetaminophen) or Clopidogrel if antiplatelet therapy is needed.',
      });
    }

    if (allergyStr.includes('sulfa') && ['sulfamethoxazole', 'bactrim', 'cotrimoxazole', 'glimepiride', 'gliclazide'].some(k => lower.includes(k))) {
      const high = lower.includes('sulfa') || lower.includes('bactrim') || lower.includes('cotrimoxazole');
      alerts.push({
        severity: high ? 'HIGH' : 'MODERATE',
        medicine: rawName,
        title: `Sulfa Cross-Sensitivity Alert (${rawName})`,
        reason: 'Patient has a recorded Sulfa drug allergy. Sulfonamides / sulfonylureas may trigger cross-reactivity.',
        alternative: 'Consider Metformin / Sitagliptin or non-sulfa antibiotic.',
      });
    }

    if (condStr.includes('asthma') && ['propranolol', 'atenolol', 'carvedilol', 'timolol'].some(k => lower.includes(k))) {
      alerts.push({
        severity: 'HIGH',
        medicine: rawName,
        title: `Beta-Blocker Contraindication in Asthma (${rawName})`,
        reason: 'Beta-blockers can trigger acute bronchospasm in patients with Bronchial Asthma.',
        alternative: 'Consider Amlodipine or Telmisartan.',
      });
    }

    if ((condStr.includes('kidney') || condStr.includes('renal') || condStr.includes('ckd')) && ['ibuprofen', 'diclofenac', 'naproxen', 'ketorolac'].some(k => lower.includes(k))) {
      alerts.push({
        severity: 'HIGH',
        medicine: rawName,
        title: `Nephrotoxicity Risk in CKD (${rawName})`,
        reason: 'NSAIDs reduce renal blood flow and can worsen Chronic Kidney Disease.',
        alternative: 'Use Paracetamol with renal dose monitoring.',
      });
    }
  }

  return alerts;
};

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export const aiApi = {
  scanPrescription: async ({ imageBase64 = null, mimeType = null, rawText = null, sampleId = null }) => {
    try {
      const res = await fetch(`${API_BASE}/api/doctor/scan-prescription`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_base64: imageBase64,
          mime_type: mimeType,
          raw_text: rawText,
          sample_id: sampleId,
        }),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Backend offline -> handled cleanly by component fallback
    }
    return null;
  },

  checkDrugSafetyLocal: runLocalSafetyRules,

  checkDrugSafetyWithAI: async ({ allergies = [], chronicConditions = [], medicines = [] }) => {
    const cleanAllergies = Array.isArray(allergies) ? allergies : [String(allergies || '')];
    const cleanConditions = Array.isArray(chronicConditions) ? chronicConditions : [String(chronicConditions || '')];

    try {
      const res = await fetch(`${API_BASE}/api/doctor/check-interactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          allergies: cleanAllergies,
          chronic_conditions: cleanConditions,
          medicines,
        }),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Fallback to local clinical rules if Python backend is not running
    }

    const alerts = runLocalSafetyRules(cleanAllergies, cleanConditions, medicines);
    const overall = alerts.some(a => a.severity === 'HIGH') ? 'DANGER' : alerts.length > 0 ? 'CAUTION' : 'SAFE';
    return {
      engine: 'Local Clinical Safety Rules (Start Python backend + geminikey.txt for Gemini AI)',
      overall_status: overall,
      summary: alerts.length
        ? `Detected ${alerts.length} clinical allergy/condition warning(s) requiring physician review.`
        : 'No known allergy or condition conflicts detected in current prescription.',
      alerts,
    };
  },
};
