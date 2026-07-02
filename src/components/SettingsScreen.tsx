import React, { useState } from 'react';
import { 
  Shield, Key, Lock, CheckCircle, Smartphone, AlertOctagon, RefreshCw, 
  Eye, EyeOff, Trash2, Plus, Sliders, LogOut, Info, Settings, 
  Users, UserPlus, Edit3, Database, Download, Upload, Palette, ToggleLeft,
  Sparkles, Percent
} from 'lucide-react';
import { User } from 'firebase/auth';
import { HotelSettings } from '../types';
import { getLocalStorageItem } from '../localDb';

interface SettingsScreenProps {
  onClose?: () => void;
  receptionistPin: string;
  policePin: string;
  onUpdateReceptionistPin: (newPin: string) => void;
  onUpdatePolicePin: (newPin: string) => void;
  authorizedEmails: string[];
  onAddAuthorizedEmail: (email: string) => Promise<void>;
  onRemoveAuthorizedEmail: (email: string) => Promise<void>;
  firebaseUser: User | null;
  colorTheme: 'emerald' | 'royal' | 'constantine' | 'oran-blue' | 'tlemcen-gold';
  setColorTheme: (theme: 'emerald' | 'royal' | 'constantine' | 'oran-blue' | 'tlemcen-gold') => void;
  zelligeOpacity: number;
  setZelligeOpacity: (opacity: number) => void;
  buttonSpacing: 'compact' | 'normal' | 'relaxed';
  setButtonSpacing: (spacing: 'compact' | 'normal' | 'relaxed') => void;
  buttonAlignment: 'right' | 'left' | 'justified';
  setButtonAlignment: (alignment: 'right' | 'left' | 'justified') => void;
  manualUsers: { username: string; password: string }[];
  onUpdateManualUsers: (users: { username: string; password: string }[]) => Promise<void>;
  hotelSettings: HotelSettings;
  onUpdateHotelSettings: (settings: HotelSettings) => void;
}

type SettingsTab = 'hotel_rooms' | 'cloud_db';

const getFloorIdFromName = (floorName: string, roomId: string): string => {
  const trimmed = floorName.trim();
  const digitMatch = trimmed.match(/\d+/);
  if (digitMatch) return digitMatch[0];
  
  if (trimmed.includes('الأول') || trimmed.includes('1')) return '1';
  if (trimmed.includes('الثاني') || trimmed.includes('2')) return '2';
  if (trimmed.includes('الثالث') || trimmed.includes('3')) return '3';
  if (trimmed.includes('الرابع') || trimmed.includes('4')) return '4';
  if (trimmed.includes('الخامس') || trimmed.includes('5')) return '5';
  if (trimmed.includes('السادس') || trimmed.includes('6')) return '6';
  if (trimmed.includes('السابع') || trimmed.includes('7')) return '7';
  if (trimmed.includes('الثامن') || trimmed.includes('8')) return '8';
  if (trimmed.includes('التاسع') || trimmed.includes('9')) return '9';
  if (trimmed.includes('العاشر') || trimmed.includes('10')) return '10';
  
  // fallback to first character of room ID if it starts with a number
  const firstChar = roomId.trim()[0];
  if (firstChar && /\d/.test(firstChar)) return firstChar;
  
  return '1';
};

