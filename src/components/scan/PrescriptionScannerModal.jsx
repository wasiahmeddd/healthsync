import React, { useState, useRef } from 'react';
import { aiApi } from '../../api';
import {
  Upload, FileText, CheckCircle2, Loader2, Sparkles,
  AlertCircle, X, ArrowRight, Eye, Image as ImageIcon
} from 'lucide-react';

const SAMPLE_OCR_DATA = {
  diabetes: {
    title: 'Dr. Sneha Patel - Endocrine Clinic Rx',
    rawText: `APOLLO HOSPITALS BANGALORE - OUTPATIENT PRESCRIPTION
Date: 04-Nov-2026 | Dept: Endocrinology
Patient: Rahul Verma | ID: ML-PAT-1001 | Age: 34 M
Vitals: BP: 128/82 mmHg | Pulse: 74 bpm | Wt: 76 kg
Diagnosis: Type 2 Diabetes Mellitus (Uncontrolled Fasting)
Rx:
1. Tab Metformin HCl 500mg - 1-0-1 - 90 Days (After meals)
2. Tab Glimepiride 1mg - 1-0-0 - 30 Days (Before breakfast)
3. Tab Atorvastatin 10mg - 0-0-1 - 60 Days (Night)
Advice: Low glycemic diet, 30 min daily brisk walk. Repeat HbA1c in 3 months.`,
    parsed: {
      diagnosis: 'Type 2 Diabetes Mellitus with elevated fasting plasma glucose',
      symptoms: 'Fatigue, mild polydipsia, high morning sugars',
      vitals: { bpSystolic: 128, bpDiastolic: 82, pulse: 74, temperature: 98.4, spo2: 99, weight: 76 },
      medicines: [
        { medicineName: 'Metformin Hydrochloride', dosage: '500 mg', frequency: '1-0-1 (After Food)', duration: '90 Days', instructions: 'Take immediately after food.' },
        { medicineName: 'Glimepiride', dosage: '1 mg', frequency: '1-0-0 (Morning)', duration: '30 Days', instructions: 'Take 15 mins before breakfast.' },
        { medicineName: 'Atorvastatin', dosage: '10 mg', frequency: '0-0-1 (Bedtime)', duration: '60 Days', instructions: 'Bedtime dose for lipid control.' },
      ],
      specialInstructions: 'Strict low glycemic index diet. Repeat HbA1c in 12 weeks.',
    },
  },
  cardio: {
    title: 'Cardiology Follow-up Script (Apollo BLR)',
    rawText: `DEPARTMENT OF CARDIOLOGY - APOLLO CLINIC
Date: 04-Nov-2026 | Dr. Priya Sharma
Patient: Rahul Verma | Ref: Palpitations & BP review
Vitals: BP 134/88 | HR 78 | SpO2 99%
Impression: Mild Essential Hypertension with sinus rhythm
Prescription:
1. Tab Telmisartan 40mg - 1-0-0 - 60 Days
2. Tab Metoprolol Succinate 25mg - 1-0-0 - 30 Days
3. Tab Aspirin 75mg - 0-1-0 - 60 Days
Instructions: Salt restriction < 4g/day. Home BP charting.`,
    parsed: {
      diagnosis: 'Essential Hypertension with intermittent sinus palpitations',
      symptoms: 'Occasional chest fluttering during stress, elevated evening BP',
      vitals: { bpSystolic: 134, bpDiastolic: 88, pulse: 78, temperature: 98.6, spo2: 99, weight: 76 },
      medicines: [
        { medicineName: 'Telmisartan', dosage: '40 mg', frequency: '1-0-0 (Morning)', duration: '60 Days', instructions: 'Take with water every morning.' },
        { medicineName: 'Metoprolol Succinate ER', dosage: '25 mg', frequency: '1-0-0 (Morning)', duration: '30 Days', instructions: 'For rate control & palpitations.' },
        { medicineName: 'Ecosprin (Aspirin)', dosage: '75 mg', frequency: '0-1-0 (After Food)', duration: '60 Days', instructions: 'Cardioprotective antiplatelet.' },
      ],
      specialInstructions: 'Dietary salt restriction < 4g/day. Record home BP every 3 days.',
    },
  },
};

