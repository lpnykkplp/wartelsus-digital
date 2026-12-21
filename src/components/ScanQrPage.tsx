import React, { useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  ImageUp,
  Loader2,
  Phone,
  Plus,
  QrCode,
  Search,
  SwitchCamera,
  UserCheck,
  X,
} from 'lucide-react';
import { getLocalTodayISO } from '../data/mockData';
import {
  extractWbpIdFromQrPayload,
  lookupWbpInFirestoreById,
  normalizePhoneNumber,
  searchWbpInFirestore,
} from '../services/firestoreService';
import {
  HUBUNGAN_OPTIONS,
  NavPage,
  NomorTeleponRecord,
  TransaksiWartelsus,
  WbpRecord,
} from '../types';

interface ScanQrPageProps {
  wbpList: WbpRecord[];
  nomorTeleponList: NomorTeleponRecord[];
  petugasList: string[];
  activePetugas: string;
  onChangeActivePetugas: (name: string) => void;
  adminUid: string;
  onAddNomorTelepon: (
    payload: Omit<NomorTeleponRecord, 'id' | 'createdByUid'>
  ) => Promise<string>;
  onRecordTransaction: (
    payload: Omit<
      TransaksiWartelsus,
      'id' | 'status' | 'createdByUid' | 'createdAtIso'
    >
  ) => Promise<TransaksiWartelsus>;
  onNavigate: (page: NavPage) => void;
}

const LAINNYA_VALUE = 'Lainnya';

const KETERANGAN_PRESETS = [
  'Komunikasi keluarga rutin',
  'Konfirmasi jadwal kunjungan besuk',
  'Koordinasi kuasa hukum',
  'Kabar kesehatan keluarga',
];