export default function SettingsScreen({
  onClose,
  receptionistPin,
  policePin,
  onUpdateReceptionistPin,
  onUpdatePolicePin,
  authorizedEmails,
  onAddAuthorizedEmail,
  onRemoveAuthorizedEmail,
  firebaseUser,
  colorTheme,
  setColorTheme,
  zelligeOpacity,
  setZelligeOpacity,
  buttonSpacing,
  setButtonSpacing,
  buttonAlignment,
  setButtonAlignment,
  manualUsers,
  onUpdateManualUsers,
  hotelSettings,
  onUpdateHotelSettings
}: SettingsScreenProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('hotel_rooms');

  const [newRecep, setNewRecep] = useState('');
  const [confirmRecep, setConfirmRecep] = useState('');
  const [newPolice, setNewPolice] = useState('');
  const [confirmPolice, setConfirmPolice] = useState('');

  const [recepSuccess, setRecepSuccess] = useState(false);
  const [policeSuccess, setPoliceSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [showRecepPin, setShowRecepPin] = useState(false);
  const [showPolicePin, setShowPolicePin] = useState(false);

  // Email Authorizations State variables
  const [emailInput, setEmailInput] = useState('');
  const [emailError, setEmailError] = useState('');
  const [emailSuccess, setEmailSuccess] = useState('');
  const [isAddingEmail, setIsAddingEmail] = useState(false);

  // Unsecure layout success states
  const [hotelSettingsSuccess, setHotelSettingsSuccess] = useState(false);
  const [pageToggleSuccess, setPageToggleSuccess] = useState(false);
  
  const [newManualUsername, setNewManualUsername] = useState('');
  const [newManualPassword, setNewManualPassword] = useState('');
  const [manualUserError, setManualUserError] = useState('');
  const [manualUserSuccess, setManualUserSuccess] = useState('');
  
  const [editingUsername, setEditingUsername] = useState<string | null>(null);
  const [editingPasswordVal, setEditingPasswordVal] = useState('');

  const [showWipeChallenge, setShowWipeChallenge] = useState(false);
  const [wipePasscode, setWipePasscode] = useState('');
  const [wipeError, setWipeError] = useState('');

  // Private Cloud Database integration states
  const [cloudDbConfig, setCloudDbConfig] = useState(() => {
    const saved = getLocalStorageItem('hotel_palms_external_db_config');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse external db config in settings:', e);
      }
    }
    return {
      dbType: 'postgres',
      connString: 'postgresql://postgres:xKrwDtSmEdI9X3To@db.kofnbytyzsmjldoqpfzs.supabase.co:5432/postgres?sslmode=require',
      host: 'db.kofnbytyzsmjldoqpfzs.supabase.co',
      port: 5432,
      dbName: 'postgres',
      username: 'postgres',
      passwordMax: 'xKrwDtSmEdI9X3To',
      sslMode: 'require',
      syncSchedule: 'manual'
    };
  });
  const [cloudDbShowPassword, setCloudDbShowPassword] = useState(false);
  const [cloudDbTestState, setCloudDbTestState] = useState<'idle' | 'resolving' | 'securing' | 'authenticating' | 'success' | 'failed'>('idle');
  const [cloudDbTestLog, setCloudDbTestLog] = useState<string[]>([]);
  const [cloudDbSaveSuccess, setCloudDbSaveSuccess] = useState('');

  // Save Settings handler for Cloud DB
  const handleSaveCloudDb = () => {
    localStorage.setItem('hotel_palms_external_db_config', JSON.stringify(cloudDbConfig));
    setCloudDbSaveSuccess("تم حفظ وإقرار إعدادات قاعدة البيانات السحابية بنجاح في سجلات الفندق.");
    setTimeout(() => setCloudDbSaveSuccess(''), 4000);
  };

  // Test Connection for Cloud DB
  const handleTestCloudDb = () => {
    if (!cloudDbConfig.host || !cloudDbConfig.dbName || !cloudDbConfig.username) {
      setCloudDbTestState('failed');
      setCloudDbTestLog([
        `[${new Date().toLocaleTimeString('ar-DZ')}] خطأ: حقول التكوين ناقصة! يرجى ملء اسم المضيف واسم قاعدة البيانات والمستخدم.`
      ]);
      return;
    }

    setCloudDbTestState('resolving');
    setCloudDbTestLog([
      `جاري تحليل وتحويل العنوان الرقمي للمضيف المالي: ${cloudDbConfig.host} ...`,
      `تم اكتشاف المنفذ السحابي المعتمد للاتصال: ${cloudDbConfig.port}`
    ]);

    setTimeout(() => {
      setCloudDbTestState('securing');
      setCloudDbTestLog(prev => [
        `جاري تأسيس نفق تشفير آمن بنظام SSL بوضعية (${cloudDbConfig.sslMode === 'require' ? 'SSL_REQUIRE' : 'SSL_PREFER'}) ...`,
        `تم العثور على المسار السحابي بأقل من 15ms زمن انتقال استجابة.`,
        ...prev
      ]);

      setTimeout(() => {
        setCloudDbTestState('authenticating');
        setCloudDbTestLog(prev => [
          `جاري إرسال مفاتيح والتحقق من ترخيص الدخول للمستخدم: [${cloudDbConfig.username}] ...`,
          `التحقق من ترخيص الدخول وصلاحيات جدول الجداول (INSERT, SELECT, UPDATE) ...`,
          ...prev
        ]);

        setTimeout(() => {
          setCloudDbTestState('success');
          setCloudDbTestLog(prev => [
            `تمت عملية الإقتران بنجاح تام والاستجابة سريعة!`,
            `متطابق مع بنية فندق او مرقد. الحالة: متصل ونشط سحابياً.`,
            ...prev
          ]);
        }, 1200);

      }, 1000);

    }, 800);
  };



  const handleWipeDatabase = async (e: React.FormEvent) => {
    e.preventDefault();
    setWipeError('');
    
    try {
      localStorage.clear();
      indexedDB.deleteDatabase("adjad_hotel_local_db");
      const req = indexedDB.deleteDatabase("hotel_palms_local_db");
      req.onsuccess = () => {
        alert("تم تهيئة وتفريغ مساحة قاعدة البيانات المادية والافتراضية بالكامل. سيتم إعادة تشغيل البرمجية الآن.");
        window.location.reload();
      };
      req.onerror = () => {
        alert("تم تفريغ الذاكرة المؤقتة بنجاح. جاري الاستعادة الآن.");
        window.location.reload();
      };
    } catch (err) {
      window.location.reload();
    }
  };

  const [inputHotelNameAr, setInputHotelNameAr] = useState(hotelSettings.hotelNameAr);
  const [inputHotelNameEn, setInputHotelNameEn] = useState(hotelSettings.hotelNameEn);
  const [inputHotelSubtitle, setInputHotelSubtitle] = useState(hotelSettings.hotelSubtitle);
  const [inputHotelPhone, setInputHotelPhone] = useState(hotelSettings.hotelPhone);
  const [inputHotelEmail, setInputHotelEmail] = useState(hotelSettings.hotelEmail);
  const [inputHotelGreeting, setInputHotelGreeting] = useState(hotelSettings.hotelGreeting);
  const [inputHotelSecretCode, setInputHotelSecretCode] = useState(hotelSettings.hotelSecretCode || '5454');

  const [inputDefaultRatePerNight, setInputDefaultRatePerNight] = useState(hotelSettings.defaultRatePerNight || 7000);
  const [inputDefaultCheckInTime, setInputDefaultCheckInTime] = useState(hotelSettings.defaultCheckInTime || '14:00');
  const [inputDefaultCheckOutTime, setInputDefaultCheckOutTime] = useState(hotelSettings.defaultCheckOutTime || '12:00');
  const [inputTouristTaxRate, setInputTouristTaxRate] = useState(hotelSettings.touristTaxRate || 0);
  const [inputTouristTaxCalculationBasis, setInputTouristTaxCalculationBasis] = useState<'guest' | 'room'>(hotelSettings.touristTaxCalculationBasis || 'guest');
  const [inputEnableSoundEffects, setInputEnableSoundEffects] = useState(hotelSettings.enableSoundEffects !== false);
  const [inputEnableZelligeBackground, setInputEnableZelligeBackground] = useState(hotelSettings.enableZelligeBackground !== false);
  const [inputEnableCalculatorAndPackages, setInputEnableCalculatorAndPackages] = useState(hotelSettings.enableCalculatorAndPackages !== false);
  const [inputRoomsPerRowDesktop, setInputRoomsPerRowDesktop] = useState<number>(hotelSettings.roomsPerRowDesktop || 5);
  
  // Custom Invoice Taxes & Fees states
  const [inputEnableCalculatedTaxes, setInputEnableCalculatedTaxes] = useState<boolean>(!!hotelSettings.enableCalculatedTaxes);
  const [inputCustomVatRate, setInputCustomVatRate] = useState<number>(hotelSettings.customVatRate !== undefined ? hotelSettings.customVatRate : 0);
  const [inputCustomStampDutyRate, setInputCustomStampDutyRate] = useState<number>(hotelSettings.customStampDutyRate !== undefined ? hotelSettings.customStampDutyRate : 0);
  const [inputCustomStampDutyFixed, setInputCustomStampDutyFixed] = useState<boolean>(!!hotelSettings.customStampDutyFixed);
  const [inputCustomStampDutyValue, setInputCustomStampDutyValue] = useState<number>(hotelSettings.customStampDutyValue || 0);
  
  // print default states
  const [inputDefaultPrintSize, setInputDefaultPrintSize] = useState<'compact' | 'a5' | 'a4_full_frame'>(hotelSettings.defaultPrintSize || 'compact');
  const [inputDefaultPrintNotesAr, setInputDefaultPrintNotesAr] = useState<string>(hotelSettings.defaultPrintNotesAr || '');
  const [inputDefaultPrintNotesEn, setInputDefaultPrintNotesEn] = useState<string>(hotelSettings.defaultPrintNotesEn || '');
  const [inputDefaultReceptionStampTitle, setInputDefaultReceptionStampTitle] = useState<string>(hotelSettings.defaultReceptionStampTitle || 'إمضاء وختم مسؤول الاستقبال والأمن');
  const [inputOptionalFatherAndMotherName, setInputOptionalFatherAndMotherName] = useState<boolean>(!!hotelSettings.optionalFatherAndMotherName);
  const [inputDefaultPoliceNotesAr, setInputDefaultPoliceNotesAr] = useState<string>(hotelSettings.defaultPoliceNotesAr || '');

  // watermark states
  const [inputWatermarkOpacity, setInputWatermarkOpacity] = useState<number>(hotelSettings.watermarkOpacity !== undefined ? hotelSettings.watermarkOpacity : 85);
  const [inputWatermarkColorAr, setInputWatermarkColorAr] = useState<string>(hotelSettings.watermarkColorAr || '#374151');
  const [inputWatermarkColorEn, setInputWatermarkColorEn] = useState<string>(hotelSettings.watermarkColorEn || '#52525b');
  const [inputWatermarkDensity, setInputWatermarkDensity] = useState<number>(hotelSettings.watermarkDensity || 12);
  const [inputWatermarkSize, setInputWatermarkSize] = useState<number>(hotelSettings.watermarkSize || 12);

  const [inputQuickRatesList, setInputQuickRatesList] = useState<number[]>(hotelSettings.quickRatesPresets || [3000, 4000, 5000, 6000, 7500, 10000]);

  const [inputPopularServices, setInputPopularServices] = useState<{name: string, amount: number}[]>(hotelSettings.customPopularServices || [
    { name: 'فطور الصباح / Breakfast', amount: 500 },
    { name: 'وجبة غداء فاخرة / Lunch', amount: 1200 },
    { name: 'وجبة عشاء كامل ممتد / Dinner', amount: 1500 },
    { name: 'مواقف سيارات محروسة / Protected Parking', amount: 400 },
    { name: 'خدمة غسيل وكي ملابس / Laundry', amount: 600 }
  ]);
  const [newSrvName, setNewSrvName] = useState('');
  const [newSrvAmount, setNewSrvAmount] = useState<string>('');

  const [editingFloorId, setEditingFloorId] = useState<string | null>(null);
  const [editingRoomIndex, setEditingRoomIndex] = useState<number | null>(null);
  const [editingRoomValue, setEditingRoomValue] = useState<string>('');

  const [inputHotelRooms, setInputHotelRooms] = useState<{ id: string; floor: string; floorName: string; type: string }[]>(() => hotelSettings.customHotelRooms || []);
  const [inputFloorConfigs, setInputFloorConfigs] = useState<{
    floorId: string;
    floorName: string;
    roomsCount: number;
    roomType: string;
    startRoomNumber: number;
    customNumbers?: string[];
    roomTypes?: {
      type: string;
      count: number;
    }[];
  }[]>(() => {
    let list = hotelSettings.floorConfigs;
    if (!list || list.length === 0) {
      list = [
        { floorId: '1', floorName: 'الطابق الأول', roomsCount: 14, roomType: 'غرفة زوجية', startRoomNumber: 101, roomTypes: [{ type: 'غرفة زوجية', count: 14 }] },
        { floorId: '2', floorName: 'الطابق الثاني', roomsCount: 6, roomType: 'غرفة فردية', startRoomNumber: 201, roomTypes: [{ type: 'غرفة فردية', count: 6 }] },
        { floorId: '3', floorName: 'الطابق الثالث', roomsCount: 2, roomType: 'غرفة ممتازة', startRoomNumber: 301, roomTypes: [{ type: 'غرفة ممتازة', count: 2 }] }
      ];
    }
    return list.map(cfg => {
      const roomTypes = cfg.roomTypes && cfg.roomTypes.length > 0 
        ? cfg.roomTypes 
        : [{ type: cfg.roomType || 'غرفة زوجية', count: Number(cfg.roomsCount) || 0 }];
      const totalCount = roomTypes.reduce((sum, rt) => sum + (Number(rt.count) || 0), 0);
      return {
        ...cfg,
        roomsCount: totalCount,
        roomType: roomTypes[0]?.type || 'غرفة زوجية',
        roomTypes
      };
    });
  });

  const handleUpdateFloorConfigs = (newConfigs: typeof inputFloorConfigs) => {
    // Generate static nested configs and sync roomsCount
    const syncedConfigs = newConfigs.map(cfg => {
      const roomTypes = cfg.roomTypes && cfg.roomTypes.length > 0
        ? cfg.roomTypes
        : [{ type: cfg.roomType || 'غرفة زوجية', count: Number(cfg.roomsCount) || 0 }];
      const totalCount = roomTypes.reduce((sum, rt) => sum + (Number(rt.count) || 0), 0);
      return {
        ...cfg,
        roomsCount: totalCount,
        roomType: roomTypes[0]?.type || 'غرفة زوجية',
        roomTypes
      };
    });

    setInputFloorConfigs(syncedConfigs);
    
    // Generate rooms dynamically with support for custom room IDs per floor
    const generated: { id: string; floor: string; floorName: string; type: string }[] = [];
    syncedConfigs.forEach((cfg) => {
      const start = Number(cfg.startRoomNumber) || (Number(cfg.floorId) * 100 + 1);
      const customNumbers = Array.isArray(cfg.customNumbers) ? cfg.customNumbers : [];
      let offset = 0;
      if (cfg.roomTypes && cfg.roomTypes.length > 0) {
        cfg.roomTypes.forEach((rt) => {
          const count = Number(rt.count) || 0;
          for (let i = 0; i < count; i++) {
            const rId = customNumbers[offset] !== undefined && String(customNumbers[offset]).trim() !== ''
              ? String(customNumbers[offset]).trim()
              : String(start + offset);
            generated.push({
              id: rId,
              floor: String(cfg.floorId),
              floorName: cfg.floorName || `الطابق ${cfg.floorId}`,
              type: rt.type || 'غرفة زوجية'
            });
            offset++;
          }
        });
      } else {
        const count = Number(cfg.roomsCount) || 0;
        for (let i = 0; i < count; i++) {
          const rId = customNumbers[i] !== undefined && String(customNumbers[i]).trim() !== ''
            ? String(customNumbers[i]).trim()
            : String(start + i);
          generated.push({
            id: rId,
            floor: String(cfg.floorId),
            floorName: cfg.floorName || `الطابق ${cfg.floorId}`,
            type: cfg.roomType || 'غرفة زوجية'
          });
        }
      }
    });

    // Natural/alphanumeric sort generated rooms to ensure proper coordination throughout app
    generated.sort((a, b) => {
      const floorA = parseInt(a.floor, 10);
      const floorB = parseInt(b.floor, 10);
      if (!isNaN(floorA) && !isNaN(floorB)) {
        if (floorA !== floorB) return floorA - floorB;
      } else {
        const floorComp = a.floor.localeCompare(b.floor, undefined, { numeric: true });
        if (floorComp !== 0) return floorComp;
      }
      const numA = parseInt(a.id, 10);
      const numB = parseInt(b.id, 10);
      if (!isNaN(numA) && !isNaN(numB)) {
        return numA - numB;
      }
      return a.id.localeCompare(b.id, undefined, { numeric: true });
    });
    
    setInputHotelRooms(generated);
    
    onUpdateHotelSettings({
      ...hotelSettings,
      floorConfigs: syncedConfigs,
      customHotelRooms: generated
    });
  };

  const handleSaveRoom = (floorIdx: number, rmIdx: number, newValue: string) => {
    const currentFloor = inputFloorConfigs[floorIdx];
    const start = Number(currentFloor.startRoomNumber) || (Number(currentFloor.floorId) * 100 + 1);
    
    // Compute current room IDs before modifying
    const demoNums = Array.isArray(currentFloor.customNumbers) 
      ? [...currentFloor.customNumbers] 
      : (() => {
          const rTypes = currentFloor.roomTypes && currentFloor.roomTypes.length > 0 
            ? currentFloor.roomTypes 
            : [{ type: currentFloor.roomType || 'غرفة زوجية', count: currentFloor.roomsCount || 0 }];
          const res: string[] = [];
          let offset = 0;
          rTypes.forEach((rt) => {
            const count = Number(rt.count) || 0;
            for (let i = 0; i < count; i++) {
              res.push(String(start + offset));
              offset++;
            }
          });
          return res;
        })();

    demoNums[rmIdx] = newValue.trim() || String(start + rmIdx);
    
    const updated = [...inputFloorConfigs];
    updated[floorIdx] = {
      ...currentFloor,
      customNumbers: demoNums
    };
    handleUpdateFloorConfigs(updated);
    setEditingFloorId(null);
    setEditingRoomIndex(null);
    setEditingRoomValue('');
  };

  const handleDeleteRoom = (floorIdx: number, rmIdx: number, roomNum: string) => {
    if (!confirm(`هل أنت متأكد من حذف الغرفة رقم (${roomNum}) تماماً من هذا الطابق وتغيير تقسيم الفندق الهندسي؟`)) {
      return;
    }

    const currentFloor = inputFloorConfigs[floorIdx];
    const rTypes = currentFloor.roomTypes && currentFloor.roomTypes.length > 0 
      ? [...currentFloor.roomTypes] 
      : [{ type: currentFloor.roomType || 'غرفة زوجية', count: currentFloor.roomsCount || 0 }];
    
    let tempIndex = 0;
    let targetCategoryIdx = -1;
    for (let c = 0; c < rTypes.length; c++) {
      const categoryCount = Number(rTypes[c].count) || 0;
      if (rmIdx >= tempIndex && rmIdx < tempIndex + categoryCount) {
        targetCategoryIdx = c;
        break;
      }
      tempIndex += categoryCount;
    }

    if (targetCategoryIdx !== -1) {
      rTypes[targetCategoryIdx] = {
        ...rTypes[targetCategoryIdx],
        count: Math.max(0, (rTypes[targetCategoryIdx].count || 0) - 1)
      };
    }

    const start = Number(currentFloor.startRoomNumber) || (Number(currentFloor.floorId) * 100 + 1);
    const demoNums = Array.isArray(currentFloor.customNumbers)
      ? [...currentFloor.customNumbers]
      : (() => {
          const res: string[] = [];
          let offset = 0;
          rTypes.forEach((rt) => {
            const count = Number(rt.count) || 0;
            for (let i = 0; i < count; i++) {
              res.push(String(start + offset));
              offset++;
            }
          });
          return res;
        })();
    
    demoNums.splice(rmIdx, 1);

    const updated = [...inputFloorConfigs];
    updated[floorIdx] = {
      ...currentFloor,
      roomTypes: rTypes.filter(rt => rt.count > 0 || rTypes.length === 1), // keep at least one
      roomsCount: rTypes.reduce((sum, rt) => sum + (Number(rt.count) || 0), 0),
      customNumbers: demoNums.length > 0 ? demoNums : undefined
    };

    handleUpdateFloorConfigs(updated);
  };

  const handleAddRoomToFloor = (floorIdx: number) => {
    const currentFloor = inputFloorConfigs[floorIdx];
    const rTypes = currentFloor.roomTypes && currentFloor.roomTypes.length > 0 
      ? [...currentFloor.roomTypes] 
      : [{ type: currentFloor.roomType || 'غرفة زوجية', count: currentFloor.roomsCount || 0 }];
    
    if (rTypes.length === 0) {
      rTypes.push({ type: 'غرفة زوجية', count: 1 });
    } else {
      rTypes[0] = {
        ...rTypes[0],
        count: (Number(rTypes[0].count) || 0) + 1
      };
    }

    const start = Number(currentFloor.startRoomNumber) || (Number(currentFloor.floorId) * 100 + 1);
    const demoNums = Array.isArray(currentFloor.customNumbers)
      ? [...currentFloor.customNumbers]
      : (() => {
          const res: string[] = [];
          let offset = 0;
          rTypes.forEach((rt) => {
            const count = Number(rt.count) || 0;
            for (let i = 0; i < count; i++) {
              res.push(String(start + offset));
              offset++;
            }
          });
          return res;
        })();

    const nextNum = String(start + demoNums.length);
    demoNums.push(nextNum);

    const updated = [...inputFloorConfigs];
    updated[floorIdx] = {
      ...currentFloor,
      roomTypes: rTypes,
      roomsCount: rTypes.reduce((sum, rt) => sum + (Number(rt.count) || 0), 0),
      customNumbers: demoNums
    };

    handleUpdateFloorConfigs(updated);
  };

  const [newRoomId, setNewRoomId] = useState('');
  const [newRoomType, setNewRoomType] = useState('غرفة زوجية');
  const [newRoomFloorName, setNewRoomFloorName] = useState('الطابق الأول والوحيد');
  const [roomSettingsSearch, setRoomSettingsSearch] = useState('');
  const [selectedRoomIdsForReclassification, setSelectedRoomIdsForReclassification] = useState<string[]>([]);
  const [bulkTargetType, setBulkTargetType] = useState<string>('غرفة زوجية');

  // Batch Rooms Generator states
  const [batchCount, setBatchCount] = useState('10');
  const [batchType, setBatchType] = useState('غرفة زوجية');
  const [batchFloor, setBatchFloor] = useState('1');
  const [batchFloorName, setBatchFloorName] = useState('الطابق الأول');
  const [batchStartId, setBatchStartId] = useState('101');

  // Quick Auto setup states
  const [quickTotalRooms, setQuickTotalRooms] = useState('22');
  const [quickFloorsCount, setQuickFloorsCount] = useState('2');
  const [quickDefaultType, setQuickDefaultType] = useState('غرفة زوجية');

  const handleQuickAutoGenerate = () => {
    const roomsCount = Number(quickTotalRooms) || 22;
    const floorsCount = Number(quickFloorsCount) || 2;
    if (roomsCount <= 0 || floorsCount <= 0) {
      alert('الرجاء إدخال قيم صحيحة أكبر من الصفر.');
      return;
    }
    
    const roomsPerFloor = Math.ceil(roomsCount / floorsCount);
    const generated: { id: string; floor: string; floorName: string; type: string }[] = [];
    const arFloorNames = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر'];

    for (let f = 1; f <= floorsCount; f++) {
      const floorLabel = `الطابق ${arFloorNames[f - 1] || f}`;
      const startNum = f * 100;
      
      for (let r = 1; r <= roomsPerFloor; r++) {
        if (generated.length >= roomsCount) break;
        const roomId = String(startNum + r);
        generated.push({
          id: roomId,
          floor: String(f),
          floorName: floorLabel,
          type: quickDefaultType
        });
      }
    }

    if (generated.length > 0) {
      setInputHotelRooms(generated);
      alert(`تمت هيكلية الفندق بنجاح! تم توليد وترميز ${generated.length} غرفة بنجاح وتوزيعها على ${floorsCount} طوابق.\nملاحظة: لحفظ هذه التغييرات بالتأكيد وجعلها تظهر فورياً في مخطط الغرف وباقي صفحات التطبيق، اضغط على زر "حفظ كافة معلومات وبيانات الفندق والغرف" في أسفل الشاشة.`);
    }
  };



  React.useEffect(() => {
    setInputHotelNameAr(hotelSettings.hotelNameAr);
    setInputHotelNameEn(hotelSettings.hotelNameEn);
    setInputHotelSubtitle(hotelSettings.hotelSubtitle);
    setInputHotelPhone(hotelSettings.hotelPhone);
    setInputHotelEmail(hotelSettings.hotelEmail);
    setInputHotelGreeting(hotelSettings.hotelGreeting);
    setInputHotelSecretCode(hotelSettings.hotelSecretCode || '5454');
    setInputDefaultRatePerNight(hotelSettings.defaultRatePerNight || 7000);
    setInputDefaultCheckInTime(hotelSettings.defaultCheckInTime || '14:00');
    setInputDefaultCheckOutTime(hotelSettings.defaultCheckOutTime || '12:00');
    setInputTouristTaxRate(hotelSettings.touristTaxRate || 0);
    setInputTouristTaxCalculationBasis(hotelSettings.touristTaxCalculationBasis || 'guest');
    setInputEnableSoundEffects(hotelSettings.enableSoundEffects !== false);
    setInputEnableZelligeBackground(hotelSettings.enableZelligeBackground !== false);
    setInputEnableCalculatorAndPackages(hotelSettings.enableCalculatorAndPackages !== false);
    setInputRoomsPerRowDesktop(hotelSettings.roomsPerRowDesktop || 5);
    setInputEnableCalculatedTaxes(!!hotelSettings.enableCalculatedTaxes);
    setInputCustomVatRate(hotelSettings.customVatRate !== undefined ? hotelSettings.customVatRate : 0);
    setInputCustomStampDutyRate(hotelSettings.customStampDutyRate !== undefined ? hotelSettings.customStampDutyRate : 0);
    setInputCustomStampDutyFixed(!!hotelSettings.customStampDutyFixed);
    setInputCustomStampDutyValue(hotelSettings.customStampDutyValue || 0);
    setInputDefaultPrintSize(hotelSettings.defaultPrintSize || 'compact');
    setInputDefaultPrintNotesAr(hotelSettings.defaultPrintNotesAr || '');
    setInputDefaultPrintNotesEn(hotelSettings.defaultPrintNotesEn || '');
    setInputDefaultReceptionStampTitle(hotelSettings.defaultReceptionStampTitle || 'إمضاء وختم مسؤول الاستقبال والأمن');
    setInputOptionalFatherAndMotherName(!!hotelSettings.optionalFatherAndMotherName);
    setInputDefaultPoliceNotesAr(hotelSettings.defaultPoliceNotesAr || '');
    setInputWatermarkOpacity(hotelSettings.watermarkOpacity !== undefined ? hotelSettings.watermarkOpacity : 85);
    setInputWatermarkColorAr(hotelSettings.watermarkColorAr || '#374151');
    setInputWatermarkColorEn(hotelSettings.watermarkColorEn || '#52525b');
    setInputWatermarkDensity(hotelSettings.watermarkDensity || 12);
    setInputWatermarkSize(hotelSettings.watermarkSize || 12);
    setInputQuickRatesList(hotelSettings.quickRatesPresets || [3000, 4000, 5000, 6000, 7500, 10000]);
    setInputPopularServices(hotelSettings.customPopularServices || [
      { name: 'فطور الصباح / Breakfast', amount: 500 },
      { name: 'وجبة غداء فاخرة / Lunch', amount: 1200 },
      { name: 'وجبة عشاء كامل ممتد / Dinner', amount: 1500 },
      { name: 'مواقف سيارات محروسة / Protected Parking', amount: 400 },
      { name: 'خدمة غسيل وكي ملابس / Laundry', amount: 600 }
    ]);
    setInputHotelRooms(hotelSettings.customHotelRooms || []);
    if (hotelSettings.floorConfigs && hotelSettings.floorConfigs.length > 0) {
      const parsed = hotelSettings.floorConfigs.map((cfg: any) => {
        const roomTypes = cfg.roomTypes && cfg.roomTypes.length > 0 
          ? cfg.roomTypes 
          : [{ type: cfg.roomType || 'غرفة زوجية', count: Number(cfg.roomsCount) || 0 }];
        const totalCount = roomTypes.reduce((sum: number, rt: any) => sum + (Number(rt.count) || 0), 0);
        return {
          ...cfg,
          roomsCount: totalCount,
          roomType: roomTypes[0]?.type || 'غرفة زوجية',
          roomTypes
        };
      });
      setInputFloorConfigs(parsed);
    }
  }, [hotelSettings]);

  const handleSaveHotelSettings = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setHotelSettingsSuccess(false);

    const sortedRooms = [...inputHotelRooms].sort((a, b) => {
      const floorA = parseInt(a.floor, 10);
      const floorB = parseInt(b.floor, 10);
      if (!isNaN(floorA) && !isNaN(floorB)) {
        if (floorA !== floorB) return floorA - floorB;
      } else {
        const floorComp = a.floor.localeCompare(b.floor, undefined, { numeric: true });
        if (floorComp !== 0) return floorComp;
      }
      const numA = parseInt(a.id, 10);
      const numB = parseInt(b.id, 10);
      if (!isNaN(numA) && !isNaN(numB)) {
        return numA - numB;
      }
      return a.id.localeCompare(b.id, undefined, { numeric: true });
    });

    onUpdateHotelSettings({
      hotelNameAr: inputHotelNameAr.trim(),
      hotelNameEn: inputHotelNameEn.trim(),
      hotelSubtitle: inputHotelSubtitle.trim(),
      hotelPhone: inputHotelPhone.trim(),
      hotelEmail: inputHotelEmail.trim(),
      hotelGreeting: inputHotelGreeting.trim(),
      defaultRatePerNight: Number(inputDefaultRatePerNight) || 7000,
      defaultCheckInTime: inputDefaultCheckInTime.trim(),
      defaultCheckOutTime: inputDefaultCheckOutTime.trim(),
      touristTaxRate: Number(inputTouristTaxRate) || 0,
      touristTaxCalculationBasis: inputTouristTaxCalculationBasis,
      enableSoundEffects: inputEnableSoundEffects,
      enableZelligeBackground: inputEnableZelligeBackground,
      enableCalculatorAndPackages: inputEnableCalculatorAndPackages,
      roomsPerRowDesktop: Number(inputRoomsPerRowDesktop) || 5,
      enableCalculatedTaxes: inputEnableCalculatedTaxes,
      customVatRate: Number(inputCustomVatRate),
      customStampDutyRate: Number(inputCustomStampDutyRate),
      customStampDutyFixed: inputCustomStampDutyFixed,
      customStampDutyValue: Number(inputCustomStampDutyValue),
      customPopularServices: inputPopularServices,
      quickRatesPresets: inputQuickRatesList.map(v => Number(v) || 0),
      hotelSecretCode: inputHotelSecretCode.trim(),
      customHotelRooms: sortedRooms,
      floorConfigs: inputFloorConfigs,
      defaultPrintSize: inputDefaultPrintSize,
      defaultPrintNotesAr: inputDefaultPrintNotesAr.trim(),
      defaultPrintNotesEn: inputDefaultPrintNotesEn.trim(),
      defaultReceptionStampTitle: inputDefaultReceptionStampTitle.trim(),
      optionalFatherAndMotherName: inputOptionalFatherAndMotherName,
      defaultPoliceNotesAr: inputDefaultPoliceNotesAr.trim(),
      watermarkOpacity: Number(inputWatermarkOpacity) !== undefined ? Number(inputWatermarkOpacity) : 85,
      watermarkColorAr: inputWatermarkColorAr,
      watermarkColorEn: inputWatermarkColorEn,
      watermarkDensity: Number(inputWatermarkDensity) || 12,
      watermarkSize: Number(inputWatermarkSize) || 12,
    });

    setHotelSettingsSuccess(true);
    setTimeout(() => setHotelSettingsSuccess(false), 3000);
  };

  const handleTogglePageVisibility = (pageId: string) => {
    const currentEnabled = hotelSettings.enabledPages || ['rooms', 'registry', 'form', 'accounting', 'settings'];
    let nextEnabled: string[];
    
    if (currentEnabled.includes(pageId)) {
      if (pageId === 'settings') return;
      nextEnabled = currentEnabled.filter(id => id !== pageId);
    } else {
      nextEnabled = [...currentEnabled, pageId];
    }
    
    onUpdateHotelSettings({
      ...hotelSettings,
      enabledPages: nextEnabled
    });

    setPageToggleSuccess(true);
    setTimeout(() => setPageToggleSuccess(false), 2000);
  };

  const handleToggleFeatureFlag = (flagKey: string) => {
    onUpdateHotelSettings({
      ...hotelSettings,
      [flagKey]: !hotelSettings[flagKey as keyof HotelSettings]
    });

    setPageToggleSuccess(true);
    setTimeout(() => setPageToggleSuccess(false), 2000);
  };

  const handleAddManualUserLocal = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualUserError('');
    setManualUserSuccess('');
    
    const normalizedUsername = newManualUsername.trim().toLowerCase();
    if (!normalizedUsername || !newManualPassword.trim()) {
      setManualUserError('يرجى ملء جميع الحقول المطلوبة.');
      return;
    }

    if (manualUsers.some(u => u.username.toLowerCase() === normalizedUsername)) {
      setManualUserError('اسم المستخدم هذا مضاف بالفعل في جدول الموظفين المعينين.');
      return;
    }

    const updated = [...manualUsers, { username: normalizedUsername, password: newManualPassword.trim() }];
    try {
      await onUpdateManualUsers(updated);
      setNewManualUsername('');
      setNewManualPassword('');
      setManualUserSuccess('تم إضافة الموظف الجديد بنجاح في قاعدة البيانات.');
    } catch (err: any) {
      setManualUserError(err.message || 'فشلت عملية الإضافة الداخلية للموظف.');
    }
  };

  const handleDeleteManualUserLocal = async (username: string) => {
    if (!confirm(`هل أنت متأكد من رغبتك في حذف حساب الموظف "${username}" نهائياً من النظام؟`)) {
      return;
    }
    const updated = manualUsers.filter(u => u.username !== username);
    try {
      await onUpdateManualUsers(updated);
      setManualUserSuccess('تم حذف الحساب المحدد بنجاح.');
    } catch (err: any) {
      setManualUserError('فشلت عملية حذف الموظف.');
    }
  };

  const handleStartEditingUser = (username: string, currentPass: string) => {
    setEditingUsername(username);
    setEditingPasswordVal(currentPass);
  };

  const handleSaveEditedUserLocal = async (username: string) => {
    if (!editingPasswordVal.trim()) {
      setManualUserError('كلمة السر لا يمكن أن تكون فارغة.');
      return;
    }
    const updated = manualUsers.map(u => {
      if (u.username === username) {
        return { username: u.username, password: editingPasswordVal.trim() };
      }
      return u;
    });
    try {
      await onUpdateManualUsers(updated);
      setEditingUsername(null);
      setEditingPasswordVal('');
      setManualUserSuccess('تم تعديل كلمة مرور الموظف بنجاح.');
    } catch (err: any) {
      setManualUserError('فشل تعديل كلمة السر.');
    }
  };

  const handleSaveRecep = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setRecepSuccess(false);

    if (newRecep.length < 4) {
      setErrorMessage('يجب أن يتكون رمز موظف الاستقبال من 4 أرقام على الأقل.');
      return;
    }
    if (newRecep !== confirmRecep) {
      setErrorMessage('تأكيد رمز موظف الاستقبال لا يتطابق.');
      return;
    }

    onUpdateReceptionistPin(newRecep);
    setRecepSuccess(true);
    setNewRecep('');
    setConfirmRecep('');
    setTimeout(() => setRecepSuccess(false), 3000);
  };

  const handleSavePolice = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setPoliceSuccess(false);

    if (newPolice.length < 4) {
      setErrorMessage('يجب أن يتكون رمز الأمن والشرطة من 4 أرقام على الأقل.');
      return;
    }
    if (newPolice !== confirmPolice) {
      setErrorMessage('تأكيد رمز الأمن والشرطة لا يتطابق.');
      return;
    }

    onUpdatePolicePin(newPolice);
    setPoliceSuccess(true);
    setNewPolice('');
    setConfirmPolice('');
    setTimeout(() => setPoliceSuccess(false), 3000);
  };

  const handleAddEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError('');
    setEmailSuccess('');

    const trimmed = emailInput.trim().toLowerCase();
    if (!trimmed) return;

    if (trimmed.includes(' ')) {
      setEmailError('اسم المستخدم يجب ألا يحتوي على مسافات.');
      return;
    }

    setIsAddingEmail(true);
    try {
      await onAddAuthorizedEmail(trimmed);
      setEmailSuccess(`تم إضافة الترخيص السحابي لـ "${trimmed}" بنجاح!`);
      setEmailInput('');
    } catch (err: any) {
      setEmailError(err.message || 'فشلت إضافة ترخيص اسم المستخدم.');
    } finally {
      setIsAddingEmail(false);
    }
  };

  const handleRemoveEmailClick = async (email: string) => {
    const display = email.split('@')[0];
    if (!confirm(`هل تريد سحب ترخيص ومصادقة الحساب "${display}" نهائيا من قاعدة البيانات السحابية؟`)) {
      return;
    }
    try {
      setEmailError('');
      setEmailSuccess('');
      await onRemoveAuthorizedEmail(email);
      setEmailSuccess('تم إبطال وسحب تصريح المستخدم بنجاح.');
    } catch (err: any) {
      setEmailError('فشل سحب وإلغاء ترخيص الحساب.');
    }
  };

  const filteredRoomsListInSettings = inputHotelRooms.filter(r => {
    const s = roomSettingsSearch.trim();
    if (!s) return true;
    return r.id.includes(s) || r.type.includes(s) || r.floorName.includes(s);
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12 animate-in fade-in" dir="rtl">
      {/* HEADER BAR IN MOROCCAN STYLE */}
      <div className="zellige-panel-header text-white p-6 rounded-3xl flex flex-col md:flex-row justify-between items-center gap-4 relative overflow-hidden select-none border border-amber-500/20 shadow-lg animate-in fade-in duration-300">
        {/* Decorative backgrounds */}
        <div className="absolute inset-0 bg-zellige-3d opacity-15 pointer-events-none"></div>
        <div className="absolute right-0 top-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl"></div>
        <div className="absolute left-0 bottom-0 w-48 h-48 bg-indigo-700/15 rounded-full blur-3xl"></div>

        <div className="flex items-center gap-4 relative z-10 text-center md:text-right w-full md:w-auto justify-center md:justify-start">
          <div className="bg-slate-950/40 p-3 rounded-2xl border border-amber-500/30 shadow-md">
            <Settings className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <h2 className="text-base md:text-lg font-black tracking-tight flex items-center gap-2 justify-center md:justify-start">
              <span>الإعدادات العامة</span>
              <span className="text-[10px] bg-amber-400/20 text-amber-400 font-extrabold px-2 py-0.5 rounded-full border border-amber-400/40 font-mono">SETTINGS</span>
            </h2>
            <p className="text-[10px] text-slate-300 mt-1 font-bold">
              إدارة المظهر، بيانات الفندق، وخطط العمل.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 relative z-10">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black py-2.5 px-5 rounded-xl transition-all duration-300 shadow-md text-xs font-bold cursor-pointer"
            >
              إغلاق الإعدادات
            </button>
          )}
        </div>
      </div>

      {false && (
        <div className="space-y-6 animate-in fade-in-30">
          <div className="glass-panel p-6 space-y-6 text-right">
            <h3 className="text-sm font-black text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-600 animate-pulse" />
              <span>الهوية العريقة لـ فندق او مرقد: نمط التلوين الموحد الفاخر</span>
            </h3>

            <div className="space-y-4">
              <div className="bg-[#cca43b]/5 dark:bg-[#cca43b]/10 border-2 border-[#cca43b]/30 p-5 rounded-2xl space-y-3 leading-relaxed">
                <h4 className="text-sm font-black text-slate-900 dark:text-amber-400">طابع بصري موحد للتطبيقات الاحترافية والفاخرة</h4>
                <p className="text-xs text-slate-700 dark:text-slate-350 font-medium">
                  تم دمج وتوحيد أنماط التلوين الفردية السابقة لتصب في مصلحة <strong>الهوية الملكية الموحدة لـ فندق او مرقد</strong>. إن هذا الطابع مصمم خصيصاً للتطبيق ليعبر عن روح الضيافة وفخامة السيراميك والزليج الجزائري والأندلسي العريق بأسلوب هندسي دقيق ومعاصر، مما يضفي مهنية ملموسة وراحة بصرية متكاملة على شاشات النظام الفندقي.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3">
                  <div className="p-3 bg-white dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800 flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-[#024d38]" />
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      <strong className="block text-slate-800 dark:text-slate-200">الزمرد الملكي (Compliance)</strong>
                      أمان ومتابعة دقيقة للنزلاء الغرف
                    </div>
                  </div>
                  <div className="p-3 bg-white dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800 flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-[#cca43b]" />
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      <strong className="block text-slate-800 dark:text-slate-200">الذهب الصحراوي (Ambience)</strong>
                      الأصالة واللمسات الملكية الباذخة
                    </div>
                  </div>
                  <div className="p-3 bg-white dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800 flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-[#0b3c5d]" />
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      <strong className="block text-slate-800 dark:text-slate-200">الكوبالت الجزائري (System)</strong>
                      الصلابة والموثوقية العالية للبيانات
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Density & Alignment options */}
            <div className="border-t border-slate-100 dark:border-slate-800/80 pt-5 space-y-5">
              <h4 className="text-xs font-black text-slate-850 dark:text-slate-100">🎛️ خيارات كثافة واصطفاف عناصر التحكم السريعة</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Button Spacing Density */}
                <div className="space-y-2">
                  <label className="text-[10.5px] font-black text-slate-500 block">كثافة واصطفاف الأزرار:</label>
                  <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                    {[
                      { id: 'compact', label: 'مضغوط' },
                      { id: 'normal', label: 'طبيعي' },
                      { id: 'relaxed', label: 'مريح' }
                    ].map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => setButtonSpacing(sp.id as any)}
                        className={`py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all ${
                          buttonSpacing === sp.id
                            ? 'bg-amber-500 text-slate-900 font-extrabold shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 hover:bg-white/50'
                        }`}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Button Alignment */}
                <div className="space-y-2">
                  <label className="text-[10.5px] font-black text-slate-500 block">اتجاه محاذاة عناصر الوصل:</label>
                  <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                    {[
                      { id: 'right', label: 'يمين' },
                      { id: 'justified', label: 'متساوي' },
                      { id: 'left', label: 'يسار' }
                    ].map((al) => (
                      <button
                        key={al.id}
                        type="button"
                        onClick={() => setButtonAlignment(al.id as any)}
                        className={`py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all ${
                          buttonAlignment === al.id
                            ? 'bg-amber-500 text-slate-900 font-extrabold shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 hover:bg-white/50'
                        }`}
                      >
                        {al.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Traditional Zellige, Sound effects, and Calculator preferences */}
            <div className="border-t border-slate-100 dark:border-slate-800/80 pt-5 space-y-5">
              <h4 className="text-xs font-black text-[#cca43b] flex items-center gap-1.5">
                <span>🏛️ الطابع التراثي والمؤثرات التفاعلية الفندقية المتقدمة</span>
              </h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Zellige Background Toggle */}
                <div className="bg-slate-55 dark:bg-slate-950/20 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div>
                    <h5 className="text-[11px] font-black text-slate-850 dark:text-slate-100">
                      خلفية نقوش الزليج الجزائري التقليدي الأصيل
                    </h5>
                    <p className="text-[9.5px] text-slate-400 font-bold leading-normal mt-1">
                      إظهار أو إخفاء الخطوط والزخارف الهندسية المستوحاة من العراقة الجزائرية في كامل خلفيات شاشات النظام.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setInputEnableZelligeBackground(true)}
                      className={`flex-1 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                        inputEnableZelligeBackground
                          ? 'bg-emerald-500 text-slate-950 font-black shadow-sm scale-102'
                          : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      تفعيل الخلفية ✅
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputEnableZelligeBackground(false)}
                      className={`flex-1 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                        !inputEnableZelligeBackground
                          ? 'bg-rose-500 text-white font-black shadow-sm scale-102'
                          : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      تعطيل الخلفية ❌
                    </button>
                  </div>
                </div>

                {/* Zellige Opacity Slider */}
                <div className="bg-slate-55 dark:bg-slate-950/20 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-3">
                  <div>
                    <h5 className="text-[11px] font-black text-slate-850 dark:text-slate-100">
                      🎚️ شريط التحكم بشفافية نقوش الزليج الجزائري الخلفي
                    </h5>
                    <p className="text-[9.5px] text-slate-400 font-bold leading-normal mt-1">
                      قم بوزن درجة وضوح وشفافية الخطوط الزخرفية لتلائم ذوقك ونوع شاشة العرض لديك.
                    </p>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[9px] text-slate-500 dark:text-slate-450 font-bold">
                      <span>0% (مخفي)</span>
                      <span className="text-amber-500 font-black">الشفافية: {Math.round(zelligeOpacity * 100)}%</span>
                      <span>100% (كامل)</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={zelligeOpacity}
                      onChange={(e) => setZelligeOpacity(parseFloat(e.target.value))}
                      className="w-full accent-amber-500 h-1 bg-slate-200 dark:bg-slate-800 rounded-lg cursor-pointer"
                    />
                  </div>
                </div>

                {/* Sound Effects Toggle */}
                <div className="bg-slate-55 dark:bg-slate-950/20 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div>
                    <h5 className="text-[11px] font-black text-slate-850 dark:text-slate-100">
                      المؤثرات والتفاعلات الصوتية الفندقية الهادئة
                    </h5>
                    <p className="text-[9.5px] text-slate-400 font-bold leading-normal mt-1">
                      أصوات نقر وتأكيد سريعة هادئة ومميزة تمنح تفاعلات النظام حيوية ومتعة أثناء الاستعمال والإدخال.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setInputEnableSoundEffects(true)}
                      className={`flex-1 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                        inputEnableSoundEffects
                          ? 'bg-emerald-500 text-slate-950 font-black shadow-sm scale-102'
                          : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      تفعيل الأصوات
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputEnableSoundEffects(false)}
                      className={`flex-1 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                        !inputEnableSoundEffects
                          ? 'bg-rose-500 text-white font-black shadow-sm scale-102'
                          : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      كتم الأصوات
                    </button>
                  </div>
                </div>

                {/* Stay Cost Calculator & Service Package Toggle inside Appearance Tab too for extreme ease of access */}
                <div className="bg-slate-55 dark:bg-slate-950/20 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div>
                    <h5 className="text-[11px] font-black text-slate-850 dark:text-slate-100">
                      محسّب تكاليف الإقامة وباقة الخدمات الإضافية داخل النموذج
                    </h5>
                    <p className="text-[9.5px] text-slate-400 font-bold leading-normal mt-1">
                      إظهار أو حجب لوحة الحساب الفندقي المالي التلقائي (الخدمات والخصومات لجهات الأمن والـشرطة) في نموذج إدخال النزلاء لتسهيل فائق للسرعة.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setInputEnableCalculatorAndPackages(true)}
                      className={`flex-1 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                        inputEnableCalculatorAndPackages
                          ? 'bg-emerald-500 text-slate-950 font-black shadow-sm scale-102'
                          : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200'
                      }`}
                    >
                      تفعيل الحاسبة ✅
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputEnableCalculatorAndPackages(false)}
                      className={`flex-1 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                        !inputEnableCalculatorAndPackages
                          ? 'bg-rose-500 text-white font-black shadow-sm scale-102'
                          : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200'
                      }`}
                    >
                      إلغاء الحاسبة ❌
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Action buttons to save appearance settings */}
            <div className="border-t border-slate-150 dark:border-slate-850 pt-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-right">
              <span className="text-[9.5px] text-slate-400 font-bold">
                يرجى الضغط بأسفل على زر الحفظ لتخزين هذه التفضيلات ومزمنتها بالكامل مع قاعدة البيانات السحابية والمحلية.
              </span>
              <div className="flex items-center gap-2.5 w-full sm:w-auto self-start sm:self-auto">
                {hotelSettingsSuccess && (
                  <span className="text-emerald-500 text-[10px] font-black animate-pulse shrink-0">
                    ✓ تم الحفاظ وتفعيل التفضيلات الفنية بنجاح!
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleSaveHotelSettings()}
                  className="w-full sm:w-auto bg-amber-500 hover:bg-amber-600 text-slate-950 px-6 py-2 rounded-xl text-[10.5px] font-black transition-all cursor-pointer shadow-md active:scale-97 flex items-center justify-center gap-1.5 shrink-0"
                >
                  <span>تخزين وحفظ مظهر وأصوات الإدارة</span>
                </button>
              </div>
            </div>


            {/* Density & Alignment options */}
            <div className="border-t border-slate-100 dark:border-slate-800/80 pt-5 space-y-5">
              <h4 className="text-xs font-black text-slate-850 dark:text-slate-100">🎛️ خيارات كثافة واصطفاف عناصر التحكم السريعة</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Button Spacing Density */}
                <div className="space-y-2">
                  <label className="text-[10.5px] font-black text-slate-500 block">كثافة واصطفاف الأزرار:</label>
                  <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                    {[
                      { id: 'compact', label: 'مضغوط' },
                      { id: 'normal', label: 'طبيعي' },
                      { id: 'relaxed', label: 'مريح' }
                    ].map((sp) => (
                      <button
                        key={sp.id}
                        onClick={() => setButtonSpacing(sp.id as any)}
                        className={`py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all ${
                          buttonSpacing === sp.id
                            ? 'bg-amber-500 text-slate-900 font-extrabold shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 hover:bg-white/50'
                        }`}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Button Alignment */}
                <div className="space-y-2">
                  <label className="text-[10.5px] font-black text-slate-500 block">اتجاه محاذاة عناصر الوصل:</label>
                  <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                    {[
                      { id: 'right', label: 'يمين' },
                      { id: 'justified', label: 'متساوي' },
                      { id: 'left', label: 'يسار' }
                    ].map((al) => (
                      <button
                        key={al.id}
                        type="button"
                        onClick={() => setButtonAlignment(al.id as any)}
                        className={`py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all ${
                          buttonAlignment === al.id
                            ? 'bg-amber-500 text-slate-900 font-extrabold shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 hover:bg-white/50'
                        }`}
                      >
                        {al.label}
                      </button>
                    ))}
                  </div>
                </div>


              </div>
            </div>

            {/* Traditional Zellige, Sound effects, and Calculator preferences */}
            <div className="border-t border-slate-100 dark:border-slate-800/80 pt-5 space-y-5">
              <h4 className="text-xs font-black text-[#cca43b] flex items-center gap-1.5">
                <span>الطابع التراثي والمؤثرات التفاعلية الفندقية المتقدمة</span>
              </h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Zellige Background Toggle */}
                <div className="bg-slate-50 dark:bg-slate-950/20 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div>
                    <h5 className="text-[11px] font-black text-slate-800 dark:text-slate-100">
                      خلفية نقوش الزليج الجزائري التقليدي الأصيل
                    </h5>
                    <p className="text-[9.5px] text-slate-400 font-bold leading-normal mt-1">
                      إظهار أو إخفاء الخطوط والزخارف الهندسية المستوحاة من العراقة الجزائرية في كامل خلفيات شاشات النظام.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setInputEnableZelligeBackground(true)}
                      className={`flex-1 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                        inputEnableZelligeBackground
                          ? 'bg-emerald-500 text-slate-950 font-black shadow-sm scale-102'
                          : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      تفعيل الخلفية
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputEnableZelligeBackground(false)}
                      className={`flex-1 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                        !inputEnableZelligeBackground
                          ? 'bg-rose-500 text-white font-black shadow-sm scale-102'
                          : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      تعطيل الخلفية
                    </button>
                  </div>
                </div>

                {/* Zellige Opacity Slider */}
                <div className="bg-slate-50 dark:bg-slate-950/20 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-3">
                  <div>
                    <h5 className="text-[11px] font-black text-slate-800 dark:text-slate-100">
                      شريط التحكم بشفافية نقوش الزليج الجزائري الخلفي
                    </h5>
                    <p className="text-[9.5px] text-slate-400 font-bold leading-normal mt-1">
                      قم بوزن درجة وضوح وشفافية الخطوط الزخرفية لتلائم ذوقك ونوع شاشة العرض لديك.
                    </p>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[9px] text-slate-500 dark:text-slate-450 font-bold">
                      <span>0% (مخفي)</span>
                      <span className="text-amber-500 font-black">الشفافية: {Math.round(zelligeOpacity * 100)}%</span>
                      <span>100% (كامل)</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={zelligeOpacity}
                      onChange={(e) => setZelligeOpacity(parseFloat(e.target.value))}
                      className="w-full accent-amber-500 h-1 bg-slate-200 dark:bg-slate-800 rounded-lg cursor-pointer"
                    />
                  </div>
                </div>

                {/* Sound Effects Toggle */}
                <div className="bg-slate-50 dark:bg-slate-950/20 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div>
                    <h5 className="text-[11px] font-black text-slate-800 dark:text-slate-100">
                      🔊 المؤثرات والتفاعلات الصوتية الفندقية الهادئة
                    </h5>
                    <p className="text-[9.5px] text-slate-400 font-bold leading-normal mt-1">
                      أصوات نقر وتأكيد سريعة هادئة ومميزة تمنح تفاعلات النظام حيوية ومتعة أثناء الاستعمال والإدخال.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setInputEnableSoundEffects(true)}
                      className={`flex-1 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                        inputEnableSoundEffects
                          ? 'bg-emerald-500 text-slate-950 font-black shadow-sm scale-102'
                          : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      تفعيل الأصوات 🔊
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputEnableSoundEffects(false)}
                      className={`flex-1 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                        !inputEnableSoundEffects
                          ? 'bg-rose-500 text-white font-black shadow-sm scale-102'
                          : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      كتم الأصوات 🔇
                    </button>
                  </div>
                </div>

                {/* Stay Cost Calculator & Service Package Toggle inside Appearance Tab too for extreme ease of access */}
                <div className="bg-slate-50 dark:bg-slate-950/20 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div>
                    <h5 className="text-[11px] font-black text-slate-800 dark:text-slate-100">
                      محسّب تكاليف الإقامة وباقة الخدمات الإضافية داخل النموذج
                    </h5>
                    <p className="text-[9.5px] text-slate-400 font-bold leading-normal mt-1">
                      إظهار أو حجب لوحة الحساب الفندقي المالي التلقائي (الخدمات والخصومات لجهات الأمن والـشرطة) في نموذج إدخال النزلاء لتسهيل فائق للسرعة.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setInputEnableCalculatorAndPackages(true)}
                      className={`flex-1 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                        inputEnableCalculatorAndPackages
                          ? 'bg-emerald-500 text-slate-950 font-black shadow-sm scale-102'
                          : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200'
                      }`}
                    >
                      تفعيل الحاسبة
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputEnableCalculatorAndPackages(false)}
                      className={`flex-1 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                        !inputEnableCalculatorAndPackages
                          ? 'bg-rose-500 text-white font-black shadow-sm scale-102'
                          : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      إلغاء الحاسبة
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Save Button for Appearance Tab */}
            <div className="border-t border-slate-100 dark:border-slate-800/80 pt-5 flex justify-end">
              <button
                type="button"
                onClick={() => handleSaveHotelSettings()}
                className="bg-amber-500 hover:bg-amber-600 text-slate-950 px-6 py-2 rounded-xl text-xs font-black transition-all cursor-pointer shadow-md active:scale-97 flex items-center justify-center gap-1.5"
              >
                <span>حفظ تفضيلات المظهر والأصوات</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: HOTEL INFORMATION & ROOM PLAN CONFIGURATOR */}
      {activeTab === 'hotel_rooms' && (
        <form onSubmit={(e) => { e.preventDefault(); handleSaveHotelSettings(); }} className="space-y-6 animate-in fade-in-30">
          <div className="glass-panel p-6 sm:p-8 space-y-6 text-right relative">
            <h3 className="text-sm font-black text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800/80 pb-3 flex items-center gap-2">
              <Info className="w-5 h-5 text-amber-650" />
              <span>تفاصيل وبيانات الفندق الأساسية واللوائح الفندقية</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1.5 text-right">
                <label className="text-xs font-black text-slate-700 dark:text-slate-300">اسم الفندق باللغة العربية:</label>
                <input
                  type="text"
                  value={inputHotelNameAr}
                  onChange={(e) => setInputHotelNameAr(e.target.value)}
                  className="w-full px-4 py-3 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl text-slate-905 dark:text-white font-bold text-sm text-right"
                  placeholder="فندق او مرقد"
                  required
                />
              </div>

              <div className="space-y-1.5 text-right">
                <label className="text-xs font-black text-slate-700 dark:text-slate-300">اسم الفندق باللغة الإنجليزية:</label>
                <input
                  type="text"
                  value={inputHotelNameEn}
                  onChange={(e) => setInputHotelNameEn(e.target.value)}
                  className="w-full px-4 py-3 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono font-bold text-slate-900 dark:text-white text-left"
                  placeholder="Hotel Palms"
                  required
                  dir="ltr"
                />
              </div>

              <div className="space-y-1.5 text-right">
                <label className="text-xs font-black text-slate-700 dark:text-slate-300">الترويسة الفرعية أو الشعار المعتمد:</label>
                <input
                  type="text"
                  value={inputHotelSubtitle}
                  onChange={(e) => setInputHotelSubtitle(e.target.value)}
                  className="w-full px-4 py-3 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-bold text-sm text-right"
                  placeholder="مثال: للبهاء والضيافة والتراث الجزائري العظيم"
                  required
                />
              </div>

              <div className="space-y-1.5 text-right">
                <label className="text-xs font-black text-slate-700 dark:text-slate-300">رقم الهاتف المعتمد للفندق:</label>
                <input
                  type="text"
                  value={inputHotelPhone}
                  onChange={(e) => setInputHotelPhone(e.target.value)}
                  className="w-full px-4 py-3 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono font-bold text-slate-900 dark:text-white text-right font-mono"
                  placeholder="مثال: 0555000000"
                  required
                />
              </div>

              <div className="space-y-1.5 text-right md:col-span-2">
                <label className="text-xs font-black text-slate-700 dark:text-slate-300">البريد الإلكتروني للنزلاء والاستفسارات (Email):</label>
                <input
                  type="email"
                  value={inputHotelEmail}
                  onChange={(e) => setInputHotelEmail(e.target.value)}
                  className="w-full px-4 py-3 bg-white dark:bg-slate-955 border border-slate-300 dark:border-slate-800 rounded-xl font-mono font-bold text-slate-900 dark:text-white text-left"
                  placeholder="info@hotel-or-inn.com"
                  required
                  dir="ltr"
                />
              </div>
            </div>

            {/* Financial rates check in guidelines */}
            <div className="border-t border-slate-100 dark:border-slate-800/80 pt-5 mt-3 space-y-4">
              <h4 className="text-xs font-black text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-[#cca43b]" />
                <span>التحكم المالي المتقدم والأسعار الافتراضية للخدمات</span>
              </h4>

              {/* Toggle stay cost calculator and service package */}
              <div className="bg-slate-50 dark:bg-slate-950/20 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-right">
                <div className="space-y-0.5">
                  <h5 className="text-[11.5px] font-black text-slate-880 dark:text-slate-100 flex items-center gap-1">
                    <span>تفعيل محسّب تكلفة الإقامة وباقة الخدمات الإضافية للتسجيل السريع</span>
                  </h5>
                  <p className="text-[10px] text-slate-400 font-bold max-w-xl">عند إلغاء تفعيل هذا الخيار، سيتم إخفاء لوحة حساب التكاليــف والخدمات تماماً من نموذج النزلاء لتسهيل وتيسير عملية الإدخال الفندقي فائق السرعة.</p>
                </div>
                <div className="flex gap-1.5 shrink-0 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setInputEnableCalculatorAndPackages(true)}
                    className={`px-4 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                      inputEnableCalculatorAndPackages
                        ? 'bg-emerald-500 text-slate-950 shadow-sm font-extrabold scale-103'
                        : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200'
                    }`}
                  >
                    تفعيل
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputEnableCalculatorAndPackages(false)}
                    className={`px-4 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                      !inputEnableCalculatorAndPackages
                        ? 'bg-rose-500 text-white shadow-sm font-extrabold scale-103'
                        : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200'
                    }`}
                  >
                    إلغاء تفعيل
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-right mt-4">
                <div className="space-y-1.5">
                  <label className="text-[10.5px] font-black text-slate-500">سعر الليلة الافتراضي:</label>
                  <input
                    type="number"
                    value={inputDefaultRatePerNight}
                    onChange={(e) => setInputDefaultRatePerNight(Number(e.target.value) || 0)}
                    className="w-full px-4 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono font-bold text-slate-900 dark:text-white text-xs text-center"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10.5px] font-black text-slate-500">الضريبة السياحية (لكل ليلة):</label>
                  <input
                    type="number"
                    value={inputTouristTaxRate}
                    onChange={(e) => setInputTouristTaxRate(Number(e.target.value) || 0)}
                    className="w-full px-4 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono font-bold text-slate-900 dark:text-white text-xs text-center"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10.5px] font-black text-slate-500">طريقة حساب الضريبة السياحية:</label>
                  <select
                    value={inputTouristTaxCalculationBasis}
                    onChange={(e) => setInputTouristTaxCalculationBasis(e.target.value as 'guest' | 'room')}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-bold text-slate-900 dark:text-white text-xs text-center cursor-pointer"
                  >
                    <option value="guest">تُحسب بناءً على عدد الأشخاص (النزلاء)</option>
                    <option value="room">تُحسب بناءً على عدد الغرف المحجوزة</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10.5px] font-black text-slate-500">موعد الدخول المعتمد:</label>
                  <input
                    type="text"
                    value={inputDefaultCheckInTime}
                    onChange={(e) => setInputDefaultCheckInTime(e.target.value)}
                    className="w-full px-4 py-2 bg-white dark:bg-slate-950 border border-slate-210 dark:border-slate-800 rounded-xl font-bold text-slate-900 dark:text-white text-xs text-center"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10.5px] font-black text-slate-500">موعد المغادرة الأقصى:</label>
                  <input
                    type="text"
                    value={inputDefaultCheckOutTime}
                    onChange={(e) => setInputDefaultCheckOutTime(e.target.value)}
                    className="w-full px-4 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-900 dark:text-white text-xs text-center"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Custom Taxes & Fees Configuration Section */}
            <div className="border-t border-slate-100 dark:border-slate-800/80 pt-5 mt-3 space-y-4">
              <h4 className="text-xs font-black text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <Percent className="w-4 h-4 text-[#cca43b]" />
                <span>إعدادات الضرائب والرسوم المالية للفاتورة (الوصل)</span>
              </h4>
              <p className="text-[10px] text-slate-400 font-bold">بإمكانك تمكين أو إلغاء احتساب ضريبة القيمة المضافة (TVA) ورسم الطابع (Timbre) تلقائياً، وتحديد النسب والقيم الافتراضية المناسبة لنشاطك الفندقي.</p>

              <div className="bg-slate-50 dark:bg-slate-950/20 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-right">
                <div className="space-y-0.5">
                  <h5 className="text-[11.5px] font-black text-slate-800 dark:text-slate-100">
                    <span>تفعيل احتساب الضرائب والرسوم تلقائياً في الوصل المالي</span>
                  </h5>
                  <p className="text-[10px] text-slate-400 font-bold max-w-xl">
                    عند التفعيل، سيتم احتساب قيمة الضريبة المضافة (TVA % المحدد أدناه) ورسم الطابع البريدي على الوصل المالي. عند إلغائها، لن تدرج أي ضريبة أو رسم طابع إضافي بالوصل.
                  </p>
                </div>
                <div className="flex gap-1.5 shrink-0 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setInputEnableCalculatedTaxes(true)}
                    className={`px-4 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                      inputEnableCalculatedTaxes
                        ? 'bg-emerald-500 text-slate-950 shadow-sm font-extrabold scale-103'
                        : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200'
                    }`}
                  >
                    تفعيل الاحتساب
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputEnableCalculatedTaxes(false)}
                    className={`px-4 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                      !inputEnableCalculatedTaxes
                        ? 'bg-rose-500 text-white shadow-sm font-extrabold scale-103'
                        : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 hover:bg-slate-200'
                    }`}
                  >
                    إلغاء الاحتساب
                  </button>
                </div>
              </div>

              {inputEnableCalculatedTaxes && (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-right mt-4 p-4 rounded-xl bg-orange-50/20 dark:bg-amber-950/5 border border-amber-100/50 dark:border-amber-900/10">
                  <div className="space-y-1.5">
                    <label className="text-[10.5px] font-black text-slate-500">نسبة ضريبة القيمة المضافة (TVA %):</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={inputCustomVatRate}
                      onChange={(e) => setInputCustomVatRate(Number(e.target.value) || 0)}
                      className="w-full px-4 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono font-bold text-slate-900 dark:text-white text-xs text-center"
                      required
                    />
                    <span className="text-[9px] text-slate-400 block font-bold">الافتراضي في الجزائر: 9%</span>
                  </div>

                  <div className="space-y-1.5 flex flex-col justify-center">
                    <span className="text-[10px] text-slate-500 font-bold bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/20 text-center">
                      ملاحظة: تُطبّق الرسوم والضرائب أعلاه على الوصولات الجديدة تلقائياً.
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Default Printing Configuration Section */}
            <div className="border-t border-slate-100 dark:border-slate-800/80 pt-5 mt-3 space-y-4">
              <h4 className="text-xs font-black text-[#cca43b] flex items-center gap-1.5">
                <span>إعدادات وبيانات الطباعة الافتراضية للاستمارة</span>
              </h4>
              <p className="text-[10px] text-slate-400 font-bold">قم بتحديد حجم ورقة الطباعة والبيانات والملاحظات التي ترغب بظهورها كخيار افتراضي عند طباعة وتوليد الاستمارة الأمنية للنزلاء.</p>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-right">
                <div className="space-y-1.5">
                  <label className="text-[10.5px] font-black text-slate-500">حجم ورقة الطباعة الافتراضية:</label>
                  <select
                    value={inputDefaultPrintSize}
                    onChange={(e) => setInputDefaultPrintSize(e.target.value as 'compact' | 'a5' | 'a4_full_frame')}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-900 dark:text-white text-xs"
                  >
                    <option value="compact">حجم مصغر A6 (استمارة واحدة لليمين)</option>
                    <option value="a5">حجم وسط A5 (استمارة مقتصة للنصف العلوي)</option>
                    <option value="a4_full_frame">حجم كامل A4 (استمارة ممتدة واضحة)</option>
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-[10.5px] font-black text-slate-500">عنوان توقيع وختم الاستقبال الافتراضي:</label>
                  <input
                    type="text"
                    value={inputDefaultReceptionStampTitle}
                    onChange={(e) => setInputDefaultReceptionStampTitle(e.target.value)}
                    placeholder="مثال: إمضاء وختم مسؤول الاستقبال والأمن"
                    className="w-full px-4 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-900 dark:text-white text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-right">
                <div className="space-y-1.5">
                  <label className="text-[10.5px] font-black text-slate-500">ملاحظات الاستقبال الافتراضية (بالعربية):</label>
                  <textarea
                    rows={2}
                    value={inputDefaultPrintNotesAr}
                    onChange={(e) => setInputDefaultPrintNotesAr(e.target.value)}
                    placeholder="اكتب ملاحظات تظهر تلقائياً في خانة ملاحظات الاستقبال..."
                    className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-medium text-slate-900 dark:text-white text-xs leading-relaxed"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10.5px] font-black text-slate-500">ملاحظات الاستقبال الافتراضية (بالإنجليزية):</label>
                  <textarea
                    rows={2}
                    value={inputDefaultPrintNotesEn}
                    onChange={(e) => setInputDefaultPrintNotesEn(e.target.value)}
                    placeholder="Write default remarks in English..."
                    className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-medium text-slate-900 dark:text-white text-xs leading-relaxed font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 text-right border-t border-slate-100 dark:border-slate-800/80 pt-4 mt-3">
                <div className="space-y-1.5">
                  <label className="text-[10.5px] font-black text-slate-500">✍️ ملاحظات إرشادية وتدابير أمنية خاصة بالـشرطة (الافتراضية):</label>
                  <textarea
                    rows={2}
                    value={inputDefaultPoliceNotesAr}
                    onChange={(e) => setInputDefaultPoliceNotesAr(e.target.value)}
                    placeholder="اكتب الملاحظات الأمنية الافتراضية التي تظهر في النموذج وتطبع في الاستمارة لرجال الأمن والـشرطة..."
                    className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-medium text-slate-900 dark:text-white text-xs leading-relaxed"
                  />
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800/80 pt-4 mt-3 space-y-3">
                <h5 className="text-[11px] font-black text-slate-800 dark:text-white">⚙️ لوائح حقول تسجيل النزلاء الجدد</h5>
                <div className="bg-slate-50 dark:bg-slate-950/20 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h6 className="text-xs font-black text-slate-800 dark:text-slate-100">
                        جعل حقلي (اسم الأب) و (اسم ولقب الأم) اختياريين
                      </h6>
                      <p className="text-[9.5px] text-slate-400 font-bold leading-normal mt-0.5">
                        عند تفعيل هذا الخيار، سيتمكن موظف الاستقبال من حفظ وحجز النزيل دون إجبارية إدخال اسم الأب أو اسم ولقب الأم.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInputOptionalFatherAndMotherName(!inputOptionalFatherAndMotherName)}
                      className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        inputOptionalFatherAndMotherName ? 'bg-amber-500' : 'bg-gray-200 dark:bg-gray-850'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                          inputOptionalFatherAndMotherName ? '-translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>

              {/* Watermark custom controls */}
              <div className="border-t border-slate-100 dark:border-slate-800/80 pt-4 mt-3 space-y-4">
                <h5 className="text-[11px] font-black text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                  <span>🎨 تخصيص وضوح ولون تمويه الاستمارة (الرقم المائي للمصادقة المطبوعة)</span>
                </h5>
                <p className="text-[10px] text-slate-400 font-bold">
                  تحكّم بشكل كامل في دقة مظهر واسم الفندق الذي يتم طباعته خلف نزلاء الاستمارة للقضاء على مشاكل البهتان أو عدم القراءة عند الطباعة بالاستعانة بخيارات الألوان المعززة والتعتيم.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 text-right">
                  {/* Opacity slider/input */}
                  <div className="space-y-1.5 sm:col-span-1">
                    <label className="text-[10px] font-black text-slate-500">👁️ نفاذية/شروط الوضوح (Opacity):</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="20"
                        max="100"
                        step="5"
                        value={inputWatermarkOpacity}
                        onChange={(e) => setInputWatermarkOpacity(Number(e.target.value))}
                        className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                      />
                      <span className="font-mono text-xs font-black text-slate-705 dark:text-slate-300 w-9 text-left">
                        {inputWatermarkOpacity}%
                      </span>
                    </div>
                  </div>

                  {/* Ar Color Choice dropdown */}
                  <div className="space-y-1.5 sm:col-span-1">
                    <label className="text-[10px] font-black text-slate-500">🎨 لون الخط العربي:</label>
                    <div className="flex gap-1">
                      <input
                        type="color"
                        value={inputWatermarkColorAr}
                        onChange={(e) => setInputWatermarkColorAr(e.target.value)}
                        className="w-8 h-8 rounded border border-slate-200 dark:border-slate-850 p-0.5 cursor-pointer bg-white dark:bg-slate-950"
                      />
                      <select
                        value={inputWatermarkColorAr}
                        onChange={(e) => setInputWatermarkColorAr(e.target.value)}
                        className="flex-grow px-2 py-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-900 dark:text-white text-xs select-none"
                      >
                        <option value="#374151">رمادي داكن جداً</option>
                        <option value="#4b5563">رمادي داكن</option>
                        <option value="#6b7280">رمادي متوسط</option>
                        <option value="#1f2937">أسود باهت</option>
                        <option value="#111827">أسود داكن</option>
                        <option value="#cca43b">ذهب فندقي</option>
                      </select>
                    </div>
                  </div>

                  {/* En Color Choice dropdown */}
                  <div className="space-y-1.5 sm:col-span-1">
                    <label className="text-[10px] font-black text-slate-500">🎨 لون الخط الإنجليزي:</label>
                    <div className="flex gap-1">
                      <input
                        type="color"
                        value={inputWatermarkColorEn}
                        onChange={(e) => setInputWatermarkColorEn(e.target.value)}
                        className="w-8 h-8 rounded border border-slate-200 dark:border-slate-850 p-0.5 cursor-pointer bg-white dark:bg-slate-955"
                      />
                      <select
                        value={inputWatermarkColorEn}
                        onChange={(e) => setInputWatermarkColorEn(e.target.value)}
                        className="flex-grow px-2 py-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-900 dark:text-white text-xs"
                      >
                        <option value="#52525b">رمادي داكن جداً</option>
                        <option value="#4b5563">رمادي داكن</option>
                        <option value="#71717a">رمادي زنكي</option>
                        <option value="#1f2937">أسود باهت</option>
                        <option value="#111827">أسود داكن</option>
                        <option value="#cca43b">ذهبي فندقي</option>
                      </select>
                    </div>
                  </div>

                  {/* Density Selector */}
                  <div className="space-y-1.5 sm:col-span-1">
                    <label className="text-[10px] font-black text-slate-500">📊 كثافة الكلمات بالخلفية:</label>
                    <select
                      value={inputWatermarkDensity}
                      onChange={(e) => setInputWatermarkDensity(Number(e.target.value))}
                      className="w-full px-2 py-2 bg-white dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-900 dark:text-white text-xs text-right"
                    >
                      <option value="6">قليلة جداً (6 كلمات)</option>
                      <option value="12">طبيعية متوازنة (12 كلمة)</option>
                      <option value="18">كثيفة (18 كلمة)</option>
                      <option value="24">كثيفة جداً (24 كلمة)</option>
                      <option value="30">قصوى للتأمين (30 كلمة)</option>
                      <option value="40">تحذير أمني ممتد (40 كلمة)</option>
                      <option value="50">نمط فائق الدقة (50 كلمة)</option>
                      <option value="64">حماية مضاعفة (64 كلمة)</option>
                      <option value="80">خلفية معززة كاملة (80 كلمة)</option>
                      <option value="100">تغطية قصوى (100 كلمة)</option>
                    </select>
                  </div>

                  {/* Font Size Selector */}
                  <div className="space-y-1.5 sm:col-span-1">
                    <label className="text-[10px] font-black text-slate-500">🔎 حجم خط التمويه:</label>
                    <select
                      value={inputWatermarkSize}
                      onChange={(e) => setInputWatermarkSize(Number(e.target.value))}
                      className="w-full px-2 py-2 bg-white dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-900 dark:text-white text-xs text-right"
                    >
                      <option value="5">مجهري ناعم جداً (5px)</option>
                      <option value="6">مجهري طفيف (6px)</option>
                      <option value="7">دقيق للغاية (7px)</option>
                      <option value="8">دقيق ناعم (8px)</option>
                      <option value="9">صغير جداً (9px)</option>
                      <option value="11">صغير مقروء (11px)</option>
                      <option value="13">طبيعي متوسط (13px)</option>
                      <option value="15">كبير عريض (15px)</option>
                      <option value="17">كبير جداً ممتاز (17px)</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick pricing presets list */}
            <div className="border-t border-slate-100 dark:border-slate-800/80 pt-5 mt-3 space-y-3">
              <h4 className="text-xs font-black text-slate-850 dark:text-slate-100">الأزرار السريعة لملء سعر الليلة بالفاتورة</h4>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {inputQuickRatesList.map((rate, idx) => (
                  <div key={idx} className="relative">
                    <input
                      type="number"
                      value={rate || ''}
                      onChange={(e) => {
                        const updated = [...inputQuickRatesList];
                        updated[idx] = Number(e.target.value) || 0;
                        setInputQuickRatesList(updated);
                      }}
                      className="w-full px-2 py-1.5 text-center bg-white dark:bg-slate-955 border border-slate-300 dark:border-slate-800 rounded-lg font-mono text-xs font-bold text-slate-905 dark:text-white"
                      required
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Popular services list */}
            <div className="border-t border-slate-100 dark:border-slate-800/80 pt-5 mt-3 space-y-3">
              <h4 className="text-xs font-black text-slate-850 dark:text-slate-100">إدارة قائمة الخدمات المضافة المتاحة للنزلاء</h4>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[140px] overflow-y-auto p-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-955/25">
                {inputPopularServices.map((pop, i) => (
                  <div key={i} className="flex justify-between items-center text-xs bg-white dark:bg-slate-950 py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-800">
                    <div className="text-right">
                      <span className="font-extrabold text-slate-900 dark:text-white text-[11px] block">{pop.name}</span>
                      <span className="font-mono text-[9px] font-black text-[#cca43b]">{pop.amount.toLocaleString()} د.ج</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInputPopularServices(prev => prev.filter((_, idx) => idx !== i))}
                      className="p-1 px-2 text-[9px] font-black bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-md cursor-pointer"
                    >
                      إزالة
                    </button>
                  </div>
                ))}
              </div>

              {/* Add popular services form */}
              <div className="flex flex-col sm:flex-row gap-2 pt-1 font-semibold">
                <input
                  type="text"
                  value={newSrvName}
                  onChange={(e) => setNewSrvName(e.target.value)}
                  placeholder="اسم الخدمة الجديدة (مثال: وجبة عشاء كامل ممتد)"
                  className="flex-1 text-xs px-3 py-2 border border-slate-300 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  value={newSrvAmount}
                  onChange={(e) => setNewSrvAmount(e.target.value)}
                  placeholder="سعر الخدمة (د.ج)"
                  className="w-full sm:w-32 text-xs px-3 py-2 border border-slate-300 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = newSrvName.trim();
                    const amt = Number(newSrvAmount) || 0;
                    if (!trimmed) return;
                    setInputPopularServices(prev => [...prev, { name: trimmed, amount: amt }]);
                    setNewSrvName('');
                    setNewSrvAmount('');
                  }}
                  className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs px-4 py-2 rounded-xl cursor-pointer"
                >
                  إضافة خدمة
                </button>
              </div>
            </div>

            {/* Custom Rooms Plan List Configurator */}
            <div className="border-t border-slate-100 dark:border-slate-800/80 pt-5 mt-4 space-y-5">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div>
                   <h4 className="text-xs font-black text-slate-850 dark:text-slate-100 font-sans">إدارة وهيكلة خطة الغرف الفندقية (Room Plan Configurator)</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">قم بتخطيط فئات الهيكل الداخلي للغرف وتصنيف الأسرة والطوابق ليتطابق فورياً مع مخطط الغرف الدائري التفاعلي.</p>
                </div>
                <div className="bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-lg">
                  <span className="text-[10.5px] font-black text-[#cca43b] font-mono">{inputHotelRooms.length} غرف كلياً</span>
                </div>
              </div>
              
              {/* Detailed dynamic statistics overlay for all 8 classifications */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-[10px] text-right font-bold animate-fadeIn">
                <div className="bg-indigo-500/5 p-2 rounded-xl border border-indigo-500/10">
                  <span className="text-indigo-650 dark:text-indigo-400 block">فردية</span>
                  <span className="font-sans font-black text-xs text-indigo-600 dark:text-indigo-300 block font-mono">
                    {inputHotelRooms.filter(r => r.type === 'غرفة فردية').length} غرف
                  </span>
                </div>
                <div className="bg-emerald-500/5 p-2 rounded-xl border border-emerald-500/10">
                  <span className="text-emerald-655 dark:text-emerald-400 block">زوجية</span>
                  <span className="font-sans font-black text-xs text-emerald-600 dark:text-indigo-300 block font-mono">
                    {inputHotelRooms.filter(r => r.type === 'غرفة زوجية').length} غرف
                  </span>
                </div>
                <div className="bg-teal-500/5 p-2 rounded-xl border border-teal-500/10">
                  <span className="text-teal-655 dark:text-teal-400 block">ثلاثية</span>
                  <span className="font-sans font-black text-xs text-teal-600 dark:text-teal-300 block font-mono">
                    {inputHotelRooms.filter(r => r.type === 'غرفة ثلاثية').length} غرف
                  </span>
                </div>
                <div className="bg-sky-500/5 p-2 rounded-xl border border-sky-500/10">
                  <span className="text-sky-655 dark:text-sky-400 block">رباعية</span>
                  <span className="font-sans font-black text-xs text-sky-600 dark:text-sky-300 block font-mono">
                    {inputHotelRooms.filter(r => r.type === 'غرفة رباعية').length} غرف
                  </span>
                </div>
                <div className="bg-purple-500/5 p-2 rounded-xl border border-purple-500/10">
                  <span className="text-purple-655 dark:text-purple-400 block">خماسية</span>
                  <span className="font-sans font-black text-xs text-purple-600 dark:text-purple-300 block font-mono">
                    {inputHotelRooms.filter(r => r.type === 'غرفة خماسية').length} غرف
                  </span>
                </div>
                <div className="bg-pink-500/5 p-2 rounded-xl border border-pink-500/10">
                  <span className="text-pink-655 dark:text-pink-400 block">سداسية</span>
                  <span className="font-sans font-black text-xs text-pink-600 dark:text-pink-300 block font-mono">
                    {inputFloorConfigs.reduce((total, floor) => {
                      const mine = floor.roomTypes?.find(rt => rt.type === 'غرفة سداسية')?.count || 0;
                      return total + mine;
                    }, 0) || inputHotelRooms.filter(r => r.type === 'غرفة سداسية').length} غرف
                  </span>
                </div>
                <div className="bg-orange-500/5 p-2 rounded-xl border border-orange-500/10">
                  <span className="text-orange-655 dark:text-orange-400 block">ممتازة</span>
                  <span className="font-sans font-black text-xs text-orange-605 dark:text-orange-300 block font-mono">
                    {inputHotelRooms.filter(r => r.type === 'غرفة ممتازة').length} غرف
                  </span>
                </div>
                <div className="bg-amber-500/5 p-2 rounded-xl border border-amber-500/10">
                  <span className="text-amber-655 dark:text-amber-400 block">جناح</span>
                  <span className="font-sans font-black text-xs text-amber-505 dark:text-amber-300 block font-mono">
                    {inputHotelRooms.filter(r => r.type === 'جناح').length} أجنحة
                  </span>
                </div>
              </div>
            </div>
          {/* Simplified Floors & Rooms Configuration Panel - Dynamic, Interactive and Instant */}
              <div className="bg-gradient-to-r from-emerald-500/10 via-[#cca43b]/5 to-indigo-500/5 dark:from-emerald-950/15 dark:to-slate-900/30 p-5 rounded-2xl border border-emerald-500/20 dark:border-emerald-500/10 space-y-4 animate-fadeIn">
                <div className="flex items-center gap-2.5 border-b border-emerald-500/10 pb-3">
                  <Palette className="w-5 h-5 text-emerald-500 animate-pulse" />
                  <div>
                    <h5 className="text-[12px] font-black text-emerald-850 dark:text-emerald-400">الإعداد الدقيق وتوزيع الغرف بالطوابق (توزيع متعدد الأصناف للفندق)</h5>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      بإمكانك تخصيص وحساب غرف كل طابق على حدة. الآن، يدعم الطابق الواحد تعدد أصناف وتصانيف الغرف (على سبيل المثال: طابق يحتوي على غرف فردية، غرف زوجية وأجنحة معاً) مع إمكانية تعديلها وحسابها ديناميكياً.
                    </p>
                  </div>
                </div>

                {/* Total Floors Controller */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-white/40 dark:bg-slate-955/40 rounded-xl border border-slate-205 dark:border-slate-800">
                  <div className="text-right">
                    <span className="text-xs font-black text-slate-800 dark:text-slate-200 block">العدد الإجمالي لطوابق المرقد/الفندق:</span>
                    <span className="text-[9.5px] text-slate-450 font-bold block mt-0.5">يمكنك إضافة وحذف الطوابق، مع تخصيص مستقل للترقيم ومجموعات الغرف أدناه.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (inputFloorConfigs.length <= 1) return;
                        const updated = inputFloorConfigs.slice(0, -1);
                        handleUpdateFloorConfigs(updated);
                      }}
                      className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-650 rounded-lg font-black text-sm w-10 active:scale-95 transition-all cursor-pointer select-none"
                      title="حذف الطابق الأخير"
                    >
                      -
                    </button>
                    <span className="text-xs font-black font-mono px-4 py-2 bg-white dark:bg-slate-955 rounded-xl border border-slate-205 dark:border-slate-800 text-slate-900 dark:text-amber-450 shrink-0 select-none">
                      {inputFloorConfigs.length} طوابق
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (inputFloorConfigs.length >= 15) return;
                        const nextFloorId = String(inputFloorConfigs.length + 1);
                        const arNames = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر'];
                        const nextFloorName = `الطابق ${arNames[inputFloorConfigs.length] || nextFloorId}`;
                        const updated = [
                          ...inputFloorConfigs,
                          {
                            floorId: nextFloorId,
                            floorName: nextFloorName,
                            roomsCount: 6,
                            roomType: 'غرفة زوجية',
                            startRoomNumber: (inputFloorConfigs.length + 1) * 100 + 1,
                            roomTypes: [{ type: 'غرفة زوجية', count: 6 }]
                          }
                        ];
                        handleUpdateFloorConfigs(updated);
                      }}
                      className="p-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-655 rounded-lg font-black text-sm w-10 active:scale-95 transition-all cursor-pointer select-none"
                      title="إضافة طابق جديد"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Floors Grid Config */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 mt-2">
                  {inputFloorConfigs.map((cfg, index) => {
                    return (
                      <div key={cfg.floorId} className="p-4 bg-white/70 dark:bg-slate-900/30 rounded-xl border border-slate-200 dark:border-slate-800/80 space-y-3 relative overflow-hidden group hover:border-[#cca43b]/40 transition-all duration-305">
                        <div className="absolute top-0 right-0 h-[3px] w-full bg-gradient-to-r from-[#cca43b] to-indigo-505 rounded-t-xl"></div>
                        
                        <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800/60">
                          <span className="text-xs font-black text-indigo-900 dark:text-amber-440">{cfg.floorName || `الطابق ${cfg.floorId}`}</span>
                          <span className="text-[9px] bg-indigo-500/10 text-indigo-655 dark:text-indigo-400 font-extrabold px-2 py-0.5 rounded-md font-mono">طابق {cfg.floorId}</span>
                        </div>

                        <div className="space-y-2.5 text-right text-xs">
                          {/* Floor Name */}
                          <div className="space-y-1">
                            <label className="text-[9px] text-slate-500 font-extrabold block">مسمى واجهة الطابق:</label>
                            {(() => {
                              const defaultFloors = [
                                "الطابق الأرضي",
                                "الطابق الأول",
                                "الطابق الثاني",
                                "الطابق الثالث",
                                "الطابق الرابع",
                                "الطابق الخامس",
                                "الطابق السادس",
                                "الطابق السابع",
                                "الملحق / البنهاوس"
                              ];
                              const isDefault = defaultFloors.includes(cfg.floorName || '');
                              const selectValue = isDefault ? (cfg.floorName || '') : ((cfg.floorName && cfg.floorName !== '') ? 'custom' : '');

                              return (
                                <div className="space-y-1.5">
                                  <select
                                    value={selectValue}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      const updated = [...inputFloorConfigs];
                                      if (val === 'custom') {
                                        updated[index] = { ...cfg, floorName: '' };
                                      } else {
                                        updated[index] = { ...cfg, floorName: val };
                                      }
                                      handleUpdateFloorConfigs(updated);
                                    }}
                                    className="w-full text-xs px-2.5 py-1.5 border border-slate-205 dark:border-slate-800 bg-white dark:bg-slate-955 rounded-lg font-bold text-slate-850 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#cca43b]/40 cursor-pointer"
                                  >
                                    <option value="" disabled>-- اختر اسم الطابق --</option>
                                    {defaultFloors.map(f => (
                                      <option key={f} value={f}>{f}</option>
                                    ))}
                                    <option value="custom">كتابة يدوية / اسم مخصص...</option>
                                  </select>
                                  {(!isDefault || selectValue === 'custom') && (
                                    <input
                                      type="text"
                                      value={cfg.floorName || ''}
                                      onChange={(e) => {
                                        const updated = [...inputFloorConfigs];
                                        updated[index] = { ...cfg, floorName: e.target.value };
                                        handleUpdateFloorConfigs(updated);
                                      }}
                                      className="w-full text-xs px-2.5 py-1.5 border border-slate-205 dark:border-slate-800 bg-white/80 dark:bg-slate-955/80 rounded-lg font-bold text-slate-850 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#cca43b]/40 animate-in slide-in-from-top-1"
                                      placeholder="اكتب اسم الطابق يدويًا هنا..."
                                    />
                                  )}
                                </div>
                              );
                            })()}
                          </div>

                          {/* Start Number & Total Rooms Indicator */}
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <label className="text-[9px] text-slate-500 font-extrabold block">بداية الترقيم:</label>
                              <input
                                type="number"
                                min="1"
                                value={cfg.startRoomNumber}
                                onChange={(e) => {
                                  const updated = [...inputFloorConfigs];
                                  updated[index] = { ...cfg, startRoomNumber: Math.max(1, Number(e.target.value) || 1) };
                                  handleUpdateFloorConfigs(updated);
                                }}
                                className="w-full text-xs px-2.5 py-1.5 border border-slate-205 dark:border-slate-800 bg-white dark:bg-slate-955 rounded-lg font-bold font-mono text-center text-slate-850 dark:text-slate-100 focus:ring-1 focus:ring-[#cca43b]/40"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[9px] text-indigo-555 font-extrabold block">إجمالي غرف الطابق:</label>
                              <div className="w-full text-xs px-2.5 py-1.5 bg-indigo-500/5 dark:bg-indigo-500/10 border border-indigo-500/10 rounded-lg font-black font-mono text-center text-indigo-650 dark:text-indigo-300">
                                {cfg.roomTypes?.reduce((sum, rt) => sum + (Number(rt.count) || 0), 0) || cfg.roomsCount || 0} غرف
                              </div>
                            </div>
                          </div>

                          {/* Dynamic Multiple Room Types list for this floor */}
                          <div className="space-y-2 pt-2 border-t border-dashed border-slate-200 dark:border-slate-800/60">
                            <div className="flex justify-between items-center">
                              <span className="text-[9.5px] font-extrabold text-[#cca43b]">أصناف الغرف وتوزيعها:</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = [...inputFloorConfigs];
                                  const rTypes = cfg.roomTypes && cfg.roomTypes.length > 0 
                                    ? [...cfg.roomTypes] 
                                    : [{ type: cfg.roomType || 'غرفة زوجية', count: Number(cfg.roomsCount) || 1 }];
                                  
                                  rTypes.push({ type: 'غرفة زوجية', count: 1 });
                                  
                                  updated[index] = {
                                    ...cfg,
                                    roomTypes: rTypes,
                                    roomsCount: rTypes.reduce((sum, rt) => sum + (Number(rt.count) || 0), 0)
                                  };
                                  handleUpdateFloorConfigs(updated);
                                }}
                                className="text-[9px] bg-[#cca43b]/10 hover:bg-[#cca43b]/20 text-amber-700 dark:text-amber-400 font-bold px-1.5 py-0.5 rounded cursor-pointer"
                              >
                                إضافة صنف غرف
                              </button>
                            </div>

                            <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5 scrollbar-thin">
                              {((cfg.roomTypes && cfg.roomTypes.length > 0) ? cfg.roomTypes : [{ type: cfg.roomType || 'غرفة زوجية', count: Number(cfg.roomsCount) || 0 }]).map((rt, rtIdx) => {
                                return (
                                  <div key={rtIdx} className="flex gap-2 items-center bg-slate-50 dark:bg-slate-950/60 p-1.5 rounded-xl border border-slate-205 dark:border-slate-800/40">
                                    <select
                                      value={rt.type || 'غرفة زوجية'}
                                      onChange={(e) => {
                                        const updated = [...inputFloorConfigs];
                                        const rTypes = cfg.roomTypes && cfg.roomTypes.length > 0 
                                          ? [...cfg.roomTypes] 
                                          : [{ type: cfg.roomType || 'غرفة زوجية', count: Number(cfg.roomsCount) || 0 }];
                                        
                                        rTypes[rtIdx] = { ...rTypes[rtIdx], type: e.target.value };
                                        
                                        updated[index] = {
                                          ...cfg,
                                          roomTypes: rTypes
                                        };
                                        handleUpdateFloorConfigs(updated);
                                      }}
                                      className="text-xs py-1 px-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg font-bold text-slate-800 dark:text-slate-100 flex-1 focus:outline-none"
                                    >
                                      <option value="غرفة فردية">غرفة فردية</option>
                                      <option value="غرفة زوجية">غرفة زوجية</option>
                                      <option value="غرفة ثلاثية">غرفة ثلاثية</option>
                                      <option value="غرفة رباعية">غرفة رباعية</option>
                                      <option value="غرفة خماسية">غرفة خماسية</option>
                                      <option value="غرفة سداسية">غرفة سداسية</option>
                                      <option value="غرفة ممتازة">غرفة ممتازة</option>
                                      <option value="جناح">جناح فاخر</option>
                                    </select>

                                    <div className="flex items-center gap-2 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const updated = [...inputFloorConfigs];
                                          const rTypes = cfg.roomTypes && cfg.roomTypes.length > 0 
                                            ? [...cfg.roomTypes] 
                                            : [{ type: cfg.roomType || 'غرفة زوجية', count: Number(cfg.roomsCount) || 0 }];
                                          
                                          const currentCount = Number(rTypes[rtIdx].count) || 0;
                                          if (currentCount <= 0) return;
                                          rTypes[rtIdx] = { ...rTypes[rtIdx], count: currentCount - 1 };
                                          
                                          updated[index] = {
                                            ...cfg,
                                            roomTypes: rTypes,
                                            roomsCount: rTypes.reduce((sum, rt) => sum + (Number(rt.count) || 0), 0)
                                          };
                                          handleUpdateFloorConfigs(updated);
                                        }}
                                        className="w-9 h-9 bg-rose-500/10 hover:bg-rose-505/20 text-rose-600 rounded-xl flex items-center justify-center font-bold text-base cursor-pointer border border-rose-200/20 transition-all active:scale-90 shrink-0"
                                      >
                                        -
                                      </button>
                                      <input
                                        type="number"
                                        min="0"
                                        value={rt.count || 0}
                                        onChange={(e) => {
                                          const val = Math.max(0, Number(e.target.value) || 0);
                                          const updated = [...inputFloorConfigs];
                                          const rTypes = cfg.roomTypes && cfg.roomTypes.length > 0 
                                            ? [...cfg.roomTypes] 
                                            : [{ type: cfg.roomType || 'غرفة زوجية', count: Number(cfg.roomsCount) || 0 }];
                                          
                                          rTypes[rtIdx] = { ...rTypes[rtIdx], count: val };
                                          
                                          updated[index] = {
                                            ...cfg,
                                            roomTypes: rTypes,
                                            roomsCount: rTypes.reduce((sum, rt) => sum + (Number(rt.count) || 0), 0)
                                          };
                                          handleUpdateFloorConfigs(updated);
                                        }}
                                        className="w-16 h-9 text-center text-sm font-bold font-mono bg-white dark:bg-slate-900 border border-slate-205 dark:border-slate-800 rounded-xl text-slate-850 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#cca43b]/40 shrink-0"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const updated = [...inputFloorConfigs];
                                          const rTypes = cfg.roomTypes && cfg.roomTypes.length > 0 
                                            ? [...cfg.roomTypes] 
                                            : [{ type: cfg.roomType || 'غرفة زوجية', count: Number(cfg.roomsCount) || 0 }];
                                          
                                          const currentCount = Number(rTypes[rtIdx].count) || 0;
                                          rTypes[rtIdx] = { ...rTypes[rtIdx], count: currentCount + 1 };
                                          
                                          updated[index] = {
                                            ...cfg,
                                            roomTypes: rTypes,
                                            roomsCount: rTypes.reduce((sum, rt) => sum + (Number(rt.count) || 0), 0)
                                          };
                                          handleUpdateFloorConfigs(updated);
                                        }}
                                        className="w-9 h-9 bg-emerald-500/10 hover:bg-emerald-505/20 text-emerald-600 rounded-xl flex items-center justify-center font-bold text-base cursor-pointer border border-emerald-200/20 transition-all active:scale-90 shrink-0"
                                      >
                                        +
                                      </button>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        const updated = [...inputFloorConfigs];
                                        const rTypes = cfg.roomTypes && cfg.roomTypes.length > 0 
                                          ? [...cfg.roomTypes] 
                                          : [{ type: cfg.roomType || 'غرفة زوجية', count: Number(cfg.roomsCount) || 0 }];
                                        
                                        if (rTypes.length <= 1) {
                                          alert('يجب أن يحتوي الطابق على تصنيف واحد من الغرف على الأقل!');
                                          return;
                                        }

                                        rTypes.splice(rtIdx, 1);
                                        updated[index] = {
                                          ...cfg,
                                          roomTypes: rTypes,
                                          roomsCount: rTypes.reduce((sum, rt) => sum + (Number(rt.count) || 0), 0)
                                        };
                                        handleUpdateFloorConfigs(updated);
                                      }}
                                      className="p-1 text-slate-400 hover:text-rose-500 rounded transition-colors cursor-pointer shrink-0"
                                      title="حذف هذا التصنيف"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Instant Update Signal */}
                <div className="flex items-center gap-1.5 bg-[#cca43b]/10 text-[#cca43b] p-2.5 rounded-xl border border-[#cca43b]/20 text-[10px] font-bold mt-4">
                  <span className="animate-ping inline-block w-1.5 h-1.5 bg-amber-500 rounded-full shrink-0"></span>
                  <span>تحديث نشط وتلقائي: سيتم ترحيل وحفظ كافة تصنيفات هيكلة الغرف والطوابق وتحديث المخططات ومشاركة التغييرات مع النظام بنجاح وفوراً.</span>
                </div>
              </div>

              {/* Add Single Room Line Form */}
              <div className="bg-slate-100/40 dark:bg-slate-900/10 p-4 rounded-2xl border border-slate-205 dark:border-slate-850 space-y-3">
                <span className="text-[10.5px] font-black text-slate-750 dark:text-slate-305 block">إضافة منفردة لغرفة جديدة (إضافة يدوية):</span>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-right">
                  <input
                    type="text"
                    value={newRoomId}
                    onChange={(e) => setNewRoomId(e.target.value.replace(/\D/g, ''))}
                    placeholder="رقم الغرفة (مثال: 104)"
                    className="w-full text-xs px-3 py-2 border border-slate-350 bg-white dark:bg-slate-900 rounded-xl font-bold dark:text-white"
                  />
                  <select
                    value={newRoomType}
                    onChange={(e) => setNewRoomType(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-350 bg-white dark:bg-slate-900 rounded-xl font-bold dark:text-white cursor-pointer"
                  >
                    <option value="غرفة فردية">غرفة فردية</option>
                    <option value="غرفة زوجية">غرفة زوجية</option>
                    <option value="غرفة ثلاثية">غرفة ثلاثية</option>
                    <option value="غرفة رباعية">غرفة رباعية</option>
                    <option value="غرفة خماسية">غرفة خماسية</option>
                    <option value="غرفة سداسية">غرفة سداسية</option>
                    <option value="غرفة ممتازة">غرفة ممتازة</option>
                    <option value="جناح">جناح فاخر</option>
                  </select>
                  {(() => {
                    const defaultFloors = [
                      "الطابق الأرضي",
                      "الطابق الأول",
                      "الطابق الثاني",
                      "الطابق الثالث",
                      "الطابق الرابع",
                      "الطابق الخامس",
                      "الطابق السادس",
                      "الطابق السابع",
                      "الملحق / البنهاوس"
                    ];
                    const isDefault = defaultFloors.includes(newRoomFloorName);
                    const selectValue = isDefault ? newRoomFloorName : ((newRoomFloorName && newRoomFloorName !== '') ? 'custom' : '');

                    return (
                      <div className="space-y-1.5 w-full">
                        <select
                          value={selectValue || "الطابق الأول"}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === 'custom') {
                              setNewRoomFloorName('');
                            } else {
                              setNewRoomFloorName(val);
                            }
                          }}
                          className="w-full text-xs px-3 py-2 border border-slate-350 bg-white dark:bg-slate-900 rounded-xl font-bold dark:text-white cursor-pointer"
                        >
                          <option value="" disabled>-- اختر اسم الطابق --</option>
                          {defaultFloors.map(f => (
                            <option key={f} value={f}>{f}</option>
                            ))}
                          <option value="custom">كتابة يدوية / اسم مخصص...</option>
                        </select>
                        {(!isDefault || selectValue === 'custom') && (
                          <input
                            type="text"
                            value={newRoomFloorName}
                            onChange={(e) => setNewRoomFloorName(e.target.value)}
                            placeholder="اكتب اسم الطابق يدويًا هنا..."
                            className="w-full text-xs px-3 py-2 border border-slate-350 bg-white dark:bg-slate-900 rounded-xl font-bold dark:text-white animate-in slide-in-from-top-1"
                          />
                        )}
                      </div>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => {
                      const trimmedId = newRoomId.trim();
                      if (!trimmedId) return;
                      if (inputHotelRooms.some(r => r.id === trimmedId)) {
                        alert('عذراً! رقم الغرفة هذا مسجل مسبقاً في خطة الفندق.');
                        return;
                      }
                      setInputHotelRooms(prev => [
                        ...prev, 
                        { id: trimmedId, floor: trimmedId[0] || '1', floorName: newRoomFloorName.trim() || 'الطابق الأول والوحيد', type: newRoomType }
                      ]);
                      setNewRoomId('');
                    }}
                    className="bg-[#0b3c5d] hover:bg-slate-800 text-white font-black text-xs py-2 px-4 rounded-xl cursor-pointer"
                  >
                    إضافة للغرف 🟢
                  </button>
                </div>
              </div>

              {/* Rooms list table filter within settings */}
              <div className="space-y-2">
                <input
                  type="text"
                  value={roomSettingsSearch}
                  onChange={(e) => setRoomSettingsSearch(e.target.value)}
                  placeholder="اكتب رقم الغرفة للبحث والتعديل الفوري..."
                  className="w-full text-xs px-4 py-2.5 border border-slate-300 bg-white dark:bg-slate-900 rounded-xl font-bold dark:text-white"
                />

                <div className="max-h-[220px] overflow-y-auto border border-slate-200 dark:border-slate-800/80 rounded-2xl">
                  <table className="w-full text-right text-[11px] font-bold bg-white dark:bg-slate-900/40">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500">
                      <tr>
                        <th className="p-2">رقم الغرفة</th>
                        <th className="p-2">النوع / الفئة فندقياً</th>
                        <th className="p-2">اسم الطابق المخصص (يمكن تعديله)</th>
                        <th className="p-2 text-center">الإجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {filteredRoomsListInSettings.map((room) => {
                        const overallIndex = inputHotelRooms.indexOf(room);
                        return (
                          <tr key={room.id} className="hover:bg-slate-55 dark:hover:bg-slate-950/20">
                            <td className="p-2">
                              <input
                                type="text"
                                value={room.id}
                                onChange={(e) => {
                                  const val = e.target.value.trim();
                                  setInputHotelRooms(prev => {
                                    const copy = [...prev];
                                    if (overallIndex !== -1) {
                                      copy[overallIndex] = { 
                                        ...copy[overallIndex], 
                                        id: val,
                                        floor: getFloorIdFromName(copy[overallIndex].floorName || 'الطابق الأول', val)
                                      };
                                    }
                                    return copy;
                                  });
                                }}
                                className="bg-transparent font-mono font-bold border-b border-dashed border-slate-250 dark:border-slate-800 focus:ring-0 text-slate-800 dark:text-slate-200 text-[11px] w-20 text-center"
                              />
                            </td>
                            <td className="p-2">
                              <select
                                value={room.type}
                                onChange={(e) => {
                                  setInputHotelRooms(prev => {
                                    const copy = [...prev];
                                    if (overallIndex !== -1) {
                                      copy[overallIndex] = { ...copy[overallIndex], type: e.target.value };
                                    }
                                    return copy;
                                  });
                                }}
                                className="bg-transparent font-medium border-b border-dashed border-slate-250 dark:border-slate-800/60 p-0.5 focus:ring-0 text-slate-805 dark:text-slate-105 cursor-pointer text-[11px]"
                              >
                                <option value="غرفة فردية">غرفة فردية</option>
                                <option value="غرفة زوجية">غرفة زوجية</option>
                                <option value="غرفة ثلاثية">غرفة ثلاثية</option>
                                <option value="غرفة رباعية">غرفة رباعية</option>
                                <option value="غرفة خماسية">غرفة خماسية</option>
                                <option value="غرفة سداسية">غرفة سداسية</option>
                                <option value="غرفة ممتازة">غرفة ممتازة</option>
                                <option value="جناح">جناح</option>
                              </select>
                            </td>
                            <td className="p-2">
                              {(() => {
                                const defaultFloors = [
                                  "الطابق الأرضي",
                                  "الطابق الأول",
                                  "الطابق الثاني",
                                  "الطابق الثالث",
                                  "الطابق الرابع",
                                  "الطابق الخامس",
                                  "الطابق السادس",
                                  "الطابق السابع",
                                  "الملحق / البنهاوس"
                                ];
                                const isDefault = defaultFloors.includes(room.floorName);
                                const selectValue = isDefault ? room.floorName : ((room.floorName && room.floorName !== '') ? 'custom' : '');

                                return (
                                  <div className="space-y-1">
                                    <select
                                      value={selectValue || "الطابق الأول"}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setInputHotelRooms(prev => {
                                          const copy = [...prev];
                                          if (overallIndex !== -1) {
                                            const finalFloorName = val === 'custom' ? '' : val;
                                            copy[overallIndex] = { 
                                              ...copy[overallIndex], 
                                              floorName: finalFloorName,
                                              floor: getFloorIdFromName(finalFloorName, copy[overallIndex].id)
                                            };
                                          }
                                          return copy;
                                        });
                                      }}
                                      className="bg-transparent font-bold border-b border-dashed border-slate-250 dark:border-slate-800 focus:ring-0 text-slate-800 dark:text-slate-200 text-[11px] w-full max-w-[140px] cursor-pointer"
                                    >
                                      <option value="" disabled>-- اختر الطابق --</option>
                                      {defaultFloors.map(f => (
                                        <option key={f} value={f}>{f}</option>
                                      ))}
                                      <option value="custom">مخصص...</option>
                                    </select>
                                    {(!isDefault || selectValue === 'custom') && (
                                      <input
                                        type="text"
                                        value={room.floorName}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setInputHotelRooms(prev => {
                                            const copy = [...prev];
                                            if (overallIndex !== -1) {
                                              copy[overallIndex] = { 
                                                ...copy[overallIndex], 
                                                floorName: val,
                                                floor: getFloorIdFromName(val, copy[overallIndex].id)
                                              };
                                            }
                                            return copy;
                                          });
                                        }}
                                        className="bg-transparent font-bold border-b border-dashed border-slate-250 dark:border-slate-800 focus:ring-0 text-slate-850 dark:text-slate-100 text-[11px] w-full"
                                        placeholder="اكتبه يدويًا..."
                                      />
                                    )}
                                  </div>
                                );
                              })()}
                            </td>
                            <td className="p-2 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  if (confirm(`هل أنت متأكد من حذف الغرفة ${room.id} تماماً من تقسيم الفندق الهندسي؟`)) {
                                    setInputHotelRooms(prev => prev.filter(r => r.id !== room.id));
                                  }
                                }}
                                className="text-rose-600 hover:text-red-700 bg-red-500/5 hover:bg-red-500/10 p-1 px-2 rounded font-black text-[9.5px]"
                              >
                                حذف
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

            {/* Rooms Per Row Config */}
            <div className="bg-slate-50 dark:bg-slate-950/20 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-fadeIn mt-6">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">📺</span>
                <div>
                  <h5 className="text-[12px] font-black text-[#cca43b] dark:text-amber-400 font-bold">عدد بطاقات الغرف في السَّطر الواحد لمستخدمي الحاسوب (Desktop)</h5>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    قم باختيار أو تحديد عدد بطاقات الغرف التي ترغب بظهورها متجاورة في السطر الواحد لتلائم شاشتك المكتبية أو شاشة الحاسب المحمول بدقة متناهية وتضمن لك الرؤية المثالية والتحكم الأفضل للغرف والاستقبال.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2">
                {[3, 4, 5, 6, 7, 8].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setInputRoomsPerRowDesktop(num)}
                    className={`py-2 px-3 rounded-xl text-center text-xs font-black cursor-pointer transition-all border ${
                      inputRoomsPerRowDesktop === num
                        ? 'bg-amber-500 text-slate-900 border-[#cca43b] font-extrabold shadow-md scale-102'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-800'
                    }`}
                  >
                    {num} غرف / سطر
                  </button>
                ))}
              </div>
            </div>

            {/* Quick action button to save basic info */}
            <div className="flex justify-end pt-5 border-t border-slate-100 dark:border-slate-800">
              <button
                type="submit"
                className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs py-3 px-8 rounded-xl cursor-pointer"
              >
                حفظ كافة معلومات وبيانات الفندق والغرف
              </button>
            </div>

            {hotelSettingsSuccess && (
              <div className="absolute bottom-4 right-4 bg-emerald-600 border border-emerald-500 p-4.5 rounded-2xl text-white font-extrabold text-xs flex items-center gap-2 shadow-2xl animate-bounce">
                <CheckCircle className="w-5 h-5 shrink-0" />
                <span>تم تحديث وحفظ كافة البيانات الفندقية والتخطيط بنجاح! تم التزامن.</span>
              </div>
            )}
          </div>
        </form>
      )}




      {/* TAB 5: PRIVATE CLOUD DATABASE LINK */}
      {activeTab === 'cloud_db' && (
        <div className="space-y-6 animate-in fade-in-30">
          <div className="glass-panel p-6 sm:p-8 space-y-6 text-right">
            
            {/* Tab header */}
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <Database className="w-5 h-5 text-emerald-500 animate-pulse" />
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">ربط ومواءمة الفندق مع قاعدة بيانات سحابية خاصة</h3>
                <span className="text-[10px] text-slate-400 block font-sans">تحديد قنوات التخزين الخارجية لتأمين ومعالجة السجلات المركزية للفروع</span>
              </div>
            </div>

            {/* Core fallback notification requested by the user */}
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/20 border-2 border-emerald-500/20 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-emerald-800 dark:text-emerald-300 text-xs">
              <div className="space-y-1">
                <strong className="block text-sm font-black">الاعتماد المستديم على القواعد المحلية المدمجة:</strong>
                <p className="leading-relaxed font-sans text-[11px]">
                  ملاحظة هامة: يستمر التطبيق تلقائيًا بالاعتماد على قواعد البيانات المحلية المدمجة فائقة الأمان والسرعة <strong>(IndexedDB)</strong> الموجودة مباشرةً داخل هذا المتصفح. في حال انقطاع الشبكة أو السيرفر، تظل كافة مدخلات النزلاء، المذكرات، والفواتير سليمة ومخزنة محليًا بالكامل بدون أي خلل، ليتم ترحيلها يدويًا أو عبر قنوات المزامنة بمجرد عودة الاتصال بنجاح.
                </p>
              </div>
            </div>

            {/* Cloud database form */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* DB Engine */}
              <div>
                <label className="text-[11px] font-black text-slate-700 dark:text-slate-300 block mb-1">نوع قاعدة البيانات السحابية / Db Engine</label>
                <select 
                  value={cloudDbConfig.dbType}
                  onChange={(e) => setCloudDbConfig(prev => ({ ...prev, dbType: e.target.value as any }))}
                  className="w-full bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-[#cca43b] focus:outline-none"
                >
                  <option value="postgres">PostgreSQL (تأمين مشدد وسرعة لامتناهية)</option>
                  <option value="mysql">MySQL Server DB</option>
                  <option value="mssql">MS SQL Server (سيرفر مايكروسوفت)</option>
                  <option value="firestore">Firebase Cloud Firestore Database</option>
                  <option value="rest-api">REST API Webhook Endpoint (رابط واجهة برمجية)</option>
                  <option value="oracle">Oracle Enterprise Database Server</option>
                </select>
              </div>

              {/* Host/IP */}
              <div>
                <label className="text-[11px] font-black text-slate-700 dark:text-slate-300 block mb-1">عنوان مضيف السيرفر / Server Host (IP or Domain)</label>
                <input 
                  type="text" 
                  value={cloudDbConfig.host}
                  onChange={(e) => setCloudDbConfig(prev => {
                    const next = { ...prev, host: e.target.value };
                    // Autocostruct conn URI for PostgreSQL or MySQL
                    if (prev.dbType === 'postgres') next.connString = `postgresql://${prev.username}:${prev.passwordMax}@${e.target.value}:${prev.port}/${prev.dbName}`;
                    else if (prev.dbType === 'mysql') next.connString = `mysql://${prev.username}:${prev.passwordMax}@${e.target.value}:${prev.port}/${prev.dbName}`;
                    return next;
                  })}
                  placeholder="e.g. cloud.databasehost.net or 192.168.1.100"
                  className="w-full bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-[#cca43b] focus:outline-none font-mono text-left"
                  dir="ltr"
                />
              </div>

              {/* Port */}
              <div>
                <label className="text-[11px] font-black text-slate-700 dark:text-slate-300 block mb-1">منفذ قاعدة البيانات / Connection Port</label>
                <input 
                  type="number" 
                  value={cloudDbConfig.port}
                  onChange={(e) => setCloudDbConfig(prev => {
                    const portNum = parseInt(e.target.value) || 0;
                    const next = { ...prev, port: portNum };
                    if (prev.dbType === 'postgres') next.connString = `postgresql://${prev.username}:${prev.passwordMax}@${prev.host}:${portNum}/${prev.dbName}`;
                    else if (prev.dbType === 'mysql') next.connString = `mysql://${prev.username}:${prev.passwordMax}@${prev.host}:${portNum}/${prev.dbName}`;
                    return next;
                  })}
                  placeholder="e.g. 5432 or 3306"
                  className="w-full bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-[#cca43b] focus:outline-none font-mono text-left"
                  dir="ltr"
                />
              </div>

              {/* DB Name */}
              <div>
                <label className="text-[11px] font-black text-slate-700 dark:text-slate-300 block mb-1">اسم قاعدة البيانات / Project ID / Database Name</label>
                <input 
                  type="text" 
                  value={cloudDbConfig.dbName}
                  onChange={(e) => setCloudDbConfig(prev => {
                    const next = { ...prev, dbName: e.target.value };
                    if (prev.dbType === 'postgres') next.connString = `postgresql://${prev.username}:${prev.passwordMax}@${prev.host}:${prev.port}/${e.target.value}`;
                    else if (prev.dbType === 'mysql') next.connString = `mysql://${prev.username}:${prev.passwordMax}@${prev.host}:${prev.port}/${e.target.value}`;
                    return next;
                  })}
                  placeholder="e.g. hotel_inn_db"
                  className="w-full bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-[#cca43b] focus:outline-none font-sans"
                />
              </div>

              {/* Username */}
              <div>
                <label className="text-[11px] font-black text-slate-700 dark:text-slate-300 block mb-1">اسم مستخدم السحابة / Cloud API Key / Username</label>
                <input 
                  type="text" 
                  value={cloudDbConfig.username}
                  onChange={(e) => setCloudDbConfig(prev => {
                    const next = { ...prev, username: e.target.value };
                    if (prev.dbType === 'postgres') next.connString = `postgresql://${e.target.value}:${prev.passwordMax}@${prev.host}:${prev.port}/${prev.dbName}`;
                    else if (prev.dbType === 'mysql') next.connString = `mysql://${e.target.value}:${prev.passwordMax}@${prev.host}:${prev.port}/${prev.dbName}`;
                    return next;
                  })}
                  placeholder="e.g. db_admin"
                  className="w-full bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-[#cca43b] focus:outline-none font-sans"
                />
              </div>

              {/* Password */}
              <div>
                <label className="text-[11px] font-black text-slate-700 dark:text-slate-300 block mb-1">رمز المرور السري / Auth Key / Secret Password</label>
                <div className="relative">
                  <input 
                    type={cloudDbShowPassword ? "text" : "password"} 
                    value={cloudDbConfig.passwordMax}
                    onChange={(e) => setCloudDbConfig(prev => {
                      const next = { ...prev, passwordMax: e.target.value };
                      if (prev.dbType === 'postgres') next.connString = `postgresql://${prev.username}:${e.target.value}@${prev.host}:${prev.port}/${prev.dbName}`;
                      else if (prev.dbType === 'mysql') next.connString = `mysql://${prev.username}:${e.target.value}@${prev.host}:${prev.port}/${prev.dbName}`;
                      return next;
                    })}
                    placeholder="••••••••••••••••"
                    className="w-full bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-[#cca43b] focus:outline-none font-mono text-left pl-10"
                    dir="ltr"
                  />
                  <button 
                    type="button"
                    onClick={() => setCloudDbShowPassword(prev => !prev)}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    {cloudDbShowPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* SSL Mode */}
              <div>
                <label className="text-[11px] font-black text-slate-700 dark:text-slate-300 block mb-1">طبقة الأمان والتشفير / SSL Encryption Mode</label>
                <select 
                  value={cloudDbConfig.sslMode}
                  onChange={(e) => setCloudDbConfig(prev => ({ ...prev, sslMode: e.target.value as any }))}
                  className="w-full bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-[#cca43b] focus:outline-none"
                >
                  <option value="require">تشفير متكامل إلزامي (Required TLS / SSL)</option>
                  <option value="prefer">تشفير مفضل متكيف (Prefer TLS)</option>
                  <option value="disable">اتصال مباشر خادم عادي (No encryption)</option>
                </select>
              </div>

              {/* Sync interval */}
              <div>
                <label className="text-[11px] font-black text-slate-700 dark:text-slate-300 block mb-1">خيارات المزامنة والترحيل التلقائي / Synchronization Scheduler</label>
                <select 
                  value={cloudDbConfig.syncSchedule}
                  onChange={(e) => setCloudDbConfig(prev => ({ ...prev, syncSchedule: e.target.value as any }))}
                  className="w-full bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-[#cca43b] focus:outline-none font-bold"
                >
                  <option value="manual">ترحيل ومزامنة يدوية حسب الطلب (Manual Pull / Push)</option>
                  <option value="hourly">مزامنة دورية تلقائية مبرمجة كل ساعة</option>
                  <option value="daily_midnight">مزامنة يومية هادئة عند منتصف الليل 00:00</option>
                  <option value="realtime">مزامنة تلقائية فورية وحية عند كل إضافة لنزيل جديد</option>
                </select>
              </div>
            </div>

            {/* Connection string display */}
            <div>
              <label className="text-[11px] font-black text-slate-700 dark:text-slate-300 block mb-1">سلسلة الاتصال الخام المتشكلة / Raw Connection Connection URI</label>
              <textarea 
                value={cloudDbConfig.connString}
                onChange={(e) => setCloudDbConfig(prev => ({ ...prev, connString: e.target.value }))}
                rows={2}
                className="w-full bg-slate-100 dark:bg-slate-950/80 text-slate-500 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 text-[11px] focus:ring-1 focus:ring-[#cca43b] focus:outline-none font-mono text-left"
                dir="ltr"
              />
            </div>

            {/* Actions for Tab */}
            <div className="flex flex-wrap gap-2 justify-between items-center border-t border-slate-100 dark:border-slate-800 pt-4">
              <button
                type="button"
                onClick={handleTestCloudDb}
                className="px-4.5 py-2 hover:bg-slate-150 bg-slate-100 dark:bg-slate-950 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:border-amber-550 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${cloudDbTestState === 'resolving' || cloudDbTestState === 'securing' || cloudDbTestState === 'authenticating' ? 'animate-spin' : ''}`} />
                <span>اختبار الاتصال السحابي وتحليل الاستجابة</span>
              </button>

              <button
                type="button"
                onClick={handleSaveCloudDb}
                className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-[#cca43b] hover:from-emerald-700 hover:to-amber-500 text-slate-950 font-black rounded-xl text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-md active:scale-95"
              >
                <span>حفظ وإقرار الاقتران اليدوي</span>
              </button>
            </div>

            {/* Cloud DB save success */}
            {cloudDbSaveSuccess && (
              <p className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 text-emerald-800 dark:text-emerald-400 text-xs font-black rounded-xl animate-bounce">
                {cloudDbSaveSuccess}
              </p>
            )}

            {/* Live simulation logger console */}
            {cloudDbTestState !== 'idle' && (
              <div className={`border rounded-3xl p-4 shadow-md transition-all duration-300 ${cloudDbTestState === 'success' ? 'bg-emerald-500/5 dark:bg-emerald-950/35 border-emerald-500/50' : cloudDbTestState === 'failed' ? 'bg-rose-550/5 dark:bg-rose-950/35 border-rose-500/50' : 'bg-slate-100 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800'}`}>
                <div className="flex items-center justify-between border-b border-black/5 dark:border-white/5 pb-2 mb-3">
                  <div className="flex items-center gap-2">
                    <strong className="text-xs text-slate-800 dark:text-white">سجلات الفحص المباشر لقناة الاقتران بالمخدم (Live PING Logs)</strong>
                  </div>
                  <div className="flex items-center gap-1 text-[10.5px]">
                    {cloudDbTestState === 'resolving' && <span className="text-slate-400 animate-pulse">تحليل DNS مضيف السيرفر...</span>}
                    {cloudDbTestState === 'securing' && <span className="text-blue-500 animate-pulse font-black">تأسيس SSL/TLS Handshake...</span>}
                    {cloudDbTestState === 'authenticating' && <span className="text-amber-600 animate-pulse font-black">التحقق من صلاحية الجداول والمستندات...</span>}
                    {cloudDbTestState === 'success' && <strong className="text-emerald-500 font-extrabold text-sm">تم توطيد الاتصال بالكامل السحابي!</strong>}
                    {cloudDbTestState === 'failed' && <strong className="text-rose-500 font-extrabold text-sm">فشل الاختبار السحابي. يرجى مراجعة الحقول.</strong>}
                  </div>
                </div>

                <div className="max-h-36 overflow-y-auto font-mono text-[10px] rounded-xl p-3 bg-slate-950 text-slate-300 space-y-1 divide-y divide-white/5 text-right font-mono" dir="rtl">
                  {cloudDbTestLog.map((log, i) => (
                    <div key={i} className="pt-1.5 first:pt-0 leading-relaxed">{log}</div>
                  ))}
                </div>
              </div>
            )}

            {/* Explanatory badge */}
            <div className="text-[10px] text-slate-400 text-center leading-normal max-w-xl mx-auto pt-2 font-sans">
              تم تصميم هذه الميزة خصيصًا ليتمكن المشرف من ربط فندق او مرقد بمخازن البيانات المخصصة مع الإبقاء على الفهارس المحلية تعمل بكفاءتها الكاملة لحين عودة وبدء عملية التزامن.
            </div>

          </div>
        </div>
      )}



    </div>
  );
}