export const PrescriptionScannerModal = ({
  isOpen = true,
  onClose,
  onImportParsedData,
  onScanComplete,
}) => {
  const fileInputRef = useRef(null);
  const [scanning, setScanning] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [uploadedPreview, setUploadedPreview] = useState(null);
  const [uploadedMeta, setUploadedMeta] = useState(null); // { name, mimeType, base64 }
  const [extractedData, setExtractedData] = useState(null);
  const [engineLabel, setEngineLabel] = useState('');

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      setUploadedPreview(dataUrl);
      setUploadedMeta({
        name: file.name,
        mimeType: file.type || 'image/jpeg',
        base64: dataUrl,
      });
      setExtractedData(null);
    };
    reader.readAsDataURL(file);
  };

  const handleStartScan = async (sampleKey = null) => {
    setScanning(true);
    setScanStep(1);
    setExtractedData(null);

    setTimeout(() => setScanStep(2), 450);
    setTimeout(() => setScanStep(3), 1000);

    try {
      let apiRes = null;
      if (!sampleKey && uploadedMeta?.base64) {
        apiRes = await aiApi.scanPrescription({
          imageBase64: uploadedMeta.base64,
          mimeType: uploadedMeta.mimeType,
        });
      } else if (sampleKey) {
        apiRes = await aiApi.scanPrescription({ sampleId: sampleKey });
      }

      if (apiRes && apiRes.extracted_data) {
        setEngineLabel(apiRes.engine || 'Gemini AI Vision');
        setExtractedData({
          title: uploadedMeta?.name || SAMPLE_OCR_DATA[sampleKey || 'diabetes']?.title || 'Scanned Prescription',
          rawText: apiRes.raw_text_preview || '',
          parsed: {
            diagnosis: apiRes.extracted_data.diagnosis || '',
            symptoms: apiRes.extracted_data.symptoms || '',
            vitals: apiRes.extracted_data.vitals || { bpSystolic: 120, bpDiastolic: 80, pulse: 74, temperature: 98.6, spo2: 98, weight: 70 },
            medicines: (apiRes.extracted_data.medicines || []).map(m => ({
              medicineName: m.medicineName || m.medicine_name || '',
              dosage: m.dosage || '',
              frequency: m.frequency || '1-0-1 (After Food)',
              duration: m.duration || '7 Days',
              instructions: m.instructions || '',
            })),
            specialInstructions: apiRes.extracted_data.specialInstructions || apiRes.extracted_data.special_instructions || '',
          },
        });
      } else {
        // Offline client fallback
        const sample = SAMPLE_OCR_DATA[sampleKey || 'diabetes'];
        setEngineLabel('Offline Demo OCR Fallback (Start backend + geminikey.txt for live Gemini AI)');
        setExtractedData(sample);
      }
    } finally {
      setScanning(false);
      setScanStep(4);
    }
  };

  const handleApplyToForm = () => {
    if (!extractedData) return;
    const payload = {
      ...extractedData.parsed,
      ocrRawText: extractedData.rawText,
    };
    if (onImportParsedData) onImportParsedData(payload);
    if (onScanComplete) onScanComplete(payload);
    onClose?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 dark:border-slate-800 p-6 max-h-[90vh] flex flex-col relative overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 rounded-xl">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 dark:text-white text-lg">
                Gemini AI Prescription &amp; Handwriting Scanner
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Reads handwritten or printed prescriptions using Gemini Vision (key in <code className="font-mono">geminikey.txt</code>)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto py-5 space-y-5">

          {/* Step 1: Upload / Choose Sample */}
          {!scanning && !extractedData && (
            <div className="space-y-5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />

              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 dark:hover:border-teal-500 rounded-2xl p-6 text-center cursor-pointer transition bg-slate-50 dark:bg-slate-800/30"
              >
                {uploadedPreview ? (
                  <div className="space-y-3">
                    <img
                      src={uploadedPreview}
                      alt="Uploaded prescription"
                      className="max-h-44 mx-auto rounded-xl border border-slate-200 dark:border-slate-700 object-contain"
                    />
                    <p className="text-xs font-bold text-teal-700 dark:text-teal-300 flex items-center justify-center gap-1.5">
                      <ImageIcon className="w-4 h-4" /> {uploadedMeta?.name} (Click to change)
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="w-12 h-12 rounded-2xl bg-teal-100 dark:bg-teal-950/60 flex items-center justify-center text-teal-600 dark:text-teal-400 mx-auto mb-3">
                      <Upload className="w-6 h-6" />
                    </div>
                    <h4 className="font-bold text-slate-800 dark:text-white text-sm">
                      Upload Handwritten / Printed Prescription Image
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Supports PNG, JPG, WEBP — Gemini Vision deciphers cursive handwriting &amp; Rx abbreviations
                    </p>
                  </>
                )}
              </div>

              {uploadedPreview && (
                <button
                  type="button"
                  onClick={() => handleStartScan(null)}
                  className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-teal-500/20 transition"
                >
                  <Sparkles className="w-4 h-4" /> Scan Uploaded Image with Gemini AI
                </button>
              )}

              {/* Quick Sample Demo Presets */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Or Test Instantly with Clinical Presets:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleStartScan('diabetes')}
                    className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-teal-500 dark:hover:border-teal-500 bg-white dark:bg-slate-800/50 text-left flex items-start gap-3 transition group"
                  >
                    <div className="p-2 bg-teal-50 dark:bg-teal-950 text-teal-600 rounded-xl flex-shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <h5 className="font-bold text-xs text-slate-800 dark:text-white group-hover:text-teal-600">
                        Endocrinology Rx (Diabetes)
                      </h5>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Metformin, Glimepiride, Atorvastatin
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStartScan('cardio')}
                    className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-teal-500 dark:hover:border-teal-500 bg-white dark:bg-slate-800/50 text-left flex items-start gap-3 transition group"
                  >
                    <div className="p-2 bg-blue-50 dark:bg-blue-950 text-blue-600 rounded-xl flex-shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <h5 className="font-bold text-xs text-slate-800 dark:text-white group-hover:text-blue-600">
                        Cardiology Rx (Hypertension)
                      </h5>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Telmisartan, Metoprolol, Aspirin
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Scanning Progress */}
          {scanning && (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-5">
              <div className="relative">
                <div className="w-16 h-16 rounded-full border-4 border-teal-100 dark:border-teal-950 border-t-teal-600 animate-spin" />
                <Sparkles className="w-6 h-6 text-teal-600 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
              </div>

              <div className="space-y-2 max-w-sm">
                <h4 className="font-bold text-slate-800 dark:text-white text-base">
                  {scanStep === 1 && 'Preparing prescription image...'}
                  {scanStep === 2 && 'Deciphering doctor handwriting & Rx abbreviations...'}
                  {scanStep === 3 && 'Structuring medicines, dosages & vitals...'}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Gemini Vision extracts clinical entities for mandatory physician confirmation.
                </p>
              </div>
            </div>
          )}

          {/* Step 3: Extracted Results Review */}
          {!scanning && extractedData && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-emerald-800 dark:text-emerald-300 text-xs font-bold">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  <span>Extraction Complete — Please verify before applying</span>
                </div>
                {engineLabel && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-900 text-teal-700 dark:text-teal-300 border border-emerald-200 dark:border-emerald-800">
                    {engineLabel}
                  </span>
                )}
              </div>

              {/* Raw Transcription */}
              {extractedData.rawText && (
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1 flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" /> Transcribed Prescription Text:
                  </span>
                  <pre className="p-3 bg-slate-900 text-slate-200 rounded-xl text-[11px] font-mono whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto">
                    {extractedData.rawText}
                  </pre>
                </div>
              )}

              {/* Structured Summary */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3 text-xs">
                <div>
                  <span className="text-slate-400 font-semibold block">Extracted Diagnosis:</span>
                  <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {extractedData.parsed.diagnosis || '—'}
                  </p>
                </div>

                <div>
                  <span className="text-slate-400 font-semibold block mb-1.5">
                    Extracted Medicines ({extractedData.parsed.medicines.length}):
                  </span>
                  <div className="space-y-1.5">
                    {extractedData.parsed.medicines.map((m, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-800 dark:text-white">{m.medicineName}</span>
                          <span className="text-slate-500 ml-2">{m.dosage}</span>
                          {m.instructions && <span className="block text-[11px] text-teal-600 dark:text-teal-400">{m.instructions}</span>}
                        </div>
                        <span className="font-mono text-[11px] text-teal-600 dark:text-teal-400 font-semibold flex-shrink-0">
                          {m.frequency} • {m.duration}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2 text-[11px] text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-xl border border-amber-200 dark:border-amber-800/60">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>
                  <strong>Human-in-the-loop Safety:</strong> Always verify handwritten drug names &amp; dosages before saving.
                </span>
              </div>
            </div>
          )}

        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
          {extractedData ? (
            <>
              <button
                type="button"
                onClick={() => { setExtractedData(null); setUploadedPreview(null); setUploadedMeta(null); }}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Scan Another
              </button>
              <button
                type="button"
                onClick={handleApplyToForm}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-lg shadow-teal-500/20 transition"
              >
                <span>Apply to Consultation Form</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
