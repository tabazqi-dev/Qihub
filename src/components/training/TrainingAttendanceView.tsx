import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { TrainingSession } from '../../types';
import { jsPDF } from 'jspdf';
import {
  Users,
  Plus,
  Trash2,
  Download,
  CheckCircle2,
  PenTool,
  RotateCcw,
  Sparkles,
  UserCheck,
  Building2,
  Pencil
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
  const [selectedHotelFilter, setSelectedHotelFilter] = useState<string>('ALL');
  const [isSessionModalOpen, setIsSessionModalOpen] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);

  // Create / Edit Training Session Form
  const [hotelNameInput, setHotelNameInput] = useState('');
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

  const UNNAMED_HOTEL_KEY = '__NO_HOTEL__';

  const getHotelKey = (session: TrainingSession) => {
    const trimmed = session.hotelName?.trim();
    return trimmed ? trimmed : UNNAMED_HOTEL_KEY;
  };

  const getHotelLabel = (key: string) =>
    key === UNNAMED_HOTEL_KEY ? 'Tanpa Nama Hotel' : key;

  const existingHotelNames = useMemo(() => {
    const set = new Set<string>();
    trainingSessions.forEach((s) => {
      const trimmed = s.hotelName?.trim();
      if (trimmed) set.add(trimmed);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [trainingSessions]);

  const hotelGroups = useMemo(() => {
    const groups = new Map<string, TrainingSession[]>();
    trainingSessions.forEach((session) => {
      const key = getHotelKey(session);
      const list = groups.get(key) || [];
      list.push(session);
      groups.set(key, list);
    });

    return Array.from(groups.entries()).sort(([keyA], [keyB]) => {
      if (keyA === UNNAMED_HOTEL_KEY) return 1;
      if (keyB === UNNAMED_HOTEL_KEY) return -1;
      return keyA.localeCompare(keyB);
    });
  }, [trainingSessions]);

  const filteredSessions = useMemo(() => {
    if (selectedHotelFilter === 'ALL') return trainingSessions;
    return trainingSessions.filter((s) => getHotelKey(s) === selectedHotelFilter);
  }, [trainingSessions, selectedHotelFilter]);

  const selectedSession =
    trainingSessions.find((s) => s.id === selectedSessionId) ||
    filteredSessions[0] ||
    trainingSessions[0] ||
    null;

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
    if (selectedHotelFilter !== 'ALL') {
      const exists = hotelGroups.some(([key]) => key === selectedHotelFilter);
      if (!exists) {
        setSelectedHotelFilter('ALL');
      }
    }
  }, [hotelGroups, selectedHotelFilter]);

  useEffect(() => {
    if (filteredSessions.length === 0) return;
    if (!selectedSessionId || !filteredSessions.some((s) => s.id === selectedSessionId)) {
      setSelectedSessionId(filteredSessions[0].id);
    }
  }, [filteredSessions, selectedSessionId]);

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

  const openCreateSessionModal = (presetHotel?: string) => {
    setEditingSessionId(null);
    const defaultHotel =
      presetHotel !== undefined
        ? presetHotel
        : selectedHotelFilter !== 'ALL' && selectedHotelFilter !== UNNAMED_HOTEL_KEY
        ? selectedHotelFilter
        : '';
    setHotelNameInput(defaultHotel);
    setTopicInput('');
    setDateInput(new Date().toISOString().split('T')[0]);
    setTrainerInput('');
    setLocationInput('');
    setNotesInput('');
    setIsSessionModalOpen(true);
  };

  const openEditSessionModal = (session: TrainingSession) => {
    setEditingSessionId(session.id);
    setHotelNameInput(session.hotelName || '');
    setTopicInput(session.topic || '');
    setDateInput(session.date || new Date().toISOString().split('T')[0]);
    setTrainerInput(session.trainer || '');
    setLocationInput(session.location || '');
    setNotesInput(session.notes || '');
    setIsSessionModalOpen(true);
  };

  const handleSaveSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hotelNameInput.trim()) {
      showToast('Nama Hotel wajib diisi!', 'warning');
      return;
    }
    if (!topicInput.trim()) {
      showToast('Topik training wajib diisi!', 'warning');
      return;
    }

    const cleanHotel = hotelNameInput.trim();
    const payload = {
      hotelName: cleanHotel,
      topic: topicInput.trim(),
      date: dateInput || new Date().toISOString().split('T')[0],
      trainer: trainerInput.trim() || undefined,
      location: locationInput.trim() || undefined,
      notes: notesInput.trim() || undefined,
    };

    if (editingSessionId) {
      updateTrainingSession(editingSessionId, payload);
      setIsSessionModalOpen(false);
      setEditingSessionId(null);
      showToast('Sesi training berhasil diperbarui!', 'success');
    } else {
      const newId = addTrainingSession(payload);
      setSelectedSessionId(newId);
      if (selectedHotelFilter !== 'ALL' && selectedHotelFilter !== cleanHotel) {
        setSelectedHotelFilter(cleanHotel);
      }
      setIsSessionModalOpen(false);
      showToast('Sesi training baru berhasil dibuat!', 'success');
    }
  };

  const handleSignAttendance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSession) return;
    if (!attendeeName.trim() || !attendeePosition.trim()) {
      showToast('Nama Lengkap dan Posisi / Jabatan wajib diisi!', 'warning');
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
      email: attendeeEmail.trim() || '-',
      position: attendeePosition.trim(),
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
          } else if (idx < 5 && val && val !== '-') {
            doc.setFont('helvetica', 'normal');
            let fontSize = 7.5;
            doc.setFontSize(fontSize);
            doc.setTextColor(20, 20, 20);
            const maxWidth = colWidths[idx] - 2.5;
            while (doc.getTextWidth(val) > maxWidth && fontSize > 5) {
              fontSize -= 0.5;
              doc.setFontSize(fontSize);
            }
            doc.text(val, currentX + 1.5, currentY + 6.8);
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

      const signatureCenterX = pageWidth - margin - 35;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(40, 40, 40);
      doc.text('Prepared by,', signatureCenterX, currentY, { align: 'center' });

      currentY += 20;
      const trainerDisplay = selectedSession.trainer
        ? `( ${selectedSession.trainer} )`
        : '( ___________________________ )';
      doc.text(trainerDisplay, signatureCenterX, currentY, { align: 'center' });

      // Save PDF
      const safeTopic = (selectedSession.topic || 'Training').replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeHotel = selectedSession.hotelName
        ? `${selectedSession.hotelName.replace(/[^a-zA-Z0-9_-]/g, '_')}_`
        : '';
      doc.save(`Training_Attendance_${safeHotel}${safeTopic}_${formattedDate.replace(/\//g, '-')}.pdf`);
      showToast('Berkas PDF Absen Training berhasil diunduh!', 'success');
    } catch {
      showToast('Gagal menghasilkan berkas PDF', 'error');
    }
  };

  const handleDownloadHotelPdf = async (hotelKey: string) => {
    const sessionsToExport = trainingSessions.filter((s) => getHotelKey(s) === hotelKey);
    if (sessionsToExport.length === 0) return;

    try {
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
        // Fallback
      }

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = 210;
      const margin = 15;

      for (let sIdx = 0; sIdx < sessionsToExport.length; sIdx++) {
        const session = sessionsToExport[sIdx];
        if (sIdx > 0) {
          doc.addPage();
        }

        const drawHeader = () => {
          if (logoDataUrl) {
            doc.addImage(logoDataUrl, 'PNG', margin, 11, 46, 13);
          } else {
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
          doc.setDrawColor(20, 20, 20);
          doc.setLineWidth(0.8);
          doc.line(margin, 26, pageWidth - margin, 26);
        };

        drawHeader();

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(20, 20, 20);
        const formattedDate = formatDateDDMMYYYY(session.date || new Date().toISOString().split('T')[0]);
        const dateText = `Date : ${formattedDate}`;
        doc.text(dateText, pageWidth - margin - 65, 34);
        doc.setLineWidth(0.3);
        doc.line(pageWidth - margin - 65, 36, pageWidth - margin, 36);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.text('TRAINING ATTENDANCE LIST', pageWidth / 2, 44, { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        const hotelPrefix = session.hotelName ? `[${session.hotelName}] ` : '';
        doc.text(`TOPIC : ${hotelPrefix}${session.topic}`, margin, 53);

        const startY = 60;
        const colWidths = [10, 38, 42, 30, 30, 30];
        const headers = ['NO', 'NAME', 'EMAIL', 'POSITION', 'DEPARTEMENT', 'SIGN'];
        let currentY = startY;
        const rowHeight = 10;
        const maxRows = Math.max(15, session.attendees.length);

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

        drawTableHeader(currentY);
        currentY += rowHeight;

        for (let i = 0; i < maxRows; i++) {
          if (currentY + rowHeight > 265) {
            doc.addPage();
            currentY = 25;
            drawTableHeader(currentY);
            currentY += rowHeight;
          }

          const attendee = session.attendees[i];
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
            } else if (idx < 5 && val && val !== '-') {
              doc.setFont('helvetica', 'normal');
              let fontSize = 7.5;
              doc.setFontSize(fontSize);
              doc.setTextColor(20, 20, 20);
              const maxWidth = colWidths[idx] - 2.5;
              while (doc.getTextWidth(val) > maxWidth && fontSize > 5) {
                fontSize -= 0.5;
                doc.setFontSize(fontSize);
              }
              doc.text(val, currentX + 1.5, currentY + 6.8);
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

        currentY += 14;
        if (currentY > 260) {
          doc.addPage();
          currentY = 30;
        }

        const signatureCenterX = pageWidth - margin - 35;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(40, 40, 40);
        doc.text('Prepared by,', signatureCenterX, currentY, { align: 'center' });

        currentY += 20;
        const trainerDisplay = session.trainer
          ? `( ${session.trainer} )`
          : '( ___________________________ )';
        doc.text(trainerDisplay, signatureCenterX, currentY, { align: 'center' });
      }

      const hotelNameSafe = hotelKey === UNNAMED_HOTEL_KEY ? 'All_Hotels' : hotelKey.replace(/[^a-zA-Z0-9_-]/g, '_');
      doc.save(`Training_Attendance_Hotel_${hotelNameSafe}_${sessionsToExport.length}_sessions.pdf`);
      showToast(`PDF Gabungan ${sessionsToExport.length} sesi untuk hotel ${getHotelLabel(hotelKey)} berhasil diunduh!`, 'success');
    } catch {
      showToast('Gagal menghasilkan berkas PDF gabungan hotel', 'error');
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
            onClick={() => openCreateSessionModal()}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Sesi Training Baru</span>
          </button>
        </div>
      </div>

      {/* Sessions List Bar Grouped by Hotel */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-500" />
            <span>Daftar Sesi Training Berdasarkan Hotel ({trainingSessions.length})</span>
          </h3>
        </div>

        {/* Hotel Filter Pills */}
        {trainingSessions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedHotelFilter('ALL')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                selectedHotelFilter === 'ALL'
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-neutral-50 dark:bg-neutral-800/60 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:border-indigo-400'
              }`}
            >
              Semua Hotel ({trainingSessions.length})
            </button>
            {hotelGroups.map(([hotelKey, sessions]) => (
              <button
                key={hotelKey}
                type="button"
                onClick={() => setSelectedHotelFilter(hotelKey)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                  selectedHotelFilter === hotelKey
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-neutral-50 dark:bg-neutral-800/60 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:border-indigo-400'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 opacity-80" />
                <span>{getHotelLabel(hotelKey)}</span>
                <span className="opacity-75">({sessions.length})</span>
              </button>
            ))}
          </div>
        )}

        {trainingSessions.length === 0 ? (
          <div className="py-8 text-center text-neutral-400 text-xs space-y-2">
            <Users className="w-8 h-8 mx-auto opacity-40" />
            <p>Belum ada sesi training.</p>
            <button
              type="button"
              onClick={() => openCreateSessionModal('')}
              className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
            >
              Buat sesi pertama sekarang
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {hotelGroups
              .filter(([hotelKey]) => selectedHotelFilter === 'ALL' || hotelKey === selectedHotelFilter)
              .map(([hotelKey, sessions]) => (
                <div
                  key={hotelKey}
                  className="p-3.5 rounded-xl bg-neutral-50/70 dark:bg-neutral-800/30 border border-neutral-200/80 dark:border-neutral-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                        {getHotelLabel(hotelKey)}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-100/80 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-semibold">
                        {sessions.length} Sesi
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      {sessions.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleDownloadHotelPdf(hotelKey)}
                          className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 hover:text-indigo-600 dark:hover:text-indigo-400 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 px-2.5 py-1 rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
                          title="Download Semua Sesi Hotel Ini dalam 1 File PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download PDF Gabungan ({sessions.length} Sesi)</span>
                        </button>
                      )}
                      {hotelKey !== UNNAMED_HOTEL_KEY && (
                        <button
                          type="button"
                          onClick={() => openCreateSessionModal(hotelKey)}
                          className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Tambah Sesi</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    {sessions.map((session) => {
                      const isSelected = session.id === selectedSession?.id;
                      return (
                        <div
                          key={session.id}
                          onClick={() => setSelectedSessionId(session.id)}
                          className={`px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${
                            isSelected
                              ? 'bg-indigo-50/90 dark:bg-indigo-950/60 border-indigo-400 dark:border-indigo-500 shadow-sm ring-1 ring-indigo-400/30'
                              : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-700/80 hover:border-neutral-300 dark:hover:border-neutral-600'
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

                          <div className="flex items-center gap-1 ml-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditSessionModal(session);
                              }}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-indigo-600 hover:bg-neutral-200/60 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
                              title="Edit Sesi / Nama Hotel"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteTrainingSession(session.id);
                              }}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-neutral-200/60 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
                              title="Hapus Sesi"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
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
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-block text-[10px] font-bold uppercase font-mono px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                    Sesi Aktif
                  </span>
                  {selectedSession.hotelName && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                      <Building2 className="w-3 h-3" />
                      {selectedSession.hotelName}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditSessionModal(selectedSession)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit Sesi</span>
                  </button>
                </div>
                <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
                  {selectedSession.topic}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 flex flex-wrap items-center gap-3 font-mono">
                  <span>Tanggal: {formatDateDDMMYYYY(selectedSession.date)}</span>
                  {selectedSession.trainer && <span>• Trainer: {selectedSession.trainer}</span>}
                  {selectedSession.location && <span>• Lokasi: {selectedSession.location}</span>}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-sm transition-colors whitespace-nowrap shrink-0"
                  title="Download PDF untuk sesi aktif ini saja"
                >
                  <Download className="w-4 h-4" />
                  <span>Download PDF Sesi Ini</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadHotelPdf(getHotelKey(selectedSession))}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-sm transition-colors whitespace-nowrap shrink-0"
                  title="Download semua sesi di hotel ini ke dalam 1 file PDF"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Semua Sesi Hotel Ini (1 PDF)</span>
                </button>
              </div>
            </div>

            {/* Sign-In Form for Participants (Spacious Layout: Inputs Left, Signature Right) */}
            <form onSubmit={handleSignAttendance} className="space-y-4 pt-1">
              <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
                <PenTool className="w-4 h-4 text-indigo-500" />
                <span>Form Absensi & Tanda Tangan Peserta</span>
              </h4>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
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
                      Email (Opsional)
                    </label>
                    <input
                      type="email"
                      value={attendeeEmail}
                      onChange={(e) => setAttendeeEmail(e.target.value)}
                      placeholder="budi@sindata.co.id"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                      Posisi / Jabatan *
                    </label>
                    <input
                      type="text"
                      required
                      value={attendeePosition}
                      onChange={(e) => setAttendeePosition(e.target.value)}
                      placeholder="Contoh: Income Audit"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                      Departemen / Divisi (Opsional)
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
                <div className="lg:col-span-6 flex flex-col justify-between gap-3 h-full">
                  <div className="flex-1 flex flex-col space-y-1.5">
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

                    <div className="flex-1 min-h-[190px] border-2 border-neutral-300 dark:border-neutral-700 rounded-2xl bg-white overflow-hidden relative touch-none shadow-inner flex">
                      <canvas
                        ref={canvasRef}
                        width={560}
                        height={240}
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                        onTouchStart={startDrawing}
                        onTouchMove={draw}
                        onTouchEnd={stopDrawing}
                        className="w-full h-full min-h-[190px] cursor-crosshair block bg-white"
                      />
                      {!hasSigned && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-neutral-400 text-xs font-medium">
                          Tanda tangani di area putih ini...
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-colors"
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

      {/* Modal: Create / Edit Training Session */}
      {isSessionModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/60 backdrop-blur-xs animate-in fade-in"
          onClick={() => setIsSessionModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
              <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-500" />
                <span>{editingSessionId ? 'Edit Sesi Training' : 'Buat Sesi Training Baru'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsSessionModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveSession} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                  Nama Hotel *
                </label>
                <input
                  type="text"
                  required
                  list="training-hotel-suggestions"
                  value={hotelNameInput}
                  onChange={(e) => setHotelNameInput(e.target.value)}
                  placeholder="Contoh: Hotel Tentrem Yogyakarta"
                  className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs"
                />
                <datalist id="training-hotel-suggestions">
                  {existingHotelNames.map((hotel) => (
                    <option key={hotel} value={hotel} />
                  ))}
                </datalist>
                {existingHotelNames.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {existingHotelNames.slice(0, 6).map((hotel) => (
                      <button
                        key={hotel}
                        type="button"
                        onClick={() => setHotelNameInput(hotel)}
                        className={`text-[10px] px-2 py-0.5 rounded-lg border cursor-pointer transition-colors ${
                          hotelNameInput.trim() === hotel
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:border-indigo-400'
                        }`}
                      >
                        {hotel}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                  Topik Training *
                </label>
                <input
                  type="text"
                  required
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  placeholder="Contoh: VHP Front Office & Night Audit"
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
                  onClick={() => setIsSessionModalOpen(false)}
                  className="px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 cursor-pointer text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer text-xs"
                >
                  {editingSessionId ? 'Simpan Perubahan' : 'Simpan Sesi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
