import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { TrainingSession, TrainingAttendee } from '../../types';
import { jsPDF } from 'jspdf';
import {
  Users,
  Plus,
  Trash2,
  Download,
  Calendar,
  CheckCircle2,
  FileText,
  PenTool,
  RotateCcw,
  Sparkles,
  MapPin,
  UserCheck,
  ChevronRight,
  ArrowLeft
} from 'lucide-react';

export const TrainingAttendanceView: React.FC = () => {
  const {
    trainingSessions,
    addTrainingSession,
    updateTrainingSession,
    deleteTrainingSession,
    addTrainingAttendee,
    deleteTrainingAttendee,
    showToast
  } = useApp();

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [isCreatingSession, setIsCreatingSession] = useState(false);

  // New Training Session Form
  const [topicInput, setTopicInput] = useState('');
  const [dateInput, setDateInput] = useState(() => new Date().toISOString().split('T')[0]);
  const [trainerInput, setTrainerInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [notesInput, setNotesInput] = useState('');

  // Attendee Form & Signature Canvas
  const [attendeeName, setAttendeeName] = useState('');
  const [attendeeEmail, setAttendeeEmail] = useState('');
  const [attendeePosition, setAttendeePosition] = useState('');
  const [attendeeDepartment, setAttendeeDepartment] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSigned, setHasSigned] = useState(false);

  const selectedSession = trainingSessions.find((s) => s.id === selectedSessionId) || trainingSessions[0] || null;

  // Format date to DD/MM/YYYY
  const formatDateDDMMYYYY = (dateStr?: string) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateStr;
  };

  useEffect(() => {
    if (!selectedSessionId && trainingSessions.length > 0) {
      setSelectedSessionId(trainingSessions[0].id);
    }
  }, [trainingSessions, selectedSessionId]);

  // Signature Canvas Drawing Handlers with precise coordinate scaling & white background
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#171717';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, [selectedSessionId]);

  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    setIsDrawing(true);
    setHasSigned(true);
    const coords = getCanvasCoords(e);
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const coords = getCanvasCoords(e);
    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasSigned(false);
  };

  const handleCreateSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicInput.trim()) {
      showToast('Topik training wajib diisi!', 'warning');
      return;
    }
    const newId = addTrainingSession({
      topic: topicInput.trim(),
      date: dateInput || new Date().toISOString().split('T')[0],
      trainer: trainerInput.trim() || undefined,
      location: locationInput.trim() || undefined,
      notes: notesInput.trim() || undefined,
    });
    setSelectedSessionId(newId);
    setIsCreatingSession(false);
    setTopicInput('');
    setTrainerInput('');
    setLocationInput('');
    setNotesInput('');
    showToast('Sesi training baru berhasil dibuat!', 'success');
  };

  const handleSignAttendance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSession) return;
    if (!attendeeName.trim() || !attendeeEmail.trim()) {
      showToast('Nama dan Email peserta wajib diisi!', 'warning');
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas || !hasSigned) {
      showToast('Mohon bubuhkan tanda tangan pada kotak yang tersedia!', 'warning');
      return;
    }

    const signatureDataUrl = canvas.toDataURL('image/png');
    addTrainingAttendee(selectedSession.id, {
      name: attendeeName.trim(),
      email: attendeeEmail.trim(),
      position: attendeePosition.trim() || '-',
      department: attendeeDepartment.trim() || '-',
      signatureDataUrl,
    });

    setAttendeeName('');
    setAttendeeEmail('');
    setAttendeePosition('');
    setAttendeeDepartment('');
    clearSignature();
    showToast('Absen & tanda tangan berhasil direkam!', 'success');
  };

  // Generate PDF matching reference layout with exact uploaded logo image and robust pagination
  const handleDownloadPdf = async () => {
    if (!selectedSession) return;

    try {
      // Load user's uploaded exact logo image
      let logoDataUrl = '';
      try {
        const res = await fetch('/assets/aistudio/images_ffa0012a.png');
        const blob = await res.blob();
        logoDataUrl = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(blob);
        });
      } catch {
        // Fallback if load fails
      }

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = 210; // A4 width
      const margin = 15;
      const contentWidth = pageWidth - margin * 2; // 180 mm printable width

      // 1. Header with exact uploaded logo image
      const drawHeader = () => {
        if (logoDataUrl) {
          doc.addImage(logoDataUrl, 'PNG', margin, 11, 46, 13);
        } else {
          // Fallback vector logo
          doc.setDrawColor(20, 20, 20);
          doc.setLineWidth(0.6);
          doc.setFillColor(20, 20, 20);
          doc.rect(margin, 11, 10, 10, 'F');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(15);
          doc.setTextColor(200, 20, 20);
          doc.text('SINDATA', margin + 12, 17.5);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.5);
          doc.setTextColor(70, 70, 70);
          doc.text('PT. SUPRANUSA SINDATA', margin + 12, 21.5);
        }

        // Thick horizontal divider line underneath header
        doc.setDrawColor(20, 20, 20);
        doc.setLineWidth(0.8);
        doc.line(margin, 26, pageWidth - margin, 26);
      };

      drawHeader();

      // 2. Date at top right with underline (DD/MM/YYYY format)
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(20, 20, 20);
      const formattedDate = formatDateDDMMYYYY(selectedSession.date || new Date().toISOString().split('T')[0]);
      const dateText = `Date : ${formattedDate}`;
      doc.text(dateText, pageWidth - margin - 65, 34);
      doc.setLineWidth(0.3);
      doc.line(pageWidth - margin - 65, 36, pageWidth - margin, 36);

      // 3. Document Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('TRAINING ATTENDANCE LIST', pageWidth / 2, 44, { align: 'center' });

      // 4. Topic
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(`TOPIC : ${selectedSession.topic}`, margin, 53);

      // 5. Attendance Table with perfectly fitting column widths (Sum = 180mm)
      const startY = 60;
      const colWidths = [10, 38, 42, 30, 30, 30]; // Total = 180mm exactly
      const headers = ['NO', 'NAME', 'EMAIL', 'POSITION', 'DEPARTEMENT', 'SIGN'];
      let currentY = startY;
      const rowHeight = 10;
      const maxRows = Math.max(15, selectedSession.attendees.length);

      const drawTableHeader = (y: number) => {
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(20, 20, 20);
        doc.setLineWidth(0.4);

        let currentX = margin;
        headers.forEach((h, idx) => {
          doc.rect(currentX, y, colWidths[idx], rowHeight, 'S');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.5);
          doc.setTextColor(20, 20, 20);
          doc.text(h, currentX + colWidths[idx] / 2, y + 6.5, { align: 'center' });
          currentX += colWidths[idx];
        });
      };

      // Draw initial table header
      drawTableHeader(currentY);
      currentY += rowHeight;

      // Draw Table Rows with safe pagination check
      for (let i = 0; i < maxRows; i++) {
        // If approaching bottom of page (y > 265), add new page to prevent cutting off
        if (currentY + rowHeight > 265) {
          doc.addPage();
          currentY = 25;
          drawTableHeader(currentY);
          currentY += rowHeight;
        }

        const attendee = selectedSession.attendees[i];
        let currentX = margin;

        const rowValues = [
          String(i + 1),
          attendee ? attendee.name : '',
          attendee ? attendee.email : '',
          attendee ? attendee.position : '',
          attendee ? attendee.department : '',
          '',
        ];

        rowValues.forEach((val, idx) => {
          doc.rect(currentX, currentY, colWidths[idx], rowHeight);
          if (idx === 0) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.5);
            doc.setTextColor(50, 50, 50);
            doc.text(val, currentX + colWidths[idx] / 2, currentY + 6.5, { align: 'center' });
          } else if (idx < 5 && val) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(20, 20, 20);
            const maxWidth = colWidths[idx] - 3;
            const truncated = doc.getTextWidth(val) > maxWidth ? val.substring(0, 18) + '..' : val;
            doc.text(truncated, currentX + 2, currentY + 6.5);
          }
          currentX += colWidths[idx];
        });

        if (attendee && attendee.signatureDataUrl) {
          try {
            const sigX = margin + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4] + 1;
            const sigY = currentY + 1;
            doc.addImage(attendee.signatureDataUrl, 'PNG', sigX, sigY, colWidths[5] - 2, rowHeight - 2);
          } catch {
            // Ignore
          }
        }

        currentY += rowHeight;
      }

      // 6. Footer (Prepared by) - Check page break
      currentY += 14;
      if (currentY > 260) {
        doc.addPage();
        currentY = 30;
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(40, 40, 40);
      doc.text('Prepared by,', pageWidth - margin - 45, currentY);

      currentY += 20;
      const trainerDisplay = selectedSession.trainer ? `( ${selectedSession.trainer} )` : '( _______________________________ )';
      doc.text(trainerDisplay, pageWidth - margin - 65, currentY);

      // Save PDF
      const safeTopic = (selectedSession.topic || 'Training').replace(/[^a-zA-Z0-9_-]/g, '_');
      doc.save(`Training_Attendance_${safeTopic}_${formattedDate.replace(/\//g, '-')}.pdf`);
      showToast('Berkas PDF Absen Training berhasil diunduh!', 'success');
    } catch {
      showToast('Gagal menghasilkan berkas PDF', 'error');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xs">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
            <UserCheck className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            <span>Absen & Tanda Tangan Training</span>
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Buat sesi training, kumpulkan tanda tangan digital peserta, dan unduh lembar absen PDF resmi siap cetak sesuai format perusahaan.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsCreatingSession(true)}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Sesi Training Baru</span>
          </button>
        </div>
      </div>

      {/* Sessions List Bar (Placed Above Form for a Spacious Layout) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-3 shadow-xs">
        <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
          Daftar Sesi Training ({trainingSessions.length})
        </h3>

        {trainingSessions.length === 0 ? (
          <div className="py-8 text-center text-neutral-400 text-xs space-y-2">
            <Users className="w-8 h-8 mx-auto opacity-40" />
            <p>Belum ada sesi training.</p>
            <button
              type="button"
              onClick={() => setIsCreatingSession(true)}
              className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
            >
              Buat sesi pertama sekarang
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2.5">
            {trainingSessions.map((session) => {
              const isSelected = session.id === selectedSessionId;
              return (
                <div
                  key={session.id}
                  onClick={() => setSelectedSessionId(session.id)}
                  className={`px-4 py-3 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${
                    isSelected
                      ? 'bg-indigo-50/90 dark:bg-indigo-950/50 border-indigo-400 dark:border-indigo-600 shadow-sm ring-1 ring-indigo-400/30'
                      : 'bg-neutral-50 dark:bg-neutral-800/40 border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-neutral-200/70 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300 font-semibold">
                        {formatDateDDMMYYYY(session.date)}
                      </span>
                      <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                        {session.topic}
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      {session.attendees.length} Peserta Hadir {session.trainer && `• Trainer: ${session.trainer}`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteTrainingSession(session.id);
                    }}
                    className="p-1.5 ml-2 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-neutral-200/60 dark:hover:bg-neutral-700 transition-colors"
                    title="Hapus Sesi"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Content Area (Spacious Form & Table) */}
      {selectedSession ? (
        <div className="space-y-6">
          {/* Session Header Card & PDF Download Action */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
              <div className="space-y-1">
                <span className="inline-block text-[10px] font-bold uppercase font-mono px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                  Sesi Aktif
                </span>
                <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
                  {selectedSession.topic}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 flex flex-wrap items-center gap-3 font-mono">
                  <span>Tanggal: {formatDateDDMMYYYY(selectedSession.date)}</span>
                  {selectedSession.trainer && <span>• Trainer: {selectedSession.trainer}</span>}
                  {selectedSession.location && <span>• Lokasi: {selectedSession.location}</span>}
                </p>
              </div>

              <button
                type="button"
                onClick={handleDownloadPdf}
                className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-sm transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>Download PDF Absen (Logo Resmi Sindata)</span>
              </button>
            </div>

            {/* Sign-In Form for Participants (Spacious Layout: Inputs Left, Signature Right) */}
            <form onSubmit={handleSignAttendance} className="space-y-4 pt-1">
              <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
                <PenTool className="w-4 h-4 text-indigo-500" />
                <span>Form Absensi & Tanda Tangan Peserta</span>
              </h4>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Input Fields */}
                <div className="lg:col-span-6 space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                      Nama Lengkap *
                    </label>
                    <input
                      type="text"
                      required
                      value={attendeeName}
                      onChange={(e) => setAttendeeName(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                      Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={attendeeEmail}
                      onChange={(e) => setAttendeeEmail(e.target.value)}
                      placeholder="budi@sindata.co.id"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                      Posisi / Jabatan
                    </label>
                    <input
                      type="text"
                      value={attendeePosition}
                      onChange={(e) => setAttendeePosition(e.target.value)}
                      placeholder="Contoh: Income Audit"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                      Departemen / Divisi
                    </label>
                    <input
                      type="text"
                      value={attendeeDepartment}
                      onChange={(e) => setAttendeeDepartment(e.target.value)}
                      placeholder="Contoh: Admin & General"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs"
                    />
                  </div>
                </div>

                {/* Right Column: Signature Pad & Submit */}
                <div className="lg:col-span-6 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                        Tanda Tangan Digital *
                      </label>
                      <button
                        type="button"
                        onClick={clearSignature}
                        className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Ulangi (Clear)</span>
                      </button>
                    </div>

                    <div className="border-2 border-neutral-300 dark:border-neutral-700 rounded-2xl bg-white overflow-hidden relative touch-none shadow-inner">
                      <canvas
                        ref={canvasRef}
                        width={500}
                        height={160}
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                        onTouchStart={startDrawing}
                        onTouchMove={draw}
                        onTouchEnd={stopDrawing}
                        className="w-full h-36 cursor-crosshair block bg-white"
                      />
                      {!hasSigned && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-neutral-400 text-xs font-medium">
                          Tanda tangani di area putih ini...
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      className="w-full sm:w-auto px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Simpan Ke Daftar Absen</span>
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>

          {/* Attendees Table List */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
              <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                Daftar Peserta Hadir ({selectedSession.attendees.length})
              </h4>
            </div>

            {selectedSession.attendees.length === 0 ? (
              <div className="py-12 text-center text-neutral-400 text-xs space-y-1">
                <Users className="w-8 h-8 mx-auto opacity-40" />
                <p>Belum ada peserta yang melakukan absen untuk sesi ini.</p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50 dark:bg-neutral-800/80 border-b border-neutral-200 dark:border-neutral-800 text-[10px] uppercase font-bold text-neutral-500">
                    <tr>
                      <th className="py-3 px-3 w-10 text-center">No</th>
                      <th className="py-3 px-3">Nama Lengkap</th>
                      <th className="py-3 px-3">Email</th>
                      <th className="py-3 px-3">Posisi</th>
                      <th className="py-3 px-3">Departemen</th>
                      <th className="py-3 px-3 w-28 text-center">Tanda Tangan</th>
                      <th className="py-3 px-3 w-16 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/60">
                    {selectedSession.attendees.map((att, idx) => (
                      <tr key={att.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors">
                        <td className="py-2.5 px-3 text-center font-mono text-neutral-400">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-neutral-900 dark:text-neutral-100">
                          {att.name}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-neutral-500 text-[11px]">
                          {att.email}
                        </td>
                        <td className="py-2.5 px-3 text-neutral-700 dark:text-neutral-300">
                          {att.position}
                        </td>
                        <td className="py-2.5 px-3 text-neutral-700 dark:text-neutral-300">
                          {att.department}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {att.signatureDataUrl ? (
                            <div className="w-24 h-10 bg-white rounded border border-neutral-200 dark:border-neutral-700 p-0.5 mx-auto flex items-center justify-center">
                              <img src={att.signatureDataUrl} alt="Sign" className="max-h-full max-w-full object-contain" />
                            </div>
                          ) : (
                            <span className="text-neutral-400 italic">No Sign</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => deleteTrainingAttendee(selectedSession.id, att.id)}
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer inline-flex items-center justify-center"
                            title="Hapus Peserta"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-400 space-y-3">
          <Users className="w-10 h-10 mx-auto opacity-40" />
          <p className="text-xs">Pilih atau buat sesi training terlebih dahulu.</p>
        </div>
      )}

      {/* Modal: Create Training Session */}
      {isCreatingSession && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/60 backdrop-blur-xs animate-in fade-in"
          onClick={() => setIsCreatingSession(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
              <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-500" />
                <span>Buat Sesi Training Baru</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsCreatingSession(false)}
                className="text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateSession} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                  Topik Training *
                </label>
                <input
                  type="text"
                  required
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  placeholder="Contoh: React & TypeScript Best Practices"
                  className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                    Tanggal Sesi *
                  </label>
                  <input
                    type="date"
                    required
                    value={dateInput}
                    onChange={(e) => setDateInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                    Nama Trainer (Opsional)
                  </label>
                  <input
                    type="text"
                    value={trainerInput}
                    onChange={(e) => setTrainerInput(e.target.value)}
                    placeholder="Contoh: Bpk. Ahmad"
                    className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                  Lokasi / Ruangan (Opsional)
                </label>
                <input
                  type="text"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="Contoh: Meeting Room Lt. 3 / Online Zoom"
                  className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Catatan tambahan..."
                  className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingSession(false)}
                  className="px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 cursor-pointer text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer text-xs"
                >
                  Simpan Sesi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
