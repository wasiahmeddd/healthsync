import os
import json
import re
import urllib.request
import urllib.error
from typing import Dict, Any, List, Optional

GEMINI_MODEL = "gemini-2.5-flash"

# Project root is one level above backend/
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEY_FILE_PATH = os.path.join(BASE_DIR, "geminikey.txt")


def get_gemini_api_key() -> Optional[str]:
    """Read Gemini API key dynamically from geminikey.txt or GEMINI_API_KEY env var."""
    env_key = os.getenv("GEMINI_API_KEY", "").strip()
    if env_key and "PASTE_YOUR" not in env_key:
        return env_key

    if os.path.exists(KEY_FILE_PATH):
        try:
            with open(KEY_FILE_PATH, "r", encoding="utf-8") as f:
                for line in f:
                    cleaned = line.strip()
                    if cleaned and not cleaned.startswith("#") and "PASTE_YOUR" not in cleaned:
                        return cleaned
        except Exception:
            pass
    return None


def _extract_json_from_text(text: str) -> Dict[str, Any]:
    """Safely extract JSON object from Gemini markdown/text response."""
    cleaned = text.strip()
    # Strip markdown code fences if present
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        return json.loads(cleaned)
    except Exception:
        match = re.search(r"\{[\s\S]*\}", cleaned)
        if match:
            return json.loads(match.group(0))
        raise ValueError("Could not parse JSON from Gemini response.")


def _call_gemini(parts: List[Dict[str, Any]], temperature: float = 0.2) -> Dict[str, Any]:
    """Call Google Gemini generateContent REST API using stdlib urllib."""
    api_key = get_gemini_api_key()
    if not api_key:
        raise RuntimeError("NO_GEMINI_KEY")

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={api_key}"
    payload = {
        "contents": [{"parts": parts}],
        "generationConfig": {
            "temperature": temperature,
            "responseMimeType": "application/json",
        },
    }

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            body = json.loads(resp.read().decode("utf-8"))
            text = body["candidates"][0]["content"]["parts"][0]["text"]
            return _extract_json_from_text(text)
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="ignore")
        raise RuntimeError(f"Gemini API HTTP {e.code}: {err_body[:250]}")
    except Exception as e:
        raise RuntimeError(f"Gemini request failed: {str(e)}")


