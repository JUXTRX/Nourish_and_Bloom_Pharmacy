import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  Plus,
  ShieldAlert,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { formatKES } from '../models/pricingModel';
import { Prescription, Product } from '../models/types';

interface PrescriptionStudioViewProps {
  rxProducts: Product[];
  prescriptions: Prescription[];
  preselectedProduct: Product | null;
  isSignedIn: boolean;
  defaultPatientName?: string;
  onRequireSignIn: () => void;
  onSubmitPrescription: (payload: {
    patientName: string;
    doctorName: string;
    clinicName: string;
    medicationName: string;
    dosage: string;
    productId: string;
    fileName: string;
    fileType: string;
    previewDataUrl?: string;
    notes: string;
  }) => Promise<Prescription>;
  onAddToCartWithRx: (product: Product, prescriptionId: string) => void;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 860;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl.length > 185000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.5);
        }
        resolve(dataUrl.slice(0, 195000));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export const PrescriptionStudioView: React.FC<PrescriptionStudioViewProps> = ({
  rxProducts,
  prescriptions,
  preselectedProduct,
  isSignedIn,
  defaultPatientName,
  onRequireSignIn,
  onSubmitPrescription,
  onAddToCartWithRx,
}) => {
  const [selectedProductId, setSelectedProductId] = useState(
    preselectedProduct?.id || rxProducts[0]?.id || '',
  );
  const [patientName, setPatientName] = useState(defaultPatientName || '');
  const [doctorName, setDoctorName] = useState('');
  const [clinicName, setClinicName] = useState('');
  const [medicationName, setMedicationName] = useState(
    preselectedProduct?.name || rxProducts[0]?.name || '',
  );
  const [dosage, setDosage] = useState(
    preselectedProduct?.dosageOrSize || 'As directed',
  );
  const [notes, setNotes] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | undefined>(
    undefined,
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  React.useEffect(() => {
    if (preselectedProduct) {
      setSelectedProductId(preselectedProduct.id);
      setMedicationName(preselectedProduct.name);
      setDosage(preselectedProduct.dosageOrSize);
    }
  }, [preselectedProduct]);

  React.useEffect(() => {
    if (defaultPatientName && !patientName) {
      setPatientName(defaultPatientName);
    }
  }, [defaultPatientName, patientName]);

  const handleProductSelect = (productId: string) => {
    setSelectedProductId(productId);
    const match = rxProducts.find((p) => p.id === productId);
    if (match) {
      setMedicationName(match.name);
      setDosage(match.dosageOrSize);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg('');
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
    ];
    if (!allowed.includes(file.type)) {
      setErrorMsg('Please upload a JPG, PNG, WEBP image or PDF prescription.');
      return;
    }

    setFileName(file.name.slice(0, 180));
    setFileType(file.type.slice(0, 60));

    if (file.type.startsWith('image/')) {
      try {
        const compressed = await compressImageToDataUrl(file);
        setPreviewDataUrl(compressed);
      } catch {
        setErrorMsg('Could not process image preview. Please try another file.');
      }
    } else {
      setPreviewDataUrl(undefined);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }

    if (patientName.trim().length < 2 || doctorName.trim().length < 2) {
      setErrorMsg('Please enter both patient name and prescribing physician.');
      return;
    }
    if (medicationName.trim().length < 2 || dosage.trim().length < 1) {
      setErrorMsg('Please enter the prescribed medication name and dosage.');
      return;
    }
    if (!fileName) {
      setErrorMsg('Please attach a photo or PDF scan of your prescription.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await onSubmitPrescription({
        patientName: patientName.trim(),
        doctorName: doctorName.trim(),
        clinicName: clinicName.trim(),
        medicationName: medicationName.trim(),
        dosage: dosage.trim(),
        productId: selectedProductId,
        fileName,
        fileType,
        previewDataUrl,
        notes: notes.trim(),
      });

      const linkedProduct = rxProducts.find((p) => p.id === selectedProductId);
      if (linkedProduct) {
        onAddToCartWithRx(linkedProduct, created.id);
      }

      setDoctorName('');
      setClinicName('');
      setNotes('');
      setFileName('');
      setFileType('');
      setPreviewDataUrl(undefined);
      setSuccessMsg(
        linkedProduct
          ? `Prescription uploaded and linked to ${linkedProduct.name} in your bag.`
          : 'Prescription uploaded for pharmacist verification.',
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to upload prescription.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
      <div className="bg-indigo-950 text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-indigo-200 mb-2">
            Nourish &amp; Bloom Clinical Dispensary · Licensed Verification
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-balance">
            Upload Your Prescription for Pharmacist Review
          </h1>
          <p className="text-sm text-indigo-100 mt-2 leading-relaxed">
            Upload a clear photo or PDF of your signed prescription. Our
            licensed clinical pharmacists verify dosage, interactions, and
            refill eligibility before dispatch.
          </p>
        </div>
        <div className="bg-indigo-900/70 border border-indigo-800 rounded-xl p-4 text-xs space-y-1.5 shrink-0">
          <p className="font-semibold text-white">Accepted Documents</p>
          <p className="text-indigo-200">JPG, PNG, WEBP, or PDF</p>
          <p className="text-indigo-200">Typical review time: 15–30 min</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5"
        >
          <h2 className="text-lg font-semibold text-slate-900">
            New Prescription Submission
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="rx-product"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Dispensary Medication
              </label>
              <select
                id="rx-product"
                value={selectedProductId}
                onChange={(e) => handleProductSelect(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-700"
              >
                {rxProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatKES(p.price)}
                  </option>
                ))}
                <option value="">Other unlisted prescription medication</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="rx-med-name"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Medication Name on Script
              </label>
              <input
                id="rx-med-name"
                type="text"
                required
                maxLength={160}
                value={medicationName}
                onChange={(e) => setMedicationName(e.target.value)}
                placeholder="e.g. Amoxicillin 500mg"
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-700"
              />
            </div>

            <div>
              <label
                htmlFor="rx-patient"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Patient Full Name
              </label>
              <input
                id="rx-patient"
                type="text"
                required
                maxLength={120}
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Full name as shown on Rx"
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-700"
              />
            </div>

            <div>
              <label
                htmlFor="rx-dosage"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Prescribed Dosage &amp; Quantity
              </label>
              <input
                id="rx-dosage"
                type="text"
                required
                maxLength={80}
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
                placeholder="e.g. 500mg · 30 capsules"
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-700"
              />
            </div>

            <div>
              <label
                htmlFor="rx-doctor"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Prescribing Physician
              </label>
              <input
                id="rx-doctor"
                type="text"
                required
                maxLength={120}
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                placeholder="Dr. Amina Wanjiku"
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-700"
              />
            </div>

            <div>
              <label
                htmlFor="rx-clinic"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Clinic or Hospital (Optional)
              </label>
              <input
                id="rx-clinic"
                type="text"
                maxLength={120}
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                placeholder="Nairobi Care Clinic"
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Prescription Document (Photo or PDF)
            </label>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-indigo-600 rounded-xl p-6 cursor-pointer bg-slate-50 hover:bg-indigo-50/30 transition-colors text-center">
              <UploadCloud className="w-7 h-7 text-indigo-700 mb-2" />
              <span className="text-sm font-medium text-slate-900">
                {fileName ? fileName : 'Choose prescription photo or PDF'}
              </span>
              <span className="text-xs text-slate-500 mt-1">
                Ensure physician signature, date, and medication dosage are
                legible
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            {previewDataUrl && (
              <div className="mt-3 border border-slate-200 rounded-xl p-2 bg-slate-50">
                <img
                  src={previewDataUrl}
                  alt="Prescription preview"
                  className="max-h-44 mx-auto rounded-lg object-contain"
                />
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="rx-notes"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Notes for Pharmacist (Allergies or Delivery Instructions)
            </label>
            <textarea
              id="rx-notes"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="No known drug allergies..."
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-700"
            />
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors disabled:opacity-60"
          >
            {submitting
              ? 'Uploading Securely...'
              : isSignedIn
                ? 'Submit Prescription & Add to Bag'
                : 'Sign In to Upload Prescription'}
          </button>
        </form>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              Your Prescriptions
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {prescriptions.length} on file
            </span>
          </div>

          {!isSignedIn ? (
            <div className="py-8 text-center space-y-3 border border-dashed border-slate-200 rounded-xl p-4">
              <FileCheck2 className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600">
                Sign in to view your uploaded prescriptions and real-time
                pharmacist verification status.
              </p>
              <button
                type="button"
                onClick={onRequireSignIn}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-700 rounded-lg hover:bg-indigo-800"
              >
                Sign In with Google
              </button>
            </div>
          ) : prescriptions.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl p-4">
              You have not uploaded any prescriptions yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {prescriptions.map((rx) => {
                const matchedProd = rxProducts.find(
                  (p) => p.id === rx.productId,
                );
                return (
                  <div
                    key={rx.id}
                    className="py-4 first:pt-0 last:pb-0 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {rx.medicationName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {rx.dosage} · Dr. {rx.doctorName}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
                          rx.status === 'approved'
                            ? 'text-emerald-700'
                            : rx.status === 'rejected'
                              ? 'text-rose-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {rx.status === 'approved' && (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        {rx.status === 'rejected' && (
                          <XCircle className="w-3.5 h-3.5" />
                        )}
                        {rx.status === 'pending_review' && (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        {rx.status === 'approved'
                          ? 'Approved'
                          : rx.status === 'rejected'
                            ? 'Action Needed'
                            : 'Pending Review'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <FileText className="w-3.5 h-3.5" />
                      <span className="truncate">{rx.fileName}</span>
                    </div>

                    {rx.pharmacistNotes && (
                      <p className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                        Pharmacist note: {rx.pharmacistNotes}
                      </p>
                    )}

                    {matchedProd && rx.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => onAddToCartWithRx(matchedProd, rx.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:text-indigo-900"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add {matchedProd.name} to Bag
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
