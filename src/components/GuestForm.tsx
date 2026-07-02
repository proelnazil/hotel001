import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { Guest, RoomStatusValue } from '../types';
import { generateId, calculateNights, formatDateDMY, loadHotelSettings } from '../utils';
import { CheckCircle2, UserPlus, Save, LayoutTemplate, Edit, AlertCircle, Info, Sparkles, HelpCircle, Bed, Users, ShieldAlert, BadgeInfo, CheckCircle, Printer, Calendar, ChevronLeft, ChevronRight, X, Shield } from 'lucide-react';

const getInitialRooms = () => {
  try {
    const parsed = loadHotelSettings();
    if (parsed) {
      if (parsed.customHotelRooms && parsed.customHotelRooms.length > 0) {
        const list = [...parsed.customHotelRooms];
        list.sort((a, b) => {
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
        return list;
      }
      if (parsed.floorConfigs && parsed.floorConfigs.length > 0) {
        const list: { id: string; floor: string; floorName: string; type: string }[] = [];
        parsed.floorConfigs.forEach((cfg: any) => {
          const start = Number(cfg.startRoomNumber) || (Number(cfg.floorId) * 100 + 1);
          const customNumbers = Array.isArray(cfg.customNumbers) ? cfg.customNumbers : [];
          let offset = 0;
          if (cfg.roomTypes && Array.isArray(cfg.roomTypes) && cfg.roomTypes.length > 0) {
            cfg.roomTypes.forEach((rt: any) => {
              const count = Number(rt.count) || 0;
              for (let i = 0; i < count; i++) {
                const rId = customNumbers[offset] !== undefined && String(customNumbers[offset]).trim() !== ''
                  ? String(customNumbers[offset]).trim()
                  : String(start + offset);
                list.push({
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
              list.push({
                id: rId,
                floor: String(cfg.floorId),
                floorName: cfg.floorName || `الطابق ${cfg.floorId}`,
                type: cfg.roomType || 'غرفة زوجية'
              });
            }
          }
        });
        if (list.length > 0) {
          list.sort((a, b) => {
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
          return list;
        }
      }
    }
  } catch (e) {
    console.error("Failed to load customHotelRooms from localStorage in GuestForm init", e);
  }
  return [
    ...Array.from({ length: 14 }, (_, i) => ({ id: String(i + 1), floor: '1', floorName: 'الطابق الأول والوحيد', type: 'غرفة زوجية' })),
    ...Array.from({ length: 6 }, (_, i) => ({ id: String(i + 15), floor: '1', floorName: 'الطابق الأول والوحيد', type: 'غرفة فردية' })),
    ...Array.from({ length: 2 }, (_, i) => ({ id: String(i + 21), floor: '1', floorName: 'الطابق الأول والوحيد', type: 'غرفة ممتازة' }))
  ];
};

export const HOTEL_ROOMS = getInitialRooms();

export function getHotelRooms(hotelSettings?: any) {
  if (hotelSettings && hotelSettings.customHotelRooms && hotelSettings.customHotelRooms.length > 0) {
    const list = [...hotelSettings.customHotelRooms];
    list.sort((a, b) => {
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
    return list;
  }
  if (hotelSettings && hotelSettings.floorConfigs && hotelSettings.floorConfigs.length > 0) {
    const list: { id: string; floor: string; floorName: string; type: string }[] = [];
    hotelSettings.floorConfigs.forEach((cfg: any) => {
      const start = Number(cfg.startRoomNumber) || (Number(cfg.floorId) * 100 + 1);
      const customNumbers = Array.isArray(cfg.customNumbers) ? cfg.customNumbers : [];
      let offset = 0;
      if (cfg.roomTypes && Array.isArray(cfg.roomTypes) && cfg.roomTypes.length > 0) {
        cfg.roomTypes.forEach((rt: any) => {
          const count = Number(rt.count) || 0;
          for (let i = 0; i < count; i++) {
            const rId = customNumbers[offset] !== undefined && String(customNumbers[offset]).trim() !== ''
              ? String(customNumbers[offset]).trim()
              : String(start + offset);
            list.push({
              id: rId,
              floor: String(cfg.floorId),
              floorName: cfg.floorName || `الطابق ${cfg.floorId}`,
              type: rt.type || 'غرفة زوجية'
            });
            offset++;
          }
        });
      } else {
        // Fallback for single roomType config
        const count = Number(cfg.roomsCount) || 0;
        for (let i = 0; i < count; i++) {
          const rId = customNumbers[i] !== undefined && String(customNumbers[i]).trim() !== ''
            ? String(customNumbers[i]).trim()
            : String(start + i);
          list.push({
            id: rId,
            floor: String(cfg.floorId),
            floorName: cfg.floorName || `الطابق ${cfg.floorId}`,
            type: cfg.roomType || 'غرفة زوجية'
          });
        }
      }
    });
    if (list.length > 0) {
      list.sort((a, b) => {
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
      return list;
    }
  }
  return getInitialRooms();
}

export const STATUS_CONFIGS: Record<RoomStatusValue, { label: string; icon: any; bg: string; text: string; border: string; cardColor: string; badgeStyle: string; indicatorColor: string }> = {
  available: {
    label: 'متاحة',
    icon: CheckCircle2,
    bg: 'bg-emerald-500/15 dark:bg-emerald-950/35',
    text: 'text-emerald-800 dark:text-emerald-300 font-extrabold',
    border: 'border-emerald-300 dark:border-emerald-500/40',
    cardColor: 'border-emerald-400 dark:border-emerald-500/50 bg-emerald-50/95 dark:bg-[#062016] hover:border-emerald-500 dark:hover:border-emerald-400 hover:bg-emerald-100/95 dark:hover:bg-[#093021] text-slate-950 dark:text-emerald-100 shadow-[0_4px_12px_rgba(16,185,129,0.08)] backdrop-blur-[12px]',
    badgeStyle: 'border border-emerald-450 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-500/50 font-black px-2 py-0.5 rounded-lg shadow-sm',
    indicatorColor: 'bg-emerald-500'
  },
  occupied: {
    label: 'مشغولة',
    icon: Bed,
    bg: 'bg-indigo-500/15 dark:bg-indigo-950/35',
    text: 'text-indigo-800 dark:text-indigo-305 font-extrabold',
    border: 'border-indigo-300 dark:border-indigo-500/40',
    cardColor: 'border-indigo-400 dark:border-indigo-500/50 bg-indigo-50/95 dark:bg-[#0f112e] hover:border-indigo-500 dark:hover:border-indigo-400 hover:bg-indigo-100/95 dark:hover:bg-[#151942] text-slate-950 dark:text-indigo-100 shadow-[0_4px_12px_rgba(99,102,241,0.08)] backdrop-blur-[12px]',
    badgeStyle: 'border border-indigo-450 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-305 dark:border-indigo-500/50 font-black px-2 py-0.5 rounded-lg shadow-sm',
    indicatorColor: 'bg-indigo-500'
  },
  reserved: {
    label: 'محجوزة',
    icon: Sparkles,
    bg: 'bg-amber-500/15 dark:bg-amber-950/35',
    text: 'text-amber-800 dark:text-amber-400 font-extrabold',
    border: 'border-amber-300 dark:border-amber-500/40',
    cardColor: 'border-amber-400 dark:border-[#cca43b]/60 bg-amber-50/95 dark:bg-[#2e2307] hover:border-[#cca43b] hover:bg-amber-100/95 dark:hover:bg-[#3f300a] text-slate-950 dark:text-amber-100 shadow-[0_4px_12px_rgba(204,164,59,0.08)] backdrop-blur-[12px]',
    badgeStyle: 'border border-amber-450 bg-amber-50 text-amber-800 dark:bg-[#cca43b]/30 dark:text-amber-300 dark:border-[#cca43b]/60 font-black px-2 py-0.5 rounded-lg shadow-sm',
    indicatorColor: 'bg-amber-500'
  },
  out_of_order: {
    label: 'معطلة',
    icon: ShieldAlert,
    bg: 'bg-rose-500/15 dark:bg-rose-950/35',
    text: 'text-rose-800 dark:text-rose-300 font-extrabold',
    border: 'border-rose-300 dark:border-rose-500/40',
    cardColor: 'border-rose-400 dark:border-rose-500/50 bg-rose-50/95 dark:bg-[#330c12] hover:border-rose-500 dark:hover:border-rose-400 hover:bg-rose-100/95 dark:hover:bg-[#4a121b] text-slate-950 dark:text-rose-100 shadow-[0_4px_12px_rgba(239,68,68,0.08)] backdrop-blur-[12px] opacity-95',
    badgeStyle: 'border border-rose-450 bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-500/50 font-black px-2 py-0.5 rounded-lg shadow-sm',
    indicatorColor: 'bg-rose-500'
  },
  dirty: {
    label: 'غير نظيفة',
    icon: BadgeInfo,
    bg: 'bg-orange-500/15 dark:bg-orange-950/35',
    text: 'text-orange-800 dark:text-orange-300 font-extrabold',
    border: 'border-orange-300 dark:border-orange-500/40',
    cardColor: 'border-orange-400 dark:border-orange-500/50 bg-orange-50/95 dark:bg-[#2e1707] hover:border-orange-500 dark:hover:border-orange-400 hover:bg-orange-100/95 dark:hover:bg-[#3f200a] text-slate-950 dark:text-orange-100 shadow-[0_4px_12px_rgba(249,115,22,0.08)] backdrop-blur-[12px]',
    badgeStyle: 'border border-orange-450 bg-orange-50 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-500/50 font-black px-2 py-0.5 rounded-lg shadow-sm',
    indicatorColor: 'bg-orange-500'
  }
};

export const getEffectiveRoomStatus = (roomId: string, occupiedCount: number, roomStatuses: Record<string, RoomStatusValue>): RoomStatusValue => {
  return roomStatuses[roomId] || (occupiedCount > 0 ? 'occupied' : 'available');
};

const getClassForCount = (count: number): string => {
  if (count === 1) return 'النزيل الثاني في الغرفة';
  if (count === 2) return 'النزيل الثالث في الغرفة';
  if (count === 3) return 'النزيل الرابع في الغرفة';
  if (count === 4) return 'النزيل الخامس في الغرفة';
  if (count === 5) return 'النزيل السادس في الغرفة';
  return 'النزيل الأول في الغرفة';
};

const ALGERIAN_MONTHS = [
  { value: '01', label: '01 - جانفي' },
  { value: '02', label: '02 - فيفري' },
  { value: '03', label: '03 - مارس' },
  { value: '04', label: '04 - أفريل' },
  { value: '05', label: '05 - ماي' },
  { value: '06', label: '06 - جوان' },
  { value: '07', label: '07 - جويلية' },
  { value: '08', label: '08 - أوت' },
  { value: '09', label: '09 - سبتمبر' },
  { value: '10', label: '10 - أكتوبر' },
  { value: '11', label: '11 - نوفمبر' },
  { value: '12', label: '12 - ديسمبر' }
];

const parseDateString = (dateStr: string) => {
  if (!dateStr) return { day: '', month: '', year: '', isYearOnly: false };
  if (dateStr.startsWith('../../')) {
    return {
      day: '',
      month: '',
      year: dateStr.replace('../../', ''),
      isYearOnly: true
    };
  }
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return {
      year: parts[0],
      month: parts[1],
      day: parts[2],
      isYearOnly: false
    };
  }
  return { day: '', month: '', year: '', isYearOnly: false };
};

const buildDateString = (day: string, month: string, year: string, isYearOnly?: boolean) => {
  if (isYearOnly) {
    return `../../${year}`;
  }
  if (!day || !month || !year) return '';
  const paddedDay = day.padStart(2, '0');
  const paddedMonth = month.padStart(2, '0');
  return `${year}-${paddedMonth}-${paddedDay}`;
};

interface SplitDateInputProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  required?: boolean;
  yearType: 'dob' | 'stay';
}

function SplitDateInput({ label, value, onChange, required = false, yearType }: SplitDateInputProps) {
  // Parsing date values robustly (handling both - and / separators, plus year-only formats)
  const parsed = useMemo(() => {
    if (!value) return { day: '', month: '', year: '', isYearOnly: false };
    const cleanValue = value.trim();

    // Check for year only format: ../../YYYY or similar
    if (cleanValue.startsWith('../../') || cleanValue.startsWith('..\\..\\')) {
      const yearPart = cleanValue.replace(/\.\.\\\.\.\\|\.\./g, '').replace(/[\/|\\]/g, '');
      return {
        day: '',
        month: '',
        year: yearPart,
        isYearOnly: true
      };
    }

    const separator = cleanValue.includes('/') ? '/' : '-';
    const parts = cleanValue.split(separator);
    
    if (parts.length === 3) {
      // If it starts with a 4-digit number, assume YYYY-MM-DD
      if (parts[0].length === 4) {
        return {
          year: parts[0],
          month: String(parseInt(parts[1])).padStart(2, '0'),
          day: String(parseInt(parts[2])).padStart(2, '0'),
          isYearOnly: false
        };
      }
      // Otherwise assume DD-MM-YYYY
      return {
        year: parts[2],
        month: String(parseInt(parts[1])).padStart(2, '0'),
        day: String(parseInt(parts[0])).padStart(2, '0'),
        isYearOnly: false
      };
    }
    return { day: '', month: '', year: '', isYearOnly: false };
  }, [value]);

  const [localDay, setLocalDay] = useState(parsed.day || '');
  const [localMonth, setLocalMonth] = useState(parsed.month || '');
  const [localYear, setLocalYear] = useState(parsed.year || '');
  const [isYearOnly, setIsYearOnly] = useState(parsed.isYearOnly || false);

  // Synchronize when parent value changes
  useEffect(() => {
    setLocalDay(parsed.day || '');
    setLocalMonth(parsed.month || '');
    setLocalYear(parsed.year || '');
    setIsYearOnly(parsed.isYearOnly || false);
  }, [parsed]);

  // States for the interactive calendar popup
  const [showCalendar, setShowCalendar] = useState(false);
  const [navMonth, setNavMonth] = useState<number>(() => {
    const m = parseInt(parsed.month);
    return isNaN(m) ? new Date().getMonth() + 1 : m;
  });
  const [navYear, setNavYear] = useState<number>(() => {
    const y = parseInt(parsed.year);
    return isNaN(y) ? new Date().getFullYear() : y;
  });

  // Track calendar navigation state updates
  useEffect(() => {
    const m = parseInt(parsed.month);
    const y = parseInt(parsed.year);
    if (!isNaN(m)) setNavMonth(m);
    if (!isNaN(y)) setNavYear(y);
  }, [parsed.month, parsed.year]);

  const days = useMemo(() => Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')), []);
  const months = useMemo(() => ALGERIAN_MONTHS, []);
  
  const years = useMemo(() => {
    const currentYear = new Date().getFullYear();
    if (yearType === 'dob') {
      return Array.from({ length: 110 }, (_, i) => String(currentYear - i));
    } else {
      return Array.from({ length: 15 }, (_, i) => String(currentYear - 3 + i));
    }
  }, [yearType]);

  const handlePartChange = (part: 'day' | 'month' | 'year', partVal: string) => {
    const newDay = part === 'day' ? partVal : localDay;
    const newMonth = part === 'month' ? partVal : localMonth;
    const newYear = part === 'year' ? partVal : localYear;

    if (part === 'day') setLocalDay(partVal);
    if (part === 'month') setLocalMonth(partVal);
    if (part === 'year') setLocalYear(partVal);

    if (isYearOnly) {
      if (newYear) {
        onChange(`../../${newYear}`);
      } else {
        onChange('');
      }
    } else {
      if (newDay && newMonth && newYear) {
        const paddedDay = newDay.padStart(2, '0');
        const paddedMonth = newMonth.padStart(2, '0');
        onChange(`${newYear}-${paddedMonth}-${paddedDay}`);
      } else {
        onChange('');
      }
    }
  };

  const handleToggleYearOnly = (checked: boolean) => {
    setIsYearOnly(checked);
    if (checked) {
      if (localYear) {
        onChange(`../../${localYear}`);
      } else {
        onChange('');
      }
    } else {
      if (localDay && localMonth && localYear) {
        onChange(`${localYear}-${localMonth.padStart(2, '0')}-${localDay.padStart(2, '0')}`);
      } else {
        onChange('');
      }
    }
  };

  // Helper calculation for interactive grid
  const daysInMonth = useMemo(() => {
    return new Date(navYear, navMonth, 0).getDate();
  }, [navYear, navMonth]);

  // Sunday = 0, Monday = 1... Saturday = 6
  const firstDayOfWeek = useMemo(() => {
    return new Date(navYear, navMonth - 1, 1).getDay();
  }, [navYear, navMonth]);

  const weekDays = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

  const handlePrevMonth = () => {
    if (navMonth === 1) {
      setNavMonth(12);
      setNavYear(prev => prev - 1);
    } else {
      setNavMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (navMonth === 12) {
      setNavMonth(1);
      setNavYear(prev => prev + 1);
    } else {
      setNavMonth(prev => prev + 1);
    }
  };

  const selectDateFromGrid = (day: number) => {
    const paddedDay = String(day).padStart(2, '0');
    const paddedMonth = String(navMonth).padStart(2, '0');
    setLocalDay(paddedDay);
    setLocalMonth(paddedMonth);
    setLocalYear(String(navYear));
    setIsYearOnly(false);
    onChange(`${navYear}-${paddedMonth}-${paddedDay}`);
    setShowCalendar(false);
  };

  const selectYearOnlyFromModal = (year: string) => {
    setLocalYear(year);
    onChange(`../../${year}`);
    setIsYearOnly(true);
    setShowCalendar(false);
  };

  return (
    <div className={`space-y-1 font-sans relative ${showCalendar ? 'z-[160]' : 'z-10'}`}>
      <div className="flex justify-between items-center gap-1">
        <label className="block text-slate-800 dark:text-slate-200 font-extrabold text-[10px]">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowCalendar(true)}
            className="flex items-center gap-1 px-1 py-0.5 text-[8px] font-black rounded bg-amber-500/10 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 hover:bg-amber-500/25 transition-all border border-amber-500/30 cursor-pointer shadow-sm"
            title="فتح الرزنامة التفاعلية"
          >
            <Calendar className="w-2.5 h-2.5" />
            <span>الرزنامة</span>
          </button>
          {yearType === 'dob' && (
            <label className="flex items-center gap-0.5 cursor-pointer text-[8px] text-amber-700 dark:text-amber-400 font-extrabold select-none">
              <input
                type="checkbox"
                checked={isYearOnly}
                onChange={(e) => handleToggleYearOnly(e.target.checked)}
                className="w-3 h-3 accent-[#cca43b] rounded cursor-pointer"
              />
              <span>سنة فقط</span>
            </label>
          )}
        </div>
      </div>

      {isYearOnly ? (
        <div className="relative">
          <select
            required={required}
            value={localYear}
            onChange={(e) => handlePartChange('year', e.target.value)}
            className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-1 focus:ring-amber-500/10 focus:border-[#cca43b] outline-none transition-all bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-[11px] font-bold appearance-none cursor-pointer"
          >
            <option value="">اختر سنة الميلاد فقط</option>
            {years.map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <div className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 text-[8px]">▼</div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1" dir="rtl">
          {/* اليوم */}
          <div className="relative">
            <select
              required={required}
              value={localDay}
              onChange={(e) => handlePartChange('day', e.target.value)}
              className="w-full px-1.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-1 focus:ring-amber-500/10 focus:border-[#cca43b] outline-none transition-all bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-[11px] font-bold appearance-none cursor-pointer text-center"
            >
              <option value="">اليوم</option>
              {days.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <div className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 text-slate-500 text-[8px]">▼</div>
          </div>

          {/* الشهر */}
          <div className="relative">
            <select
              required={required}
              value={localMonth}
              onChange={(e) => handlePartChange('month', e.target.value)}
              className="w-full px-1.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-1 focus:ring-amber-500/10 focus:border-[#cca43b] outline-none transition-all bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-[11px] font-bold appearance-none cursor-pointer text-center"
            >
              <option value="">الشهر</option>
              {months.map(m => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
            <div className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 text-slate-500 text-[8px]">▼</div>
          </div>

          {/* السنة */}
          <div className="relative">
            <select
              required={required}
              value={localYear}
              onChange={(e) => handlePartChange('year', e.target.value)}
              className="w-full px-1.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-1 focus:ring-amber-500/10 focus:border-[#cca43b] outline-none transition-all bg-[#ffffff] dark:bg-slate-950 text-slate-900 dark:text-white text-[11px] font-bold appearance-none cursor-pointer text-center"
            >
              <option value="">السنة</option>
              {years.map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <div className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 text-slate-500 text-[8px]">▼</div>
          </div>
        </div>
      )}

      {/* Interactive Month/Year Calendar Picker Contextual Popover (Non-blocking & Compact) */}
      {showCalendar && (
        <>
          {/* Transparent full-screen overlay to catch clicks outside of the calendar popover */}
          <div 
            className="fixed inset-0 z-[140] bg-transparent cursor-default" 
            onClick={() => setShowCalendar(false)} 
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 5 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute right-0 top-full mt-1 z-[150] w-56 sm:w-60 bg-white dark:bg-slate-950 border border-[#cca43b] shadow-2xl rounded-xl text-right cursor-default select-none animate-in fade-in duration-100"
            dir="rtl"
          >
            {/* Popover Header - Ultra Compact */}
            <div className="bg-[#0b3c5d] dark:bg-[#1a1200] p-1.5 text-white border-b border-[#cca43b]/40 flex justify-between items-center select-none">
              <div className="flex items-center gap-1">
                <span className="w-1 h-1 rounded-full bg-amber-400 animate-pulse"></span>
                <span className="text-[8.5px] font-black text-amber-400">الرزنامة الذكية</span>
              </div>
              <button
                type="button"
                onClick={() => setShowCalendar(false)}
                className="p-0.5 px-1 rounded bg-white/10 hover:bg-rose-600/25 hover:text-rose-400 transition-all text-white text-[8px] font-bold cursor-pointer"
                title="إغلاق"
              >
                ✕ اغلاق
              </button>
            </div>

            <div className="p-1.5 space-y-1.5">
              <div className="grid grid-cols-2 gap-1 text-right">
                {/* Month Dropdown */}
                <div className="col-span-1 space-y-0.5 text-right">
                  <span className="text-[8px] text-slate-400 font-extrabold block">الشهر:</span>
                  <div className="relative">
                    <select
                      value={String(navMonth).padStart(2, '0')}
                      onChange={(e) => setNavMonth(parseInt(e.target.value))}
                      className="w-full px-1 py-0.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 rounded font-bold text-[9px] outline-none text-slate-900 dark:text-white appearance-none cursor-pointer"
                    >
                      {months.map(m => (
                        <option key={m.value} value={m.value}>{m.label}</option>
                      ))}
                    </select>
                    <div className="pointer-events-none absolute left-1 top-1/2 -translate-y-1/2 text-slate-400 text-[8px]">▼</div>
                  </div>
                </div>

                {/* Year Dropdown */}
                <div className="col-span-1 space-y-0.5 text-right">
                  <span className="text-[8px] text-slate-400 font-extrabold block">السنة:</span>
                  <div className="relative">
                    <select
                      value={String(navYear)}
                      onChange={(e) => setNavYear(parseInt(e.target.value))}
                      className="w-full px-1 py-0.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 rounded font-bold text-[9px] outline-none text-slate-900 dark:text-white appearance-none cursor-pointer"
                    >
                      {years.map(y => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                    <div className="pointer-events-none absolute left-1 top-1/2 -translate-y-1/2 text-slate-400 text-[8px]">▼</div>
                  </div>
                </div>
              </div>

              {/* Month navigation header */}
              <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-900/40 p-1 rounded border border-[#cca43b]/10">
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-0.5 px-1 text-[8px] font-black rounded bg-white dark:bg-slate-950 border border-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all font-sans flex items-center gap-0.5 cursor-pointer text-slate-700 dark:text-slate-200"
                >
                  <ChevronRight className="w-2.5 h-2.5" />
                  <span>التالي</span>
                </button>
                
                <span className="text-[8.5px] font-black text-slate-800 dark:text-slate-200 font-sans">
                  {months.find(m => parseInt(m.value) === navMonth)?.label || navMonth} - {navYear}
                </span>

                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="p-0.5 px-1 text-[8px] font-black rounded bg-white dark:bg-slate-950 border border-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all font-sans flex items-center gap-0.5 cursor-pointer text-slate-700 dark:text-slate-200"
                >
                  <span>السابق</span>
                  <ChevronLeft className="w-2.5 h-2.5 text-slate-700" />
                </button>
              </div>

              {/* Grid or confirm */}
              {isYearOnly ? (
                <div className="p-1 text-center space-y-1">
                  <p className="text-[8px] font-bold text-amber-700 dark:text-amber-400">
                    * مفعل: سنة الميلاد فقط
                  </p>
                  <button
                    type="button"
                    onClick={() => selectYearOnlyFromModal(String(navYear))}
                    className="py-1 px-3 bg-[#cca43b] hover:bg-[#b08b30] text-slate-950 font-black rounded text-[9px] transition-transform cursor-pointer"
                  >
                    تأكيد سنة {navYear} فقط
                  </button>
                </div>
              ) : (
                <div className="space-y-1 text-right">
                  <div className="grid grid-cols-7 gap-0.5 text-center">
                    {weekDays.map(wd => (
                      <span key={wd} className="text-[7.5px] font-extrabold text-slate-400 py-0.5 bg-slate-50 dark:bg-slate-900/30 rounded">
                        {wd}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-0.5 text-center font-sans">
                    {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                      <div key={`empty-${i}`} className="p-0.5" />
                    ))}

                    {Array.from({ length: daysInMonth }).map((_, i) => {
                      const dayNum = i + 1;
                      const isCurrentSelection = 
                        localDay && 
                        parseInt(localDay) === dayNum && 
                        localMonth && 
                        parseInt(localMonth) === navMonth && 
                        localYear && 
                        parseInt(localYear) === navYear;

                      return (
                        <button
                          key={`day-${dayNum}`}
                          type="button"
                          onClick={() => selectDateFromGrid(dayNum)}
                          className={`w-6 h-6 flex items-center justify-center text-[8.5px] font-extrabold rounded transition-all duration-150 cursor-pointer mx-auto ${
                            isCurrentSelection 
                              ? 'bg-[#cca43b] text-slate-950 font-black shadow-md scale-105'
                              : 'hover:bg-amber-500/20 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {dayNum}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </div>
  );
}

interface GuestFormProps {
  initialData: Guest | null;
  guests: Guest[];
  roomStatuses: Record<string, RoomStatusValue>;
  onUpdateRoomStatus: (roomId: string, status: RoomStatusValue) => void;
  onAddGuest: (guest: Guest) => void;
  onUpdateGuest: (guest: Guest) => void;
  onNavigateToRegistry: () => void;
  onNavigateToRooms?: () => void;
  onFormActiveStateChange?: (active: boolean) => void;
  isRoomPanelOpen?: boolean;
  setIsRoomPanelOpen?: (open: boolean) => void;
  selectedRoomGlobal?: string | null;
  setSelectedRoomGlobal?: (roomId: string | null) => void;
  onPrintGuest?: (guest: Guest) => void;
  pageConfigs?: any;
  hotelSettings?: any;
}

const COMMON_ALGERIAN_NAMES: Record<string, string> = {
  'محمد': 'MOHAMED',
  'أحمد': 'AHMED',
  'احمد': 'AHMED',
  'علي': 'ALI',
  'مصطفى': 'MUSTAPHA',
  'مصطفي': 'MUSTAPHA',
  'عمر': 'OMAR',
  'سعيد': 'SAID',
  'رشيد': 'RACHID',
  'بن': 'BEN',
  'بلقاسم': 'BELKACEM',
  'عبد': 'ABD',
  'يوسف': 'YOUCEF',
  'إبراهيم': 'IBRAHIM',
  'ابراهيم': 'IBRAHIM',
  'سليمان': 'SLIMANE',
  'بلال': 'BILAL',
  'حمزة': 'HAMZA',
  'خالد': 'KHALED',
  'عبد القادر': 'ABDELKADER',
  'عبدالقادر': 'ABDELKADER',
  'الطيب': 'TAYEB',
  'صلاح': 'SALAH',
  'نور الدين': 'NOUREDINE',
  'نورالدين': 'NOUREDINE',
  'جمال': 'DJAMEL',
  'بشير': 'BACHIR',
  'أمين': 'AMINE',
  'امين': 'AMINE',
  'ياسين': 'YASSINE',
  'سفيان': 'SOFIANE',
  'عبد الله': 'ABDELLAH',
  'عبدالله': 'ABDELLAH',
  'فاروق': 'FAROUK',
  'رياض': 'RIAD',
  'رضوان': 'REDOUANE',
  'طارق': 'TAREK',
  'كريم': 'KARIM',
  'مراد': 'MOURAD',
  'حكيم': 'HAKIM',
  'سامي': 'SAMI',
  'سليم': 'SELIM',
  'عبد الرحمن': 'ABDERRAHMANE',
  'عبدالرحمن': 'ABDERRAHMANE',
  'فارس': 'FARES',
  'منير': 'MOUNIR',
  'عبد الحميد': 'ABDELHAMID',
  'عبدالحميد': 'ABDELHAMID',
  'كمال': 'KAMEL',
  'عادل': 'ADEL',
  'عيسى': 'ISSA',
  'موسى': 'MOUSSA',
  'زينب': 'ZEYNEB',
  'فاطمة': 'FATIMA',
  'عائشة': 'AISHA',
  'مريم': 'MERIEM',
  'خديجة': 'KHADIDJA',
  'سارة': 'SARA',
  'ياسمين': 'YASMINE',
  'ليلى': 'LEYLA',
  'امينة': 'AMINA',
  'أمينة': 'AMINA',
  'أسماء': 'ASMA',
  'اسماء': 'ASMA',
  'إيمان': 'IMENE',
  'ايمان': 'IMENE',
};

const ARABIC_CHAR_MAP: Record<string, string> = {
  'ا': 'A', 'أ': 'A', 'إ': 'I', 'آ': 'A', 'ب': 'B', 'ت': 'T', 'ث': 'TH', 'ج': 'DJ', 'ح': 'H', 'خ': 'KH',
  'د': 'D', 'ذ': 'DH', 'ر': 'R', 'ز': 'Z', 'س': 'S', 'ش': 'CH', 'ص': 'S', 'ض': 'D', 'ط': 'T', 'ظ': 'Z',
  'ع': 'A', 'غ': 'GH', 'ف': 'F', 'ق': 'K', 'ك': 'K', 'ل': 'L', 'م': 'M', 'ن': 'N', 'ه': 'H', 'و': 'OU',
  'ي': 'Y', 'ى': 'A', 'ء': 'A', 'ئ': 'Y', 'ؤ': 'OU', 'ة': 'A', ' ': ' '
};

function transliterateArabicToEnglish(arabicText: string): string {
  if (!arabicText) return '';
  const trimmed = arabicText.trim();
  const words = trimmed.split(/\s+/);
  const resultWords = words.map(word => {
    if (COMMON_ALGERIAN_NAMES[word]) {
      return COMMON_ALGERIAN_NAMES[word];
    }
    let transliteratedWord = '';
    for (let i = 0; i < word.length; i++) {
      const char = word[i];
      const mapped = ARABIC_CHAR_MAP[char];
      if (mapped !== undefined) {
        transliteratedWord += mapped;
      }
    }
    return transliteratedWord || word;
  });
  return resultWords.join(' ').toUpperCase();
}

export default function GuestForm({ 
  initialData, 
  guests, 
  roomStatuses, 
  onUpdateRoomStatus, 
  onAddGuest, 
  onUpdateGuest, 
  onNavigateToRegistry, 
  onNavigateToRooms,
  onFormActiveStateChange,
  isRoomPanelOpen: isRoomPanelOpenProp,
  setIsRoomPanelOpen: setIsRoomPanelOpenProp,
  selectedRoomGlobal,
  setSelectedRoomGlobal,
  onPrintGuest,
  pageConfigs,
  hotelSettings: hotelSettingsProp
}: GuestFormProps) {
  const hotelSettings = hotelSettingsProp || loadHotelSettings();
  
  const isPageEnabled = (pageId: string): boolean => {
    const enabled = hotelSettings?.enabledPages || ['rooms', 'registry', 'form', 'notes', 'accounting', 'profiles', 'settings'];
    return enabled.includes(pageId);
  };
  
  const configNationality = pageConfigs?.form?.defaultNationality || 'جزائرية';
  const configIdType = pageConfigs?.form?.defaultIdType || 'بطاقة تعريف وطنية';
  const configClassification = pageConfigs?.form?.defaultClassification || 'النزيل الأول في الغرفة';

  const [formData, setFormData] = useState<Omit<Guest, 'id' | 'timestamp'>>({
    roomNumber: selectedRoomGlobal || '1',
    idType: configIdType,
    idNumber: '',
    firstNameAr: '',
    lastNameAr: '',
    firstNameEn: '',
    lastNameEn: '',
    dob: '',
    pob: '',
    fatherName: '',
    motherFullName: '',
    checkInDate: new Date().toISOString().split('T')[0],
    checkOutDate: '',
    notes: hotelSettings?.defaultPoliceNotesAr || '',
    nationality: configNationality,
    roomClassification: configClassification,
    checkoutConfirmed: false,
    phoneNumber: ''
  });

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [shouldPrintOnSubmit, setShouldPrintOnSubmit] = useState(false);
  const [autofilledAlert, setAutofilledAlert] = useState(false);
  const [capacityFilter, setCapacityFilter] = useState<'all' | 'vacant' | 'occupied' | 'full'>('all');
  
  // Stay Cost Calculator States
  const [ratePerNight, setRatePerNight] = useState<number>(() => {
    return pageConfigs?.accounting?.defaultNightlyRate || 7000;
  });
  const [extraBreakfast, setExtraBreakfast] = useState<boolean>(false);
  const [extraParking, setExtraParking] = useState<boolean>(false);
  const [extraDinner, setExtraDinner] = useState<boolean>(false);
  const [extraLaundry, setExtraLaundry] = useState<boolean>(false);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  
  const addNightsToStay = (nightsCount: number) => {
    try {
      const baseDateStr = formData.checkInDate || new Date().toISOString().split('T')[0];
      const baseDate = new Date(baseDateStr);
      if (isNaN(baseDate.getTime())) return;
      baseDate.setDate(baseDate.getDate() + nightsCount);
      const year = baseDate.getFullYear();
      const month = String(baseDate.getMonth() + 1).padStart(2, '0');
      const day = String(baseDate.getDate()).padStart(2, '0');
      setFormData(prev => ({
        ...prev,
        checkOutDate: `${year}-${month}-${day}`
      }));
    } catch (e) {
      console.error(e);
    }
  };

  const handleAutoTransliterate = () => {
    if (!formData.firstNameAr && !formData.lastNameAr) {
      alert("الرجاء إدخال الاسم أو اللقب بالعربية أولاً لتتم ترجمته.");
      return;
    }
    const transliteratedFirst = transliterateArabicToEnglish(formData.firstNameAr);
    const transliteratedLast = transliterateArabicToEnglish(formData.lastNameAr);
    setFormData(prev => ({
      ...prev,
      firstNameEn: transliteratedFirst,
      lastNameEn: transliteratedLast
    }));
    // Clear any previous validation errors on English names
    setValidationErrors(prev => ({
      ...prev,
      firstNameEn: '',
      lastNameEn: ''
    }));
  };

  // Auto-detect late checkout when checkout date changes
  useEffect(() => {
    if (formData.checkOutDate) {
      try {
        const today = new Date();
        const checkOut = new Date(formData.checkOutDate);
        if (!isNaN(checkOut.getTime())) {
          const isToday = today.getFullYear() === checkOut.getFullYear() &&
                          today.getMonth() === checkOut.getMonth() &&
                          today.getDate() === checkOut.getDate();
          if (isToday) {
            const currentHour = today.getHours();
            const currentMin = today.getMinutes();
            if (currentHour > 12 || (currentHour === 12 && currentMin >= 30)) {
              setFormData(prev => ({ ...prev, isLateCheckout: true }));
              return;
            }
          }
        }
      } catch (e) {
        console.error('Error auto-detecting late checkout in guest form:', e);
      }
    }
    setFormData(prev => ({ ...prev, isLateCheckout: false }));
  }, [formData.checkOutDate]);

  const calculatedNights = useMemo(() => {
    if (!formData.checkInDate || !formData.checkOutDate) return 0;
    return calculateNights(formData.checkInDate, formData.checkOutDate, formData.isLateCheckout);
  }, [formData.checkInDate, formData.checkOutDate, formData.isLateCheckout]);

  const stayPricingBreakdown = useMemo(() => {
    const nights = calculatedNights;
    const baseStayCost = nights * ratePerNight;
    
    // extra rates
    let extrasCost = 0;
    if (extraBreakfast) extrasCost += (nights || 1) * 500;
    if (extraDinner) extrasCost += (nights || 1) * 1200;
    if (extraParking) extrasCost += (nights || 1) * 400;
    if (extraLaundry) extrasCost += 600; // flat rate
    
    const grossTotal = baseStayCost + extrasCost;
    const netTotal = Math.max(0, grossTotal - discountAmount);
    
    return {
      nights,
      baseStayCost,
      extrasCost,
      grossTotal,
      netTotal
    };
  }, [calculatedNights, ratePerNight, extraBreakfast, extraParking, extraDinner, extraLaundry, discountAmount]);
  
  const [isRoomPanelOpenLocal, setIsRoomPanelOpenLocal] = useState(false);
  const isRoomPanelOpen = isRoomPanelOpenProp !== undefined ? isRoomPanelOpenProp : isRoomPanelOpenLocal;
  const setIsRoomPanelOpen = setIsRoomPanelOpenProp !== undefined ? setIsRoomPanelOpenProp : setIsRoomPanelOpenLocal;

  // Sync selectedRoomGlobal into local form data
  useEffect(() => {
    if (selectedRoomGlobal) {
      setFormData(prev => {
        if (prev.roomNumber === selectedRoomGlobal) return prev;
        return { ...prev, roomNumber: selectedRoomGlobal };
      });
    }
  }, [selectedRoomGlobal]);

  // Sync state back to parent when form room selection changes
  useEffect(() => {
    if (formData.roomNumber && setSelectedRoomGlobal) {
      if (selectedRoomGlobal !== formData.roomNumber) {
        setSelectedRoomGlobal(formData.roomNumber);
      }
    }
  }, [formData.roomNumber, selectedRoomGlobal, setSelectedRoomGlobal]);
  const [statusEditingRoomId, setStatusEditingRoomId] = useState<string | null>(null);

  // Live validation states
  const [validationErrors, setValidationErrors] = useState({
    firstNameAr: '',
    lastNameAr: '',
    firstNameEn: '',
    lastNameEn: ''
  });

  // Arabic regex verification helper (checks if contains non-Arabic characters)
  const isInvalidArabic = (str: string) => {
    if (!str) return false;
    // Allow spaces but check if it has latin letters
    return /[a-zA-Z]/.test(str);
  };

  // English regex verification helper (checks if contains Arabic/other non-english letters)
  const isInvalidEnglish = (str: string) => {
    if (!str) return false;
    // Check if contains Arabic characters
    return /[\u0600-\u06FF]/.test(str);
  };

  useEffect(() => {
    if (initialData) {
      setFormData({
        ...initialData,
        nationality: initialData.nationality || configNationality,
        roomClassification: initialData.roomClassification || 'النزيل الأول في الغرفة',
        checkoutConfirmed: initialData.checkoutConfirmed || false,
        isLateCheckout: initialData.isLateCheckout || false,
        phoneNumber: initialData.phoneNumber || ''
      });
    } else {
      setFormData(prev => ({
        ...prev,
        roomNumber: prev.roomNumber || '1',
        idType: configIdType,
        idNumber: '',
        firstNameAr: '',
        lastNameAr: '',
        firstNameEn: '',
        lastNameEn: '',
        dob: '',
        pob: '',
        fatherName: '',
        motherFullName: '',
        checkInDate: new Date().toISOString().split('T')[0],
        checkOutDate: '',
        notes: hotelSettings?.defaultPoliceNotesAr || '',
        nationality: configNationality,
        roomClassification: 'النزيل الأول في الغرفة',
        checkoutConfirmed: false,
        isLateCheckout: false,
        phoneNumber: ''
      }));
    }
  }, [initialData, configNationality, configIdType, hotelSettings?.defaultPoliceNotesAr]);

  // Automatically choose default classification based on active occupant count
  useEffect(() => {
    if (initialData) return;
    const activeOccupants = guests.filter(g => g.roomNumber === formData.roomNumber && !(g.checkOutDate && g.checkoutConfirmed));
    setFormData(prev => ({
      ...prev,
      roomClassification: getClassForCount(activeOccupants.length)
    }));
  }, [formData.roomNumber, guests, initialData]);

  // Check if the user has inputted any significant details
  const hasData = useMemo(() => {
    return !!(
      formData.idNumber.trim() ||
      formData.firstNameAr.trim() ||
      formData.lastNameAr.trim() ||
      formData.firstNameEn.trim() ||
      formData.lastNameEn.trim() ||
      formData.dob.trim() ||
      formData.pob.trim() ||
      formData.fatherName.trim() ||
      formData.motherFullName.trim() ||
      formData.notes.trim()
    );
  }, [
    formData.idNumber,
    formData.firstNameAr,
    formData.lastNameAr,
    formData.firstNameEn,
    formData.lastNameEn,
    formData.dob,
    formData.pob,
    formData.fatherName,
    formData.motherFullName,
    formData.notes
  ]);

  // Track if any field is actively dirty or filled
  useEffect(() => {
    if (onFormActiveStateChange) {
      onFormActiveStateChange(hasData);
    }
  }, [hasData, onFormActiveStateChange]);

  // Scan for automatic matching guest when idType or idNumber changes (autofill feature)
  useEffect(() => {
    if (initialData) return;
    if (pageConfigs?.form?.autoFillLastNames === false) return;
    const num = formData.idNumber.trim();
    const type = formData.idType;
    if (num && type && guests && guests.length > 0) {
      // Find latest registered matching guest
      const match = [...guests]
        .sort((a, b) => b.timestamp - a.timestamp)
        .find(g => g.idType === type && g.idNumber.trim() === num);
        
      if (match) {
        setFormData(prev => ({
          ...prev,
          firstNameAr: match.firstNameAr || '',
          lastNameAr: match.lastNameAr || '',
          firstNameEn: match.firstNameEn || '',
          lastNameEn: match.lastNameEn || '',
          dob: match.dob || '',
          pob: match.pob || '',
          fatherName: match.fatherName || '',
          motherFullName: match.motherFullName || '',
          nationality: match.nationality || 'جزائرية'
        }));
        setAutofilledAlert(true);
        setTimeout(() => setAutofilledAlert(false), 5000);
      }
    }
  }, [formData.idType, formData.idNumber, guests, initialData]);

  // Handle inputs and validate on-the-fly
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));

    // Real-time error state update
    if (name === 'firstNameAr') {
      setValidationErrors(prev => ({
        ...prev,
        firstNameAr: isInvalidArabic(value) ? 'تنبيه: يجب كتابة الاسم الأول باللغة العربية فقط.' : ''
      }));
    } else if (name === 'lastNameAr') {
      setValidationErrors(prev => ({
        ...prev,
        lastNameAr: isInvalidArabic(value) ? 'تنبيه: يجب كتابة اللقب باللغة العربية فقط.' : ''
      }));
    } else if (name === 'firstNameEn') {
      setValidationErrors(prev => ({
        ...prev,
        firstNameEn: isInvalidEnglish(value) ? 'Warning: First Name must be written in English characters only.' : ''
      }));
    } else if (name === 'lastNameEn') {
      setValidationErrors(prev => ({
        ...prev,
        lastNameEn: isInvalidEnglish(value) ? 'Warning: Last Name must be written in English characters only.' : ''
      }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Block submission if severe alphabetic mixups occur
    const requireEnglish = pageConfigs?.form?.requireFullEnglishNames !== false;
    if (
      isInvalidArabic(formData.firstNameAr) || 
      isInvalidArabic(formData.lastNameAr) || 
      (requireEnglish && isInvalidEnglish(formData.firstNameEn)) || 
      (requireEnglish && isInvalidEnglish(formData.lastNameEn))
    ) {
      alert("الرجاء تصحيح الأخطاء اللغوية في حقول الأسماء قبل الحفظ لضمان سلامة السجلات.");
      return;
    }

    const guestToSave: Guest = initialData
      ? { ...initialData, ...formData }
      : {
          ...formData,
          id: generateId(),
          timestamp: Date.now()
        };

    if (initialData) {
      onUpdateGuest(guestToSave);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } else {
      onAddGuest(guestToSave);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);

      // Reset fields but keep numbers and dates potentially
      setFormData({
        roomNumber: formData.roomNumber || '1',
        idType: 'بطاقة تعريف وطنية',
        idNumber: '',
        firstNameAr: '',
        lastNameAr: '',
        firstNameEn: '',
        lastNameEn: '',
        dob: '',
        pob: '',
        fatherName: '',
        motherFullName: '',
        checkInDate: new Date().toISOString().split('T')[0],
        checkOutDate: '',
        notes: hotelSettings?.defaultPoliceNotesAr || '',
        nationality: 'جزائرية',
        roomClassification: 'النزيل الأول في الغرفة',
        checkoutConfirmed: false
      });
    }

    if (shouldPrintOnSubmit && onPrintGuest) {
      onPrintGuest(guestToSave);
      setShouldPrintOnSubmit(false);
    }
  };

  const HOTEL_ROOMS_DYNAMIC = useMemo(() => {
    return getHotelRooms(hotelSettings);
  }, [hotelSettings]);

  const activeGuestsByRoom = useMemo(() => {
    const map: Record<string, Guest[]> = {};
    HOTEL_ROOMS_DYNAMIC.forEach(r => {
      map[r.id] = [];
    });
    guests.forEach(g => {
      if (g.roomNumber && !(g.checkOutDate && g.checkoutConfirmed)) {
        if (!map[g.roomNumber]) {
          map[g.roomNumber] = [];
        }
        map[g.roomNumber].push(g);
      }
    });
    return map;
  }, [HOTEL_ROOMS_DYNAMIC, guests]);

  const filteredRooms = useMemo(() => {
    return HOTEL_ROOMS_DYNAMIC.filter(r => {
      const count = activeGuestsByRoom[r.id]?.length || 0;
      if (capacityFilter === 'vacant' && count !== 0) return false;
      if (capacityFilter === 'occupied' && (count === 0 || count === 6)) return false;
      if (capacityFilter === 'full' && count !== 6) return false;
      return true;
    });
  }, [HOTEL_ROOMS_DYNAMIC, capacityFilter, activeGuestsByRoom]);

  const vacantRoomsCount = useMemo(() => {
    return HOTEL_ROOMS_DYNAMIC.filter(r => (activeGuestsByRoom[r.id]?.length || 0) === 0).length;
  }, [HOTEL_ROOMS_DYNAMIC, activeGuestsByRoom]);

  const occupiedRoomsCount = useMemo(() => {
    return HOTEL_ROOMS_DYNAMIC.filter(r => {
      const c = activeGuestsByRoom[r.id]?.length || 0;
      return c > 0 && c < 6;
    }).length;
  }, [HOTEL_ROOMS_DYNAMIC, activeGuestsByRoom]);

  const fullRoomsCount = useMemo(() => {
    return HOTEL_ROOMS_DYNAMIC.filter(r => (activeGuestsByRoom[r.id]?.length || 0) === 6).length;
  }, [HOTEL_ROOMS_DYNAMIC, activeGuestsByRoom]);

  const selectedRoomObj = useMemo(() => {
    return HOTEL_ROOMS_DYNAMIC.find(r => r.id === formData.roomNumber);
  }, [HOTEL_ROOMS_DYNAMIC, formData.roomNumber]);

  const guestsInSelectedRoom = useMemo(() => {
    return activeGuestsByRoom[formData.roomNumber] || [];
  }, [formData.roomNumber, activeGuestsByRoom]);

  const classifiedRooms = useMemo(() => {
    const ready: (typeof HOTEL_ROOMS_DYNAMIC[0] & { count: number; status: RoomStatusValue })[] = [];
    const reserved: (typeof HOTEL_ROOMS_DYNAMIC[0] & { count: number; status: RoomStatusValue })[] = [];
    const dirty: (typeof HOTEL_ROOMS_DYNAMIC[0] & { count: number; status: RoomStatusValue })[] = [];
    const outOfOrder: (typeof HOTEL_ROOMS_DYNAMIC[0] & { count: number; status: RoomStatusValue })[] = [];
    const occupied: (typeof HOTEL_ROOMS_DYNAMIC[0] & { count: number; status: RoomStatusValue })[] = [];

    HOTEL_ROOMS_DYNAMIC.forEach(room => {
      const count = activeGuestsByRoom[room.id]?.length || 0;
      const status = getEffectiveRoomStatus(room.id, count, roomStatuses);

      const rWithMeta = { ...room, count, status };

      if (status === 'out_of_order') {
        outOfOrder.push(rWithMeta);
      } else if (status === 'dirty') {
        dirty.push(rWithMeta);
      } else if (status === 'reserved') {
        reserved.push(rWithMeta);
      } else if (count > 0) {
        occupied.push(rWithMeta);
      } else {
        ready.push(rWithMeta);
      }
    });

    return { ready, reserved, dirty, outOfOrder, occupied };
  }, [activeGuestsByRoom, roomStatuses]);

  return (
    <div className="max-w-[1500px] mx-auto w-full flex flex-col lg:h-[calc(100vh-40px)] lg:max-h-[calc(100vh-40px)] lg:overflow-hidden items-stretch relative z-10 animate-in fade-in duration-500" dir="rtl">
      
      {/* Compact Sticky Header */}
      <div className="sticky top-0 z-[50] bg-indigo-950/95 dark:bg-slate-950/95 backdrop-blur-md zellige-panel-header text-white p-2 px-3 flex flex-col md:flex-row justify-between items-center gap-2 relative overflow-hidden select-none border-b border-amber-500/30 shadow-lg shrink-0">
        {/* Decorative backgrounds */}
        <div className="absolute inset-0 bg-zellige-3d opacity-15 pointer-events-none"></div>
        <div className="absolute right-0 top-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl"></div>
        <div className="absolute left-0 bottom-0 w-48 h-48 bg-indigo-700/15 rounded-full blur-3xl"></div>

        <div className="flex items-center gap-2.5 relative z-10 text-center md:text-right w-full md:w-auto justify-center md:justify-start">
          <div className="bg-slate-950/40 p-1 rounded-lg border border-amber-500/30 shadow shrink-0">
            {initialData ? <Edit className="w-4 h-4 text-amber-400" /> : <UserPlus className="w-4 h-4 text-amber-400" />}
          </div>
          <div>
            <h2 className="text-xs sm:text-sm font-black tracking-tight flex items-center gap-1.5 justify-center md:justify-start">
              <span>{initialData ? 'تعديل بيانات النزيل' : 'تسجيل نزيل جديد'}</span>
              <span className="text-[9px] bg-amber-400/20 text-amber-400 font-extrabold px-1.5 py-0.5 rounded-full border border-amber-400/40 font-mono">FORM</span>
            </h2>
            <p className="text-[9px] text-slate-350 font-bold">
              تعبئة شاملة لبيانات الهوية والاتصال، وربط الإقامة بالغرف وحساب ليلة الحجز تلقائياً.
            </p>
          </div>
        </div>
        
        {/* Action and Navigation Buttons Area */}
        <div className="flex flex-wrap items-center gap-1.5 relative z-10">
          
          {/* Action buttons (moved from bottom) */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-950/35 p-1 rounded-xl border border-white/5 shadow-inner">
            <button 
              type="submit"
              form="guest-registration-form"
              onClick={() => setShouldPrintOnSubmit(false)}
              className="flex items-center gap-1 bg-[#cca43b] hover:bg-[#b08b30] text-slate-950 font-black py-1 px-2.5 rounded-lg text-[10px] cursor-pointer shadow transition-all duration-200 active:scale-95"
            >
              <Save className="w-3 h-3 text-slate-950" />
              <span>{initialData ? 'حفظ التعديلات' : 'حفظ النزيل فقط'}</span>
            </button>

            {onPrintGuest && (
              <button 
                type="submit"
                form="guest-registration-form"
                onClick={() => setShouldPrintOnSubmit(true)}
                className="flex items-center gap-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black py-1 px-2.5 rounded-lg text-[10px] cursor-pointer shadow-lg transition-all duration-250 active:scale-95 border border-emerald-500/20"
              >
                <Printer className="w-3 h-3 text-emerald-100" />
                <span>حفظ وطباعة الاستمارة</span>
              </button>
            )}

            {onPrintGuest && (
              <button 
                type="button"
                onClick={() => {
                  const printingObj: Guest = {
                    id: initialData?.id || 'temp-print-id',
                    timestamp: initialData?.timestamp || Date.now(),
                    ...formData
                  };
                  onPrintGuest(printingObj);
                }}
                className="flex items-center gap-1 bg-slate-850 hover:bg-slate-800 text-white font-black py-1 px-2.5 rounded-lg text-[10px] cursor-pointer shadow border border-slate-700 transition-all duration-200 active:scale-95"
              >
                <Printer className="w-3 h-3 text-amber-500 dark:text-[#cca43b]" />
                <span>معاينة وطباعة فقط</span>
              </button>
            )}
          </div>

          <div className="w-[1px] h-5 bg-white/10 mx-1"></div>

          {onNavigateToRooms && (
            <button
              type="button"
              onClick={onNavigateToRooms}
              className="flex items-center gap-1 bg-[#0C1424]/80 hover:bg-[#0C1424] text-white font-extrabold py-1.5 px-2.5 rounded-lg border border-[#cca43b]/40 hover:border-[#cca43b] transition-all duration-300 shadow-md text-[10px] cursor-pointer"
            >
              <span>العودة لمخطط الغرف</span>
            </button>
          )}

          {isPageEnabled('registry') && (
            <button 
              type="button"
              onClick={onNavigateToRegistry}
              className="flex items-center gap-1 bg-[#cca43b]/15 hover:bg-[#cca43b]/25 text-amber-200 font-extrabold py-1.5 px-2.5 rounded-lg transition-all duration-350 shadow-md text-[10px] cursor-pointer group border border-[#cca43b]/30"
            >
              <LayoutTemplate className="w-3 h-3 text-amber-300 group-hover:scale-110 transition-transform" />
              <span>سجل النزلاء الرائد</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Stacked scrollable area matching computer height */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-2 lg:p-3.5 space-y-3">
        
        {/* Form Container */}
        <div className="w-full glass-panel border border-slate-200/80 dark:border-slate-800 shadow-lg rounded-xl overflow-visible shrink-0">
          <form id="guest-registration-form" onSubmit={handleSubmit} className="p-3 space-y-3" autoComplete="off">
            
            {/* Unified Intelligent Guest Information & Identity Workspace */}
            <div className="bg-[#0b3c5d]/5 dark:bg-[#cca43b]/5 p-3 rounded-xl border border-[#cca43b]/20 space-y-3">
              
              {/* Header with Unified Title & Actions */}
              <div className="flex items-center justify-between border-b border-[#cca43b]/20 pb-2 select-none">
                <h3 className="text-xs font-black text-[#0B3C5D] dark:text-amber-100 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#cca43b] shrink-0" />
                  <span>بيانات الإقامة والهوية والنسب الكامل للنزيل</span>
                </h3>
                {pageConfigs?.form?.requireFullEnglishNames !== false && (
                  <button
                    type="button"
                    onClick={handleAutoTransliterate}
                    className="flex items-center gap-1 text-[9.5px] font-black text-amber-600 hover:text-amber-700 bg-amber-500/5 hover:bg-amber-500/10 px-2 py-1 rounded-md cursor-pointer transition-all border border-amber-500/10"
                    title="تحويل الاسم العربي إلى الحروف اللاتينية تلقائياً"
                  >
                    <Sparkles className="w-2.5 h-2.5 text-amber-500" />
                    <span>توليد باللاتينية تلقائياً</span>
                  </button>
                )}
              </div>

              {/* Selected Room Details Panel */}
              {selectedRoomObj && (
                <div className="bg-white/40 dark:bg-slate-950/20 border border-[#0B3C5D]/10 dark:border-[#cca43b]/10 p-2 rounded-lg animate-in fade-in duration-300 text-[11px]">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <div className="bg-gradient-to-br from-[#0B3C5D] to-[#024d38] text-white p-1 rounded border border-[#cca43b]/30 shadow shrink-0">
                        <Bed className="w-3 h-3 text-amber-400" />
                      </div>
                      <div>
                        <span className="font-black text-[#0B3C5D] dark:text-amber-400">
                          الغرفة المعينة: رقم {selectedRoomObj.id}
                        </span>
                        <span className="mx-1.5 text-slate-350 text-[10px]">|</span>
                        <span className="text-slate-500 dark:text-slate-400 font-bold">السعة القصوى للغرفة: 6 أشخاص بالغين</span>
                      </div>
                    </div>
                    <div className="bg-white/50 dark:bg-slate-900/40 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-800 flex items-center gap-2">
                      <span className="text-[10px] text-slate-400 font-black">الإشغال الأمني الفعلى:</span>
                      <span className="font-extrabold text-[#0B3C5D] dark:text-amber-400">{guestsInSelectedRoom.length} / 6 بالغين مقيمين</span>
                    </div>
                  </div>

                  {guestsInSelectedRoom.length > 0 && (
                    <div className="mt-1.5 pt-1.5 border-t border-[#cca43b]/10 flex flex-wrap gap-1.5 items-center">
                      <span className="text-[10px] text-amber-900 dark:text-amber-400 font-bold">النزلاء الحاليين:</span>
                      {guestsInSelectedRoom.map((occupant, idx) => (
                        <span key={`${occupant.id || idx}-${idx}`} className="bg-white/60 dark:bg-slate-900/60 px-1.5 py-0.5 rounded text-[10px] font-black flex items-center gap-1 border border-slate-100 dark:border-slate-800">
                          <span className="text-slate-400 text-[8px] font-bold">سرير {idx + 1}</span>
                          <span>{occupant.firstNameAr} {occupant.lastNameAr}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div className="flex flex-col lg:flex-row gap-3.5 items-stretch font-sans">
                
                {/* Right/Side Panel: Relatives Name Block & Stay Dates - Stacked vertically and made compact */}
                <div className="w-full lg:w-1/4 xl:w-1/5 bg-slate-50/65 dark:bg-slate-900/35 p-3 rounded-xl border border-slate-200/70 dark:border-slate-800/70 flex flex-col justify-start space-y-3 shrink-0 lg:min-w-[220px]">

                  {/* 1. Father's Name */}
                  <div className="space-y-0.5">
                    <label className="block text-slate-855 dark:text-slate-200 font-extrabold text-[10px]">
                      اسم الأب {hotelSettings?.optionalFatherAndMotherName ? '(اختياري)' : '*'}
                    </label>
                    <input 
                      required={!hotelSettings?.optionalFatherAndMotherName}
                      type="text"
                      name="fatherName"
                      value={formData.fatherName}
                      onChange={handleInputChange}
                      className="w-full px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-1 focus:ring-amber-500/10 focus:border-[#cca43b] outline-none bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-bold"
                      placeholder="اسم الأب"
                      autoComplete="new-password"
                    />
                  </div>

                  {/* 2. Mother's Full Name */}
                  <div className="space-y-0.5">
                    <label className="block text-slate-855 dark:text-slate-200 font-extrabold text-[10px]">
                      اسم ولقب الأم الكامل {hotelSettings?.optionalFatherAndMotherName ? '(اختياري)' : '*'}
                    </label>
                    <input 
                      required={!hotelSettings?.optionalFatherAndMotherName}
                      type="text"
                      name="motherFullName"
                      value={formData.motherFullName}
                      onChange={handleInputChange}
                      className="w-full px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-1 focus:ring-[#cca43b]/15 focus:border-[#cca43b] outline-none bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-bold"
                      placeholder="الاسم الكامل للأم ونسبها"
                      autoComplete="new-password"
                    />
                  </div>

                  {/* Stay Dates Block */}
                  <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                    {/* 3. Check-In Date */}
                    <div className="space-y-0.5">
                      <SplitDateInput
                        label="تاريخ الدخول الجاري *"
                        value={formData.checkInDate}
                        onChange={(val) => setFormData(prev => ({ ...prev, checkInDate: val }))}
                        required
                        yearType="stay"
                      />
                    </div>

                    {/* 4. Check-Out Date */}
                    <div className="space-y-1">
                      <SplitDateInput
                        label="تاريخ الخروج (اختياري)"
                        value={formData.checkOutDate}
                        onChange={(val) => setFormData(prev => ({ ...prev, checkOutDate: val }))}
                        yearType="stay"
                      />
                      {formData.checkOutDate && (
                        <div className="pt-1 flex flex-col gap-1.5 animate-in fade-in">
                          <div className="flex items-center gap-1.5">
                            <input 
                              type="checkbox"
                              id="isLateCheckout"
                              name="isLateCheckout"
                              checked={!!formData.isLateCheckout}
                              onChange={(e) => setFormData(prev => ({ ...prev, isLateCheckout: e.target.checked }))}
                              className="w-3.5 h-3.5 text-rose-600 border-slate-300 rounded cursor-pointer accent-rose-650 focus:ring-rose-500"
                            />
                            <label htmlFor="isLateCheckout" className="text-[10px] text-rose-700 dark:text-rose-400 font-black cursor-pointer select-none">
                              ⏳ تأخر في الخروج بعد الساعة 12:30 مساءً (+1 يوم إضافي)
                            </label>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <input 
                              type="checkbox"
                              id="checkoutConfirmed"
                              name="checkoutConfirmed"
                              checked={!!formData.checkoutConfirmed}
                              onChange={(e) => setFormData(prev => ({ ...prev, checkoutConfirmed: e.target.checked }))}
                              className="w-3.5 h-3.5 text-emerald-600 dark:text-[#cca43b] border-slate-300 rounded cursor-pointer"
                            />
                            <label htmlFor="checkoutConfirmed" className="text-[10px] text-[#024d38] dark:text-amber-450 font-black cursor-pointer select-none">
                              تأكيد مغادرة النزيل يدوياً (الخروج الفعلي)
                            </label>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Left/Main Panel: Remaining Fields arranged dynamically in a highly flexible grid starting with Names and Room details */}
                <div className="flex-1 bg-white/40 dark:bg-slate-900/10 p-3 rounded-xl border border-slate-200/50 dark:border-slate-800/40 space-y-3">

                  {/* Flexible Responsive Grid that scales cleanly to prevent overlays/cuts */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5">
                    
                    {/* Arabic Last Name */}
                    <div className="space-y-0.5 col-span-1">
                      <label className="block text-slate-850 dark:text-slate-200 font-extrabold text-[10px]">اللقب / اسم العائلة (بالعربية) *</label>
                      <input 
                        required
                        name="lastNameAr"
                        value={formData.lastNameAr}
                        onChange={handleInputChange}
                        className="w-full px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-1 focus:ring-amber-500/10 focus:border-[#cca43b] outline-none bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-bold text-xs"
                        placeholder="اللقب العربي"
                        dir="rtl"
                        autoComplete="new-password"
                      />
                      {validationErrors.lastNameAr && (
                        <p className="text-[9px] text-red-650 dark:text-red-400 font-bold flex items-center gap-1">
                          <AlertCircle className="w-2.5 h-2.5" />
                          {validationErrors.lastNameAr}
                        </p>
                      )}
                    </div>

                    {/* Arabic First Name */}
                    <div className="space-y-0.5 col-span-1">
                      <label className="block text-slate-850 dark:text-slate-200 font-extrabold text-[10px]">الاسم الأول (بالعربية) *</label>
                      <input 
                        required
                        name="firstNameAr"
                        value={formData.firstNameAr}
                        onChange={handleInputChange}
                        className="w-full px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-1 focus:ring-amber-500/10 focus:border-[#cca43b] outline-none bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-bold text-xs"
                        placeholder="الاسم الأول العربي"
                        dir="rtl"
                        autoComplete="new-password"
                      />
                      {validationErrors.firstNameAr && (
                        <p className="text-[9px] text-red-650 dark:text-red-400 font-bold flex items-center gap-1">
                          <AlertCircle className="w-2.5 h-2.5" />
                          {validationErrors.firstNameAr}
                        </p>
                      )}
                    </div>

                    {/* 5. Assign Room Number */}
                    <div className="space-y-0.5 col-span-1">
                      <label className="block text-slate-850 dark:text-slate-200 font-extrabold text-[10px]">رقم الغرفة المسندة *</label>
                      <select 
                        required
                        name="roomNumber"
                        value={formData.roomNumber}
                        onChange={handleInputChange}
                        className="w-full px-2 py-1 border border-indigo-100 dark:border-slate-855 rounded-lg focus:ring-1 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none bg-white dark:bg-slate-950 font-bold text-xs cursor-pointer text-slate-800 dark:text-slate-200 appearance-none pl-6 text-center"
                      >
                        {classifiedRooms.ready.length === 0 && classifiedRooms.occupied.length === 0 && (
                          <option value="">لا توجد غرف متاحة</option>
                        )}
                        {classifiedRooms.ready.map(r => (
                          <option key={`opt-ready-${r.id}`} value={r.id} className="bg-emerald-500/10 text-emerald-955 font-black dark:bg-[#0C1424]">🟢 غرفة جاهزة {r.id} ({r.type})</option>
                        ))}
                        {classifiedRooms.occupied.map(r => (
                          <option key={`opt-occ-${r.id}`} value={r.id} className="bg-amber-400/10 text-amber-955 font-medium dark:bg-[#0C1424]">🟡 إقامة مشتركة {r.id} ({r.type})</option>
                        ))}
                        {classifiedRooms.reserved.map(r => (
                          <option key={`opt-res-${r.id}`} value={r.id} className="bg-blue-400/10 text-blue-955 font-medium dark:bg-[#0C1424]">🔵 محجوزة مسبقاً {r.id} ({r.type})</option>
                        ))}
                        {classifiedRooms.dirty.map(r => (
                          <option key={`opt-dirty-${r.id}`} value={r.id} className="bg-amber-600/10 text-slate-850 dark:bg-[#0C1424]">🔴 غير جاهزة {r.id}</option>
                        ))}
                        {classifiedRooms.outOfOrder.map(r => (
                          <option key={`opt-ooo-${r.id}`} value={r.id} className="bg-slate-600/10 text-slate-500 dark:bg-[#0C1424]">🚫 خارج الخدمة {r.id}</option>
                        ))}
                      </select>
                    </div>

                    {/* English First Name */}
                    {pageConfigs?.form?.requireFullEnglishNames !== false && (
                      <div className="space-y-0.5 col-span-1">
                        <label className="block text-slate-850 dark:text-slate-200 font-extrabold text-[10px] text-right" dir="rtl">الاسم الأول (بالأحرف اللاتينية) *</label>
                        <input 
                          required={pageConfigs?.form?.requireFullEnglishNames !== false}
                          name="firstNameEn"
                          value={formData.firstNameEn}
                          onChange={handleInputChange}
                          className="w-full px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-1 focus:ring-amber-500/15 focus:border-[#cca43b] outline-none bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-bold text-xs text-left uppercase font-mono"
                          placeholder="FIRST NAME"
                          dir="ltr"
                          autoComplete="new-password"
                        />
                        {validationErrors.firstNameEn && (
                          <p className="text-[9px] text-red-650 dark:text-red-400 font-bold flex items-center gap-1 text-right" dir="rtl">
                            <AlertCircle className="w-2.5 h-2.5 shrink-0" />
                            {validationErrors.firstNameEn}
                          </p>
                        )}
                      </div>
                    )}

                    {/* English Last Name */}
                    {pageConfigs?.form?.requireFullEnglishNames !== false && (
                      <div className="space-y-0.5 col-span-1">
                        <label className="block text-slate-850 dark:text-slate-200 font-extrabold text-[10px] text-right" dir="rtl">اللقب / اسم العائلة (بالأحرف اللاتينية) *</label>
                        <input 
                          required={pageConfigs?.form?.requireFullEnglishNames !== false}
                          name="lastNameEn"
                          value={formData.lastNameEn}
                          onChange={handleInputChange}
                          className="w-full px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-1 focus:ring-amber-500/15 focus:border-[#cca43b] outline-none bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-bold text-xs text-left uppercase font-mono"
                          placeholder="LAST NAME"
                          dir="ltr"
                          autoComplete="new-password"
                        />
                        {validationErrors.lastNameEn && (
                          <p className="text-[9px] text-red-650 dark:text-red-400 font-bold flex items-center gap-1 text-right" dir="rtl">
                            <AlertCircle className="w-2.5 h-2.5 shrink-0" />
                            {validationErrors.lastNameEn}
                          </p>
                        )}
                      </div>
                    )}

                    {/* 6. Room Classification */}
                    <div className="space-y-0.5">
                      <label className="block text-slate-855 dark:text-slate-200 font-extrabold text-[10px]">تصنيف النزيل بالغرفة *</label>
                      <select 
                        required
                        name="roomClassification"
                        value={formData.roomClassification || 'النزيل الأول في الغرفة'}
                        onChange={handleInputChange}
                        className="w-full px-2 py-1 border border-indigo-100 dark:border-slate-850 rounded-lg focus:ring-1 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none bg-white dark:bg-slate-950 font-bold text-xs cursor-pointer text-slate-800 dark:text-slate-200 appearance-none pl-6 text-center"
                      >
                        <option value="النزيل الأول في الغرفة">النزيل الأول في الغرفة (الرئيسي)</option>
                        <option value="النزيل الثاني في الغرفة">النزيل الثاني في الغرفة (سرير 2)</option>
                        <option value="النزيل الثالث في الغرفة">النزيل الثالث في الغرفة (سرير 3)</option>
                        <option value="النزيل الرابع في الغرفة">النزيل الرابع في الغرفة (سرير 4)</option>
                        <option value="النزيل الخامس في الغرفة">النزيل الخامس في الغرفة (سرير 5)</option>
                        <option value="النزيل السادس في الغرفة">النزيل السادس في الغرفة (سرير 6)</option>
                        <option value="نزيل إضافي (سرير مرافق)">نزيل إضافي (سرير مرافق)</option>
                      </select>
                    </div>

                    {/* 7. ID Type */}
                    <div className="space-y-0.5">
                      <label className="block text-slate-855 dark:text-slate-200 font-extrabold text-[10px]">نوع وثيقة التعريف *</label>
                      <select 
                        required
                        name="idType"
                        value={formData.idType}
                        onChange={handleInputChange}
                        className="w-full px-2 py-1 border border-indigo-100 dark:border-slate-850 rounded-lg focus:ring-1 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none bg-white dark:bg-slate-950 font-bold text-xs cursor-pointer text-slate-800 dark:text-slate-200 appearance-none pl-6 text-center"
                      >
                        <option value="بطاقة تعريف وطنية">بطاقة تعريف وطنية</option>
                        <option value="جواز سفر">جواز سفر</option>
                        <option value="رخصة سياقة">رخصة سياقة</option>
                      </select>
                    </div>

                    {/* 8. ID Number */}
                    <div className="space-y-0.5">
                      <label className="block text-slate-855 dark:text-slate-200 font-extrabold text-[10px]">رقم الوثيقة الهوية *</label>
                      <input 
                        required
                        name="idNumber"
                        value={formData.idNumber}
                        onChange={handleInputChange}
                        className="w-full px-2 py-1 border border-indigo-100 dark:border-slate-850 rounded-lg focus:ring-1 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none bg-white dark:bg-slate-950 font-mono text-center text-xs font-bold text-slate-900 dark:text-slate-100"
                        placeholder="رقم الوثيقة الهوية"
                        autoComplete="new-password"
                      />
                    </div>

                    {/* 9. Phone Number */}
                    <div className="space-y-0.5">
                      <label className="block text-slate-855 dark:text-slate-200 font-extrabold text-[10px]">
                        رقم الهاتف {pageConfigs?.form?.requirePhoneNumber ? '*' : '(اختياري)'}
                      </label>
                      <input 
                        required={!!pageConfigs?.form?.requirePhoneNumber}
                        type="text"
                        name="phoneNumber"
                        value={formData.phoneNumber || ''}
                        onChange={handleInputChange}
                        className="w-full px-2 py-1 border border-indigo-100 dark:border-slate-850 rounded-lg focus:ring-1 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none bg-white dark:bg-slate-950 font-mono text-center text-xs font-bold text-slate-900 dark:text-slate-100"
                        placeholder="رقم الهاتف"
                        autoComplete="new-password"
                      />
                    </div>

                    {/* 10. Date of Birth */}
                    <div className="col-span-1">
                      <SplitDateInput
                        label="تاريخ الميلاد"
                        value={formData.dob}
                        onChange={(val) => setFormData(prev => ({ ...prev, dob: val }))}
                        required
                        yearType="dob"
                      />
                    </div>

                    {/* 11. Place of Birth */}
                    <div className="space-y-0.5">
                      <label className="block text-slate-855 dark:text-slate-200 font-extrabold text-[10px]">مكان الميلاد *</label>
                      <input 
                        required
                        type="text"
                        name="pob"
                        value={formData.pob}
                        onChange={handleInputChange}
                        className="w-full px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-1 focus:ring-amber-500/10 focus:border-[#cca43b] outline-none bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-bold"
                        placeholder="بلدية / ولاية الميلاد"
                        autoComplete="new-password"
                      />
                    </div>

                    {/* 12. Nationality */}
                    <div className="space-y-0.5">
                      <label className="block text-slate-855 dark:text-slate-200 font-extrabold text-[10px] flex justify-between items-center">
                        <span>جنسية النزيل *</span>
                        {formData.nationality && formData.nationality.trim() !== 'جزائرية' && (
                          <span className="text-[8px] font-black text-[#cca43b] bg-amber-505/10 px-1 py-0.5 rounded leading-none select-none">
                            🌍 أجنبي
                          </span>
                        )}
                      </label>
                      <input 
                        required
                        type="text"
                        name="nationality"
                        value={formData.nationality}
                        onChange={handleInputChange}
                        className={`w-full px-2 py-1 border rounded-lg focus:ring-1 outline-none text-xs font-bold ${
                          formData.nationality && formData.nationality.trim() !== 'جزائرية'
                            ? 'border-amber-400 bg-amber-500/10 text-amber-900 dark:text-amber-200'
                            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white'
                        }`}
                        placeholder="جنسية النزيل"
                        autoComplete="new-password"
                      />
                    </div>

                  </div>
                </div>

              </div>

              {autofilledAlert && (
                <div className="bg-emerald-50 dark:bg-emerald-950/20 text-emerald-955 dark:text-emerald-100 border border-emerald-200/50 p-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1.5 leading-none select-none">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                  <div className="flex-1">
                    <span className="font-extrabold text-emerald-900">ملء تلقائي:</span>
                    <span> تم العثور على سجلات مطابقة لهذا النزيل وتم توفير باقي وثائقه بنجاح.</span>
                  </div>
                </div>
              )}
            </div>

          {/* Section 3: Check in/out & Notes */}
          <div className="space-y-2">

            {/* 🤖 INTELLIGENT ALGERIAN STAY STAY COST CALCULATOR AND EXTRA SERVICES PANELS */}
            {hotelSettings.enableCalculatorAndPackages !== false && (
              <div className="bg-slate-50 dark:bg-slate-950/40 border border-[#cca43b]/20 p-2.5 rounded-xl space-y-2.5 shadow-sm">
                <div className="flex items-center gap-1.5 border-b border-dashed border-slate-200 dark:border-slate-800 pb-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#cca43b]" />
                  <div>
                    <h4 className="text-[10px] font-black text-slate-850 dark:text-slate-100 flex items-center gap-1">
                      <span>تكلفة الإقامة وباقة الخدمات الإضافية</span>
                    </h4>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {/* Night Rate field & Quick Selection */}
                  <div className="space-y-1">
                    <label className="block text-[10px] text-slate-700 dark:text-slate-300 font-bold">سعر الليلة (د.ج):</label>
                    <input
                      type="number"
                      value={ratePerNight || ''}
                      onChange={(e) => setRatePerNight(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full px-2 py-0.5 border border-slate-300 dark:border-slate-700 rounded-lg focus:border-[#cca43b] outline-none text-xs font-black bg-white dark:bg-slate-950 text-slate-900"
                      placeholder="سعر الليلة"
                    />
                    <div className="flex flex-wrap gap-1">
                      {[3000, 4000, 5000].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setRatePerNight(preset)}
                          className={`px-1.5 py-0.5 text-[9px] font-bold rounded transiton-all ${
                            ratePerNight === preset 
                              ? 'bg-[#cca43b] text-slate-900 font-black' 
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:border-amber-500'
                          }`}
                        >
                          {preset} دج
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Discount Input */}
                  <div className="space-y-1">
                    <label className="block text-[10px] text-slate-700 dark:text-slate-300 font-bold">قيمة التخفيض (د.ج):</label>
                    <input
                      type="number"
                      value={discountAmount || ''}
                      onChange={(e) => setDiscountAmount(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full px-2 py-0.5 border border-slate-300 dark:border-slate-700 rounded-lg focus:border-[#cca43b] outline-none text-xs font-black bg-white dark:bg-slate-950 text-slate-900"
                      placeholder="قيمة التخفيض"
                    />
                    <div className="flex flex-wrap gap-1">
                      {[0, 200, 500].map((pDiscount) => (
                        <button
                          key={pDiscount}
                          type="button"
                          onClick={() => setDiscountAmount(pDiscount)}
                          className={`px-1.5 py-0.5 text-[9px] font-bold rounded transition-all ${
                            discountAmount === pDiscount 
                              ? 'bg-rose-500 text-white' 
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:border-rose-500'
                          }`}
                        >
                          {pDiscount === 0 ? 'بدون' : `-${pDiscount}`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Extra Services Grid */}
                <div className="space-y-1">
                  <span className="block text-[9px] text-slate-400 font-black">الخدمات الإضافية لخدمة النزيل طوال الإقامة:</span>
                  <div className="grid grid-cols-2 gap-1.5 text-[10px] font-bold">
                    <label className="flex items-center gap-1.5 p-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer hover:border-[#cca43b]/40 leading-tight">
                      <input 
                        type="checkbox" 
                        checked={extraBreakfast} 
                        onChange={(e) => setExtraBreakfast(e.target.checked)}
                        className="w-3.5 h-3.5 text-amber-500 rounded cursor-pointer"
                      />
                      <span>فطور الصباح (+500 دج)</span>
                    </label>
                    <label className="flex items-center gap-1.5 p-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer hover:border-[#cca43b]/40 leading-tight">
                      <input 
                        type="checkbox" 
                        checked={extraDinner} 
                        onChange={(e) => setExtraDinner(e.target.checked)}
                        className="w-3.5 h-3.5 text-amber-500 rounded cursor-pointer"
                      />
                      <span>وجبة عشاء (+1200 دج)</span>
                    </label>
                    <label className="flex items-center gap-1.5 p-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer hover:border-[#cca43b]/40 leading-tight">
                      <input 
                        type="checkbox" 
                        checked={extraParking} 
                        onChange={(e) => setExtraParking(e.target.checked)}
                        className="w-3.5 h-3.5 text-amber-500 rounded cursor-pointer"
                      />
                      <span>موقف مؤمن (+400 دج)</span>
                    </label>
                    <label className="flex items-center gap-1.5 p-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer hover:border-[#cca43b]/40 leading-tight">
                      <input 
                        type="checkbox" 
                        checked={extraLaundry} 
                        onChange={(e) => setExtraLaundry(e.target.checked)}
                        className="w-3.5 h-3.5 text-amber-500 rounded cursor-pointer"
                      />
                      <span>غسيل ملابس (+600 دج)</span>
                    </label>
                  </div>
                </div>

                {/* LIVE SIMULATOR BILL SUMMARY CARD */}
                <div className="bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border border-[#cca43b]/30 rounded-xl p-2.5 text-white space-y-1 shadow-inner">
                  <div className="flex justify-between items-center text-[10px] font-black text-[#cca43b]">
                    <span>📋 ملخص الإيصال التقديري:</span>
                    <span>{stayPricingBreakdown.nights} ليلة</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[9px] text-slate-300">
                    <div>
                      <span className="text-slate-500 block">حفظ الغرفة:</span>
                      <span className="text-white">{stayPricingBreakdown.baseStayCost.toLocaleString()} دج</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">الخدمات:</span>
                      <span className="text-white">{stayPricingBreakdown.extrasCost.toLocaleString()} دج</span>
                    </div>
                    {discountAmount > 0 && (
                      <div>
                        <span className="text-rose-450 block font-bold">التخفيض:</span>
                        <span className="text-rose-400">-{discountAmount.toLocaleString()} دج</span>
                      </div>
                    )}
                  </div>
                  
                  <div className="pt-1 border-t border-white/5 flex justify-between items-center">
                    <span className="text-[10px] font-black text-[#cca43b]">الإجمالي النهائي الصافي للدفع:</span>
                    <span className="text-sm font-black text-amber-400 animate-pulse">{stayPricingBreakdown.grossTotal > 0 ? stayPricingBreakdown.netTotal.toLocaleString() : 0} د.ج</span>
                  </div>
                </div>
              </div>
            )}

            {pageConfigs?.form?.showNotesField !== false && (
              <div className="space-y-0.5">
                <label className="block text-slate-850 dark:text-slate-200 font-extrabold text-[10px] flex justify-between items-center">
                  <span>ملاحظات إرشادية وتدابير أمنية خاصة بالـشرطة</span>
                  <span className="text-[8px] text-amber-600 dark:text-amber-400 font-bold bg-amber-500/5 px-1.5 py-0.5 rounded border border-[#cca43b]/20">سري ومحمي</span>
                </label>
                <textarea 
                  name="notes"
                  value={formData.notes || ''}
                  onChange={handleInputChange}
                  rows={2}
                  className="w-full px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-1 focus:ring-amber-500/10 focus:border-[#cca43b] outline-none bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-medium"
                  placeholder="ملاحظات تفصيلية..."
                />
              </div>
            )}
          </div>

          {savedSuccess && (
            <div className="flex items-center gap-2 text-slate-900 dark:text-amber-100 bg-[#024d38]/10 dark:bg-emerald-950/20 p-2 rounded-lg border border-emerald-500/20 animate-in fade-in py-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="text-[10px]">
                <span className="font-extrabold block">تم خزن النزيل فندقياً بنجاح!</span>
              </div>
            </div>
          )}
        </form>
      </div>

    </div>
    </div>
  );
}