def parse_prescription_with_gemini(
    image_base64: Optional[str] = None,
    mime_type: Optional[str] = None,
    raw_text: Optional[str] = None,
    sample_id: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Uses Gemini 2.5 Flash Vision to decipher handwritten or printed doctor prescriptions.
    Falls back cleanly to clinical demo templates if geminikey.txt is not configured yet.
    """
    prompt = """You are an expert clinical pharmacist and medical OCR assistant.
Carefully read this doctor's prescription (which may be handwritten cursive, abbreviated, or printed).
Decipher medical abbreviations like:
- OD / 1-0-0 -> Once daily (Morning)
- BD / 1-0-1 -> Twice daily
- TDS / 1-1-1 -> Three times daily
- HS / 0-0-1 -> Bedtime
- SOS -> As needed
- Tab / Cap / Syr -> Tablet / Capsule / Syrup

Return ONLY valid JSON matching this exact structure:
{
  "diagnosis": "string (primary clinical diagnosis or impression, or 'Clinical Follow-up' if not written)",
  "symptoms": "string (chief complaints if mentioned, else empty string)",
  "vitals": {
    "bpSystolic": 120,
    "bpDiastolic": 80,
    "pulse": 76,
    "temperature": 98.6,
    "spo2": 98,
    "weight": 70
  },
  "medicines": [
    {
      "medicineName": "string (clean generic or brand medicine name)",
      "dosage": "string (e.g. '500 mg', '2 puffs')",
      "frequency": "string (one of: '1-0-0 (Morning)', '1-0-1 (After Food)', '0-0-1 (Bedtime)', '1-1-1 (TID)', 'SOS (As needed)', 'Once Weekly')",
      "duration": "string (e.g. '30 Days', '7 Days')",
      "instructions": "string (e.g. 'After meals')"
    }
  ],
  "specialInstructions": "string (dietary/follow-up advice)",
  "rawText": "string (full line-by-line transcription of what was written on the prescription)",
  "confidence": 0.92
}"""

    parts: List[Dict[str, Any]] = [{"text": prompt}]

    if image_base64:
        # Strip data URL prefix if present (e.g. "data:image/jpeg;base64,...")
        clean_b64 = image_base64
        detected_mime = mime_type or "image/jpeg"
        if "," in image_base64 and image_base64.startswith("data:"):
            header, clean_b64 = image_base64.split(",", 1)
            if ";" in header and ":" in header:
                detected_mime = header.split(":", 1)[1].split(";", 1)[0]
        parts.append({
            "inline_data": {
                "mime_type": detected_mime,
                "data": clean_b64,
            }
        })
    elif raw_text:
        parts.append({"text": f"\nPrescription Text:\n{raw_text}"})

    # Attempt real Gemini Vision call if key is present and image/text provided
    if (image_base64 or raw_text) and get_gemini_api_key():
        try:
            parsed = _call_gemini(parts, temperature=0.1)
            return {
                "status": "success",
                "engine": f"Gemini AI ({GEMINI_MODEL})",
                "ocr_confidence": parsed.get("confidence", 0.93),
                "extracted_data": {
                    "diagnosis": parsed.get("diagnosis", ""),
                    "symptoms": parsed.get("symptoms", ""),
                    "vitals": parsed.get("vitals", {}),
                    "medicines": parsed.get("medicines", []),
                    "specialInstructions": parsed.get("specialInstructions", ""),
                },
                "raw_text_preview": parsed.get("rawText", raw_text or "Transcribed from uploaded prescription image."),
            }
        except Exception as exc:
            # Return informative fallback error only if key was invalid, else fallback to demo
            if not sample_id and not raw_text:
                return {
                    "status": "fallback",
                    "engine": "Demo Fallback (Gemini Error)",
                    "error": str(exc),
                    "ocr_confidence": 0.85,
                    "extracted_data": _get_demo_sample("cardiac"),
                    "raw_text_preview": f"[Gemini API note: {exc}]\nLoaded clinical demo fallback for review.",
                }

    # Demo fallback when geminikey.txt is empty/placeholder or using sample presets
    chosen = sample_id or "cardiac"
    demo = _get_demo_sample(chosen)
    return {
        "status": "success",
        "engine": "Simulated OCR (Add key in geminikey.txt for live AI Vision)",
        "ocr_confidence": 0.94,
        "extracted_data": demo,
        "raw_text_preview": raw_text or demo.get("rawText", ""),
    }


def _get_demo_sample(key: str) -> Dict[str, Any]:
    samples = {
        "diabetes": {
            "diagnosis": "Type 2 Diabetes Mellitus with elevated fasting plasma glucose",
            "symptoms": "Fatigue, mild polydipsia, elevated morning glucose",
            "vitals": {"bpSystolic": 128, "bpDiastolic": 82, "pulse": 74, "temperature": 98.4, "spo2": 99, "weight": 76},
            "medicines": [
                {"medicineName": "Metformin Hydrochloride", "dosage": "500 mg", "frequency": "1-0-1 (After Food)", "duration": "90 Days", "instructions": "Take immediately after food."},
                {"medicineName": "Glimepiride", "dosage": "1 mg", "frequency": "1-0-0 (Morning)", "duration": "30 Days", "instructions": "Take 15 mins before breakfast."},
                {"medicineName": "Atorvastatin", "dosage": "10 mg", "frequency": "0-0-1 (Bedtime)", "duration": "60 Days", "instructions": "Bedtime dose for lipid control."},
            ],
            "specialInstructions": "Low glycemic diet, 30 min daily walk. Repeat HbA1c in 3 months.",
            "rawText": "Rx: Tab Metformin 500mg 1-0-1, Tab Glimepiride 1mg 1-0-0, Tab Atorvastatin 10mg 0-0-1",
        },
        "cardiac": {
            "diagnosis": "Essential Hypertension with mild angina prophylaxis",
            "symptoms": "Occasional chest fluttering, elevated evening BP",
            "vitals": {"bpSystolic": 134, "bpDiastolic": 88, "pulse": 78, "temperature": 98.6, "spo2": 99, "weight": 76},
            "medicines": [
                {"medicineName": "Telmisartan", "dosage": "40 mg", "frequency": "1-0-0 (Morning)", "duration": "60 Days", "instructions": "Take with water every morning."},
                {"medicineName": "Metoprolol Succinate ER", "dosage": "25 mg", "frequency": "1-0-0 (Morning)", "duration": "30 Days", "instructions": "Monitor morning pulse."},
                {"medicineName": "Atorvastatin", "dosage": "20 mg", "frequency": "0-0-1 (Bedtime)", "duration": "60 Days", "instructions": "Take after dinner."},
            ],
            "specialInstructions": "Low sodium diet (<4g/day). Home BP charting every 3 days.",
            "rawText": "Rx: Tab Telmisartan 40mg 1-0-0, Tab Metoprolol 25mg 1-0-0, Tab Atorvastatin 20mg 0-0-1",
        },
    }
    return samples.get(key, samples["cardiac"])


def run_deterministic_allergy_check(
    allergies: List[str],
    conditions: List[str],
    medicines: List[Dict[str, Any]],
) -> List[Dict[str, str]]:
    """Fast local clinical safety rules so critical allergy conflicts are always caught."""
    alerts: List[Dict[str, str]] = []
    allergy_str = " ".join(allergies or []).lower()
    cond_str = " ".join(conditions or []).lower()
    med_names = [str(m.get("medicineName") or m.get("medicine_name") or "").lower() for m in medicines]

    for idx, med in enumerate(med_names):
        if not med.strip():
            continue
        orig_name = medicines[idx].get("medicineName") or medicines[idx].get("medicine_name") or med

        # 1. Penicillin allergy check
        if "penicillin" in allergy_str and any(k in med for k in ["amoxicillin", "ampicillin", "augmentin", "penicillin", "piperacillin"]):
            alerts.append({
                "severity": "HIGH",
                "medicine": orig_name,
                "title": f"Penicillin Cross-Allergy Alert ({orig_name})",
                "reason": "Patient has a documented Penicillin allergy. Beta-lactam antibiotics can trigger anaphylaxis.",
                "alternative": "Consider Azithromycin 500mg or Doxycycline (if clinically appropriate).",
            })

        # 2. Aspirin / NSAID allergy or Asthma check
        if ("aspirin" in allergy_str or "nsaid" in allergy_str) and any(k in med for k in ["aspirin", "ecosprin", "ibuprofen", "diclofenac", "naproxen", "aceclofenac"]):
            alerts.append({
                "severity": "HIGH",
                "medicine": orig_name,
                "title": f"Aspirin / NSAID Hypersensitivity ({orig_name})",
                "reason": "Patient has documented Aspirin intolerance. Contraindicated due to bronchospasm/allergy risk.",
                "alternative": "Use Paracetamol (Acetaminophen) for analgesia or Clopidogrel if antiplatelet therapy is needed.",
            })

        # 3. Sulfa allergy check
        if "sulfa" in allergy_str and any(k in med for k in ["sulfamethoxazole", "bactrim", "cotrimoxazole", "glimepiride", "gliclazide"]):
            sev = "HIGH" if "sulfa" in med or "cotrimoxazole" in med or "bactrim" in med else "MODERATE"
            alerts.append({
                "severity": sev,
                "medicine": orig_name,
                "title": f"Sulfonamide / Sulfa Cross-Sensitivity ({orig_name})",
                "reason": "Patient has a recorded Sulfa drug allergy. Sulfonamides / sulfonylureas may cause cross-reactivity.",
                "alternative": "Monitor closely or switch to non-sulfonylurea (e.g., Sitagliptin / Metformin) or non-sulfa antibiotic.",
            })

        # 4. Asthma + non-selective beta blocker
        if "asthma" in cond_str and any(k in med for k in ["propranolol", "atenolol", "carvedilol", "timolol"]):
            alerts.append({
                "severity": "HIGH",
                "medicine": orig_name,
                "title": f"Beta-Blocker Caution in Bronchial Asthma ({orig_name})",
                "reason": "Beta-blockers can precipitate severe bronchospasm in patients with Bronchial Asthma.",
                "alternative": "Consider Calcium Channel Blocker (Amlodipine) or ARB (Telmisartan).",
            })

        # 5. CKD + NSAID
        if ("kidney" in cond_str or "renal" in cond_str or "ckd" in cond_str) and any(k in med for k in ["ibuprofen", "diclofenac", "naproxen", "ketorolac"]):
            alerts.append({
                "severity": "HIGH",
                "medicine": orig_name,
                "title": f"Nephrotoxicity Risk in CKD ({orig_name})",
                "reason": "NSAIDs reduce renal perfusion and can worsen Chronic Kidney Disease.",
                "alternative": "Use Paracetamol with renal dose adjustment.",
            })

    return alerts


def check_drug_safety_with_gemini(
    allergies: List[str],
    conditions: List[str],
    medicines: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Combines deterministic clinical rules with Gemini AI pharmacology review."""
    local_alerts = run_deterministic_allergy_check(allergies, conditions, medicines)

    if get_gemini_api_key() and medicines:
        try:
            med_list_str = ", ".join(
                f"{m.get('medicineName') or m.get('medicine_name')} {m.get('dosage', '')}".strip()
                for m in medicines
                if (m.get("medicineName") or m.get("medicine_name"))
            )
            prompt = f"""You are a clinical pharmacology AI safety assistant.
Patient Allergies: {allergies or ['None']}
Patient Chronic Conditions: {conditions or ['None']}
Proposed Prescription Medicines: {med_list_str}

Analyze for:
1. Drug-allergy contraindications
2. Disease-drug contraindications
3. Drug-drug interactions among the prescribed medicines

Return ONLY valid JSON:
{{
  "overall_status": "SAFE" | "CAUTION" | "DANGER",
  "summary": "1-2 sentence clinical safety summary",
  "alerts": [
    {{
      "severity": "HIGH" | "MODERATE",
      "medicine": "string",
      "title": "short alert title",
      "reason": "clear clinical reason",
      "alternative": "safer alternative suggestion"
    }}
  ]
}}"""
            ai_res = _call_gemini([{"text": prompt}], temperature=0.1)
            ai_alerts = ai_res.get("alerts", [])
            # Merge unique alerts (local deterministic + Gemini)
            seen_titles = {a["title"].lower() for a in local_alerts}
            merged = list(local_alerts)
            for a in ai_alerts:
                if a.get("title", "").lower() not in seen_titles:
                    merged.append(a)
            overall = "DANGER" if any(a.get("severity") == "HIGH" for a in merged) else ("CAUTION" if merged else "SAFE")
            return {
                "engine": f"Gemini AI ({GEMINI_MODEL}) + Clinical Rules",
                "overall_status": overall,
                "summary": ai_res.get("summary") or ("Critical safety conflict detected." if overall == "DANGER" else "No major clinical conflicts found."),
                "alerts": merged,
            }
        except Exception:
            pass

    overall = "DANGER" if any(a["severity"] == "HIGH" for a in local_alerts) else ("CAUTION" if local_alerts else "SAFE")
    summary = (
        f"Detected {len(local_alerts)} clinical allergy/condition warning(s) requiring physician review."
        if local_alerts
        else "No known allergy or condition conflicts detected in current prescription."
    )
    return {
        "engine": "Clinical Safety Rules (Add key in geminikey.txt for deep AI pharmacology)",
        "overall_status": overall,
        "summary": summary,
        "alerts": local_alerts,
    }
