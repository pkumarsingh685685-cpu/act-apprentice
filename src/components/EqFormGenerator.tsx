import React, { useState, useRef, useEffect } from "react";
import { triggerPrint } from "../utils/printHelper";
import { Printer, RotateCcw, Plus, Trash2, Save, FileText, Download, Check, History } from "lucide-react";
import { useStore } from "../store/useStore";
import { useAutoSaveDraft } from "../hooks/useAutoSaveDraft";
import { DraftIndicator } from "./DraftIndicator";
import { PrintCustomizer, PrintSettings, RenderPrintOverlayWatermark, RenderPrintOverlaySeal, RenderPrintOverlaySignature } from "./PrintCustomizer";
import { db } from "../firebase";
import { collection, addDoc, getDocs, query, orderBy, deleteDoc, doc, setDoc, limit } from "firebase/firestore";
import { toast } from "sonner";

interface EqFormData {
  diaryNo: string;
  diaryYear: string;
  pnrNo: string;
  trainNo: string;
  dateOfJourney: string;
  fromTo: string;
  boardingAt: string;
  classCode: string;
  noOfBerths: string;
  headPassengerName: string;
  headPassengerAddress: string;
  passengerPhone: string;
  purposeOfJourney: string;
  applicantName: string;
  applicantDesignation: string;
  rlyOfficerName: string;
  rlyOfficerDesignation: string;
  rlyOfficerMobile: string;
}

const initialData: EqFormData = {
  diaryNo: "",
  diaryYear: "2026",
  pnrNo: "6834067744",
  trainNo: "15621",
  dateOfJourney: "2026-07-02",
  fromTo: "KIR - STP",
  boardingAt: "KIR",
  classCode: "SL",
  noOfBerths: "01",
  headPassengerName: "MOHD AYYAJ KHAN",
  headPassengerAddress: "Near to DS College, Katihar",
  passengerPhone: "9696723301",
  purposeOfJourney: "Urgent Work",
  applicantName: "",
  applicantDesignation: "",
  rlyOfficerName: "",
  rlyOfficerDesignation: "",
  rlyOfficerMobile: "",
};