function formatRecordedTimestamp(iso?: string): string {
  if (!iso) return 'Otomatis (Server Firestore)';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function isValidPhoneFormat(raw: string): boolean {
  const norm = normalizePhoneNumber(raw);
  const digitsOnly = norm.replace(/\D/g, '');
  return digitsOnly.length >= 6 && digitsOnly.length <= 20;
}

export function ScanQrPage({
  wbpList,
  nomorTeleponList,
  petugasList,
  activePetugas,
  onChangeActivePetugas,
  adminUid,
  onAddNomorTelepon,
  onRecordTransaction,
  onNavigate,
}: ScanQrPageProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const scanBusyRef = useRef(false);
  const scanPausedRef = useRef(false);
  const scanCooldownUntilRef = useRef(0);
  const keepCameraActiveRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(
    'environment'
  );
  const facingModeRef = useRef<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanningQrImage, setScanningQrImage] = useState(false);

  // Manual search fallback state
  const [manualQuery, setManualQuery] = useState('');
  const [searchingManual, setSearchingManual] = useState(false);
  const [manualResults, setManualResults] = useState<WbpRecord[] | null>(null);

  // Firestore WBP + Phones lookup state
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [selectedWbp, setSelectedWbp] = useState<WbpRecord | null>(null);
  const [allPhones, setAllPhones] = useState<NomorTeleponRecord[]>([]);
  const [selectedPhone, setSelectedPhone] = useState<NomorTeleponRecord | null>(
    null
  );

  // Post-scan 2-step flow: 'identity' (Identitas WBP) -> 'record' (Simpan Pencatatan)
  const [scanStep, setScanStep] = useState<'identity' | 'record'>('identity');

  // Inline "Tambah Nomor Telepon Manual" state on Identitas WBP screen
  const [manualPhoneNumber, setManualPhoneNumber] = useState('');
  const [manualPhoneOwner, setManualPhoneOwner] = useState('');
  const [manualRelationSelect, setManualRelationSelect] = useState<string>('Ibu');
  const [manualRelationCustom, setManualRelationCustom] = useState('');
  const [savingManualPhone, setSavingManualPhone] = useState(false);
  const [manualPhoneError, setManualPhoneError] = useState<string | null>(null);

  // Recording form state (NO timer, NO durasi, NO jam mulai, NO jam selesai)
  const [petugas, setPetugas] = useState(
    activePetugas || petugasList[0] || 'Petugas Wartelsus'
  );
  const [keterangan, setKeterangan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Notification banner shown after saving & clearing form
  const [savedNotification, setSavedNotification] =
    useState<TransaksiWartelsus | null>(null);

  useEffect(() => {
    if (activePetugas && petugasList.includes(activePetugas)) {
      setPetugas(activePetugas);
    } else if (petugasList.length > 0 && !petugasList.includes(petugas)) {
      setPetugas(petugasList[0]);
    }
  }, [activePetugas, petugasList, petugas]);

  useEffect(() => {
    facingModeRef.current = facingMode;
  }, [facingMode]);

  const stopCamera = () => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const handleUserStopCamera = () => {
    keepCameraActiveRef.current = false;
    stopCamera();
  };

  useEffect(() => {
    return () => {
      keepCameraActiveRef.current = false;
      if (scanTimerRef.current !== null) {
        window.clearInterval(scanTimerRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (!selectedWbp) return;
    const syncedPhones = nomorTeleponList.filter(
      (p) => p.wbpId === selectedWbp.id
    );
    if (syncedPhones.length > 0) {
      setAllPhones((prev) => {
        const byId = new Map<string, NomorTeleponRecord>();
        prev.forEach((p) => byId.set(p.id, p));
        syncedPhones.forEach((p) => byId.set(p.id, p));
        return Array.from(byId.values());
      });
    }
  }, [nomorTeleponList, selectedWbp]);

  const resetManualPhoneInputs = () => {
    setManualPhoneNumber('');
    setManualPhoneOwner('');
    setManualRelationSelect('Ibu');
    setManualRelationCustom('');
    setManualPhoneError(null);
  };

  const loadWbpFromFirestore = async (
    qrOrId: string,
    preferPhoneId?: string
  ) => {
    const cleanId = extractWbpIdFromQrPayload(qrOrId);
    if (!cleanId) return;

    scanPausedRef.current = true;
    setLookupError(null);
    setSubmitError(null);
    setManualPhoneError(null);

    // 1. Instant 0ms lookup from live Firestore onSnapshot cache
    const cleanLower = cleanId.toLowerCase();
    const cachedWbp = wbpList.find(
      (w) =>
        w.id === cleanId ||
        w.id.toLowerCase() === cleanLower ||
        w.noRegistrasi === cleanId ||
        w.noRegistrasi.toLowerCase() === cleanLower
    );

    if (cachedWbp) {
      const cachedPhones = nomorTeleponList.filter(
        (p) => p.wbpId === cachedWbp.id
      );
      const cachedActivePhones = cachedPhones.filter((p) => p.aktif);

      setSelectedWbp(cachedWbp);
      setAllPhones(cachedPhones);

      if (preferPhoneId) {
        const preferred =
          cachedActivePhones.find((p) => p.id === preferPhoneId) ?? null;
        setSelectedPhone(preferred);
      } else if (cachedActivePhones.length === 1) {
        setSelectedPhone(cachedActivePhones[0]);
      } else {
        setSelectedPhone(null);
      }

      setScanStep('identity');
      setSavedNotification(null);
      setKeterangan('');
      if (!preferPhoneId) {
        resetManualPhoneInputs();
      }
      setLookupLoading(false);
      return;
    }

    // 2. Fallback parallel network fetch if WBP is not yet in local snapshot
    setLookupLoading(true);
    try {
      const result = await lookupWbpInFirestoreById(cleanId);
      if (!result) {
        setSelectedWbp(null);
        setAllPhones([]);
        setSelectedPhone(null);
        setScanStep('identity');
        setLookupError(
          `Data WBP dengan ID "${cleanId}" tidak ditemukan di Cloud Firestore. Gunakan pencarian manual di bawah.`
        );
        return;
      }

      setSelectedWbp(result.wbp);
      setAllPhones(result.allPhones);

      if (preferPhoneId) {
        const preferred =
          result.activePhones.find((p) => p.id === preferPhoneId) ?? null;
        setSelectedPhone(preferred);
      } else if (result.activePhones.length === 1) {
        setSelectedPhone(result.activePhones[0]);
      } else {
        setSelectedPhone(null);
      }

      setScanStep('identity');
      setSavedNotification(null);
      setKeterangan('');
      if (!preferPhoneId) {
        resetManualPhoneInputs();
      }
    } catch (err) {
      setLookupError(
        err instanceof Error
          ? err.message
          : 'Gagal mengambil data WBP dari Cloud Firestore.'
      );
    } finally {
      setLookupLoading(false);
    }
  };

  const handleQrDetected = async (rawPayload: string) => {
    if (
      scanBusyRef.current ||
      scanPausedRef.current ||
      Date.now() < scanCooldownUntilRef.current
    ) {
      return;
    }
    const extracted = extractWbpIdFromQrPayload(rawPayload);
    if (!extracted) return;

    scanBusyRef.current = true;
    scanPausedRef.current = true;
    await loadWbpFromFirestore(extracted);
    scanBusyRef.current = false;
  };

  const startScanLoop = () => {
    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts?: { formats?: string[] }) => {
          detect: (
            source: ImageBitmapSource
          ) => Promise<Array<{ rawValue?: string }>>;
        };
      }
    ).BarcodeDetector;
    const detector = BarcodeDetectorCtor
      ? new BarcodeDetectorCtor({ formats: ['qr_code'] })
      : null;

    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
    }
    scanTimerRef.current = window.setInterval(() => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (
        !video ||
        !canvas ||
        video.readyState < 2 ||
        scanBusyRef.current ||
        scanPausedRef.current ||
        Date.now() < scanCooldownUntilRef.current
      ) {
        return;
      }
      const rawW = video.videoWidth;
      const rawH = video.videoHeight;
      if (!rawW || !rawH) return;

      if (detector) {
        detector
          .detect(video)
          .then((codes) => {
            const hit = codes.find((c) => c.rawValue)?.rawValue;
            if (hit) {
              void handleQrDetected(hit);
            }
          })
          .catch(() => {
            // Fallback handled on next tick
          });
        return;
      }

      const maxDim = 480;
      const scale = rawW > maxDim ? maxDim / rawW : 1;
      const width = Math.max(1, Math.round(rawW * scale));
      const height = Math.max(1, Math.round(rawH * scale));

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, width, height);
      const imageData = ctx.getImageData(0, 0, width, height);
      const code = jsQR(imageData.data, width, height, {
        inversionAttempts: 'attemptBoth',
      });
      if (code && code.data) {
        void handleQrDetected(code.data);
      }
    }, 120);
  };

  const startCamera = async (overrideMode?: 'environment' | 'user') => {
    const mode = overrideMode ?? facingModeRef.current;
    keepCameraActiveRef.current = true;
    setCameraError(null);
    setLookupError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      keepCameraActiveRef.current = false;
      setCameraError(
        'Kamera tidak tersedia pada peramban ini. Gunakan unggah gambar QR atau pencarian manual di bawah.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      startScanLoop();
    } catch {
      keepCameraActiveRef.current = false;
      setCameraActive(false);
      setCameraError(
        'Izin kamera ditolak atau kamera tidak ditemukan. Gunakan pencarian manual WBP di bawah.'
      );
    }
  };

  const resumeCameraIfEnabled = async () => {
    scanPausedRef.current = false;
    scanCooldownUntilRef.current = Date.now() + 700;
    if (!keepCameraActiveRef.current) return;

    const existingStream = streamRef.current;
    const hasLiveTrack =
      existingStream !== null &&
      existingStream
        .getVideoTracks()
        .some((track) => track.readyState === 'live');

    if (hasLiveTrack && videoRef.current) {
      if (videoRef.current.srcObject !== existingStream) {
        videoRef.current.srcObject = existingStream;
      }
      try {
        await videoRef.current.play();
      } catch {
        stopCamera();
        await startCamera(facingModeRef.current);
        return;
      }
      setCameraActive(true);
      if (scanTimerRef.current === null) {
        startScanLoop();
      }
    } else {
      stopCamera();
      await startCamera(facingModeRef.current);
    }
  };

  useEffect(() => {
    if (
      !selectedWbp &&
      !lookupLoading &&
      !lookupError &&
      keepCameraActiveRef.current
    ) {
      void resumeCameraIfEnabled();
    }
  }, [selectedWbp, lookupLoading, lookupError]);

  const handleSwitchCamera = async () => {
    const nextMode: 'environment' | 'user' =
      facingMode === 'environment' ? 'user' : 'environment';
    facingModeRef.current = nextMode;
    setFacingMode(nextMode);
    if (cameraActive) {
      stopCamera();
      await startCamera(nextMode);
    }
  };

  const handleQrImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCameraError(null);
    setLookupError(null);
    setScanningQrImage(true);

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const canvas = canvasRef.current || document.createElement('canvas');
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        const maxDim = 1200;
        const scale =
          Math.max(natW, natH) > maxDim ? maxDim / Math.max(natW, natH) : 1;
        canvas.width = Math.max(1, Math.round(natW * scale));
        canvas.height = Math.max(1, Math.round(natH * scale));
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          setCameraError('Gagal membaca gambar QR.');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, canvas.width, canvas.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (code && code.data) {
          void handleQrDetected(code.data);
        } else {
          setCameraError(
            'Kode QR tidak terdeteksi pada gambar. Silakan coba lagi atau gunakan pencarian manual.'
          );
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
        setScanningQrImage(false);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setScanningQrImage(false);
      setCameraError('File gambar tidak dapat diproses.');
    };
    img.src = objectUrl;
  };

  const handleManualSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = manualQuery.trim();
    if (!q) {
      setManualResults(null);
      return;
    }

    setSearchingManual(true);
    setLookupError(null);
    const localMatch = () => {
      const lower = q.toLowerCase();
      return wbpList.filter(
        (w) =>
          w.id.toLowerCase().includes(lower) ||
          w.noRegistrasi.toLowerCase().includes(lower) ||
          w.nama.toLowerCase().includes(lower)
      );
    };

    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const results = localMatch();
        setManualResults(results);
        if (results.length === 1) {
          await loadWbpFromFirestore(results[0].id);
        } else if (results.length === 0) {
          setLookupError(
            `Mode offline: WBP "${q}" tidak ditemukan di data lokal yang tersimpan.`
          );
        }
        return;
      }

      const results = await searchWbpInFirestore(q);
      setManualResults(results);
      if (results.length === 1) {
        await loadWbpFromFirestore(results[0].id);
      } else if (results.length === 0) {
        setLookupError(
          `WBP dengan kata kunci "${q}" tidak ditemukan di Cloud Firestore.`
        );
      }
    } catch {
      const fallback = localMatch();
      setManualResults(fallback);
      if (fallback.length === 1) {
        await loadWbpFromFirestore(fallback[0].id);
      } else if (fallback.length === 0) {
        setLookupError(
          `Tidak dapat terhubung ke server dan WBP "${q}" tidak ditemukan di cache lokal.`
        );
      }
    } finally {
      setSearchingManual(false);
    }
  };

  const displayedManualList = useMemo(() => {
    if (manualResults !== null) return manualResults.slice(0, 8);
    const q = manualQuery.trim().toLowerCase();
    if (!q) return wbpList.slice(0, 6);
    return wbpList
      .filter(
        (w) =>
          w.id.toLowerCase().includes(q) ||
          w.noRegistrasi.toLowerCase().includes(q) ||
          w.nama.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [manualResults, manualQuery, wbpList]);

  const activePhones = useMemo(
    () => allPhones.filter((p) => p.aktif),
    [allPhones]
  );

  const clearFormState = () => {
    scanPausedRef.current = false;
    scanCooldownUntilRef.current = Date.now() + 700;
    setSelectedWbp(null);
    setAllPhones([]);
    setSelectedPhone(null);
    setScanStep('identity');
    setKeterangan('');
    setManualQuery('');
    setManualResults(null);
    setLookupError(null);
    setSubmitError(null);
    resetManualPhoneInputs();
  };

  const handleSaveManualPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWbp) return;
    setManualPhoneError(null);

    const trimmedPhone = manualPhoneNumber.trim();
    const resolvedHubungan =
      manualRelationSelect === LAINNYA_VALUE
        ? manualRelationCustom.trim()
        : manualRelationSelect;
    const trimmedOwner =
      manualPhoneOwner.trim() || resolvedHubungan || 'Keluarga';

    if (!trimmedPhone) {
      setManualPhoneError('Nomor telepon baru tidak boleh kosong.');
      return;
    }
    if (!isValidPhoneFormat(trimmedPhone)) {
      setManualPhoneError(
        'Format nomor telepon tidak valid. Masukkan minimal 6 digit angka.'
      );
      return;
    }
    if (manualRelationSelect === LAINNYA_VALUE && resolvedHubungan.length < 2) {
      setManualPhoneError(
        'Harap isi keterangan hubungan secara manual untuk pilihan Lainnya.'
      );
      return;
    }
    if (trimmedOwner.length < 2) {
      setManualPhoneError('Nama pemilik nomor minimal 2 karakter.');
      return;
    }

    const incomingNorm = normalizePhoneNumber(trimmedPhone);
    const duplicate = allPhones.find(
      (existing) => normalizePhoneNumber(existing.nomorTelepon) === incomingNorm
    );
    if (duplicate) {
      setManualPhoneError(
        `Nomor telepon ${trimmedPhone} sudah terdaftar untuk WBP ${selectedWbp.nama} (${duplicate.namaPenerima} · ${duplicate.hubungan}).`
      );
      return;
    }

    setSavingManualPhone(true);
    try {
      const createdId = await onAddNomorTelepon({
        wbpId: selectedWbp.id,
        noRegistrasiWbp: selectedWbp.noRegistrasi || selectedWbp.id,
        namaWbp: selectedWbp.nama,
        nomorTelepon: trimmedPhone,
        namaPenerima: trimmedOwner,
        hubungan: resolvedHubungan,
        aktif: true,
      });
      const newPhoneRecord: NomorTeleponRecord = {
        id: createdId,
        wbpId: selectedWbp.id,
        noRegistrasiWbp: selectedWbp.noRegistrasi || selectedWbp.id,
        namaWbp: selectedWbp.nama,
        nomorTelepon: trimmedPhone,
        namaPenerima: trimmedOwner,
        hubungan: resolvedHubungan,
        aktif: true,
        createdByUid: adminUid,
      };
      setAllPhones((prev) => [...prev, newPhoneRecord]);
      setSelectedPhone(newPhoneRecord);
      resetManualPhoneInputs();
    } catch (err) {
      setManualPhoneError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan nomor telepon ke Cloud Firestore.'
      );
    } finally {
      setSavingManualPhone(false);
    }
  };

  const handleProceedToRecord = async () => {
    if (!selectedWbp || selectedWbp.status !== 'Aktif') return;
    setSubmitError(null);
    setManualPhoneError(null);

    // Jika petugas sudah mengetik nomor manual namun belum menekan Tambah Nomor, simpan sekalian jika valid
    if (!selectedPhone && manualPhoneNumber.trim() !== '') {
      const trimmedPhone = manualPhoneNumber.trim();
      const resolvedHubungan =
        manualRelationSelect === LAINNYA_VALUE
          ? manualRelationCustom.trim()
          : manualRelationSelect;
      const trimmedOwner =
        manualPhoneOwner.trim() || resolvedHubungan || 'Keluarga';

      if (!isValidPhoneFormat(trimmedPhone)) {
        setManualPhoneError(
          'Format nomor telepon tidak valid. Masukkan minimal 6 digit angka.'
        );
        return;
      }
      if (manualRelationSelect === LAINNYA_VALUE && resolvedHubungan.length < 2) {
        setManualPhoneError(
          'Harap isi keterangan hubungan secara manual untuk pilihan Lainnya.'
        );
        return;
      }

      const incomingNorm = normalizePhoneNumber(trimmedPhone);
      const duplicate = allPhones.find(
        (existing) =>
          normalizePhoneNumber(existing.nomorTelepon) === incomingNorm
      );
      if (duplicate) {
        if (duplicate.aktif) {
          setSelectedPhone(duplicate);
          resetManualPhoneInputs();
          setScanStep('record');
          return;
        }
        setManualPhoneError(
          `Nomor ${trimmedPhone} sudah terdaftar namun berstatus Nonaktif.`
        );
        return;
      }

      setSavingManualPhone(true);
      try {
        const createdId = await onAddNomorTelepon({
          wbpId: selectedWbp.id,
          noRegistrasiWbp: selectedWbp.noRegistrasi || selectedWbp.id,
          namaWbp: selectedWbp.nama,
          nomorTelepon: trimmedPhone,
          namaPenerima: trimmedOwner,
          hubungan: resolvedHubungan,
          aktif: true,
        });
        const newPhoneRecord: NomorTeleponRecord = {
          id: createdId,
          wbpId: selectedWbp.id,
          noRegistrasiWbp: selectedWbp.noRegistrasi || selectedWbp.id,
          namaWbp: selectedWbp.nama,
          nomorTelepon: trimmedPhone,
          namaPenerima: trimmedOwner,
          hubungan: resolvedHubungan,
          aktif: true,
          createdByUid: adminUid,
        };
        resetManualPhoneInputs();
        setAllPhones((prev) => [...prev, newPhoneRecord]);
        setSelectedPhone(newPhoneRecord);
        setScanStep('record');
      } catch (err) {
        setManualPhoneError(
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan nomor telepon ke Cloud Firestore.'
        );
      } finally {
        setSavingManualPhone(false);
      }
      return;
    }

    if (!selectedPhone || !selectedPhone.aktif) {
      setManualPhoneError(
        'Pilih salah satu nomor telepon aktif di atas atau tambahkan nomor telepon baru.'
      );
      return;
    }

    setScanStep('record');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWbp || selectedWbp.status !== 'Aktif') return;
    if (!selectedPhone || !selectedPhone.aktif) {
      setSubmitError('Pilih salah satu nomor telepon aktif sebelum menyimpan.');
      return;
    }

    setSubmitError(null);
    setSubmitting(true);

    try {
      const created = await onRecordTransaction({
        tanggal: getLocalTodayISO(),
        wbpId: selectedWbp.id,
        noRegistrasi: selectedWbp.noRegistrasi || selectedWbp.id,
        namaWbp: selectedWbp.nama,
        blok: selectedWbp.blok,
        kamar: selectedWbp.kamar || '-',
        nomorTeleponId: selectedPhone.id,
        nomorTujuan: selectedPhone.nomorTelepon,
        namaPenerima: selectedPhone.namaPenerima,
        hubungan: selectedPhone.hubungan,
        petugas,
        keterangan: keterangan.trim(),
      });

      // Tampilkan notifikasi, kosongkan form, dan kembali ke kamera aktif
      setSavedNotification(created);
      clearFormState();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan catatan penggunaan ke Firestore.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const hasSelectedWbp = Boolean(selectedWbp) && !lookupLoading && !lookupError;

  return (
    <div className="space-y-6">
      {/* Notifikasi Berhasil Tersimpan (muncul setelah form dikosongkan) */}
      {savedNotification && (
        <div
          role="status"
          className="bg-[#EEF5F1] border border-[#BBD6C6] border-t-2 border-t-[#165B38] p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#165B38] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-[#111111]">
                  Pencatatan Wartelsus Berhasil Disimpan
                </h2>
                <p className="mt-0.5 text-xs text-[#165B38]">
                  Form telah dikosongkan dan siap untuk pemindaian QR berikutnya.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSavedNotification(null)}
              aria-label="Tutup notifikasi tersimpan"
              className="p-1.5 rounded-[2px] text-[#165B38] hover:bg-[#165B38]/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-[#BBD6C6] text-xs">
            <div>
              <dt className="text-[#165B38]">ID Transaksi</dt>
              <dd className="mt-0.5 font-mono font-semibold text-[#111111] tabular-nums">
                {savedNotification.id}
              </dd>
            </div>
            <div>
              <dt className="text-[#165B38]">Timestamp Otomatis</dt>
              <dd className="mt-0.5 font-mono font-medium text-[#111111] tabular-nums">
                {formatRecordedTimestamp(savedNotification.createdAtIso)}
              </dd>
            </div>
            <div>
              <dt className="text-[#165B38]">ID &amp; Nama WBP</dt>
              <dd className="mt-0.5 font-medium text-[#111111]">
                <span className="font-mono">{savedNotification.wbpId}</span> ·{' '}
                {savedNotification.namaWbp} (Blok {savedNotification.blok})
              </dd>
            </div>
            <div>
              <dt className="text-[#165B38]">Nomor &amp; Pemilik</dt>
              <dd className="mt-0.5 font-medium text-[#111111]">
                <span className="font-mono tabular-nums">
                  {savedNotification.nomorTujuan}
                </span>{' '}
                · {savedNotification.namaPenerima}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#165B38]">
            <span>
              ID Nomor:{' '}
              <span className="font-mono">
                {savedNotification.nomorTeleponId}
              </span>{' '}
              · Petugas:{' '}
              <span className="font-medium text-[#111111]">
                {savedNotification.petugas}
              </span>
              {savedNotification.keterangan
                ? ` · Ket: ${savedNotification.keterangan}`
                : ''}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('riwayat')}
              className="font-semibold text-[#111111] underline underline-offset-2 hover:text-[#C92A2A]"
            >
              Lihat di Riwayat
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Pemindai QR Kamera & Pencarian Manual */}
        <section
          className={`lg:col-span-5 swiss-panel p-5 sm:p-6 space-y-5 ${
            hasSelectedWbp ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* Compact Shift / Petugas Aktif Bar */}
          <div className="p-3 bg-[#FAFAF8] border border-[#D4D4CF] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <UserCheck className="w-4 h-4 text-[#C92A2A] shrink-0" />
              <div className="min-w-0">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#5C5C5C]">
                  Shift / Petugas Aktif
                </div>
                <div className="text-xs font-semibold text-[#111111] truncate">
                  {petugas}
                </div>
              </div>
            </div>
            <select
              aria-label="Pilih petugas shift aktif"
              value={petugas}
              onChange={(e) => {
                const next = e.target.value;
                setPetugas(next);
                onChangeActivePetugas(next);
              }}
              className="h-9 px-2.5 rounded-[2px] border border-[#D4D4CF] bg-white text-xs text-[#111111] focus:outline-none focus:border-[#111111] shrink-0"
            >
              {petugasList.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b-2 border-[#111111]">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#111111] leading-tight">
                Scan QR WBP
              </h2>
              <p className="mt-0.5 text-xs text-[#5C5C5C]">
                Pindai QR permanen (ID unik WBP) untuk mencari data di Firestore
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {cameraActive && (
                <button
                  type="button"
                  onClick={() => void handleSwitchCamera()}
                  title={
                    facingMode === 'environment'
                      ? 'Ganti ke Kamera Depan'
                      : 'Ganti ke Kamera Belakang'
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-[2px] border border-[#D4D4CF] bg-white text-[#111111] hover:border-[#111111] hover:bg-[#F3F2EE] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  <SwitchCamera className="w-4 h-4" />
                  <span>
                    {facingMode === 'environment'
                      ? 'Kamera Depan'
                      : 'Kamera Belakang'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={
                  cameraActive ? handleUserStopCamera : () => void startCamera()
                }
                className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-[2px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  cameraActive
                    ? 'bg-[#FDF2F2] border border-[#EAB8B8] text-[#8F1D1D] hover:bg-[#C92A2A] hover:text-white'
                    : 'bg-[#111111] text-white hover:bg-[#C92A2A]'
                }`}
              >
                {cameraActive ? (
                  <>
                    <CameraOff className="w-4 h-4" />
                    <span>Matikan</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4" />
                    <span>Aktifkan Kamera</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="relative aspect-[4/3] w-full bg-[#111111] overflow-hidden border border-[#111111] flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${
                cameraActive ? 'block' : 'hidden'
              } ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {!cameraActive && (
              <div className="text-center px-6 py-8">
                <div className="w-12 h-12 mx-auto border border-[#404040] text-white flex items-center justify-center">
                  <QrCode className="w-6 h-6" />
                </div>
                <p className="mt-3 text-sm font-medium text-white">
                  Kamera Pemindai QR Siap
                </p>
                <p className="mt-1 text-xs text-[#D4D4CF] max-w-xs mx-auto">
                  Aktifkan kamera sekali di awal untuk memindai kartu QR, atau
                  unggah gambar QR / gunakan pencarian manual di bawah.
                </p>
              </div>
            )}

            {cameraActive && hasSelectedWbp && (
              <div className="absolute inset-0 bg-[#111111]/85 backdrop-blur-[2px] flex flex-col items-center justify-center text-center px-5">
                <p className="text-sm font-semibold text-white">
                  Pemindaian Dijeda Sementara
                </p>
                <p className="mt-1 text-xs text-[#D4D4CF] max-w-xs">
                  Kamera akan otomatis memindai kembali setelah pencatatan
                  selesai disimpan.
                </p>
              </div>
            )}

            <div className="pointer-events-none absolute inset-6 sm:inset-8">
              <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-[#C92A2A]" />
              <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-[#C92A2A]" />
              <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-[#C92A2A]" />
              <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-[#C92A2A]" />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleQrImageUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={scanningQrImage}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] text-xs font-medium text-[#111111] transition-colors"
            >
              <ImageUp className="w-4 h-4 text-[#111111]" />
              <span>
                {scanningQrImage
                  ? 'Membaca Gambar QR...'
                  : 'Pindai dari Gambar / Foto QR'}
              </span>
            </button>
          </div>

          {cameraError && (
            <div className="p-3.5 bg-[#FAF5EB] border border-[#E5D0A8] text-xs text-[#8A5308] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{cameraError}</span>
            </div>
          )}

          {/* Pencarian Manual jika QR gagal */}
          <div className="pt-4 border-t border-[#D4D4CF] space-y-3">
            <form onSubmit={handleManualSearchSubmit} className="space-y-2">
              <label
                htmlFor="manual-wbp-search"
                className="block text-xs font-semibold text-[#111111]"
              >
                Pencarian Manual (Jika QR Gagal / Rusak)
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#5C5C5C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="manual-wbp-search"
                    type="text"
                    value={manualQuery}
                    onChange={(e) => {
                      setManualQuery(e.target.value);
                      if (!e.target.value.trim()) setManualResults(null);
                      if (lookupError) setLookupError(null);
                    }}
                    placeholder="Ketik ID WBP, No. Reg, atau Nama..."
                    className="w-full h-11 pl-10 pr-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] placeholder:text-[#737373] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111] transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searchingManual}
                  className="px-5 h-11 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] disabled:bg-[#EBEAE6] disabled:text-[#999994] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  {searchingManual ? 'Mencari...' : 'Cari'}
                </button>
              </div>
            </form>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#404040]">
                  {manualResults !== null
                    ? `Hasil Pencarian Firestore (${manualResults.length})`
                    : 'Daftar Cepat WBP'}
                </span>
                <span className="text-[#737373]">Ketuk untuk muat data</span>
              </div>

              {displayedManualList.length === 0 ? (
                <div className="p-4 border border-[#D4D4CF] text-center text-xs text-[#5C5C5C]">
                  Tidak ada WBP yang cocok.
                </div>
              ) : (
                <div className="divide-y divide-[#E8E8E4] border border-[#D4D4CF] max-h-[280px] overflow-y-auto">
                  {displayedManualList.map((wbp) => {
                    const isSelected = selectedWbp?.id === wbp.id;
                    return (
                      <button
                        key={wbp.id}
                        type="button"
                        onClick={() => void loadWbpFromFirestore(wbp.id)}
                        className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                          isSelected
                            ? 'bg-[#111111] text-white'
                            : 'bg-white hover:bg-[#F3F2EE] text-[#111111]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">
                            {wbp.nama}
                          </div>
                          <div
                            className={`text-xs font-mono tabular-nums truncate ${
                              isSelected ? 'text-[#D4D4CF]' : 'text-[#5C5C5C]'
                            }`}
                          >
                            {wbp.id} · Blok {wbp.blok} ({wbp.kamar})
                          </div>
                        </div>
                        <span
                          className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                            isSelected
                              ? 'text-[#C92A2A]'
                              : wbp.status === 'Aktif'
                              ? 'text-[#165B38]'
                              : 'text-[#A61E1E]'
                          }`}
                        >
                          {isSelected ? 'Terpilih' : wbp.status}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right Column: Identitas WBP (Step 1) -> Konfirmasi Pencatatan (Step 2) */}
        <section className="lg:col-span-7 swiss-panel p-5 sm:p-6 space-y-5">
          {lookupLoading ? (
            <div className="py-16 text-center space-y-3">
              <Loader2 className="w-7 h-7 text-[#111111] animate-spin mx-auto" />
              <p className="text-sm font-medium text-[#111111]">
                Mencari data WBP dan nomor telepon di Cloud Firestore...
              </p>
            </div>
          ) : lookupError ? (
            <div className="p-4 bg-[#FDF2F2] border border-[#EAB8B8] border-t-2 border-t-[#C92A2A] text-xs sm:text-sm text-[#8F1D1D] space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-[#C92A2A] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#111111]">
                    WBP Tidak Ditemukan
                  </p>
                  <p className="mt-0.5">{lookupError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLookupError(null);
                  scanPausedRef.current = false;
                }}
                className="min-h-[38px] px-4 py-1.5 rounded-[2px] border border-[#111111] bg-white hover:bg-[#111111] hover:text-white text-xs font-medium text-[#111111] transition-colors"
              >
                Pindai QR Ulang
              </button>
            </div>
          ) : !selectedWbp ? (
            <div className="py-16 px-4 text-center space-y-3">
              <div className="w-12 h-12 mx-auto border border-[#D4D4CF] bg-[#F3F2EE] text-[#111111] flex items-center justify-center">
                <QrCode className="w-6 h-6" />
              </div>
              <h3 className="font-editorial text-2xl font-semibold text-[#111111]">
                Menunggu Pemindaian QR atau Pencarian Manual
              </h3>
              <p className="text-xs sm:text-sm text-[#5C5C5C] max-w-md mx-auto">
                Arahkan kamera ke QR Code permanen milik WBP atau gunakan
                pencarian manual untuk menampilkan identitas WBP.
              </p>
            </div>
          ) : scanStep === 'identity' ? (
            /* STEP 1: IDENTITAS WBP */
            <div className="space-y-5">
              {/* Top Action Bar & Header */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-[#111111]">
                <span className="font-mono text-xs font-semibold text-[#5C5C5C]">
                  01 / Identitas WBP
                </span>
                <button
                  type="button"
                  onClick={clearFormState}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] border border-[#D4D4CF] text-xs font-medium text-[#111111] hover:border-[#111111] hover:bg-[#F3F2EE] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Pindai Ulang / Ganti WBP</span>
                </button>
              </div>

              {/* WBP Identity Row */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E8E8E4]">
                <div className="min-w-0">
                  <h2 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-[#111111] leading-tight">
                    {selectedWbp.nama}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-[#5C5C5C] font-mono tabular-nums">
                    ID: {selectedWbp.id} · Blok {selectedWbp.blok}
                    {selectedWbp.kamar && selectedWbp.kamar !== '-'
                      ? ` · Kamar ${selectedWbp.kamar}`
                      : ''}
                  </p>
                </div>

                <span
                  className={`text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 ${
                    selectedWbp.status === 'Aktif'
                      ? 'text-[#165B38]'
                      : 'text-[#A61E1E]'
                  }`}
                >
                  {selectedWbp.status === 'Aktif'
                    ? 'Terdaftar · Aktif'
                    : 'Nonaktif'}
                </span>
              </div>

              {selectedWbp.status !== 'Aktif' && (
                <div className="p-3.5 bg-[#FDF2F2] border border-[#EAB8B8] text-xs text-[#8F1D1D] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#C92A2A]" />
                  <span>
                    WBP berstatus Nonaktif tidak dapat melanjutkan pencatatan
                    wartelsus.
                  </span>
                </div>
              )}

              {/* Section: Nomor Telepon Terdaftar */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm sm:text-base font-semibold text-[#111111]">
                    Nomor Telepon Terdaftar
                  </h3>
                  <span className="font-mono text-xs text-[#5C5C5C] tabular-nums">
                    {activePhones.length} aktif / {allPhones.length} terdaftar
                  </span>
                </div>

                {allPhones.length === 0 ? (
                  <div className="p-4 border border-dashed border-[#D4D4CF] bg-[#FAFAF8] text-xs text-[#5C5C5C]">
                    Belum ada nomor telepon terdaftar untuk WBP ini. Tambahkan
                    nomor baru melalui formulir di bawah.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {allPhones.map((num) => {
                      const isChosen = selectedPhone?.id === num.id;
                      const isSelectable = num.aktif;
                      return (
                        <button
                          key={num.id}
                          type="button"
                          disabled={!isSelectable}
                          onClick={() => {
                            if (!isSelectable) return;
                            setSelectedPhone(num);
                            setManualPhoneError(null);
                          }}
                          className={`w-full min-h-[64px] p-4 rounded-[2px] border text-left transition-colors flex items-center justify-between gap-3 ${
                            !isSelectable
                              ? 'bg-[#F3F2EE] border-[#E8E8E4] opacity-60 cursor-not-allowed'
                              : isChosen
                              ? 'bg-[#111111] border-[#111111] text-white'
                              : 'bg-white border-[#D4D4CF] hover:border-[#111111] hover:bg-[#F3F2EE] text-[#111111]'
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 font-mono text-base font-semibold tabular-nums">
                              <Phone
                                className={`w-4 h-4 shrink-0 ${
                                  isChosen ? 'text-[#C92A2A]' : 'text-[#5C5C5C]'
                                }`}
                              />
                              <span>{num.nomorTelepon}</span>
                            </div>
                            <div
                              className={`text-xs sm:text-sm truncate ${
                                isChosen ? 'text-[#D4D4CF]' : 'text-[#5C5C5C]'
                              }`}
                            >
                              Pemilik: {num.namaPenerima} · {num.hubungan}
                              {!num.aktif ? ' · Nonaktif' : ''}
                            </div>
                          </div>

                          {isSelectable && (
                            <div
                              className={`w-5 h-5 rounded-[2px] border flex items-center justify-center shrink-0 transition-colors ${
                                isChosen
                                  ? 'bg-[#C92A2A] border-[#C92A2A] text-white'
                                  : 'border-[#D4D4CF] bg-white'
                              }`}
                            >
                              {isChosen && <Check className="w-3.5 h-3.5" />}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Section: Tambah Nomor Telepon Manual */}
              <div className="pt-4 border-t border-[#D4D4CF] space-y-4">
                <div>
                  <h3 className="text-sm sm:text-base font-semibold text-[#111111]">
                    Tambah Nomor Telepon Manual
                  </h3>
                  <p className="mt-0.5 text-xs text-[#5C5C5C]">
                    Jika nomor tujuan belum terdaftar, tambahkan dan simpan ke
                    Firestore sebelum melanjutkan.
                  </p>
                </div>

                {manualPhoneError && (
                  <div
                    role="alert"
                    className="p-3 bg-[#FDF2F2] border border-[#EAB8B8] text-xs text-[#8F1D1D] flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#C92A2A]" />
                    <span>{manualPhoneError}</span>
                  </div>
                )}

                <form
                  onSubmit={handleSaveManualPhone}
                  noValidate
                  className="space-y-3.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="scan-manual-phone"
                        className="block text-xs font-medium text-[#404040] mb-1.5"
                      >
                        Nomor telepon baru
                      </label>
                      <input
                        id="scan-manual-phone"
                        type="tel"
                        maxLength={25}
                        value={manualPhoneNumber}
                        onChange={(e) => {
                          setManualPhoneNumber(e.target.value);
                          if (manualPhoneError) setManualPhoneError(null);
                        }}
                        placeholder="Contoh: 085712345678"
                        className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm font-mono tabular-nums text-[#111111] placeholder:font-sans placeholder:text-[#737373] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="scan-manual-owner"
                        className="block text-xs font-medium text-[#404040] mb-1.5"
                      >
                        Pemilik nomor (Nama)
                      </label>
                      <input
                        id="scan-manual-owner"
                        type="text"
                        maxLength={100}
                        value={manualPhoneOwner}
                        onChange={(e) => {
                          setManualPhoneOwner(e.target.value);
                          if (manualPhoneError) setManualPhoneError(null);
                        }}
                        placeholder="Nama pemilik nomor tujuan"
                        className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] placeholder:text-[#737373] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="block text-xs font-medium text-[#404040]">
                      Pilih hubungan pemilik nomor
                    </span>
                    <div
                      role="group"
                      aria-label="Pilih hubungan pemilik nomor"
                      className="flex flex-wrap gap-1.5"
                    >
                      {[...HUBUNGAN_OPTIONS, LAINNYA_VALUE].map((opt) => {
                        const isActiveRel = manualRelationSelect === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setManualRelationSelect(opt);
                              if (manualPhoneError) setManualPhoneError(null);
                            }}
                            className={`min-h-[36px] px-3.5 py-1.5 rounded-[2px] border text-xs font-medium transition-colors whitespace-nowrap ${
                              isActiveRel
                                ? 'bg-[#111111] border-[#111111] text-white'
                                : 'bg-white border-[#D4D4CF] text-[#404040] hover:border-[#111111] hover:text-[#111111]'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {manualRelationSelect === LAINNYA_VALUE && (
                      <input
                        type="text"
                        maxLength={40}
                        value={manualRelationCustom}
                        onChange={(e) => {
                          setManualRelationCustom(e.target.value);
                          if (manualPhoneError) setManualPhoneError(null);
                        }}
                        placeholder="Tulis hubungan secara manual (mis. Kuasa Hukum, Paman)"
                        className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] placeholder:text-[#737373] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                      />
                    )}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingManualPhone}
                      className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] border border-[#111111] bg-white hover:bg-[#F3F2EE] disabled:opacity-60 text-xs sm:text-sm font-medium text-[#111111] transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        {savingManualPhone
                          ? 'Menyimpan Nomor...'
                          : 'Tambah & Simpan Nomor'}
                      </span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Bottom CTA: Lanjutkan Pencatatan */}
              <div className="pt-4 border-t border-[#D4D4CF] space-y-2">
                {!selectedPhone && activePhones.length > 0 && (
                  <p className="text-xs text-[#5C5C5C] text-center sm:text-left">
                    Pilih salah satu nomor telepon aktif di atas (atau isi nomor
                    baru) untuk melanjutkan pencatatan.
                  </p>
                )}
                <button
                  type="button"
                  disabled={
                    selectedWbp.status !== 'Aktif' ||
                    savingManualPhone ||
                    (!selectedPhone && manualPhoneNumber.trim() === '')
                  }
                  onClick={() => void handleProceedToRecord()}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] disabled:bg-[#EBEAE6] disabled:text-[#999994] disabled:cursor-not-allowed text-white text-sm sm:text-base font-medium transition-colors"
                >
                  <span>
                    {savingManualPhone
                      ? 'Menyimpan Nomor...'
                      : 'Lanjutkan Pencatatan'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            /* STEP 2: KONFIRMASI & SIMPAN PENCATATAN (NO timer, NO durasi) */
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#111111]">
                <button
                  type="button"
                  onClick={() => {
                    setSubmitError(null);
                    setScanStep('identity');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] border border-[#D4D4CF] text-xs font-medium text-[#111111] hover:border-[#111111] hover:bg-[#F3F2EE] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Identitas WBP</span>
                </button>
                <span className="font-mono text-xs font-semibold text-[#C92A2A]">
                  02 / Simpan Pencatatan
                </span>
              </div>

              {/* Ringkasan WBP & Nomor Terpilih */}
              <div className="p-4 sm:p-5 bg-[#FAFAF8] border border-[#D4D4CF] space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-[2px] bg-[#111111] text-white flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-editorial text-xl sm:text-2xl font-semibold text-[#111111] leading-tight">
                      {selectedWbp.nama}
                    </div>
                    <div className="text-xs text-[#5C5C5C] font-mono tabular-nums mt-0.5">
                      {selectedWbp.id} · Blok {selectedWbp.blok} · Kamar{' '}
                      {selectedWbp.kamar || '-'}
                    </div>
                  </div>
                </div>

                {selectedPhone && (
                  <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#D4D4CF] text-xs sm:text-sm">
                    <div>
                      <dt className="text-xs text-[#5C5C5C]">Nomor Telepon</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-[#111111] tabular-nums">
                        {selectedPhone.nomorTelepon}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#5C5C5C]">Pemilik Nomor</dt>
                      <dd className="mt-0.5 font-semibold text-[#111111]">
                        {selectedPhone.namaPenerima}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#5C5C5C]">
                        Hubungan Keluarga
                      </dt>
                      <dd className="mt-0.5 font-medium text-[#111111]">
                        {selectedPhone.hubungan}
                      </dd>
                    </div>
                  </dl>
                )}
              </div>

              {submitError && (
                <div className="p-3.5 bg-[#FDF2F2] border border-[#EAB8B8] text-xs text-[#8F1D1D] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#C92A2A]" />
                  <span>{submitError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="petugas-pencatat"
                      className="block text-xs font-medium text-[#404040] mb-1.5"
                    >
                      Petugas Pencatat
                    </label>
                    <select
                      id="petugas-pencatat"
                      value={petugas}
                      onChange={(e) => {
                        const next = e.target.value;
                        setPetugas(next);
                        onChangeActivePetugas(next);
                      }}
                      className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                    >
                      {petugasList.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-[#404040] mb-1.5">
                      ID Operator
                    </span>
                    <div className="h-11 px-3 rounded-[2px] border border-[#E8E8E4] bg-[#F3F2EE] flex items-center font-mono text-xs text-[#5C5C5C] truncate">
                      {adminUid}
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="keterangan-opsional"
                    className="block text-xs font-medium text-[#404040] mb-1.5"
                  >
                    Keterangan (Opsional)
                  </label>
                  <input
                    id="keterangan-opsional"
                    type="text"
                    maxLength={250}
                    value={keterangan}
                    onChange={(e) => setKeterangan(e.target.value)}
                    placeholder="Isi catatan tambahan jika diperlukan (boleh dikosongkan)"
                    className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] placeholder:text-[#737373] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                  />
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {KETERANGAN_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setKeterangan((prev) =>
                            prev === preset ? '' : preset
                          )
                        }
                        className={`px-3 py-1 text-xs rounded-[2px] border transition-colors ${
                          keterangan === preset
                            ? 'bg-[#111111] border-[#111111] text-white font-medium'
                            : 'bg-white border-[#D4D4CF] text-[#404040] hover:border-[#111111] hover:text-[#111111]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setScanStep('identity')}
                    className="min-h-[46px] px-5 py-2.5 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] text-sm font-medium text-[#111111] transition-colors"
                  >
                    Kembali
                  </button>
                  <button
                    type="submit"
                    disabled={
                      selectedWbp.status !== 'Aktif' ||
                      !selectedPhone ||
                      submitting
                    }
                    className="min-h-[46px] px-6 py-2.5 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] disabled:bg-[#EBEAE6] disabled:text-[#999994] disabled:cursor-not-allowed text-white text-sm font-medium transition-colors whitespace-nowrap"
                  >
                    {submitting
                      ? 'Menyimpan ke Firestore...'
                      : 'Simpan Pencatatan'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