export function EqFormGenerator({ onBack }: { onBack?: () => void } = {}) {
  const [formData, setFormData] = useState<EqFormData>(initialData);
  const [savedApplications, setSavedApplications] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);

  const componentRef = useRef<HTMLDivElement>(null);
  const config = useStore((state) => state.config);
  const logos = useStore((state) => state.logos) as any;
  const railwayLogoUrl = logos?.railwayLogo?.image || "/logo.png";
  const showPreview = config.showSfPdfPreview !== "false";

  // Auto-save draft integration
  const { status, triggerManualSave, clearDraft } = useAutoSaveDraft<EqFormData>(
    "EQ_FORM",
    formData,
    setFormData,
    initialData
  );

  // Print customizer settings state
  const [printSettings, setPrintSettings] = useState<PrintSettings>({
    watermark: "none",
    seal: "none",
    customSealText: "",
    sealImageData: null,
    signature: "none",
    sigCursiveText: "",
    sigImageData: null,
    sigScale: 100,
    sigXOffset: 0,
    sigYOffset: 0,
  });

  // Fetch saved applications from Firestore
  const fetchSavedApplications = async () => {
    setLoadingHistory(true);
    try {
      const q = query(collection(db, "eq_applications"), orderBy("createdAt", "desc"), limit(50));
      const querySnapshot = await getDocs(q);
      const list: any[] = [];
      querySnapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() });
      });
      setSavedApplications(list);
    } catch (err) {
      console.error("Error fetching EQ list:", err);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchSavedApplications();
  }, []);

  // Save/Update current application in Firestore
  const handleSaveToCloud = async () => {
    try {
      const payload = {
        ...formData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      if (activeHistoryId) {
        // Update existing
        await setDoc(doc(db, "eq_applications", activeHistoryId), payload);
        toast.success("Emergency Quota application updated successfully!");
      } else {
        // Create new
        const docRef = await addDoc(collection(db, "eq_applications"), payload);
        setActiveHistoryId(docRef.id);
        toast.success("Emergency Quota application saved to Cloud!");
      }
      fetchSavedApplications();
    } catch (error) {
      console.error("Failed to save to Firestore:", error);
      toast.error("Error saving to Cloud database. Check your database access rules.");
    }
  };

  // Load a saved application
  const handleLoadSaved = (app: any) => {
    const { id, createdAt, updatedAt, ...rest } = app;
    setFormData(rest as EqFormData);
    setActiveHistoryId(id);
    toast.success("Saved application loaded into editor!");
  };

  // Delete a saved application
  const handleDeleteSaved = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this saved application?")) return;
    try {
      await deleteDoc(doc(db, "eq_applications", id));
      if (activeHistoryId === id) {
        setActiveHistoryId(null);
      }
      toast.success("Application deleted from database.");
      fetchSavedApplications();
    } catch (err) {
      console.error("Delete error:", err);
      toast.error("Error deleting from Cloud.");
    }
  };

  // Format date for display in preview (DD.MM.YYYY)
  const formatJourneyDate = (dateString: string) => {
    if (!dateString) return "____________";
    // Check if format is already DD.MM.YYYY
    if (dateString.includes(".")) return dateString;
    const parts = dateString.split("-");
    if (parts.length === 3) {
      return `${parts[2]}.${parts[1]}.${parts[0]}`;
    }
    return dateString;
  };

  const handlePrint = () => {
    triggerPrint({
      contentRef: componentRef,
      documentTitle: `EQ_Application_PNR_${formData.pnrNo || "Form"}`,
    });
  };

  const resetForm = () => {
    if (window.confirm("Reset all fields to template values?")) {
      setFormData(initialData);
      setActiveHistoryId(null);
      clearDraft();
      toast.info("Form reset to template.");
    }
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row h-full min-h-0 bg-slate-50 font-sans">
      
      {/* Editor Panel (Left side) */}
      <div className={`w-full ${showPreview ? "lg:w-[680px] bg-white border-r border-gray-200 shadow-md" : "lg:max-w-4xl lg:mx-auto bg-white p-6 my-6 rounded-xl border border-gray-200 shadow-lg"} overflow-y-auto p-5 shrink-0 flex flex-col`}>
        
        {/* Top Header Controls */}
        <div className="flex flex-col gap-2 pb-3 border-b border-gray-100 mb-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-extrabold text-slate-800 text-sm uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-indigo-600" />
                <span>Emergency Quota (EQ) Application</span>
              </h2>
              <p className="text-[10px] text-slate-500 font-medium">
                Create, edit, and print official A4 Emergency Quota application requests.
              </p>
            </div>
            
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg shadow-sm transition-all cursor-pointer active:scale-95"
                title="Print EQ Application (Single Page A4)"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                title="Reset form"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <DraftIndicator
            status={status}
            onManualSave={triggerManualSave}
            onClear={clearDraft}
            sfName="Emergency Quota (EQ)"
          />
        </div>

        {/* Print Settings Drawer (Watermark, Seal, etc) */}
        <PrintCustomizer settings={printSettings} onChange={setPrintSettings} />

        <div className="space-y-4">
          
          {/* Section: Diary & General */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/60">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5 flex items-center gap-1">
              <span>📌 Diary Details</span>
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Diary Number</label>
                <input
                  type="text"
                  value={formData.diaryNo}
                  onChange={(e) => setFormData({ ...formData, diaryNo: e.target.value })}
                  placeholder="e.g. 147"
                  className="w-full text-xs font-semibold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Diary Year</label>
                <input
                  type="text"
                  value={formData.diaryYear}
                  onChange={(e) => setFormData({ ...formData, diaryYear: e.target.value })}
                  placeholder="e.g. 2026"
                  className="w-full text-xs font-semibold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Section: Passenger & Ticket Particulars */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/60">
            <h3 className="text-xs font-bold text-indigo-700 uppercase tracking-wider mb-2.5 flex items-center gap-1">
              <span>🎟️ Ticket & Passenger Particulars</span>
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              
              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">PNR No (Item 12) *</label>
                <input
                  type="text"
                  value={formData.pnrNo}
                  onChange={(e) => setFormData({ ...formData, pnrNo: e.target.value })}
                  maxLength={10}
                  className="w-full text-xs font-bold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Train No (Item 13) *</label>
                <input
                  type="text"
                  value={formData.trainNo}
                  onChange={(e) => setFormData({ ...formData, trainNo: e.target.value })}
                  className="w-full text-xs font-bold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Date of Journey (Item 14) *</label>
                <input
                  type="date"
                  value={formData.dateOfJourney}
                  onChange={(e) => setFormData({ ...formData, dateOfJourney: e.target.value })}
                  className="w-full text-xs font-bold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">From / To Stations (Item 15) *</label>
                <input
                  type="text"
                  value={formData.fromTo}
                  onChange={(e) => setFormData({ ...formData, fromTo: e.target.value })}
                  placeholder="e.g. KIR - STP"
                  className="w-full text-xs font-bold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Boarding Station (Item 16) *</label>
                <input
                  type="text"
                  value={formData.boardingAt}
                  onChange={(e) => setFormData({ ...formData, boardingAt: e.target.value })}
                  className="w-full text-xs font-bold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Class of Travel (Item 17) *</label>
                <input
                  type="text"
                  value={formData.classCode}
                  onChange={(e) => setFormData({ ...formData, classCode: e.target.value })}
                  placeholder="e.g. SL, 3A, 2A"
                  className="w-full text-xs font-bold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">No. of Berths (Item 18) *</label>
                <input
                  type="text"
                  value={formData.noOfBerths}
                  onChange={(e) => setFormData({ ...formData, noOfBerths: e.target.value })}
                  className="w-full text-xs font-bold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Head Passenger Phone (Item 21) *</label>
                <input
                  type="text"
                  value={formData.passengerPhone}
                  onChange={(e) => setFormData({ ...formData, passengerPhone: e.target.value })}
                  className="w-full text-xs font-bold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Name of Head Passenger (Item 19) *</label>
                <input
                  type="text"
                  value={formData.headPassengerName}
                  onChange={(e) => setFormData({ ...formData, headPassengerName: e.target.value })}
                  className="w-full text-xs font-bold bg-white border border-slate-300 rounded-lg px-3.5 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Address of Head Passenger (Item 20) *</label>
                <input
                  type="text"
                  value={formData.headPassengerAddress}
                  onChange={(e) => setFormData({ ...formData, headPassengerAddress: e.target.value })}
                  className="w-full text-xs font-bold bg-white border border-slate-300 rounded-lg px-3.5 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Purpose of Journey (Item 22) *</label>
                <input
                  type="text"
                  value={formData.purposeOfJourney}
                  onChange={(e) => setFormData({ ...formData, purposeOfJourney: e.target.value })}
                  className="w-full text-xs font-bold bg-white border border-slate-300 rounded-lg px-3.5 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

            </div>
          </div>

          {/* Section: Applicant & Recommending Officer (Optional Digital Fill) */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/60">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5 flex items-center justify-between">
              <span>✍️ Applicant & Recommending Officer</span>
              <span className="text-[9px] font-semibold text-slate-400 normal-case">Optional (blank = manual sign)</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Applicant Name</label>
                <input
                  type="text"
                  value={formData.applicantName}
                  onChange={(e) => setFormData({ ...formData, applicantName: e.target.value })}
                  placeholder="Optional"
                  className="w-full text-xs font-semibold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Applicant Designation</label>
                <input
                  type="text"
                  value={formData.applicantDesignation}
                  onChange={(e) => setFormData({ ...formData, applicantDesignation: e.target.value })}
                  placeholder="Optional"
                  className="w-full text-xs font-semibold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Rly. Officer Name</label>
                <input
                  type="text"
                  value={formData.rlyOfficerName}
                  onChange={(e) => setFormData({ ...formData, rlyOfficerName: e.target.value })}
                  placeholder="Optional"
                  className="w-full text-xs font-semibold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Rly. Officer Designation</label>
                <input
                  type="text"
                  value={formData.rlyOfficerDesignation}
                  onChange={(e) => setFormData({ ...formData, rlyOfficerDesignation: e.target.value })}
                  placeholder="e.g. Sr. DPO / APO"
                  className="w-full text-xs font-semibold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Rly. Officer Mobile No.</label>
                <input
                  type="text"
                  value={formData.rlyOfficerMobile}
                  onChange={(e) => setFormData({ ...formData, rlyOfficerMobile: e.target.value })}
                  placeholder="Optional"
                  className="w-full text-xs font-semibold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Direct Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={handleSaveToCloud}
              className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-xl shadow-md cursor-pointer transition-all active:translate-y-0.5 text-xs uppercase tracking-wider"
              id="saveEqToCloudBtn"
            >
              <Save className="w-4 h-4" />
              <span>Save Application / डेटा सुरक्षित करें</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="flex-1 flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4 py-2.5 rounded-xl shadow-md cursor-pointer transition-all active:translate-y-0.5 text-xs uppercase tracking-wider"
              id="printEqBtn"
            >
              <Printer className="w-4 h-4" />
              <span>Print Application (1-Page A4)</span>
            </button>
          </div>

        </div>

        {/* Database History Section */}
        <div className="mt-8 border-t border-slate-150 pt-5">
          <h3 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <History className="w-4 h-4 text-slate-500" />
            <span>Saved Applications History ({savedApplications.length})</span>
          </h3>

          {loadingHistory ? (
            <div className="text-center py-4 text-xs font-medium text-slate-400">
              Loading stored history...
            </div>
          ) : savedApplications.length === 0 ? (
            <div className="text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs font-bold text-slate-400">
              No previous EQ Applications stored in Firestore.
            </div>
          ) : (
            <div className="max-h-[180px] overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-150 shadow-inner bg-slate-50">
              {savedApplications.map((app) => (
                <div
                  key={app.id}
                  onClick={() => handleLoadSaved(app)}
                  className={`flex items-center justify-between p-3 cursor-pointer text-xs transition-colors hover:bg-indigo-50/40 ${activeHistoryId === app.id ? 'bg-indigo-50/80 border-l-4 border-l-indigo-600 font-bold' : ''}`}
                >
                  <div className="flex-1 grid grid-cols-3 gap-2 items-center">
                    <div className="font-extrabold text-indigo-950">
                      PNR: {app.pnrNo || "N/A"}
                    </div>
                    <div className="text-slate-600 font-semibold text-[11px]">
                      Train: {app.trainNo} ({app.fromTo})
                    </div>
                    <div className="text-slate-500 text-[10px] text-right">
                      Date: {formatJourneyDate(app.dateOfJourney)}
                    </div>
                  </div>

                  <button
                    onClick={(e) => handleDeleteSaved(app.id, e)}
                    className="ml-4 p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-slate-100"
                    title="Delete record"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      {/* Live A4 Print Preview (Right side) - Always mounted in DOM so printing works even if preview is toggled off */}
      <div className={`${showPreview ? "flex-1 h-full bg-slate-200/80 p-4 md:p-6 overflow-y-auto flex items-start justify-center" : "hidden"} print:bg-white print:p-0`}>
        {/* Outer A4 Paper Visual Shell (screen only) */}
        <div className="bg-white shrink-0 w-[210mm] min-h-[297mm] shadow-2xl border border-slate-300/80 p-[12mm] box-border">
          {/* Actual Printable Inner Sheet (strictly sized to fit 1 single A4 page with zero overflow) */}
          <div
            ref={componentRef}
            id="eq-print-section"
            className="w-full bg-white text-slate-900 font-sans relative box-border"
          >
            <RenderPrintOverlayWatermark watermark={printSettings.watermark} />

            {/* Scoped Single-Page Digital Print Stylesheet (overrides print-clean.css where digital accents are desired) */}
            <style
              dangerouslySetInnerHTML={{
                __html: `
                  @media print {
                    @page {
                      size: A4 portrait !important;
                      margin: 10mm 12mm 10mm 12mm !important;
                    }
                    #print-container #eq-print-section {
                      width: 100% !important;
                      max-width: 100% !important;
                      height: auto !important;
                      min-height: 0 !important;
                      margin: 0 !important;
                      padding: 0 !important;
                      background: #ffffff !important;
                      page-break-after: avoid !important;
                      break-after: avoid !important;
                      page-break-inside: avoid !important;
                      break-inside: avoid !important;
                      -webkit-print-color-adjust: exact !important;
                      print-color-adjust: exact !important;
                    }
                    #print-container #eq-print-section .eq-outer-frame {
                      border: 1.5px solid #0f172a !important;
                      border-radius: 6px !important;
                      overflow: hidden !important;
                      background-color: #ffffff !important;
                    }
                    #print-container #eq-print-section .eq-digital-header {
                      background-color: #0f172a !important;
                      color: #ffffff !important;
                      padding: 10px 14px !important;
                    }
                    #print-container #eq-print-section .eq-digital-header,
                    #print-container #eq-print-section .eq-digital-header h1,
                    #print-container #eq-print-section .eq-digital-header h2,
                    #print-container #eq-print-section .eq-digital-header p,
                    #print-container #eq-print-section .eq-digital-header span,
                    #print-container #eq-print-section .eq-digital-header div {
                      color: #ffffff !important;
                    }
                    #print-container #eq-print-section .eq-header-badge {
                      background-color: #1e293b !important;
                      border: 1px solid #475569 !important;
                      border-radius: 5px !important;
                    }
                    #print-container #eq-print-section .eq-logo-wrap {
                      background-color: #ffffff !important;
                      border-radius: 9999px !important;
                    }
                    #print-container #eq-print-section .eq-summary-strip {
                      background-color: #f8fafc !important;
                      border-bottom: 1.5px solid #0f172a !important;
                    }
                    #print-container #eq-print-section .eq-summary-label {
                      color: #475569 !important;
                    }
                    #print-container #eq-print-section .eq-summary-pnr {
                      color: #0f172a !important;
                    }
                    #print-container #eq-print-section .eq-section-bar {
                      background-color: #f1f5f9 !important;
                      border: 1px solid #0f172a !important;
                      border-radius: 4px !important;
                    }
                    #print-container #eq-print-section .eq-table {
                      width: 100% !important;
                      border-collapse: collapse !important;
                      border: 1.25px solid #0f172a !important;
                    }
                    #print-container #eq-print-section .eq-table td {
                      border: 1px solid #334155 !important;
                      padding: 5.5px 9px !important;
                      font-size: 11px !important;
                      line-height: 1.25 !important;
                      color: #000000 !important;
                    }
                    #print-container #eq-print-section .eq-table td.eq-col-num {
                      background-color: #f1f5f9 !important;
                    }
                    #print-container #eq-print-section .eq-table td.eq-col-label {
                      background-color: #f8fafc !important;
                    }
                    #print-container #eq-print-section .eq-undertaking {
                      background-color: #f8fafc !important;
                      border: 1px solid #cbd5e1 !important;
                      border-left: 4px solid #0f172a !important;
                      border-radius: 4px !important;
                    }
                    #print-container #eq-print-section .eq-sig-card {
                      border: 1px solid #94a3b8 !important;
                      border-radius: 5px !important;
                      background-color: #ffffff !important;
                    }
                    #print-container #eq-print-section .eq-footer-bar {
                      background-color: #f8fafc !important;
                      border-top: 1px solid #cbd5e1 !important;
                    }
                  }
                `,
              }}
            />

            {/* Main Single-Page Digital Requisition Frame */}
            <div className="eq-outer-frame preserve-border border-[1.5px] border-slate-900 rounded-md overflow-hidden bg-white relative z-10">
              
              {/* 1. Digital Top Header Banner */}
              <div className="eq-digital-header preserve-bg bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="eq-logo-wrap preserve-bg w-12 h-12 rounded-full bg-white p-1 flex items-center justify-center shrink-0 border border-slate-300">
                    {railwayLogoUrl ? (
                      <img
                        src={railwayLogoUrl}
                        alt="Railway Logo"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-[8px] font-black text-slate-900">NFR</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-300 leading-none mb-1">
                      Indian Railways • Katihar Division
                    </div>
                    <h1 className="text-[15px] font-black uppercase tracking-wider text-white leading-tight">
                      NORTHEAST FRONTIER RAILWAY
                    </h1>
                    <h2 className="text-[11px] font-bold tracking-wide text-amber-300 uppercase mt-0.5">
                      Application for Emergency Quota (EQ)
                    </h2>
                  </div>
                </div>

                {/* Right Digital Diary & Form Reference Box */}
                <div className="eq-header-badge preserve-bg preserve-border bg-slate-800 border border-slate-600 rounded px-3 py-1.5 text-right shrink-0">
                  <div className="text-[8px] font-bold uppercase tracking-widest text-slate-300">
                    Digital EQ Docket
                  </div>
                  <div className="text-[11px] font-extrabold font-mono text-white mt-0.5">
                    Diary No.:{" "}
                    <span className="underline decoration-dotted underline-offset-2">
                      {formData.diaryNo || "______"}
                    </span>
                    /{formData.diaryYear || "2026"}
                  </div>
                  <div className="text-[8.5px] font-mono text-slate-300 mt-0.5">
                    Date: {new Date().toLocaleDateString("en-GB").replace(/\//g, ".")}
                  </div>
                </div>
              </div>

              {/* 2. Digital E-Ticket Quick Summary Strip */}
              <div className="eq-summary-strip preserve-bg bg-slate-50 border-b-[1.5px] border-slate-900 grid grid-cols-4 divide-x divide-slate-300">
                <div className="px-3 py-2">
                  <div className="eq-summary-label text-[8px] font-extrabold uppercase tracking-wider text-slate-500">
                    PNR Number
                  </div>
                  <div className="eq-summary-pnr text-[13px] font-black font-mono tracking-widest text-slate-950 mt-0.5">
                    {formData.pnrNo || "—"}
                  </div>
                </div>
                <div className="px-3 py-2">
                  <div className="eq-summary-label text-[8px] font-extrabold uppercase tracking-wider text-slate-500">
                    Train No. &amp; Route
                  </div>
                  <div className="text-[12px] font-black font-mono text-slate-900 mt-0.5 truncate">
                    {formData.trainNo || "—"} {formData.fromTo ? `(${formData.fromTo})` : ""}
                  </div>
                </div>
                <div className="px-3 py-2">
                  <div className="eq-summary-label text-[8px] font-extrabold uppercase tracking-wider text-slate-500">
                    Date of Journey
                  </div>
                  <div className="text-[12px] font-black font-mono text-slate-900 mt-0.5">
                    {formatJourneyDate(formData.dateOfJourney)}
                  </div>
                </div>
                <div className="px-3 py-2">
                  <div className="eq-summary-label text-[8px] font-extrabold uppercase tracking-wider text-slate-500">
                    Class / Berths
                  </div>
                  <div className="text-[12px] font-black font-mono text-slate-900 mt-0.5 uppercase">
                    {formData.classCode || "—"} • {formData.noOfBerths || "—"} Berth(s)
                  </div>
                </div>
              </div>

              {/* 3. Main Body Padding */}
              <div className="p-4 space-y-3">
                
                {/* Section Header Bar */}
                <div className="eq-section-bar preserve-bg preserve-border flex items-center justify-between bg-slate-100 border border-slate-900 rounded px-3 py-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-900">
                    Particulars of Passenger
                  </span>
                  <span className="text-[9px] font-bold font-mono uppercase tracking-wider text-slate-600">
                    Official Fields 12 – 22
                  </span>
                </div>

                {/* Official 11-Row Particulars Table (Compact & Crisp for 1-Page Fit) */}
                <table className="eq-table w-full border-collapse border border-slate-900 text-[11.5px]">
                  <tbody>
                    <tr>
                      <td className="eq-col-num preserve-bg border border-slate-700 py-1.5 px-2 font-bold font-mono text-center w-11 bg-slate-100">12.</td>
                      <td className="eq-col-label preserve-bg border border-slate-700 py-1.5 px-2.5 font-bold w-[44%] bg-slate-50">PNR No:</td>
                      <td className="border border-slate-700 py-1.5 px-3 font-black font-mono tracking-widest text-[12.5px] text-slate-950 select-all">
                        {formData.pnrNo || ""}
                      </td>
                    </tr>
                    <tr>
                      <td className="eq-col-num preserve-bg border border-slate-700 py-1.5 px-2 font-bold font-mono text-center bg-slate-100">13.</td>
                      <td className="eq-col-label preserve-bg border border-slate-700 py-1.5 px-2.5 font-bold bg-slate-50">Train No:</td>
                      <td className="border border-slate-700 py-1.5 px-3 font-extrabold font-mono text-slate-950">
                        {formData.trainNo || ""}
                      </td>
                    </tr>
                    <tr>
                      <td className="eq-col-num preserve-bg border border-slate-700 py-1.5 px-2 font-bold font-mono text-center bg-slate-100">14.</td>
                      <td className="eq-col-label preserve-bg border border-slate-700 py-1.5 px-2.5 font-bold bg-slate-50">Date of Journey:</td>
                      <td className="border border-slate-700 py-1.5 px-3 font-extrabold font-mono text-slate-950">
                        {formatJourneyDate(formData.dateOfJourney)}
                      </td>
                    </tr>
                    <tr>
                      <td className="eq-col-num preserve-bg border border-slate-700 py-1.5 px-2 font-bold font-mono text-center bg-slate-100">15.</td>
                      <td className="eq-col-label preserve-bg border border-slate-700 py-1.5 px-2.5 font-bold bg-slate-50">From / To:</td>
                      <td className="border border-slate-700 py-1.5 px-3 font-extrabold uppercase text-slate-950">
                        {formData.fromTo || ""}
                      </td>
                    </tr>
                    <tr>
                      <td className="eq-col-num preserve-bg border border-slate-700 py-1.5 px-2 font-bold font-mono text-center bg-slate-100">16.</td>
                      <td className="eq-col-label preserve-bg border border-slate-700 py-1.5 px-2.5 font-bold bg-slate-50">Boarding at:</td>
                      <td className="border border-slate-700 py-1.5 px-3 font-extrabold uppercase text-slate-950">
                        {formData.boardingAt || ""}
                      </td>
                    </tr>
                    <tr>
                      <td className="eq-col-num preserve-bg border border-slate-700 py-1.5 px-2 font-bold font-mono text-center bg-slate-100">17.</td>
                      <td className="eq-col-label preserve-bg border border-slate-700 py-1.5 px-2.5 font-bold bg-slate-50">Class:</td>
                      <td className="border border-slate-700 py-1.5 px-3 font-extrabold uppercase font-mono text-slate-950">
                        {formData.classCode || ""}
                      </td>
                    </tr>
                    <tr>
                      <td className="eq-col-num preserve-bg border border-slate-700 py-1.5 px-2 font-bold font-mono text-center bg-slate-100">18.</td>
                      <td className="eq-col-label preserve-bg border border-slate-700 py-1.5 px-2.5 font-bold bg-slate-50">No. of berths:</td>
                      <td className="border border-slate-700 py-1.5 px-3 font-extrabold font-mono text-slate-950">
                        {formData.noOfBerths || ""}
                      </td>
                    </tr>
                    <tr>
                      <td className="eq-col-num preserve-bg border border-slate-700 py-1.5 px-2 font-bold font-mono text-center bg-slate-100">19.</td>
                      <td className="eq-col-label preserve-bg border border-slate-700 py-1.5 px-2.5 font-bold bg-slate-50">Name of head of the passenger:</td>
                      <td className="border border-slate-700 py-1.5 px-3 font-black uppercase text-slate-950">
                        {formData.headPassengerName || ""}
                      </td>
                    </tr>
                    <tr>
                      <td className="eq-col-num preserve-bg border border-slate-700 py-1.5 px-2 font-bold font-mono text-center bg-slate-100">20.</td>
                      <td className="eq-col-label preserve-bg border border-slate-700 py-1.5 px-2.5 font-bold bg-slate-50">Address of head of the passenger:</td>
                      <td className="border border-slate-700 py-1.5 px-3 font-bold text-[11px] text-slate-950">
                        {formData.headPassengerAddress || ""}
                      </td>
                    </tr>
                    <tr>
                      <td className="eq-col-num preserve-bg border border-slate-700 py-1.5 px-2 font-bold font-mono text-center bg-slate-100">21.</td>
                      <td className="eq-col-label preserve-bg border border-slate-700 py-1.5 px-2.5 font-bold bg-slate-50">Phone / Mobile No. of any one of Passenger:</td>
                      <td className="border border-slate-700 py-1.5 px-3 font-extrabold font-mono tracking-wider text-slate-950">
                        {formData.passengerPhone || ""}
                      </td>
                    </tr>
                    <tr>
                      <td className="eq-col-num preserve-bg border border-slate-700 py-1.5 px-2 font-bold font-mono text-center bg-slate-100">22.</td>
                      <td className="eq-col-label preserve-bg border border-slate-700 py-1.5 px-2.5 font-bold bg-slate-50">Purpose of Journey:</td>
                      <td className="border border-slate-700 py-1.5 px-3 font-extrabold text-slate-950">
                        {formData.purposeOfJourney || ""}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* 4. Digital Undertaking Declaration Box */}
                <div className="eq-undertaking preserve-bg preserve-border bg-slate-50 border border-slate-300 border-l-4 border-l-slate-900 rounded px-3.5 py-2.5">
                  <div className="text-[9px] font-black uppercase tracking-widest text-slate-600 mb-0.5">
                    Undertaking / Declaration
                  </div>
                  <p className="text-[11px] text-justify font-semibold leading-snug text-slate-900">
                    I hereby undertake full responsibility of passenger&apos;s credentials and also undertake that I am fully aware of the entitlement regarding allotment of accommodation from emergency quota.
                  </p>
                </div>

                {/* 5. Side-by-Side Digital Authorization & Signature Cards (Fits cleanly on Page 1) */}
                <div className="grid grid-cols-2 gap-3.5 pt-1">
                  
                  {/* Left: Recommended by Railway Officer */}
                  <div className="eq-sig-card preserve-border border border-slate-400 rounded p-3 flex flex-col justify-between min-h-[125px] bg-white">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">
                      Recommended by Railway Officer
                    </div>

                    <div className="flex items-center justify-center gap-2 py-1 min-h-[48px]">
                      <RenderPrintOverlaySeal
                        seal={printSettings.seal}
                        customSealText={printSettings.customSealText}
                        sealImageData={printSettings.sealImageData}
                      />
                      <RenderPrintOverlaySignature
                        signature={printSettings.signature}
                        sigCursiveText={printSettings.sigCursiveText}
                        sigImageData={printSettings.sigImageData}
                        defaultName={formData.rlyOfficerName}
                        scale={printSettings.sigScale}
                        xOffset={printSettings.sigXOffset}
                        yOffset={printSettings.sigYOffset}
                      />
                    </div>

                    <div className="text-center border-t border-dashed border-slate-700 pt-1.5">
                      <div className="text-[10.5px] font-extrabold text-slate-950">
                        (Signature of the Rly. Officer)
                      </div>
                      {formData.rlyOfficerName || formData.rlyOfficerDesignation || formData.rlyOfficerMobile ? (
                        <div className="text-[9.5px] font-bold text-slate-800 leading-tight mt-0.5">
                          {formData.rlyOfficerName && <div>{formData.rlyOfficerName}</div>}
                          {formData.rlyOfficerDesignation && <div>{formData.rlyOfficerDesignation}</div>}
                          {formData.rlyOfficerMobile && <div className="font-mono">Mob: {formData.rlyOfficerMobile}</div>}
                        </div>
                      ) : (
                        <div className="text-[9.5px] font-semibold text-slate-600">
                          (with Name, Designation and Mobile No.)
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Signature of Applicant */}
                  <div className="eq-sig-card preserve-border border border-slate-400 rounded p-3 flex flex-col justify-between min-h-[125px] bg-white">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1">
                      Applicant Verification
                    </div>

                    <div className="min-h-[48px]" />

                    <div className="text-center border-t border-dashed border-slate-700 pt-1.5">
                      <div className="text-[10.5px] font-extrabold text-slate-950">
                        (Signature of the Applicant)
                      </div>
                      {formData.applicantName || formData.applicantDesignation ? (
                        <div className="text-[9.5px] font-bold text-slate-800 leading-tight mt-0.5">
                          {formData.applicantName && <div>{formData.applicantName}</div>}
                          {formData.applicantDesignation && <div>{formData.applicantDesignation}</div>}
                        </div>
                      ) : (
                        <div className="text-[9.5px] font-semibold text-slate-600">
                          (With Designation)
                        </div>
                      )}
                    </div>
                  </div>

                </div>
              </div>

              {/* 6. Crisp Digital Document Footer */}
              <div className="eq-footer-bar preserve-bg bg-slate-50 border-t border-slate-300 px-4 py-1.5 flex items-center justify-between text-[8.5px] font-mono text-slate-600">
                <span>DIGITAL EQ REQUISITION • N. F. RAILWAY</span>
                <span>PNR: {formData.pnrNo || "N/A"} • PAGE 1 OF 1</span>
              </div>

            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
