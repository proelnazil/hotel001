import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { Invoice, Guest, HotelSettings, FinanceTransaction, InvoiceRoomItem } from '../types';
import { defaultHotelSettings, formatDateDMY } from '../utils';
import { getOrRestoreCollection, persistLocalDatabase, getLocalStorageItem } from '../localDb';
import { 
  Receipt, Plus, Trash2, Printer, Search, CheckCircle, 
  AlertCircle, User, FileText, Settings2, 
  TrendingUp, Wallet, Percent, ChevronRight, ChevronLeft, X, Calendar, Edit3, HelpCircle, Sparkles, Coins, ClipboardList
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { HOTEL_ROOMS, getHotelRooms } from './GuestForm';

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
  if (!dateStr) return { day: '', month: '', year: '' };
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return {
      year: parts[0],
      month: parts[1],
      day: parts[2]
    };
  }
  return { day: '', month: '', year: '' };
};

const buildDateString = (day: string, month: string, year: string) => {
  if (!day || !month || !year) return '';
  const paddedDay = day.padStart(2, '0');
  const paddedMonth = month.padStart(2, '0');
  return `${year}-${paddedMonth}-${paddedDay}`;
};

const getCapacityForRoomType = (roomType?: string): number => {
  if (!roomType) return 1;
  const lower = roomType.toLowerCase().trim();
  if (lower.includes('فردية') || lower.includes('واحد') || lower.includes('single') || lower.includes('solo') || lower.includes('فردي') || lower.includes('فرد ')) {
    return 1;
  }
  if (lower.includes('زوجية') || lower.includes('ثنائية') || lower.includes('شخصين') || lower.includes('double') || lower.includes('twin') || lower.includes('زوجي') || lower.includes('ثنائي')) {
    return 2;
  }
  if (lower.includes('ثلاثية') || lower.includes('ثلاثة') || lower.includes('triple') || lower.includes('ثلاثي')) {
    return 3;
  }
  if (lower.includes('رباعية') || lower.includes('أربعة') || lower.includes('quad') || lower.includes('رباعي') || lower.includes('اربعة')) {
    return 4;
  }
  if (lower.includes('خماسية') || lower.includes('خمسة') || lower.includes('quint') || lower.includes('خماسي')) {
    return 5;
  }
  if (lower.includes('سداسية') || lower.includes('سداسي') || lower.includes('sextuple')) {
    return 6;
  }
  if (lower.includes('سباعية') || lower.includes('سباعي') || lower.includes('septuple')) {
    return 7;
  }
  if (lower.includes('ثمانية') || lower.includes('ثماني') || lower.includes('octuple')) {
    return 8;
  }
  if (lower.includes('جناح') || lower.includes('suite') || lower.includes('ممتازة') || lower.includes('premium') || lower.includes('deluxe')) {
    return 2;
  }

  const matchDigits = lower.match(/(\d+)/);
  if (matchDigits) {
    const parsed = parseInt(matchDigits[1], 10);
    if (!isNaN(parsed) && parsed > 0 && parsed <= 20) {
      return parsed;
    }
  }

  return 1;
};

interface SplitDateInputProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  required?: boolean;
}

function SplitDateInput({ label, value, onChange, required = false }: SplitDateInputProps) {
  // Parsing date values robustly (handling both - and / separators)
  const parsed = useMemo(() => {
    if (!value) return { day: '', month: '', year: '' };
    const cleanValue = value.trim();
    const separator = cleanValue.includes('/') ? '/' : '-';
    const parts = cleanValue.split(separator);
    
    if (parts.length === 3) {
      // If it starts with a 4-digit number, assume YYYY-MM-DD
      if (parts[0].length === 4) {
        return {
          year: parts[0],
          month: String(parseInt(parts[1])).padStart(2, '0'),
          day: String(parseInt(parts[2])).padStart(2, '0')
        };
      }
      // Otherwise assume DD-MM-YYYY
      return {
        year: parts[2],
        month: String(parseInt(parts[1])).padStart(2, '0'),
        day: String(parseInt(parts[0])).padStart(2, '0')
      };
    }
    return { day: '', month: '', year: '' };
  }, [value]);

  const [localDay, setLocalDay] = useState(parsed.day || '');
  const [localMonth, setLocalMonth] = useState(parsed.month || '');
  const [localYear, setLocalYear] = useState(parsed.year || '');

  // Synchronize when parent value changes
  useEffect(() => {
    setLocalDay(parsed.day || '');
    setLocalMonth(parsed.month || '');
    setLocalYear(parsed.year || '');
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
    // Supporting hotel stay dates
    return Array.from({ length: 11 }, (_, i) => String(currentYear - 5 + i));
  }, []);

  const handlePartChange = (part: 'day' | 'month' | 'year', partVal: string) => {
    const newDay = part === 'day' ? partVal : localDay;
    const newMonth = part === 'month' ? partVal : localMonth;
    const newYear = part === 'year' ? partVal : localYear;

    if (part === 'day') setLocalDay(partVal);
    if (part === 'month') setLocalMonth(partVal);
    if (part === 'year') setLocalYear(partVal);

    if (newDay && newMonth && newYear) {
      const paddedDay = newDay.padStart(2, '0');
      const paddedMonth = newMonth.padStart(2, '0');
      onChange(`${newYear}-${paddedMonth}-${paddedDay}`);
    } else {
      onChange('');
    }
  };

  const setToRelativeDate = (offsetDays: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    
    setLocalDay(day);
    setLocalMonth(month);
    setLocalYear(String(year));
    onChange(`${year}-${month}-${day}`);
    setNavMonth(parseInt(month));
    setNavYear(year);
  };

  // Helper calendar grid calculations
  const daysInMonth = useMemo(() => {
    return new Date(navYear, navMonth, 0).getDate();
  }, [navYear, navMonth]);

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
    onChange(`${navYear}-${paddedMonth}-${paddedDay}`);
    setShowCalendar(false);
  };

  return (
    <div className={`space-y-1.5 font-sans relative ${showCalendar ? 'z-[160]' : 'z-10'}`}>
      <div className="flex justify-between items-center text-xs flex-wrap gap-1">
        <label className="block text-slate-805 dark:text-slate-200 font-extrabold text-xs">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
        {/* Quick Date Shortcuts */}
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setToRelativeDate(-1)}
            className="text-[10px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-2 py-0.5 rounded-lg font-black transition-all text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            أمس
          </button>
          <button
            type="button"
            onClick={() => setToRelativeDate(0)}
            className="text-[10px] bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded-lg font-black transition-all cursor-pointer"
          >
            اليوم
          </button>
          <button
            type="button"
            onClick={() => setToRelativeDate(1)}
            className="text-[10px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-2 py-0.5 rounded-lg font-black transition-all text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            غداً
          </button>
          <button
            type="button"
            onClick={() => setToRelativeDate(2)}
            className="text-[10px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-2 py-0.5 rounded-lg font-black transition-all text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            +2 يوم
          </button>
        </div>
      </div>

      <div className="flex gap-2 items-center" dir="rtl">
        <div className="grid grid-cols-3 gap-2 flex-1">
          {/* اليوم */}
          <div className="relative">
            <select
              required={required}
              value={localDay}
              onChange={(e) => handlePartChange('day', e.target.value)}
              className="w-full px-3 py-2 border-2 border-slate-300 dark:border-slate-700 rounded-xl focus:ring-4 focus:ring-amber-500/10 focus:border-[#cca43b] outline-none transition-all bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-bold appearance-none cursor-pointer"
            >
              <option value="">اليوم</option>
              {days.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-[10px]">▼</div>
          </div>

          {/* الشهر */}
          <div className="relative">
            <select
              required={required}
              value={localMonth}
              onChange={(e) => handlePartChange('month', e.target.value)}
              className="w-full px-3 py-2 border-2 border-slate-300 dark:border-slate-700 rounded-xl focus:ring-4 focus:ring-amber-500/10 focus:border-[#cca43b] outline-none transition-all bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-bold appearance-none cursor-pointer"
            >
              <option value="">الشهر</option>
              {months.map(m => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-[10px]">▼</div>
          </div>

          {/* السنة */}
          <div className="relative">
            <select
              required={required}
              value={localYear}
              onChange={(e) => handlePartChange('year', e.target.value)}
              className="w-full px-3 py-2 border-2 border-slate-300 dark:border-slate-700 rounded-xl focus:ring-4 focus:ring-amber-500/10 focus:border-[#cca43b] outline-none transition-all bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-bold appearance-none cursor-pointer"
            >
              <option value="">السنة</option>
              {years.map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-[10px]">▼</div>
          </div>
        </div>

        {/* زرار الرزنامة التفاعلية */}
        <button
          type="button"
          onClick={() => setShowCalendar(true)}
          className="p-2 border-2 border-slate-300 dark:border-slate-700 hover:border-[#cca43b] dark:hover:border-[#cca43b] rounded-xl bg-[#cca43b]/10 dark:bg-slate-900 transition-all flex items-center justify-center shrink-0 w-10 h-[38px] select-none text-slate-600 dark:text-slate-350 hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer shadow-sm"
          title="اختيار من الرزنامة / Open Calendar"
        >
          <Calendar className="w-5 h-5" />
        </button>
      </div>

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
              <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-900/40 p-1 rounded border border-[#cca43b]/10 font-sans">
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-0.5 px-1 text-[8px] font-black rounded bg-white dark:bg-slate-950 border border-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all flex items-center gap-0.5 cursor-pointer text-slate-700 dark:text-slate-200"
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
                  className="p-0.5 px-1 text-[8px] font-black rounded bg-white dark:bg-slate-950 border border-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all flex items-center gap-0.5 cursor-pointer text-slate-700 dark:text-slate-200"
                >
                  <span>السابق</span>
                  <ChevronLeft className="w-2.5 h-2.5 text-slate-700" />
                </button>
              </div>

              {/* True Calendar Days Grid */}
              <div className="space-y-1 text-right">
                <div className="grid grid-cols-7 gap-0.5 text-center">
                  {weekDays.map(wd => (
                    <span key={wd} className="text-[7.5px] font-extrabold text-slate-400 py-0.5 bg-slate-50 dark:bg-slate-900/30 rounded">
                      {wd}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-0.5 text-center font-sans">
                  {/* Blank items before first day */}
                  {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
                    <div key={`blank-${idx}`} className="p-0.5 text-transparent select-none">-</div>
                  ))}
                  
                  {/* True day cells */}
                  {Array.from({ length: daysInMonth }).map((_, idx) => {
                    const dayNum = idx + 1;
                    const isSelected = parseInt(localDay) === dayNum && parseInt(localMonth) === navMonth && parseInt(localYear) === navYear;
                    return (
                      <button
                        key={`day-${dayNum}`}
                        type="button"
                        onClick={() => selectDateFromGrid(dayNum)}
                        className={`w-6 h-6 flex items-center justify-center text-[8.5px] font-extrabold rounded transition-all duration-150 cursor-pointer mx-auto ${
                          isSelected 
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
            </div>
          </motion.div>
        </>
      )}
    </div>
  );
}

interface AccountingScreenProps {
  guests: Guest[];
  onLogout?: () => void;
  hotelSettings?: HotelSettings;
  pageConfigs?: Record<string, any>;
  currentUsername?: string;
  profiles?: any[];
}

export default function AccountingScreen({ 
  guests, 
  hotelSettings = defaultHotelSettings, 
  pageConfigs,
  currentUsername = '',
  profiles = []
}: AccountingScreenProps) {
  const HOTEL_ROOMS_DYNAMIC = useMemo(() => {
    return getHotelRooms(hotelSettings);
  }, [hotelSettings]);

  const uniqueRoomTypes = useMemo(() => {
    const foundTypes = new Set<string>();
    
    // Scan physical rooms to find exact types in use
    HOTEL_ROOMS_DYNAMIC.forEach(room => {
      if (room.type && room.type.trim()) {
        foundTypes.add(room.type.trim());
      }
    });

    const standards = [
      'غرفة فردية',
      'غرفة زوجية',
      'غرفة ثلاثية',
      'غرفة رباعية',
      'غرفة خماسية',
      'غرفة سداسية',
      'غرفة ممتازة',
      'جناح'
    ];

    // Merge standard types if they're not present to offer as dynamic choices
    standards.forEach(std => {
      const exists = Array.from(foundTypes).some(existing => 
        existing.toLowerCase() === std.toLowerCase() ||
        existing.trim().toLowerCase().includes(std.trim().toLowerCase()) ||
        std.trim().toLowerCase().includes(existing.trim().toLowerCase())
      );
      if (!exists) {
        foundTypes.add(std);
      }
    });

    // Sort the list of room types so standard ones appear in order, followed by other ones
    const list = Array.from(foundTypes);
    list.sort((a, b) => {
      const idxA = standards.indexOf(a);
      const idxB = standards.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });

    return list;
  }, [HOTEL_ROOMS_DYNAMIC]);

  const getInvoiceTouristTaxTotal = useCallback((inv: Invoice) => {
    const basis = inv.touristTaxBasis || 'guest';
    if (basis === 'room') {
      const roomsCount = inv.type === 'group' && inv.groupRooms && inv.groupRooms.length > 0
        ? inv.groupRooms.reduce((sum, r) => sum + (Number(r.roomsCount) || 1), 0)
        : 1;
      return (inv.touristTax || 0) * (inv.nightsCount || 1) * roomsCount;
    } else {
      let effectiveGuests = 1;
      if (inv.type === 'group' && inv.groupRooms && inv.groupRooms.length > 0) {
        const groupCapacity = inv.groupRooms.reduce((sum, item) => {
          const cap = getCapacityForRoomType(item.roomType);
          return sum + (cap * (Number(item.roomsCount) || 1));
        }, 0);
        effectiveGuests = groupCapacity > 0 ? groupCapacity : (inv.guestNames ? inv.guestNames.length : 1);
      } else {
        if (inv.roomNumber) {
          const indRoom = HOTEL_ROOMS_DYNAMIC.find(r => r.id === inv.roomNumber);
          if (indRoom?.type) {
            effectiveGuests = getCapacityForRoomType(indRoom.type);
          } else {
            effectiveGuests = inv.guestNames && inv.guestNames.length > 0 ? inv.guestNames.length : 1;
          }
        } else {
          effectiveGuests = inv.guestNames && inv.guestNames.length > 0 ? inv.guestNames.length : 1;
        }
      }
      return (inv.touristTax || 0) * (inv.nightsCount || 1) * effectiveGuests;
    }
  }, [HOTEL_ROOMS_DYNAMIC]);

  const getTouristTaxFormulaText = useCallback((inv: Invoice) => {
    const basis = inv.touristTaxBasis || 'guest';
    const taxVal = inv.touristTax || 0;
    const nights = inv.nightsCount || 1;
    if (basis === 'room') {
      const roomsCount = inv.type === 'group' && inv.groupRooms && inv.groupRooms.length > 0
        ? inv.groupRooms.reduce((sum, r) => sum + (Number(r.roomsCount) || 1), 0)
        : 1;
      return `(${taxVal} × ${roomsCount} غرف × ${nights} ليلة)`;
    } else {
      let effectiveGuests = 1;
      if (inv.type === 'group' && inv.groupRooms && inv.groupRooms.length > 0) {
        const groupCapacity = inv.groupRooms.reduce((sum, item) => {
          const cap = getCapacityForRoomType(item.roomType);
          return sum + (cap * (Number(item.roomsCount) || 1));
        }, 0);
        effectiveGuests = groupCapacity > 0 ? groupCapacity : (inv.guestNames ? inv.guestNames.length : 1);
      } else {
        if (inv.roomNumber) {
          const indRoom = HOTEL_ROOMS_DYNAMIC.find(r => r.id === inv.roomNumber);
          if (indRoom?.type) {
            effectiveGuests = getCapacityForRoomType(indRoom.type);
          } else {
            effectiveGuests = inv.guestNames && inv.guestNames.length > 0 ? inv.guestNames.length : 1;
          }
        } else {
          effectiveGuests = inv.guestNames && inv.guestNames.length > 0 ? inv.guestNames.length : 1;
        }
      }
      return `(${taxVal} × ${effectiveGuests} شخص × ${nights} ليلة)`;
    }
  }, [HOTEL_ROOMS_DYNAMIC]);

  // Load saved invoices or default to empty
  const [invoices, setInvoices] = useState<Invoice[]>(() => {
    const saved = getLocalStorageItem('hotel_palms_invoices');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (err) {
        console.error('Error loading invoices', err);
      }
    }
    return [];
  });

  // Sync to local storage and IndexedDB
  useEffect(() => {
    persistLocalDatabase('hotel_palms_invoices', 'invoices', invoices).catch((err) => {
      console.error('[Accounting DB] Failed to persist invoices:', err);
    });
  }, [invoices]);

  // Deep-recovery for invoices on startup
  useEffect(() => {
    async function restoreInvoices() {
      try {
        await getOrRestoreCollection('hotel_palms_invoices', 'invoices', invoices, setInvoices);
      } catch (err) {
        console.error('[Accounting DB] Deep invoice restore failed:', err);
      }
    }
    restoreInvoices();
  }, []);

  // Mode tab and transactions state
  const [accountingMode, setAccountingMode] = useState<'bills' | 'ledger'>('bills');

  // Load saved cash transactions or default to empty
  const [transactions, setTransactions] = useState<FinanceTransaction[]>(() => {
    const saved = getLocalStorageItem('hotel_palms_finance_transactions');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (err) {
        console.error('Error loading transactions', err);
      }
    }
    return [];
  });

  // Sync transactions to local storage and IndexedDB
  useEffect(() => {
    persistLocalDatabase('hotel_palms_finance_transactions', 'finance_transactions', transactions).catch((err) => {
      console.error('[Accounting DB] Failed to persist transactions:', err);
    });
  }, [transactions]);

  // Deep-recovery for transactions on startup
  useEffect(() => {
    async function restoreTransactions() {
      try {
        await getOrRestoreCollection('hotel_palms_finance_transactions', 'finance_transactions', transactions, setTransactions);
      } catch (err) {
        console.error('[Accounting DB] Deep transactions restore failed:', err);
      }
    }
    restoreTransactions();
  }, []);

  // Form states for creating/editing general transactions (income/expense/spending)
  const [showTransForm, setShowTransForm] = useState(false);
  const [editingTransId, setEditingTransId] = useState<string | null>(null);
  
  const [transType, setTransType] = useState<'income' | 'expense' | 'spending'>('expense');
  const [transCategory, setTransCategory] = useState('كهرباء وغاز ومياه');
  const [transAmount, setTransAmount] = useState<number>(0);
  const [transDate, setTransDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [transDescription, setTransDescription] = useState('');
  const [transPaymentMethod, setTransPaymentMethod] = useState('نقدي (كاش)');
  const [transSearchTerm, setTransSearchTerm] = useState('');
  const [transFilterType, setTransFilterType] = useState<'all' | 'income' | 'expense' | 'spending'>('all');
  const [transDateFilter, setTransDateFilter] = useState<'all' | 'today' | 'yesterday' | 'week' | 'month' | 'custom'>('all');
  const [transStartDate, setTransStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [transEndDate, setTransEndDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [transPaymentMethodFilter, setTransPaymentMethodFilter] = useState<string>('all');
  const [isPrintingLedger, setIsPrintingLedger] = useState(false);

  // Form toggle and filters
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'paid' | 'partial' | 'unpaid'>('all');

  // New invoice state
  const [invoiceType, setInvoiceType] = useState<'individual' | 'group' | 'service_only'>('individual');
  const [groupRooms, setGroupRooms] = useState<InvoiceRoomItem[]>([]);
  const [selectedGuestIds, setSelectedGuestIds] = useState<string[]>([]);
  const [customGuestNames, setCustomGuestNames] = useState('');
  const [payerType, setPayerType] = useState<'individual' | 'company'>('individual');
  const [companyName, setCompanyName] = useState('');
  const [companyTaxId, setCompanyTaxId] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [nightsCount, setNightsCount] = useState(1);
  const [isLateCheckout, setIsLateCheckout] = useState(false);
  const [ratePerNight, setRatePerNight] = useState<number>(() => {
    if (pageConfigs?.accounting?.defaultNightlyRate !== undefined) {
      return Number(pageConfigs.accounting.defaultNightlyRate);
    }
    return hotelSettings?.defaultRatePerNight !== undefined ? hotelSettings.defaultRatePerNight : 7000;
  });
  const [touristTax, setTouristTax] = useState<number>(0);
  const [enableTouristTax, setEnableTouristTax] = useState<boolean>(false);
  const [invoiceTouristTaxBasis, setInvoiceTouristTaxBasis] = useState<'guest' | 'room'>(() => {
    return hotelSettings?.touristTaxCalculationBasis || 'guest';
  });
  const [currency, setCurrency] = useState<'DZD' | 'USD' | 'EUR'>(() => {
    return pageConfigs?.accounting?.currency || 'DZD';
  });
  const [notes, setNotes] = useState('');
  const [amountPaid, setAmountPaid] = useState<number>(0);
  const [isAmountPaidOverridden, setIsAmountPaidOverridden] = useState<boolean>(false);
  const [discount, setDiscount] = useState<number>(0);

  // Advanced Algerian Taxes (TVA / VAT and Timbre fiscal / Stamp duty)
  const [vatRate, setVatRate] = useState<number>(0); // Default 0%
  const [enableStampDuty, setEnableStampDuty] = useState<boolean>(false); // Default false

  // Date period range filters for accounting ledger
  const [dateFilterStart, setDateFilterStart] = useState('');
  const [dateFilterEnd, setDateFilterEnd] = useState('');

  // Installment log modal state for recording sequential payments on partial invoices
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethodForLog, setPaymentMethodForLog] = useState('نقدي / Cash');
  const [receptionistNameForLog, setReceptionistNameForLog] = useState('');
  const [notesForLog, setNotesForLog] = useState('');

  // Sync with live page configurations
  useEffect(() => {
    if (pageConfigs?.accounting?.defaultNightlyRate !== undefined) {
      setRatePerNight(Number(pageConfigs.accounting.defaultNightlyRate));
    }
  }, [pageConfigs?.accounting?.defaultNightlyRate]);

  useEffect(() => {
    if (pageConfigs?.accounting?.touristTaxAmount !== undefined) {
      const amt = Number(pageConfigs.accounting.touristTaxAmount);
      setTouristTax(amt);
      setEnableTouristTax(amt > 0);
    }
  }, [pageConfigs?.accounting?.touristTaxAmount]);

  useEffect(() => {
    if (pageConfigs?.accounting?.currency) {
      setCurrency(pageConfigs.accounting.currency);
    }
  }, [pageConfigs?.accounting?.currency]);

  // Sync tax calculations settings
  useEffect(() => {
    // We want the default state of a new receipt to have all taxes and fees equal to 0.
    // So we do not automatically enable them here. If the feature is disabled entirely,
    // we make sure they are set to 0.
    setVatRate(0);
    setEnableStampDuty(false);
    setTouristTax(0);
    setEnableTouristTax(false);
  }, [
    pageConfigs?.accounting?.showTaxCalculation, 
    hotelSettings?.enableCalculatedTaxes
  ]);

  // Advanced audit details
  const [customInvoiceNumber, setCustomInvoiceNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('نقدي (كاش)');
  const [receptionistName, setReceptionistName] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('last_receptionist_name') || currentUsername || '';
    }
    return currentUsername || '';
  });
  const [guestIdNumber, setGuestIdNumber] = useState('');

  // Active guests list search (for quick tapping to assign)
  const [guestSearchTerm, setGuestSearchTerm] = useState('');
  const [isManualGuestEntry, setIsManualGuestEntry] = useState(false);

  // Initialize defaults on form open
  useEffect(() => {
    if (showAddForm && !editingInvoiceId) {
      // Find the next sequential invoice number starting from 1
      let maxNum = 0;
      invoices.forEach(inv => {
        const cleaned = inv.invoiceNumber ? inv.invoiceNumber.trim() : '';
        if (/^\d+$/.test(cleaned)) {
          const num = parseInt(cleaned, 10);
          if (!isNaN(num) && num > maxNum) {
            maxNum = num;
          }
        } else {
          const match = cleaned.match(/(\d+)$/);
          if (match) {
            const num = parseInt(match[1], 10);
            if (!isNaN(num) && num > maxNum) {
              maxNum = num;
            }
          }
        }
      });
      setCustomInvoiceNumber(String(maxNum + 1));
      setPaymentMethod('نقدي / Cash');
      const savedName = localStorage.getItem('last_receptionist_name') || currentUsername || '';
      setReceptionistName(savedName);
      setGuestIdNumber('');
    }
  }, [showAddForm, editingInvoiceId, currentUsername, invoices]);

  // Extra services item list
  const [extraServices, setExtraServices] = useState<{ id: string; name: string; amount: number; quantity?: number }[]>([
    { id: '1', name: 'وجية فطور الصباح / Breakfast', amount: 0, quantity: 1 },
  ]);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceAmount, setNewServiceAmount] = useState<number>(0);
  const [newServiceQuantity, setNewServiceQuantity] = useState<number>(1);

  // Print view state
  const [printingInvoice, setPrintingInvoice] = useState<Invoice | null>(null);
  const [invoiceTheme, setInvoiceTheme] = useState<
    | 'classic'
    | 'royal'
    | 'elegant-minimal'
    | 'zellige-accent'
    | 'desert-warmth'
    | 'modern-tech'
    | 'retro-navy'
    | 'vintage-gold'
    | 'sleek-dark'
    | 'corporate-blue'
  >('classic');

  // Print size state: A6, A5, A4
  const [invoicePrintSize, setInvoicePrintSize] = useState<'a6' | 'a5' | 'a4'>(() => {
    if (hotelSettings?.defaultPrintSize === 'compact') return 'a6';
    if (hotelSettings?.defaultPrintSize === 'a4_full_frame') return 'a4';
    return 'a5';
  });

  // Auto set print size for group invoices to a4
  useEffect(() => {
    if (printingInvoice) {
      if (printingInvoice.type === 'group') {
        setInvoicePrintSize('a4');
      } else {
        const defaultSize = hotelSettings?.defaultPrintSize === 'compact' ? 'a6' : (hotelSettings?.defaultPrintSize === 'a4_full_frame' ? 'a4' : 'a5');
        setInvoicePrintSize(defaultSize);
      }
    }
  }, [printingInvoice, hotelSettings]);

  // Sizing styles generator
  const getPrintSizeStyles = useCallback(() => {
    if (invoicePrintSize === 'a4') {
      return { width: '198mm', height: '280mm', minHeight: '280mm', boxSizing: 'border-box' as const };
    } else if (invoicePrintSize === 'a6') {
      return { width: '95mm', height: '135mm', minHeight: '135mm', boxSizing: 'border-box' as const };
    } else {
      return { width: '198mm', height: '138mm', minHeight: '138mm', boxSizing: 'border-box' as const };
    }
  }, [invoicePrintSize]);

  // Toggle body printing class for Bulletproof CSS selector hook
  useEffect(() => {
    if (printingInvoice) {
      document.body.classList.add('is-printing-invoice');
    } else {
      document.body.classList.remove('is-printing-invoice');
    }
    return () => {
      document.body.classList.remove('is-printing-invoice');
    };
  }, [printingInvoice]);

  // Quick preset pricing buttons
  const quickRates = hotelSettings?.quickRatesPresets || [3000, 4000, 5000, 6000, 7500, 10000];

  // Memoized set of occupied room numbers for easy status lookup
  const occupiedRoomNumbers = useMemo(() => {
    return new Set(guests.filter(g => !g.checkoutConfirmed).map(g => g.roomNumber));
  }, [guests]);

  // Robust function to derive itemized room list for both individual and group booking invoices
  const getInvoiceRows = useCallback((inv: Invoice) => {
    if (inv.type === 'service_only') {
      return [];
    }
    if (inv.type === 'group' && inv.groupRooms && inv.groupRooms.length > 0) {
      return inv.groupRooms.map((r, idx) => ({
        id: r.id || String(idx),
        descAr: `إقامة وفد: فئة ${r.roomType || 'غرفة'} - رقم الغرفة (${r.roomNumber || 'غير محددة'}) × ${r.roomsCount} غرف`,
        descEn: `Group stay: Category ${r.roomType || 'Room'} - Room No. (${r.roomNumber || 'N/A'}) x ${r.roomsCount} rooms`,
        number: r.roomNumber || '—',
        type: r.roomType || '—',
        rate: Number(r.ratePerNight) || 0,
        qtyText: `${inv.nightsCount} ليلة × ${r.roomsCount}`,
        quantityDays: Number(inv.nightsCount) || 1,
        roomsCount: Number(r.roomsCount) || 1,
        subtotal: (Number(r.ratePerNight) || 0) * (Number(r.roomsCount) || 1) * (Number(inv.nightsCount) || 1),
      }));
    } else {
      return [
        {
          id: 'single',
          descAr: `إيجار الإقامة في الغرفة رقم ${inv.roomNumber || '—'}`,
          descEn: `Room Rental - Room No. ${inv.roomNumber || '—'}`,
          number: inv.roomNumber || '—',
          type: 'ثابت',
          rate: Number(inv.ratePerNight) || 0,
          qtyText: `${inv.nightsCount} ليلة`,
          quantityDays: Number(inv.nightsCount) || 1,
          roomsCount: 1,
          subtotal: (Number(inv.nightsCount) || 1) * (Number(inv.ratePerNight) || 0),
        }
      ];
    }
  }, []);

  // Auto-calculate nights whenever checkInDate, checkOutDate, or isLateCheckout changes
  // Subtract check-in date from check-out date (طرح تاريخ الدخول من تاريخ الخروج)
  useEffect(() => {
    if (checkInDate && checkOutDate) {
      try {
        const start = new Date(checkInDate);
        const end = new Date(checkOutDate);
        if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
          const diffTime = end.getTime() - start.getTime();
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          // Always keep at least 1 night if check-out date matches or precedes check-in date
          let finalNights = diffDays > 0 ? diffDays : 1;
          if (isLateCheckout) {
            finalNights += 1;
          }
          setNightsCount(finalNights);
        }
      } catch (err) {
        console.error('Error calculating nights dynamically:', err);
      }
    }
  }, [checkInDate, checkOutDate, isLateCheckout]);

  // Auto-fill isLateCheckout state if checkOutDate is today and the current time is past 12:30 PM
  useEffect(() => {
    if (checkOutDate) {
      try {
        const today = new Date();
        const checkOut = new Date(checkOutDate);
        if (!isNaN(checkOut.getTime())) {
          const isToday = today.getFullYear() === checkOut.getFullYear() &&
                          today.getMonth() === checkOut.getMonth() &&
                          today.getDate() === checkOut.getDate();
          if (isToday) {
            const currentHour = today.getHours();
            const currentMin = today.getMinutes();
            if (currentHour > 12 || (currentHour === 12 && currentMin >= 30)) {
              setIsLateCheckout(true);
            } else {
              setIsLateCheckout(false);
            }
          } else {
            setIsLateCheckout(false);
          }
        }
      } catch (e) {
        console.error('Error auto-detecting late checkout:', e);
      }
    }
  }, [checkOutDate]);

  // Auto-fill form fields when a guest is selected from active list
  useEffect(() => {
    if (!isManualGuestEntry && (invoiceType === 'individual' || invoiceType === 'service_only') && selectedGuestIds.length === 1) {
      const g = guests.find(guest => guest.id === selectedGuestIds[0]);
      if (g) {
        if (invoiceType !== 'service_only') {
          setRoomNumber(g.roomNumber);
          setCheckInDate(g.checkInDate || '');
          setCheckOutDate(g.checkOutDate || '');
        }
        setGuestIdNumber(g.idNumber || '');
      }
    } else if (!isManualGuestEntry && invoiceType === 'group' && selectedGuestIds.length > 0) {
      const selectedGuests = guests.filter(g => selectedGuestIds.includes(g.id));
      if (selectedGuests.length > 0) {
        setRoomNumber(selectedGuests[0].roomNumber || '');
        setCheckInDate(selectedGuests[0].checkInDate || '');
        setCheckOutDate(selectedGuests[0].checkOutDate || '');
        setGuestIdNumber(selectedGuests[0].idNumber || '');
      }
    }
  }, [selectedGuestIds, invoiceType, guests, isManualGuestEntry]);

  // Handle adding service items
  const handleAddService = () => {
    if (!newServiceName.trim() || newServiceAmount === 0) return;
    const qty = Math.max(1, Number(newServiceQuantity) || 1);
    setExtraServices(prev => [
      ...prev,
      { id: Math.random().toString(), name: newServiceName, amount: newServiceAmount, quantity: qty }
    ]);
    setNewServiceName('');
    setNewServiceAmount(0);
    setNewServiceQuantity(1);
  };

  const handleRemoveService = (id: string) => {
    setExtraServices(prev => prev.filter(s => s.id !== id));
  };

  const handleAddGroupRoom = () => {
    const defaultType = uniqueRoomTypes[0] || 'غرفة زوجية';
    setGroupRooms(prev => [
      ...prev,
      {
        id: Math.random().toString(),
        roomNumber: '',
        roomType: defaultType,
        ratePerNight: Number(hotelSettings?.defaultRatePerNight || 7000),
        roomsCount: 1
      }
    ]);
  };

  const handleUpdateGroupRoom = (id: string, fields: Partial<InvoiceRoomItem>) => {
    setGroupRooms(prev => prev.map(item => {
      if (item.id === id) {
        return { ...item, ...fields };
      }
      return item;
    }));
  };

  const handleRemoveGroupRoom = (id: string) => {
    setGroupRooms(prev => prev.filter(item => item.id !== id));
  };

  // Derive math figures
  const derivedSubtotal = useMemo(() => {
    let accommodation = 0;
    if (invoiceType === 'service_only') {
      accommodation = 0;
    } else if (invoiceType === 'group' && groupRooms && groupRooms.length > 0) {
      accommodation = groupRooms.reduce((sum, item) => sum + (Number(item.ratePerNight) * Number(item.roomsCount) * Number(nightsCount)), 0);
    } else {
      accommodation = nightsCount * ratePerNight;
    }
    const extras = extraServices.reduce((sum, s) => sum + (Number(s.amount) * (Number(s.quantity) || 1)), 0);
    return accommodation + extras;
  }, [invoiceType, groupRooms, nightsCount, ratePerNight, extraServices]);

  const guestCount = useMemo(() => {
    if (isManualGuestEntry) {
      if (payerType === 'company') return 1;
      const names = customGuestNames.split(/[و,،\+]/).map(s => s.trim()).filter(Boolean);
      return names.length > 0 ? names.length : 1;
    }
    return selectedGuestIds.length > 0 ? selectedGuestIds.length : 1;
  }, [isManualGuestEntry, payerType, customGuestNames, selectedGuestIds]);

  const totalRoomsCount = useMemo(() => {
    if (invoiceType === 'group') {
      return groupRooms.reduce((sum, item) => sum + (Number(item.roomsCount) || 0), 0) || 1;
    }
    return 1;
  }, [invoiceType, groupRooms]);

  const derivedTouristTaxTotal = useMemo(() => {
    if (!enableTouristTax || invoiceType === 'service_only') return 0;
    const basis = invoiceTouristTaxBasis;
    if (basis === 'room') {
      return touristTax * nightsCount * totalRoomsCount;
    } else {
      return touristTax * nightsCount * guestCount;
    }
  }, [enableTouristTax, invoiceType, touristTax, nightsCount, guestCount, totalRoomsCount, invoiceTouristTaxBasis]);

  const taxableBase = useMemo(() => {
    return Math.max(0, derivedSubtotal - discount);
  }, [derivedSubtotal, discount]);

  const derivedVatAmount = useMemo(() => {
    return Math.round(taxableBase * (vatRate / 100));
  }, [taxableBase, vatRate]);

  const derivedStampDuty = 0;

  const derivedTotal = useMemo(() => {
    return taxableBase + derivedVatAmount + derivedTouristTaxTotal;
  }, [taxableBase, derivedVatAmount, derivedTouristTaxTotal]);

  // Auto-sync amountPaid with derivedTotal unless overridden manually or editing
  useEffect(() => {
    if (!isAmountPaidOverridden && !editingInvoiceId) {
      setAmountPaid(derivedTotal);
    }
  }, [derivedTotal, isAmountPaidOverridden, editingInvoiceId]);

  // Lazy initialize groupRooms automatically with the first room if empty
  useEffect(() => {
    if (invoiceType === 'group' && groupRooms.length === 0) {
      const defaultType = uniqueRoomTypes[0] || 'غرفة زوجية';
      setGroupRooms([
        {
          id: Math.random().toString(),
          roomNumber: roomNumber || '',
          roomType: defaultType,
          ratePerNight: Number(ratePerNight),
          roomsCount: 1
        }
      ]);
    }
  }, [invoiceType, groupRooms.length, roomNumber, ratePerNight, uniqueRoomTypes]);

  // Fill raw full bill calculation 
  const handlePayFull = () => {
    setAmountPaid(derivedTotal);
    setIsAmountPaidOverridden(true);
  };

  // Handle saving new Invoice
  const handleSaveInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Resolve guest names
    let finalNames: string[] = [];
    if (!isManualGuestEntry && selectedGuestIds.length > 0) {
      finalNames = guests
        .filter(g => selectedGuestIds.includes(g.id))
        .map(g => `${g.firstNameAr} ${g.lastNameAr}`);
    } else if (isManualGuestEntry && payerType === 'company' && companyName.trim()) {
      finalNames = [companyName];
    } else if (customGuestNames.trim()) {
      finalNames = [customGuestNames];
    } else {
      finalNames = ['نزيل مجهول'];
    }

    const valPaid = Number(amountPaid);
    let payStatus: 'paid' | 'partial' | 'unpaid' = 'unpaid';
    if (valPaid >= derivedTotal) {
      payStatus = 'paid';
    } else if (valPaid > 0) {
      payStatus = 'partial';
    }

    let nNum = customInvoiceNumber.trim();
    if (!nNum) {
      let maxNum = 0;
      invoices.forEach(inv => {
        const cleaned = inv.invoiceNumber ? inv.invoiceNumber.trim() : '';
        if (/^\d+$/.test(cleaned)) {
          const num = parseInt(cleaned, 10);
          if (!isNaN(num) && num > maxNum) {
            maxNum = num;
          }
        } else {
          const match = cleaned.match(/(\d+)$/);
          if (match) {
            const num = parseInt(match[1], 10);
            if (!isNaN(num) && num > maxNum) {
              maxNum = num;
            }
          }
        }
      });
      nNum = String(maxNum + 1);
    }

    if (editingInvoiceId) {
      // Update existing Invoice
      setInvoices(prev => prev.map(inv => {
        if (inv.id === editingInvoiceId) {
          const formattedRoomsStr = invoiceType === 'service_only'
            ? 'مرافق الفندق'
            : (invoiceType === 'group' && groupRooms.length > 0)
              ? Array.from(new Set(groupRooms.map(r => r.roomNumber).filter(Boolean).flatMap(val => val.split(/[,\/]/).map(s => s.trim()).filter(Boolean)))).join(' / ')
              : (roomNumber || '1');

          return {
            ...inv,
            invoiceNumber: nNum,
            type: invoiceType,
            guestNames: finalNames,
            roomNumber: formattedRoomsStr,
            checkInDate: invoiceType === 'service_only' ? new Date().toISOString().slice(0, 10) : (checkInDate || new Date().toISOString().slice(0, 10)),
            checkOutDate: invoiceType === 'service_only' ? new Date().toISOString().slice(0, 10) : (checkOutDate || new Date().toISOString().slice(0, 10)),
            nightsCount: invoiceType === 'service_only' ? 0 : (Number(nightsCount) || 1),
            ratePerNight: invoiceType === 'service_only' ? 0 : Number(ratePerNight),
            touristTax: (invoiceType === 'service_only' || !enableTouristTax) ? 0 : Number(touristTax),
            touristTaxBasis: invoiceTouristTaxBasis,
            extraServices: extraServices.map(s => ({ name: s.name, amount: s.amount, quantity: s.quantity || 1 })),
            subtotal: derivedSubtotal,
            discount: Number(discount),
            total: derivedTotal,
            amountPaid: valPaid,
            paymentStatus: payStatus,
            currency: currency,
            notes: notes,
            paymentMethod: paymentMethod,
            receptionistName: receptionistName,
            guestIdNumber: guestIdNumber,
            payerType: isManualGuestEntry ? payerType : 'individual',
            companyName: (isManualGuestEntry && payerType === 'company') ? companyName : '',
            companyTaxId: (isManualGuestEntry && payerType === 'company') ? companyTaxId : '',
            vatRate: vatRate,
            vatAmount: derivedVatAmount,
            stampDuty: derivedStampDuty,
            groupRooms: invoiceType === 'group' ? groupRooms : [],
            isLateCheckout: isLateCheckout,
            paymentLogs: inv.paymentLogs && inv.paymentLogs.length > 0 ? inv.paymentLogs : (valPaid > 0 ? [{
              id: Math.random().toString(),
              timestamp: Date.now(),
              amount: valPaid,
              paymentMethod: paymentMethod,
              receptionistName: receptionistName || 'موظف الاستقبال',
              notes: 'الدفعة الأولى التأسيسية للفاتورة'
            }] : [])
          };
        }
        return inv;
      }));
    } else {
      // Create new Invoice
      const formattedRoomsStr = invoiceType === 'service_only'
        ? 'مرافق الفندق'
        : (invoiceType === 'group' && groupRooms.length > 0)
          ? Array.from(new Set(groupRooms.map(r => r.roomNumber).filter(Boolean).flatMap(val => val.split(/[,\/]/).map(s => s.trim()).filter(Boolean)))).join(' / ')
          : (roomNumber || '1');

      const newInv: Invoice = {
        id: Math.random().toString(),
        invoiceNumber: nNum,
        type: invoiceType,
        guestNames: finalNames,
        roomNumber: formattedRoomsStr,
        checkInDate: invoiceType === 'service_only' ? new Date().toISOString().slice(0, 10) : (checkInDate || new Date().toISOString().slice(0, 10)),
        checkOutDate: invoiceType === 'service_only' ? new Date().toISOString().slice(0, 10) : (checkOutDate || new Date().toISOString().slice(0, 10)),
        nightsCount: invoiceType === 'service_only' ? 0 : (Number(nightsCount) || 1),
        ratePerNight: invoiceType === 'service_only' ? 0 : Number(ratePerNight),
        touristTax: (invoiceType === 'service_only' || !enableTouristTax) ? 0 : Number(touristTax),
        touristTaxBasis: invoiceTouristTaxBasis,
        extraServices: extraServices.map(s => ({ name: s.name, amount: s.amount, quantity: s.quantity || 1 })),
        subtotal: derivedSubtotal,
        discount: Number(discount),
        total: derivedTotal,
        amountPaid: valPaid,
        paymentStatus: payStatus,
        currency: currency,
        notes: notes,
        timestamp: Date.now(),
        paymentMethod: paymentMethod,
        receptionistName: receptionistName,
        guestIdNumber: guestIdNumber,
        payerType: isManualGuestEntry ? payerType : 'individual',
        companyName: (isManualGuestEntry && payerType === 'company') ? companyName : '',
        companyTaxId: (isManualGuestEntry && payerType === 'company') ? companyTaxId : '',
        vatRate: vatRate,
        vatAmount: derivedVatAmount,
        stampDuty: derivedStampDuty,
        groupRooms: invoiceType === 'group' ? groupRooms : [],
        isLateCheckout: isLateCheckout,
        paymentLogs: valPaid > 0 ? [{
          id: Math.random().toString(),
          timestamp: Date.now(),
          amount: valPaid,
          paymentMethod: paymentMethod,
          receptionistName: receptionistName || 'موظف الاستقبال',
          notes: 'الدفعة التأسيسية الأولى عند إصدار الوصل'
        }] : []
      };

      setInvoices(prev => [newInv, ...prev]);
    }
    
    // Reset form states
    handleResetForm();
  };

  const handleResetForm = () => {
    setShowAddForm(false);
    setEditingInvoiceId(null);
    setSelectedGuestIds([]);
    setCustomGuestNames('');
    setGroupRooms([]);
    setPayerType('individual');
    setCompanyName('');
    setCompanyTaxId('');
    setRoomNumber('');
    setCheckInDate('');
    setCheckOutDate('');
    setNightsCount(1);
    setRatePerNight(hotelSettings?.defaultRatePerNight !== undefined ? hotelSettings.defaultRatePerNight : 7000);
    setTouristTax(0);
    setEnableTouristTax(false);
    setInvoiceTouristTaxBasis(hotelSettings?.touristTaxCalculationBasis || 'guest');
    setExtraServices([{ id: '1', name: 'وجية فطور الصباح / Breakfast', amount: 0 }]);
    setAmountPaid(0);
    setIsAmountPaidOverridden(false);
    setDiscount(0);
    setNotes('');
    setIsManualGuestEntry(false);
    setCustomInvoiceNumber('');
    setPaymentMethod('نقدي / Cash');
    setReceptionistName('');
    setGuestIdNumber('');
    setVatRate(0);
    setEnableStampDuty(false);
  };

  const handleEditInvoice = (inv: Invoice) => {
    // Try to match with active guests
    const matchedGuestIds: string[] = [];
    inv.guestNames.forEach(name => {
      const g = guests.find(guest => `${guest.firstNameAr} ${guest.lastNameAr}` === name);
      if (g) {
        matchedGuestIds.push(g.id);
      }
    });

    if (matchedGuestIds.length > 0) {
      setSelectedGuestIds(matchedGuestIds);
      setIsManualGuestEntry(false);
      setCustomGuestNames('');
      setPayerType('individual');
      setCompanyName('');
      setCompanyTaxId('');
    } else {
      setSelectedGuestIds([]);
      setIsManualGuestEntry(true);
      if (inv.payerType === 'company') {
        setPayerType('company');
        setCompanyName(inv.companyName || inv.guestNames[0] || '');
        setCompanyTaxId(inv.companyTaxId || '');
        setCustomGuestNames('');
      } else {
        setPayerType('individual');
        setCustomGuestNames(inv.guestNames.join(' و '));
        setCompanyName('');
        setCompanyTaxId('');
      }
    }

    setEditingInvoiceId(inv.id);
    setInvoiceType(inv.type);
    setRoomNumber(inv.roomNumber);
    setCheckInDate(inv.checkInDate);
    setCheckOutDate(inv.checkOutDate);
    setNightsCount(inv.nightsCount);
    setIsLateCheckout(!!inv.isLateCheckout);
    setRatePerNight(inv.ratePerNight);
    setTouristTax(inv.touristTax || 0);
    setEnableTouristTax(inv.touristTax !== undefined ? inv.touristTax > 0 : false);
    setInvoiceTouristTaxBasis(inv.touristTaxBasis || 'guest');
    setCurrency(inv.currency);
    setNotes(inv.notes || '');
    setAmountPaid(inv.amountPaid);
    setIsAmountPaidOverridden(true);
    setDiscount(inv.discount || 0);
    setCustomInvoiceNumber(inv.invoiceNumber);
    setPaymentMethod(inv.paymentMethod || 'نقدي / Cash');
    setReceptionistName(inv.receptionistName || '');
    setGuestIdNumber(inv.guestIdNumber || '');
    setVatRate(inv.vatRate !== undefined ? inv.vatRate : 9);
    setEnableStampDuty(inv.stampDuty !== undefined ? inv.stampDuty > 0 : true);

    // Map existing services
    const mappedServices = inv.extraServices.map((s, idx) => ({
      id: idx.toString(),
      name: s.name,
      amount: s.amount,
      quantity: s.quantity || 1
    }));
    setExtraServices(mappedServices.length > 0 ? mappedServices : [{ id: '1', name: 'وجية فطور الصباح / Breakfast', amount: 0, quantity: 1 }]);
    setGroupRooms(inv.groupRooms || []);

    setShowAddForm(true);
  };

  const handleDeleteInvoice = (id: string) => {
    if (window.confirm('هل أنت متأكد من رغبتك في حذف هذا الوصل الحسابي للنزيل؟')) {
      setInvoices(prev => prev.filter(inv => inv.id !== id));
      if (editingInvoiceId === id) {
        handleResetForm();
      }
    }
  };

  // Calculations for dashboard
  const stats = useMemo(() => {
    let totalReceived = 0;
    let totalOutstanding = 0;
    let totalDiscounts = 0;

    // Advanced payment method breakdown
    let cashCollected = 0;
    let cardCollected = 0;
    let transferCollected = 0; // CCP, BaridiMob, Bank Transfer
    let checkCollected = 0;

    // Accounts distribution
    let paidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;

    invoices.forEach(inv => {
      totalReceived += inv.amountPaid;
      totalOutstanding += Math.max(0, inv.total - inv.amountPaid);
      totalDiscounts += inv.discount;

      const m = (inv.paymentMethod || '').toLowerCase();
      if (m.includes('بطاق') || m.includes('card') || m.includes('cib') || m.includes('visa')) {
        cardCollected += inv.amountPaid;
      } else if (m.includes('بريد') || m.includes('barid') || m.includes('ccp') || m.includes('mob') || m.includes('تحويل') || m.includes('transfer')) {
        transferCollected += inv.amountPaid;
      } else if (m.includes('شيك') || m.includes('cheque') || m.includes('check')) {
        checkCollected += inv.amountPaid;
      } else {
        cashCollected += inv.amountPaid;
      }

      if (inv.paymentStatus === 'paid') paidCount++;
      else if (inv.paymentStatus === 'partial') partialCount++;
      else unpaidCount++;
    });

    return { 
      totalReceived, 
      totalOutstanding, 
      totalDiscounts, 
      cashCollected,
      cardCollected,
      transferCollected,
      checkCollected,
      paidCount,
      partialCount,
      unpaidCount,
      count: invoices.length 
    };
  }, [invoices]);

  // Filtered invoices list with Period Slicing
  const filteredInvoices = useMemo(() => {
    return invoices.filter(inv => {
      const matchSearch = inv.guestNames.some(name => name.toLowerCase().includes(searchTerm.toLowerCase())) || 
                          inv.roomNumber.includes(searchTerm) || 
                          inv.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchStatus = filterStatus === 'all' || inv.paymentStatus === filterStatus;

      // Period Date-Range Filter
      let matchDate = true;
      if (dateFilterStart) {
        const startMs = new Date(dateFilterStart).setHours(0, 0, 0, 0);
        matchDate = matchDate && (inv.timestamp >= startMs);
      }
      if (dateFilterEnd) {
        const endMs = new Date(dateFilterEnd).setHours(23, 59, 59, 999);
        matchDate = matchDate && (inv.timestamp <= endMs);
      }

      return matchSearch && matchStatus && matchDate;
    });
  }, [invoices, searchTerm, filterStatus, dateFilterStart, dateFilterEnd]);



  // Submit sequential payment installment to dynamic invoice
  const handleAddPaymentInstallment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice || paymentAmount <= 0) return;

    setInvoices(prev => prev.map(inv => {
      if (inv.id === payingInvoice.id) {
        const updatedPaid = inv.amountPaid + paymentAmount;
        let finalStatus: 'paid' | 'partial' | 'unpaid' = 'unpaid';
        if (updatedPaid >= inv.total) {
          finalStatus = 'paid';
        } else if (updatedPaid > 0) {
          finalStatus = 'partial';
        }

        const newLog = {
          id: Math.random().toString(),
          timestamp: Date.now(),
          amount: paymentAmount,
          paymentMethod: paymentMethodForLog,
          receptionistName: receptionistNameForLog || 'موظف الاستقبال',
          notes: notesForLog || 'تسجيل دفعة إضافية بحساب الغرفة'
        };

        return {
          ...inv,
          amountPaid: updatedPaid,
          paymentStatus: finalStatus,
          paymentLogs: [...(inv.paymentLogs || []), newLog]
        };
      }
      return inv;
    }));

    // Reset installment dialogue values
    setPayingInvoice(null);
    setPaymentAmount(0);
    setNotesForLog('');
  };

  // Filter active guests for selection cards
  const activeUnpaidGuests = useMemo(() => {
    return guests
      .filter(g => !g.checkoutConfirmed)
      .filter(g => {
        const fullName = `${g.firstNameAr} ${g.lastNameAr} ${g.roomNumber}`.toLowerCase();
        return fullName.includes(guestSearchTerm.toLowerCase());
      });
  }, [guests, guestSearchTerm]);

  // Format currencies beautifully in Arab style
  const formatMoney = (amount: number, curr: 'DZD' | 'USD' | 'EUR') => {
    const symbolMap = {
      'DZD': 'د.ج',
      'USD': '$',
      'EUR': '€'
    };
    return `${amount.toLocaleString('en-US')} ${symbolMap[curr]}`;
  };

  // Centralized Filtered general ledger transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      // Search term (searches description, category, and payment method)
      const matchesSearch = (t.description || '').toLowerCase().includes(transSearchTerm.toLowerCase()) || 
                            (t.category || '').toLowerCase().includes(transSearchTerm.toLowerCase()) ||
                            (t.paymentMethod || '').toLowerCase().includes(transSearchTerm.toLowerCase()) ||
                            (t.recordedBy || '').toLowerCase().includes(transSearchTerm.toLowerCase());
      
      // Type filter ('all', 'income', 'expense', 'spending')
      const matchesType = transFilterType === 'all' || t.type === transFilterType;
      
      // Payment Method Filter
      const matchesPayment = transPaymentMethodFilter === 'all' || t.paymentMethod === transPaymentMethodFilter;

      // Date Range Filter
      if (transDateFilter === 'all') {
        return matchesSearch && matchesType && matchesPayment;
      }

      const txDateStr = t.date; // YYYY-MM-DD format
      if (!txDateStr) return false;

      const todayStr = new Date().toISOString().slice(0, 10);

      if (transDateFilter === 'today') {
        return txDateStr === todayStr && matchesSearch && matchesType && matchesPayment;
      } else if (transDateFilter === 'yesterday') {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yestStr = yesterday.toISOString().slice(0, 10);
        return txDateStr === yestStr && matchesSearch && matchesType && matchesPayment;
      } else if (transDateFilter === 'week') {
        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
        const oneWeekAgoStr = oneWeekAgo.toISOString().slice(0, 10);
        return txDateStr >= oneWeekAgoStr && matchesSearch && matchesType && matchesPayment;
      } else if (transDateFilter === 'month') {
        const currentMonth = todayStr.slice(0, 7); // YYYY-MM
        return txDateStr.startsWith(currentMonth) && matchesSearch && matchesType && matchesPayment;
      } else if (transDateFilter === 'custom') {
        const startMatch = !transStartDate || txDateStr >= transStartDate;
        const endMatch = !transEndDate || txDateStr <= transEndDate;
        return startMatch && endMatch && matchesSearch && matchesType && matchesPayment;
      }

      return matchesSearch && matchesType && matchesPayment;
    });
  }, [transactions, transSearchTerm, transFilterType, transPaymentMethodFilter, transDateFilter, transStartDate, transEndDate]);

  // Centralized calculations for Ledger Analytics
  const ledgerStats = useMemo(() => {
    // Current filtered set totals
    const extraIncome = filteredTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const operatingExpenses = filteredTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const capitalSpending = filteredTransactions.filter(t => t.type === 'spending').reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const totalExpenses = operatingExpenses + capitalSpending;
    const netCashflow = extraIncome - totalExpenses;

    // Global totals across ALL transactions (for overall treasury)
    const allExtraIncome = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const allExpenses = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const allCapital = transactions.filter(t => t.type === 'spending').reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const totalAllExpenses = allExpenses + allCapital;

    // Room rental receipts totals (from invoices)
    const roomRevenue = stats.totalReceived; // total actually paid across invoices
    
    // Overall cash treasury (total room revenue + all extra income - all expenses)
    const overallNetTreasury = roomRevenue + allExtraIncome - totalAllExpenses;

    return {
      filtered: {
        income: extraIncome,
        expenses: operatingExpenses,
        capital: capitalSpending,
        totalExpenses: totalExpenses,
        net: netCashflow
      },
      all: {
        income: allExtraIncome,
        expenses: allExpenses,
        capital: allCapital,
        totalExpenses: totalAllExpenses
      },
      roomRevenue,
      overallNetTreasury
    };
  }, [filteredTransactions, transactions, stats.totalReceived]);



  // Perform a print of the entire filtered ledger
  const handlePrintLedger = () => {
    setIsPrintingLedger(true);
    document.body.classList.add('is-printing-ledger');
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        setIsPrintingLedger(false);
        document.body.classList.remove('is-printing-ledger');
      }, 500);
    }, 150);
  };

  const handleToggleGuestSelection = (guestId: string) => {
    if (invoiceType === 'individual' || invoiceType === 'service_only') {
      setSelectedGuestIds([guestId]);
    } else {
      setSelectedGuestIds(prev => {
        if (prev.includes(guestId)) {
          return prev.filter(id => id !== guestId);
        } else {
          return [...prev, guestId];
        }
      });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300" dir="rtl">
      
      {/* SCOPED STYLING SPECIFICALLY FOR A5 LANDSCAPE HALF-PAGE PRINTING */}
      <style>{`
        /* Screen preview styling matches paper measurements exactly to prevent layout shifts */
        @media screen {
          #print-invoice {
            box-sizing: border-box !important;
            box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.4), 0 8px 10px -6px rgba(0, 0, 0, 0.3) !important;
            margin: 0px auto !important;
            border-radius: 12px !important;
          }
          #print-invoice.invoice-size-a5 {
            width: 198mm !important;
            max-width: 198mm !important;
            height: 138mm !important;
            min-height: 138mm !important;
            max-height: 138mm !important;
            padding: 4mm 6mm !important;
          }
          #print-invoice.invoice-size-a6 {
            width: 95mm !important;
            max-width: 95mm !important;
            height: 135mm !important;
            min-height: 135mm !important;
            max-height: 135mm !important;
            padding: 2.5mm 3.5mm !important;
          }
          #print-invoice.invoice-size-a4 {
            width: 198mm !important;
            max-width: 198mm !important;
            height: 280mm !important;
            min-height: 280mm !important;
            max-height: 280mm !important;
            padding: 8mm 10mm !important;
          }
        }

        @media print {
          /* Setup page size to standard A4 portrait with safe physical margins */
          @page {
            size: A4 portrait;
            margin: 4mm 6mm 4mm 6mm !important;
          }

          html, body {
            background-color: #ffffff !important;
            background-image: none !important;
            color: #000000 !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            font-family: 'Cairo', system-ui, sans-serif !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          /* Hide the main #root container block completely when printing invoices.
             This forces the browser to ignore the layout and scroll height of everything in #root! */
          body.is-printing-invoice #root {
            display: none !important;
            visibility: hidden !important;
            height: 0 !important;
            min-height: 0 !important;
            max-height: 0 !important;
            overflow: hidden !important;
          }

          /* Explicitly display and style the portal print modal wrapping elements */
          body.is-printing-invoice #print-invoice-modal-backdrop,
          body.is-printing-invoice #print-invoice-modal-container,
          body.is-printing-invoice .print-preview-container,
          body.is-printing-invoice .always-scrollbar {
            display: block !important;
            position: static !important;
            width: 100% !important;
            min-width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            overflow: visible !important;
            margin: 0 !important;
            padding: 0 !important;
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0px !important;
            outline: none !important;
          }

          /* Ensure everything inside the print invoice is visible */
          body.is-printing-invoice #print-invoice,
          body.is-printing-invoice #print-invoice * {
            visibility: visible !important;
          }

          /* Hide ALL non-invoice controls inside the print modal (buttons, select dropdowns, labels, top/bottom bars, sidebar) */
          body.is-printing-invoice .print\\:hidden,
          body.is-printing-invoice [class*="print:hidden"],
          body.is-printing-invoice button,
          body.is-printing-invoice select,
          body.is-printing-invoice label,
          body.is-printing-invoice .on-screen-header {
            display: none !important;
            visibility: hidden !important;
            height: 0 !important;
            width: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          /* Show ONLY the invoice with relative flow at the top of the canvas */
          #print-invoice {
            position: relative !important;
            margin: 0 auto !important;
            box-sizing: border-box !important;
            border-radius: 12px !important;
            outline: none !important;
            box-shadow: none !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
            line-height: 1.3 !important;
            overflow: visible !important;
            page-break-after: avoid !important;
            page-break-inside: avoid !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }
          #print-invoice, #print-invoice * {
            outline: none !important;
            box-shadow: none !important;
          }

          /* Size-specific overrides in PRINT mode - aligned 100% to screen preview to prevent layout shift */
          #print-invoice.invoice-size-a5 {
            width: 198mm !important;
            max-width: 198mm !important;
            height: 138mm !important;
            min-height: 138mm !important;
            max-height: 138mm !important;
            padding: 4mm 6mm !important;
          }

          #print-invoice.invoice-size-a4 {
            width: 198mm !important;
            max-width: 198mm !important;
            height: 280mm !important;
            min-height: 280mm !important;
            max-height: 280mm !important;
            padding: 8mm 10mm !important;
          }

          #print-invoice.invoice-size-a6 {
            width: 95mm !important;
            max-width: 95mm !important;
            height: 135mm !important;
            min-height: 135mm !important;
            max-height: 135mm !important;
            padding: 2.5mm 3.5mm !important;
            margin: 0 auto !important; /* Centered in the top-middle quarter */
          }

          /* Scale down fonts, paddings, and gaps inside A6 printed invoice */
          #print-invoice.invoice-size-a6 .print-header {
            padding-bottom: 2px !important;
            margin-bottom: 4px !important;
          }
          #print-invoice.invoice-size-a6 .print-logo-title {
            font-size: 13px !important;
          }
          #print-invoice.invoice-size-a6 .print-logo-sub {
            font-size: 8.5px !important;
          }
          #print-invoice.invoice-size-a6 .print-logo-section p,
          #print-invoice.invoice-size-a6 .print-logo-desc {
            font-size: 7px !important;
          }
          #print-invoice.invoice-size-a6 .print-hotel-email {
            font-size: 6.8px !important;
            white-space: nowrap !important;
            word-break: keep-all !important;
            display: inline-block !important;
          }
          #print-invoice.invoice-size-a6 .print-status-box {
            font-size: 9px !important;
            padding: 1px 6px !important;
          }
          #print-invoice.invoice-size-a6 .print-grid {
            gap: 4px !important;
            margin-bottom: 4px !important;
          }
          #print-invoice.invoice-size-a6 .print-info-panel {
            padding: 2.5px 5px !important;
          }
          #print-invoice.invoice-size-a6 .print-panel-title {
            font-size: 8.5px !important;
            padding-bottom: 1px !important;
            margin-bottom: 2px !important;
          }
          #print-invoice.invoice-size-a6 .print-row {
            font-size: 8px !important;
            margin-bottom: 1.5px !important;
          }
          #print-invoice.invoice-size-a6 .print-table {
            font-size: 8.5px !important;
            margin-bottom: 4px !important;
          }
          #print-invoice.invoice-size-a6 .print-table th {
            font-size: 8px !important;
            padding: 3px 4px !important;
          }
          #print-invoice.invoice-size-a6 .print-table td {
            font-size: 8.5px !important;
            padding: 2.5px 4px !important;
          }
          #print-invoice.invoice-size-a6 .print-notes {
            font-size: 8.5px !important;
            padding: 3px 5px !important;
            min-height: 25px !important;
          }
          #print-invoice.invoice-size-a6 .sum-row {
            font-size: 8px !important;
            margin-bottom: 1px !important;
          }
          #print-invoice.invoice-size-a6 .bold-sum {
            font-size: 10px !important;
            padding-top: 2px !important;
            margin-top: 2px !important;
          }
          #print-invoice.invoice-size-a6 .cash-badge-print {
            font-size: 10px !important;
            padding: 2px 4px !important;
          }
          #print-invoice.invoice-size-a6 .print-seal-container {
            padding-top: 2px !important;
            font-size: 8px !important;
          }
          #print-invoice.invoice-size-a6 .seal-image-class,
          #print-invoice.invoice-size-a6 img {
            max-height: 30px !important;
            max-width: 30px !important;
          }
          #print-invoice.invoice-size-a6 .signature-box {
            font-size: 8px !important;
          }

          /* Unified theme borders handled at the end of style block */

          /* Pure printing aesthetics for layout elements (fonts enlarged to 11.5px/12px) */
          .print-header {
            border-bottom: 2px solid #000000 !important;
            padding-bottom: 4px !important;
            margin-bottom: 6px !important;
            display: flex !important;
            justify-content: space-between !important;
            align-items: flex-start !important;
          }

          /* Custom themes layout overrides */
          .theme-modern .print-header {
            border-bottom: 4px solid #1e1b4b !important;
          }

          .theme-royal .print-header {
            border-bottom: 2px double #000000 !important;
          }

          .print-logo-section {
            display: flex !important;
            flex-direction: column !important;
          }

          .print-logo-title {
            font-size: 19px !important;
            font-weight: 700 !important;
            color: #000000 !important;
            line-height: 1.1 !important;
          }

          .print-logo-sub {
            font-size: 11px !important;
            color: #000000 !important;
            font-weight: 500 !important;
          }

          .print-status-box {
            border: 1px solid #000000 !important;
            padding: 2.5px 10px !important;
            background-color: #ffffff !important;
            color: #000000 !important;
            text-align: center !important;
            font-weight: 600 !important;
            font-size: 12px !important;
            border-radius: 6px !important;
          }

          .theme-modern .print-status-box {
            background-color: #1e1b4b !important;
            color: #ffffff !important;
            border: none !important;
          }

          .print-grid {
            display: grid !important;
            grid-template-cols: 1.1fr 0.9fr !important;
            gap: 8px !important;
            margin-bottom: 6px !important;
          }

          .print-info-panel {
            border: 1px solid #000000 !important;
            border-radius: 6px !important;
            padding: 4px 8px !important;
            background-color: #ffffff !important;
          }

          .theme-modern .print-info-panel {
            background-color: #f1f5f9 !important;
            border-color: #475569 !important;
          }

          .print-panel-title {
            font-size: 11.5px !important;
            font-weight: 700 !important;
            border-bottom: 1px solid #000000 !important;
            padding-bottom: 2px !important;
            margin-bottom: 4px !important;
            color: #000000 !important;
            text-transform: uppercase;
          }

          .print-row {
            display: flex !important;
            justify-content: space-between !important;
            margin-bottom: 3px !important;
            font-size: 11px !important;
          }

          .print-table {
            width: 100% !important;
            border-collapse: collapse !important;
            margin-bottom: 6px !important;
            font-size: 11.5px !important;
          }

          .print-table th {
            background-color: #ededed !important; 
            color: #000000 !important;
            font-weight: 700 !important;
            text-align: right !important;
            padding: 4.5px 8px !important;
            border: 1px solid #000000 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            font-size: 11px !important;
          }

          .theme-modern .print-table th {
            background-color: #1e1b4b !important;
            color: #ffffff !important;
            border-color: #1e1b4b !important;
          }

          .print-table td {
            padding: 3.5px 6.5px !important;
            border: 1px solid #000000 !important; /* solid black border for B&W definition */
            font-weight: 500 !important;
            color: #000000 !important;
            font-size: 11.5px !important;
          }

          .print-table tr:nth-child(even) {
            background-color: #ffffff !important; /* Keep pure white background for printing on laser printers */
          }

          .theme-modern .print-table tr:nth-child(even) {
            background-color: #f8fafc !important;
          }

          .print-totals-grid {
            display: grid !important;
            grid-template-cols: 1fr 1.1fr !important;
            gap: 10px !important;
            align-items: stretch !important;
            margin-bottom: 4px !important;
          }

          .print-notes {
            border: 1px solid #000000 !important;
            padding: 5px 8px !important;
            border-radius: 6px !important;
            font-size: 11.5px !important;
            font-style: normal !important;
            font-weight: 400 !important;
            line-height: 1.3 !important;
            min-height: 35px !important;
            background-color: #fafafa !important;
            color: #000000 !important;
          }

          .print-sums {
            border: 1px solid #000000 !important;
            padding: 5px 8px !important;
            background-color: #ffffff !important;
            border-radius: 6px !important;
          }

          .sum-row {
            display: flex !important;
            justify-content: space-between !important;
            font-size: 11px !important;
            margin-bottom: 2px !important;
          }

          .bold-sum {
            font-size: 12.5px !important;
            font-weight: 700 !important;
            border-top: 1px solid #000000 !important;
            padding-top: 3px !important;
            margin-top: 3px !important;
          }

          .cash-badge-print {
            background-color: #ffffff !important;
            border: 1px solid #000000 !important; /* Clear highlighted black border */
            padding: 3px 6px !important;
            font-size: 13.5px !important;
            font-weight: 700 !important;
            border-radius: 6px !important;
            color: #000000 !important;
          }

          .print-seal-container {
            display: flex !important;
            justify-content: space-between !important;
            align-items: center !important;
            padding-top: 3px !important;
            border-top: 1.8px dashed #000000 !important;
            font-size: 11px !important;
          }

          .print-footer-tag {
            font-size: 8.5px !important;
            color: #000000 !important;
            font-family: monospace !important;
            text-align: center;
            width: 100%;
          }
        }

        /* -------------------------------------------------------------
           THEME & SIZE-SPECIFIC SURROUNDING BORDERS (SCREEN & PRINT)
           ------------------------------------------------------------- */
        #print-invoice.theme-classic {
          border: 1.5px solid #111827 !important;
          border-radius: 12px !important;
          background-clip: padding-box !important;
          overflow: hidden !important;
        }
        #print-invoice.theme-classic.invoice-size-a5 {
          border-width: 1.2px !important;
        }
        #print-invoice.theme-classic.invoice-size-a6 {
          border-width: 0.8px !important;
        }

        #print-invoice.theme-royal {
          border: 3.5px double #000000 !important;
          border-radius: 12px !important;
          background-clip: padding-box !important;
          overflow: hidden !important;
        }
        #print-invoice.theme-royal.invoice-size-a5 {
          border-width: 2.5px double !important;
        }
        #print-invoice.theme-royal.invoice-size-a6 {
          border-width: 1.5px double !important;
        }

        #print-invoice.theme-elegant-minimal {
          border: 1px solid #cbd5e1 !important;
          border-radius: 12px !important;
          background-clip: padding-box !important;
          overflow: hidden !important;
        }
        #print-invoice.theme-elegant-minimal.invoice-size-a6 {
          border-width: 0.7px !important;
        }

        #print-invoice.theme-zellige-accent {
          border: 1.8px solid #064e3b !important;
          outline: 1px solid #cca43b !important;
          outline-offset: -3px !important;
          border-radius: 12px !important;
          background-clip: padding-box !important;
          overflow: hidden !important;
        }
        #print-invoice.theme-zellige-accent.invoice-size-a5 {
          border-width: 1.2px !important;
          outline-width: 0.75px !important;
          outline-offset: -2px !important;
        }
        #print-invoice.theme-zellige-accent.invoice-size-a6 {
          border-width: 0.8px !important;
          outline-width: 0.5px !important;
          outline-offset: -1.5px !important;
        }

        #print-invoice.theme-desert-warmth {
          border: 1.5px solid #78350f !important;
          outline: 1px dashed #cca43b !important;
          outline-offset: -3.5px !important;
          border-radius: 12px !important;
          background-clip: padding-box !important;
          overflow: hidden !important;
        }
        #print-invoice.theme-desert-warmth.invoice-size-a5 {
          border-width: 1.2px !important;
          outline-offset: -2.5px !important;
        }
        #print-invoice.theme-desert-warmth.invoice-size-a6 {
          border-width: 0.8px !important;
          outline-width: 0.5px dashed !important;
          outline-offset: -1.8px !important;
        }

        #print-invoice.theme-modern-tech {
          border: 1.8px solid #0f172a !important;
          outline: 1px dashed #475569 !important;
          outline-offset: -3px !important;
          border-radius: 12px !important;
          background-clip: padding-box !important;
          overflow: hidden !important;
        }
        #print-invoice.theme-modern-tech.invoice-size-a5 {
          border-width: 1.2px !important;
          outline-offset: -2.2px !important;
        }
        #print-invoice.theme-modern-tech.invoice-size-a6 {
          border-width: 0.8px !important;
          outline-width: 0.5px dashed !important;
          outline-offset: -1.5px !important;
        }

        #print-invoice.theme-retro-navy {
          border: 2px solid #1e1b4b !important;
          border-radius: 12px !important;
          background-clip: padding-box !important;
          overflow: hidden !important;
        }
        #print-invoice.theme-retro-navy.invoice-size-a5 {
          border-width: 1.5px !important;
        }
        #print-invoice.theme-retro-navy.invoice-size-a6 {
          border-width: 1px !important;
        }

        #print-invoice.theme-vintage-gold {
          border: 3.5px double #78350f !important;
          border-radius: 12px !important;
          background-clip: padding-box !important;
          overflow: hidden !important;
        }
        #print-invoice.theme-vintage-gold.invoice-size-a5 {
          border-width: 2.2px double !important;
        }
        #print-invoice.theme-vintage-gold.invoice-size-a6 {
          border-width: 1.5px double !important;
        }

        #print-invoice.theme-sleek-dark {
          border: 1.5px solid #292524 !important;
          border-radius: 12px !important;
          background-clip: padding-box !important;
          overflow: hidden !important;
        }
        #print-invoice.theme-sleek-dark.invoice-size-a5 {
          border-width: 1px !important;
        }
        #print-invoice.theme-sleek-dark.invoice-size-a6 {
          border-width: 0.75px !important;
        }

        #print-invoice.theme-corporate-blue {
          border: 1.8px solid #1e40af !important;
          border-radius: 12px !important;
          background-clip: padding-box !important;
          overflow: hidden !important;
        }
        #print-invoice.theme-corporate-blue.invoice-size-a5 {
          border-width: 1.2px !important;
        }
        #print-invoice.theme-corporate-blue.invoice-size-a6 {
          border-width: 0.8px !important;
        }
      `}</style>

      {/* HEADER SECTION */}
      <div className="zellige-panel-header text-white p-6 rounded-3xl flex flex-col md:flex-row justify-between items-center gap-4 relative overflow-hidden select-none border border-amber-500/20 shadow-lg">
        {/* Decorative backgrounds */}
        <div className="absolute inset-0 bg-zellige-3d opacity-15 pointer-events-none"></div>
        <div className="absolute right-0 top-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl"></div>
        <div className="absolute left-0 bottom-0 w-48 h-48 bg-indigo-700/15 rounded-full blur-3xl"></div>

        <div className="flex items-center gap-4 relative z-10 text-center md:text-right w-full md:w-auto justify-center md:justify-start">
          <div className="bg-slate-950/40 p-3 rounded-2xl border border-amber-500/30 shadow-md">
            <Receipt className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <h2 className="text-base md:text-lg font-black tracking-tight flex items-center gap-2 justify-center md:justify-start">
              <span>الحسابات والوصولات</span>
              <span className="text-[10px] bg-amber-400/20 text-amber-400 font-extrabold px-2 py-0.5 rounded-full border border-amber-400/40 font-mono">FINANCE</span>
            </h2>
            <p className="text-[10px] text-slate-300 mt-1 font-bold">
              إصدار وصولات الزبائن وتوثيق المداخيل بتبسيط مريح.
            </p>
          </div>
        </div>

        <button 
          onClick={() => {
            if (accountingMode === 'bills') {
              if (showAddForm) {
                handleResetForm();
              } else {
                setShowAddForm(true);
              }
            } else {
              if (showTransForm) {
                setShowTransForm(false);
                setEditingTransId(null);
              } else {
                setTransType('expense');
                setTransCategory('كهرباء وغاز ومياه');
                setTransAmount(0);
                setTransDate(new Date().toISOString().slice(0, 10));
                setTransDescription('');
                setTransPaymentMethod('نقدي (كاش)');
                setShowTransForm(true);
              }
            }
          }}
          className="flex items-center gap-2 bg-[#cca43b] hover:bg-[#b08b30] text-slate-950 font-black py-3 px-5 rounded-xl transition-all duration-300 shadow-md relative z-10 text-xs sm:text-sm cursor-pointer border border-yellow-350/20 hover:scale-[1.02] active:scale-95 text-center w-full md:w-auto justify-center"
        >
          {accountingMode === 'bills' ? (
            showAddForm ? <X className="w-4 h-4 text-slate-950" /> : <Plus className="w-4 h-4 text-slate-950" />
          ) : (
            showTransForm ? <X className="w-4 h-4 text-slate-950" /> : <Plus className="w-4 h-4 text-slate-950" />
          )}
          <span>
            {accountingMode === 'bills' ? (
              showAddForm ? 'إلغاء وإلقاء الفاتورة الحالية' : 'إصدار أو تسجيل وصل مالي جديد'
            ) : (
              showTransForm ? 'إلغاء المعاملة المالية' : 'تسجيل مصاريف أو مداخيل أو إنفاق جديد'
            )}
          </span>
        </button>
      </div>

      {/* SECTION TABS: BILLS VS GENERAL LEDGER */}
      <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md mx-auto relative z-10">
        <button
          type="button"
          onClick={() => {
            setAccountingMode('bills');
            setShowAddForm(false);
            setShowTransForm(false);
          }}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl font-black text-xs transition-all cursor-pointer ${
            accountingMode === 'bills'
              ? 'bg-[#0b3c5d] text-white shadow-md scale-102 font-black'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>وصولات وفواتير النزلاء</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setAccountingMode('ledger');
            setShowAddForm(false);
            setShowTransForm(false);
          }}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl font-black text-xs transition-all cursor-pointer ${
            accountingMode === 'ledger'
              ? 'bg-[#0b3c5d] text-white shadow-md scale-102 font-black'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <Coins className="w-4 h-4" />
          <span>سجل المصاريف والمداخيل</span>
        </button>
      </div>

      {/* DASHBOARD STATS (RESPONSIVE GRID) */}
       {!showAddForm && accountingMode === 'bills' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-gradient-to-br from-white to-slate-50/30 dark:from-slate-900 dark:to-slate-950/50 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl flex items-center gap-3.5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:border-emerald-500/20">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-4 ring-emerald-500/5">
                <TrendingUp className="w-5 h-5 text-emerald-500" />
              </div>
              <div className="text-right">
                <span className="text-[9.5px] text-gray-500 dark:text-gray-400 block font-bold leading-tight">المدفوعات المستلمة</span>
                <span className="text-sm md:text-base font-black text-slate-900 dark:text-white mt-1 block">
                  {formatMoney(stats.totalReceived, 'DZD')}
                </span>
              </div>
            </div>

            <div className="bg-gradient-to-br from-white to-slate-50/30 dark:from-slate-900 dark:to-slate-950/50 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl flex items-center gap-3.5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:border-rose-500/20">
              <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 ring-4 ring-rose-500/5">
                <Wallet className="w-5 h-5 text-rose-500 animate-pulse" />
              </div>
              <div className="text-right">
                <span className="text-[9.5px] text-gray-500 dark:text-gray-400 block font-bold leading-tight">الديون في الذمة</span>
                <span className="text-sm md:text-base font-black text-rose-600 dark:text-rose-400 mt-1 block">
                  {formatMoney(stats.totalOutstanding, 'DZD')}
                </span>
              </div>
            </div>

            <div className="bg-gradient-to-br from-white to-slate-50/30 dark:from-slate-900 dark:to-slate-950/50 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl flex items-center gap-3.5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:border-indigo-500/20">
              <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 ring-4 ring-indigo-500/5">
                <Percent className="w-5 h-5 text-indigo-500" />
              </div>
              <div className="text-right">
                <span className="text-[9.5px] text-gray-500 dark:text-gray-400 block font-bold leading-tight">التنازلات والخصومات</span>
                <span className="text-sm md:text-base font-black text-slate-900 dark:text-white mt-1 block">
                  {formatMoney(stats.totalDiscounts, 'DZD')}
                </span>
              </div>
            </div>

            <div className="bg-gradient-to-br from-white to-slate-50/30 dark:from-slate-900 dark:to-slate-950/50 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl flex items-center gap-3.5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:border-amber-500/20">
              <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-4 ring-amber-500/5">
                <Receipt className="w-5 h-5 text-amber-500" />
              </div>
              <div className="text-right">
                <span className="text-[9.5px] text-gray-500 dark:text-gray-400 block font-bold leading-tight">الوصولات الصادرة</span>
                <span className="text-sm md:text-base font-black text-slate-900 dark:text-white mt-1 block">
                  {stats.count} وصل مالي
                </span>
              </div>
            </div>
          </div>

          {/* ADVANCED CHARTS & RECEIVABLES FOLLOW-UP PANEL */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Chart: Income channels ratio breakdown */}
            <div className="lg:col-span-2 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5 rounded-3xl shadow-sm text-right space-y-4">
              <div>
                <h4 className="text-xs font-black text-slate-900 dark:text-white">قنوات التحصيل السائدة وطرق السداد</h4>
                <p className="text-[10px] text-gray-400">توزيع المدفوعات المستلمة فعلياً حسب نوافذ القبض في الفندق.</p>
              </div>

              <div className="space-y-3.5">
                {/* Visual Proportion Stagger Bar */}
                <div className="h-4.5 rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-900 shadow-inner select-none">
                  {stats.totalReceived > 0 ? (
                    <>
                      <div style={{ width: `${(stats.cashCollected / stats.totalReceived) * 100}%` }} className="bg-emerald-500" title="نقدي ومودع" />
                      <div style={{ width: `${(stats.cardCollected / stats.totalReceived) * 100}%` }} className="bg-sky-500" title="بطاقة CIB" />
                      <div style={{ width: `${(stats.transferCollected / stats.totalReceived) * 100}%` }} className="bg-amber-500" title="بريدي موب" />
                      <div style={{ width: `${(stats.checkCollected / stats.totalReceived) * 100}%` }} className="bg-teal-500" title="شيك رسمي" />
                    </>
                  ) : (
                    <div className="w-full bg-slate-300 dark:bg-slate-850 text-slate-400 text-center text-[9px] flex items-center justify-center font-bold">لا توجد مداخيل تذكر بعد</div>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[10.5px]">
                  <div className="bg-slate-50 dark:bg-slate-900/50 p-2 border border-slate-100 dark:border-slate-800 rounded-xl">
                    <span className="flex items-center gap-1.5 justify-end">
                      <span className="font-bold">كاش نقدي</span>
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    </span>
                    <strong className="block text-right mt-1 font-mono text-slate-900 dark:text-white">{formatMoney(stats.cashCollected, 'DZD')}</strong>
                    <span className="block text-[8px] text-gray-400 text-right font-bold mt-0.5 font-mono">{stats.totalReceived > 0 ? Math.round((stats.cashCollected / stats.totalReceived) * 100) : 0}%</span>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-900/50 p-2 border border-slate-100 dark:border-slate-800 rounded-xl">
                    <span className="flex items-center gap-1.5 justify-end">
                      <span className="font-bold">بطاقة بنكية</span>
                      <span className="w-2 h-2 rounded-full bg-sky-500" />
                    </span>
                    <strong className="block text-right mt-1 font-mono text-slate-900 dark:text-white">{formatMoney(stats.cardCollected, 'DZD')}</strong>
                    <span className="block text-[8px] text-gray-400 text-right font-bold mt-0.5 font-mono">{stats.totalReceived > 0 ? Math.round((stats.cardCollected / stats.totalReceived) * 100) : 0}%</span>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-900/50 p-2 border border-slate-100 dark:border-slate-800 rounded-xl">
                    <span className="flex items-center gap-1.5 justify-end">
                      <span className="font-bold">بريدي موب CCP</span>
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                    </span>
                    <strong className="block text-right mt-1 font-mono text-slate-900 dark:text-white">{formatMoney(stats.transferCollected, 'DZD')}</strong>
                    <span className="block text-[8px] text-gray-400 text-right font-bold mt-0.5 font-mono">{stats.totalReceived > 0 ? Math.round((stats.transferCollected / stats.totalReceived) * 100) : 0}%</span>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-900/50 p-2 border border-slate-100 dark:border-slate-800 rounded-xl">
                    <span className="flex items-center gap-1.5 justify-end">
                      <span className="font-bold">شيك بنكي</span>
                      <span className="w-2 h-2 rounded-full bg-teal-500" />
                    </span>
                    <strong className="block text-right mt-1 font-mono text-slate-900 dark:text-white">{formatMoney(stats.checkCollected, 'DZD')}</strong>
                    <span className="block text-[8px] text-gray-400 text-right font-bold mt-0.5 font-mono">{stats.totalReceived > 0 ? Math.round((stats.checkCollected / stats.totalReceived) * 100) : 0}%</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Panel: Outstanding Debts / Receivables log */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5 rounded-3xl shadow-sm text-right flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[9.5px] bg-red-400/15 text-red-600 dark:text-red-400 px-2 py-0.5 rounded font-black font-sans uppercase">مستعجل</span>
                  <h4 className="text-xs font-black text-slate-900 dark:text-white">ذمم وديون قيد المتابعة</h4>
                </div>
                <p className="text-[10px] text-gray-400">العملاء والشركات الذين لديهم مبالغ غير مستوفاة.</p>
              </div>

              <div className="my-3 space-y-2 max-h-[110px] overflow-y-auto">
                {invoices.filter(i => i.paymentStatus !== 'paid').length === 0 ? (
                  <div className="py-6 text-center text-[10px] text-emerald-600 dark:text-emerald-400 font-extrabold bg-emerald-500/5 rounded-2xl border border-dashed border-emerald-500/10">
                    لا توجد أي ديون معلقة! كل الحسابات تامة المعاملة والقبض.
                  </div>
                ) : (
                  invoices.filter(i => i.paymentStatus !== 'paid').slice(0, 3).map(inv => (
                    <div key={inv.id} className="flex justify-between items-center text-[10.5px] border-b border-dashed border-slate-100 dark:border-slate-850 pb-1.5">
                      <div className="text-right">
                        <strong className="text-slate-900 dark:text-slate-100 block truncate max-w-[120px]">{inv.guestNames[0]}</strong>
                        <span className="text-[8.5px] text-gray-400 font-bold block leading-none mt-0.5">غرفة {inv.roomNumber} ({inv.invoiceNumber})</span>
                      </div>
                      <div className="text-left font-mono shrink-0">
                        <span className="text-rose-600 dark:text-red-400 font-extrabold block">-{formatMoney(inv.total - inv.amountPaid, inv.currency)}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setPayingInvoice(inv);
                            setPaymentAmount(Math.max(0, inv.total - inv.amountPaid));
                            setPaymentMethodForLog('نقدي / Cash');
                            setReceptionistNameForLog(inv.receptionistName || '');
                            setNotesForLog('');
                          }}
                          className="text-[8.5px] font-black text-sky-500 hover:underline cursor-pointer"
                        >
                          تحصيل
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="text-[9px] bg-slate-50 dark:bg-slate-900/60 p-2 rounded-xl text-center text-gray-400 border border-slate-100 dark:border-slate-805">
                إجمالي المستحقات والديون المعلقة لصالح الفندق: <strong>{(stats.totalOutstanding).toLocaleString()} د.ج</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 💰 GENERAL CASH & TRANSACTION LEDGER FOR EXPENSES, SPENDING, and INCOMES */}
      {!showAddForm && accountingMode === 'ledger' && (
        <div className="space-y-4 animate-fadeIn text-right" dir="rtl">
          
          {/* STATS TILES */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
            <div className="bg-gradient-to-br from-white to-slate-50/30 dark:from-slate-900 dark:to-slate-950/50 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl flex items-center gap-3.5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:border-emerald-500/20">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-4 ring-emerald-500/5">
                <FileText className="w-5 h-5 text-emerald-500" />
              </div>
              <div className="text-right">
                <span className="text-[9.5px] text-gray-500 block font-bold leading-none">مقبوضات الغرف والنزلاء</span>
                <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white mt-1.5 block font-mono">
                  {ledgerStats.roomRevenue.toLocaleString()} د.ج
                </span>
              </div>
            </div>

            <div className="bg-gradient-to-br from-white to-slate-50/30 dark:from-slate-900 dark:to-slate-950/50 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl flex items-center gap-3.5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:border-teal-500/20">
              <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 ring-4 ring-teal-500/5">
                <Coins className="w-5 h-5 text-teal-500" />
              </div>
              <div className="text-right">
                <span className="text-[9.5px] text-gray-500 block font-bold leading-none">مداخيل إضافية فرعية</span>
                <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white mt-1.5 block font-mono">
                  {ledgerStats.filtered.income.toLocaleString()} د.ج
                </span>
              </div>
            </div>

            <div className="bg-gradient-to-br from-white to-slate-50/30 dark:from-slate-900 dark:to-slate-950/50 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl flex items-center gap-3.5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:border-rose-500/20">
              <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 ring-4 ring-rose-500/5">
                <Trash2 className="w-5 h-5 text-rose-500" />
              </div>
              <div className="text-right">
                <span className="text-[9.5px] text-gray-500 block font-bold leading-none">المصاريف التشغيلية</span>
                <span className="text-xs sm:text-sm font-black text-rose-600 dark:text-rose-400 mt-1.5 block font-mono">
                  {ledgerStats.filtered.expenses.toLocaleString()} د.ج
                </span>
              </div>
            </div>

            <div className="bg-gradient-to-br from-white to-slate-50/30 dark:from-slate-900 dark:to-slate-950/50 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl flex items-center gap-3.5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:border-indigo-500/20">
              <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 ring-4 ring-indigo-500/5">
                <Wallet className="w-5 h-5 text-indigo-500" />
              </div>
              <div className="text-right">
                <span className="text-[9.5px] text-gray-500 block font-bold leading-none">الإنفاق والاستثمار</span>
                <span className="text-xs sm:text-sm font-black text-indigo-600 dark:text-indigo-400 mt-1.5 block font-mono">
                  {ledgerStats.filtered.capital.toLocaleString()} د.ج
                </span>
              </div>
            </div>

            <div className="col-span-2 lg:col-span-1 bg-gradient-to-br from-emerald-500/10 to-teal-500/15 dark:from-emerald-950/30 dark:to-teal-950/30 border-2 border-emerald-500/30 p-4 rounded-2xl flex items-center gap-3 shadow-md hover:scale-[1.02] transition-transform duration-300">
              <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 ring-4 ring-emerald-500/10">
                <TrendingUp className="w-5 h-5 text-emerald-500 animate-pulse" />
              </div>
              <div className="text-right">
                <span className="text-[10px] text-emerald-700 dark:text-emerald-400 block font-black leading-none">صافي الخزينة الفعلي</span>
                <span className="text-xs sm:text-sm font-black text-emerald-600 dark:text-emerald-300 mt-1.5 block font-mono animate-pulse">
                  {ledgerStats.overallNetTreasury.toLocaleString()} د.ج
                </span>
              </div>
            </div>
          </div>

          {/* 📊 INTERACTIVE FINANCIAL PROGRESS BAR */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm text-right space-y-3">
            <div className="flex justify-between items-center text-xs flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Percent className="w-4 h-4 text-amber-500" />
                <span className="font-bold text-slate-800 dark:text-slate-100">تحليل كفاءة الميزانية للأوراق المالية الحالية بالفترة المحددة:</span>
              </div>
              <span className="text-[10px] text-gray-400 font-mono">
                المصاريف الكلية: {ledgerStats.filtered.totalExpenses.toLocaleString()} د.ج / الدخل المجمع: {(ledgerStats.roomRevenue + ledgerStats.filtered.income).toLocaleString()} د.ج
              </span>
            </div>
            {(() => {
              const totalIncomeCombined = ledgerStats.roomRevenue + ledgerStats.filtered.income;
              const ratio = totalIncomeCombined > 0 
                ? Math.min(100, Math.round((ledgerStats.filtered.totalExpenses / totalIncomeCombined) * 100)) 
                : 0;
              
              let colorClass = "bg-emerald-500";
              if (ratio > 50 && ratio <= 80) colorClass = "bg-amber-500";
              if (ratio > 80) colorClass = "bg-rose-500";

              return (
                <div className="space-y-1.5">
                  <div className="w-full bg-slate-100 dark:bg-slate-950 h-3 rounded-full overflow-hidden relative">
                    <div 
                      style={{ width: `${ratio}%` }} 
                      className={`h-full ${colorClass} transition-all duration-500`}
                    />
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-gray-500">
                    <span>معدل الأعباء والإنفاق: <strong className="font-mono text-slate-800 dark:text-white">{ratio}%</strong> من الدخل الكلي</span>
                    <span>{ratio > 80 ? '⚠️ تنبيه: معدل المصاريف مرتفع جداً ويقترب من عتبة العجز المالي!' : ratio > 50 ? '💡 تنبيه: المصاريف متوسطة ومتوازنة نسبياً.' : '✅ ممتاز: معدل الربحية والادخار ممتاز ومستقر.'}</span>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* 📝 TRANSACTIONS ADD / EDIT FORM */}
          {showTransForm && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }} 
              animate={{ opacity: 1, y: 0 }} 
              className="bg-white dark:bg-[#111827] border-2 border-[#cca43b]/40 p-5 rounded-3xl space-y-4 shadow-xl"
            >
              <div className="border-b border-slate-100 dark:border-slate-800 pb-3 text-right">
                <h4 className="text-xs font-black text-slate-850 dark:text-white flex items-center gap-1.5 justify-start">
                  <Coins className="w-4 h-4 text-[#cca43b]" />
                  <span>{editingTransId ? 'تعديل السند المالي المقيد' : 'تسجيل معاملة مالية جديدة في سجل الفندق الحسابي'}</span>
                </h4>
                <p className="text-[10px] text-gray-400 mt-1">تتيح لك هذه اللوحة توثيق التكاليف، شراء التجهيزات، المنظفات، وتسجيل أي مداخيل أخرى.</p>
              </div>

              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  const finalAmount = Number(transAmount) || 0;
                  if (finalAmount <= 0) {
                    alert('يرجى كتابة مبلغ مالي صحيح.');
                    return;
                  }
                  
                  if (editingTransId) {
                    // Update trans
                    setTransactions(prev => prev.map(t => {
                      if (t.id === editingTransId) {
                        return {
                          ...t,
                          type: transType,
                          category: transCategory,
                          amount: finalAmount,
                          date: transDate,
                          description: transDescription,
                          paymentMethod: transPaymentMethod,
                          recordedBy: receptionistName || 'receptionist'
                        };
                      }
                      return t;
                    }));
                  } else {
                    // Create new
                    const newTrans: FinanceTransaction = {
                      id: Math.random().toString(),
                      type: transType,
                      category: transCategory,
                      amount: finalAmount,
                      date: transDate,
                      description: transDescription,
                      paymentMethod: transPaymentMethod,
                      recordedBy: receptionistName || 'receptionist',
                      timestamp: Date.now()
                    };
                    setTransactions(prev => [newTrans, ...prev]);
                  }

                  // Reset trans form
                  setShowTransForm(false);
                  setEditingTransId(null);
                  setTransAmount(0);
                  setTransDescription('');
                }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-4"
              >
                
                {/* Type Selection */}
                <div className="sm:col-span-3 space-y-1.5 text-right">
                  <label className="text-[10.5px] font-black text-slate-500">نوع الحركة المالية:</label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTransType('expense');
                        setTransCategory('رواتب العمال والموظفين');
                      }}
                      className={`flex-1 py-2 text-xs font-black rounded-xl border transition-all cursor-pointer ${
                        transType === 'expense'
                          ? 'bg-rose-500/15 border-rose-500 text-rose-600 scale-102 font-black shadow-sm'
                          : 'bg-slate-50 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-205 text-slate-500 dark:bg-slate-900'
                      }`}
                    >
                      🔴 مصروف تشغيلي (Operating Expense)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTransType('spending');
                        setTransCategory('تحديث أثاث وتجهيزات');
                      }}
                      className={`flex-1 py-2 text-xs font-black rounded-xl border transition-all cursor-pointer ${
                        transType === 'spending'
                          ? 'bg-indigo-500/15 border-indigo-500 text-indigo-600 scale-102 font-black shadow-sm'
                          : 'bg-slate-50 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-205 text-slate-500 dark:bg-slate-900'
                      }`}
                    >
                      🔵 إنفاق ومشتريات كبرى (Capital Spending)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTransType('income');
                        setTransCategory('مبيعات بوفيه ومقهى');
                      }}
                      className={`flex-1 py-2 text-xs font-black rounded-xl border transition-all cursor-pointer ${
                        transType === 'income'
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-600 scale-102 font-black shadow-sm'
                          : 'bg-slate-50 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-205 text-slate-500 dark:bg-slate-900'
                      }`}
                    >
                      🟢 إيراد فرعي إضافي (Extra Income)
                    </button>
                  </div>
                </div>

                {/* Amount Category */}
                <div className="space-y-1.5 text-right">
                  <label className="text-[10.5px] font-black text-slate-500">صنف وبند الحركة المالية:</label>
                  <select
                    value={transCategory}
                    onChange={(e) => setTransCategory(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 font-bold text-xs"
                  >
                    {transType === 'income' && (
                      <>
                        <option value="مبيعات بوفيه ومقهى">مبيعات بوفيه ومقهى</option>
                        <option value="تأجير قاعات أو محلات">تأجير قاعات أو محلات</option>
                        <option value="خدمات غسيل وكوي خارجية">خدمات غسيل وكوي خارجية</option>
                        <option value="تعويضات وتأمينات">تعويضات وتأمينات</option>
                        <option value="أخرى">أخرى</option>
                      </>
                    )}
                    {transType === 'expense' && (
                      <>
                        <option value="رواتب العمال والموظفين">رواتب العمال والموظفين</option>
                        <option value="فواتير كهرباء وغاز ومياه">فواتير كهرباء وغاز ومياه</option>
                        <option value="مستلزمات الغرف والمنظفات">مستلزمات الغرف والمنظفات</option>
                        <option value="صيانة وترميم فني">صيانة وترميم فني</option>
                        <option value="قرطاسية ودعاية وإشهار">قرطاسية ودعاية وإشهار</option>
                        <option value="ضرائب بلدي ورسوم تنظيمية">ضرائب بلدي ورسوم تنظيمية</option>
                        <option value="أخرى">أخرى</option>
                      </>
                    )}
                    {transType === 'spending' && (
                      <>
                        <option value="تحديث أثاث وتجهيزات">تحديث أثاث وتجهيزات</option>
                        <option value="شراء أجهزة كهرومنزلية">شراء أجهزة كهرومنزلية</option>
                        <option value="أشغال تهيئة كبرى">أشغال تهيئة كبرى</option>
                        <option value="أخرى">أخرى</option>
                      </>
                    )}
                  </select>
                </div>

                {/* Amount DZD */}
                <div className="space-y-1.5 text-right font-semibold">
                  <label className="text-[10.5px] font-black text-slate-500">المبلغ بالدينار الجزائري:</label>
                  <input
                    type="number"
                    min="1"
                    value={transAmount || ''}
                    onChange={(e) => setTransAmount(Number(e.target.value) || 0)}
                    placeholder="2500"
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 font-bold font-mono text-center text-xs text-slate-900 dark:text-white"
                    required
                  />
                </div>

                {/* Date splits calendar */}
                <div className="text-right">
                  <SplitDateInput
                    label="تاريخ القيد المالي الكرونولوجي:"
                    value={transDate}
                    onChange={setTransDate}
                    required
                  />
                </div>

                {/* Payment Method */}
                <div className="space-y-1.5 text-right font-semibold">
                  <label className="text-[10.5px] font-black text-slate-500">وسيلة وقنوات الدفع المقيدة:</label>
                  <select
                    value={transPaymentMethod}
                    onChange={(e) => setTransPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 font-bold text-xs"
                  >
                    <option value="نقدي (كاش)">نقدي (كاش)</option>
                    <option value="بريديبوب / BaridiMob">بريديبوب / BaridiMob</option>
                    <option value="CCP بريد الجزائر">CCP بريد الجزائر</option>
                    <option value="شيك مالي">شيك مالي</option>
                    <option value="بطاقة دفع CIB">بطاقة دفع CIB</option>
                  </select>
                </div>

                {/* Description statement */}
                <div className="sm:col-span-2 space-y-1.5 text-right font-semibold">
                  <label className="text-[10.5px] font-black text-slate-500">بيان المعاملة أو تفصيل المشتريات والملاحظة:</label>
                  <input
                    type="text"
                    value={transDescription}
                    onChange={(e) => setTransDescription(e.target.value)}
                    placeholder="تفاصيل التوثيق (مثال: شراء صابون غسيل الأيدي للغرفة 102)"
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 font-bold text-xs text-right text-slate-900 dark:text-white"
                    required
                  />
                </div>

                {/* Action button row */}
                <div className="sm:col-span-3 flex justify-end gap-3.5 pt-4.5 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setShowTransForm(false);
                      setEditingTransId(null);
                    }}
                    className="p-3 bg-slate-100 dark:bg-slate-850 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-bold font-sans transition-all cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="p-3 bg-[#0b3c5d] hover:bg-[#082a43] text-white font-black rounded-xl text-xs font-sans transition-all cursor-pointer"
                  >
                    {editingTransId ? 'حفظ تعديلات السند المالي' : 'تقييد وحفظ المعاملة المالية في السجل'}
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {/* 🔍 COMPREHENSIVE SEARCH, DATE FILTER, PAYMENT SELECTOR AND EXPORTERS */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 rounded-3xl space-y-4 shadow-sm">
            <div className="flex flex-col lg:flex-row gap-3 items-end">
              
              {/* Text Search */}
              <div className="relative flex-1 w-full text-right">
                <label className="text-[10px] text-gray-500 font-extrabold block mb-1">البحث النصي الشامل بالفلاتر الحالية:</label>
                <div className="relative">
                  <input
                    type="text"
                    value={transSearchTerm}
                    onChange={(e) => setTransSearchTerm(e.target.value)}
                    placeholder="ابحث بالبيان، البند، المسؤول، طريقة السداد..."
                    className="w-full pl-3 pr-10 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl text-xs font-bold text-right text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                  />
                  <Search className="w-4 h-4 text-gray-400 absolute right-3 top-3.5" />
                </div>
              </div>

              {/* Date Filter selector */}
              <div className="w-full lg:w-48 text-right">
                <label className="text-[10px] text-gray-500 font-extrabold block mb-1">تصفية التاريخ الحسابي:</label>
                <select
                  value={transDateFilter}
                  onChange={(e) => setTransDateFilter(e.target.value as any)}
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl text-xs font-black text-slate-900 dark:text-white"
                >
                  <option value="all">كل الأوقات والقيود</option>
                  <option value="today">سجل اليوم الحالي</option>
                  <option value="yesterday">سجل يوم أمس</option>
                  <option value="week">آخر 7 أيام عمل</option>
                  <option value="month">كل حركات الشهر الجاري</option>
                  <option value="custom">📅 نطاق مخصص...</option>
                </select>
              </div>

              {/* Payment Method selector */}
              <div className="w-full lg:w-48 text-right">
                <label className="text-[10px] text-gray-500 font-extrabold block mb-1">تصفية وسيلة الدفع / الصندوق:</label>
                <select
                  value={transPaymentMethodFilter}
                  onChange={(e) => setTransPaymentMethodFilter(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl text-xs font-black text-slate-900 dark:text-white"
                >
                  <option value="all">كل قنوات الدفع</option>
                  <option value="نقدي (كاش)">نقدي (كاش)</option>
                  <option value="بريديبوب / BaridiMob">بريديبوب / BaridiMob</option>
                  <option value="CCP بريد الجزائر">CCP بريد الجزائر</option>
                  <option value="شيك مالي">شيك مالي</option>
                  <option value="بطاقة دفع CIB">بطاقة دفع CIB</option>
                </select>
              </div>

              {/* Quick Type Switches */}
              <div className="w-full lg:w-auto text-right">
                <label className="text-[10px] text-gray-500 font-extrabold block mb-1">نوع العملية الحسابية:</label>
                <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl w-full justify-center">
                  <button
                    type="button"
                    onClick={() => setTransFilterType('all')}
                    className={`px-3 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                      transFilterType === 'all'
                        ? 'bg-[#0b3c5d] text-white font-black shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                    }`}
                  >
                    الكل ({transactions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransFilterType('expense')}
                    className={`px-3 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                      transFilterType === 'expense'
                        ? 'bg-rose-600 text-white font-black shadow-sm'
                        : 'text-rose-500 hover:bg-rose-500/10'
                    }`}
                  >
                    مصاريف ({transactions.filter(t => t.type === 'expense').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransFilterType('spending')}
                    className={`px-3 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                      transFilterType === 'spending'
                        ? 'bg-indigo-600 text-white font-black shadow-sm'
                        : 'text-indigo-500 hover:bg-indigo-500/10'
                    }`}
                  >
                    استثمار ({transactions.filter(t => t.type === 'spending').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransFilterType('income')}
                    className={`px-3 py-1.5 text-[10px] font-black rounded-lg transition-all cursor-pointer ${
                      transFilterType === 'income'
                        ? 'bg-emerald-600 text-white font-black shadow-sm'
                        : 'text-emerald-500 hover:bg-emerald-500/10'
                    }`}
                  >
                    مداخيل ({transactions.filter(t => t.type === 'income').length})
                  </button>
                </div>
              </div>
            </div>

            {/* Custom Range picker inputs */}
            {transDateFilter === 'custom' && (
              <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-150 dark:border-slate-850 animate-fadeIn text-right">
                <div className="space-y-1 w-full text-right">
                  <label className="text-[10px] text-gray-500 font-bold block">تاريخ البدء (Start Date):</label>
                  <input
                    type="date"
                    value={transStartDate}
                    onChange={(e) => setTransStartDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-250 dark:border-slate-800 rounded-xl text-xs font-bold text-center text-slate-900 dark:text-white"
                  />
                </div>
                <div className="space-y-1 w-full text-right">
                  <label className="text-[10px] text-gray-500 font-bold block">تاريخ الانتهاء (End Date):</label>
                  <input
                    type="date"
                    value={transEndDate}
                    onChange={(e) => setTransEndDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-250 dark:border-slate-800 rounded-xl text-xs font-bold text-center text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}

            {/* Print and Export Buttons Bar */}
            <div className="flex gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex-wrap">
              <button
                type="button"
                onClick={handlePrintLedger}
                className="flex-1 md:flex-none px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm"
              >
                <Printer className="w-4 h-4 text-white" />
                <span>طباعة كشف الحساب المالي للفترة الحالية</span>
              </button>

            </div>
          </div>

          {/* 🔍 AUTOMATED AUDIT & ERROR PREVENTION SYSTEM PANEL */}
          {(() => {
            const auditIssues: { type: 'danger' | 'warning' | 'success'; message: string; action?: string }[] = [];

            // 1. Zero/Negative checks
            const faultyTrans = transactions.filter(t => (t.amount || 0) <= 0);
            if (faultyTrans.length > 0) {
              auditIssues.push({
                type: 'danger',
                message: `تنبيه: تم رصد عدد (${faultyTrans.length}) قيود محاسبية مسجلة بقيم صفرية أو سالبة غير صحيحة! سيؤثر ذلك على دقة التقارير.`,
                action: 'تصفية وحذف القيود المفرغة تلقائياً'
              });
            }

            // 2. Overdraft Cash checks
            const cashExpenses = transactions.filter(t => t.type === 'expense' && t.paymentMethod === 'نقدي (كاش)').reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
            const totalCashIncome = stats.cashCollected + transactions.filter(t => t.type === 'income' && t.paymentMethod === 'نقدي (كاش)').reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
            if (cashExpenses > totalCashIncome) {
              auditIssues.push({
                type: 'warning',
                message: `تنبيه تدفق النقد: النفقات النقدية الورقية المقيدة (${cashExpenses.toLocaleString()} د.ج) تفوق إجمالي السيولة والمداخيل المقيدة في الصندوق المالي (${totalCashIncome.toLocaleString()} د.ج). يرجى مراجعة الصندوق لمطابقة أي مبالغ مفقودة.`,
              });
            }

            // 3. Unpaid Checked Out Guests checks
            const unpaidCheckouts = guests.filter(g => g.checkoutConfirmed && !g.isPaid);
            if (unpaidCheckouts.length > 0) {
              auditIssues.push({
                type: 'warning',
                message: `تنبيه فوترة النزلاء: تم العثور على عدد (${unpaidCheckouts.length}) نزيل مسجلين كمغادرين نهائياً للفندق دون تصفية وتسجيل سداد مستحقاتهم بالكامل في وصولات الفندق.`,
              });
            }

            // 4. Missing descriptions checks
            const emptyDescTrans = transactions.filter(t => !(t.description || '').trim());
            if (emptyDescTrans.length > 0) {
              auditIssues.push({
                type: 'warning',
                message: `تنبيه توثيق القيود: تم رصد عدد (${emptyDescTrans.length}) قيد مالي لا يحتوي على أي وصف أو شرح لسبب الصرف. يرجى ملء البيانات لتسهيل التدقيق المالي للفندق.`,
              });
            }

            return (
              <div className="bg-[#fcf8e3]/10 dark:bg-slate-900 border-2 border-amber-500/10 p-4.5 rounded-3xl space-y-3.5 text-right shadow-sm">
                <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
                  <h5 className="text-xs font-black text-slate-850 dark:text-white flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-amber-500" />
                    <span>مستشار المراجعة والتدقيق المالي التلقائي (Auto-Audit Console) لضمان دقة الحسابات:</span>
                  </h5>
                  <span className="text-[9px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold px-2 py-0.5 rounded-full">مفعل ونشط ✅</span>
                </div>

                {auditIssues.length === 0 ? (
                  <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400 text-xs font-bold bg-emerald-500/5 p-3 rounded-2xl">
                    <CheckCircle className="w-4 h-4 text-emerald-500" />
                    <span>الوضعية المالية والمحاسبية الحالية سليمة 100%! لا عجز في صندوق الكاش، ولا توجد أخطاء حسابية أو قيم مفرغة أو فواتير مغادرة معلقة.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {auditIssues.map((issue, idx) => (
                      <div 
                        key={idx} 
                        className={`flex items-start gap-2.5 text-[11px] p-3 rounded-2xl font-bold leading-relaxed ${
                          issue.type === 'danger' 
                            ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20' 
                            : 'bg-amber-500/5 text-amber-700 dark:text-amber-400 border border-amber-500/10'
                        }`}
                      >
                        <AlertCircle className={`w-4 h-4 shrink-0 mt-0.5 ${issue.type === 'danger' ? 'text-rose-500' : 'text-amber-500'}`} />
                        <div className="flex-1">
                          <span>{issue.message}</span>
                          {issue.action && (
                            <button
                              type="button"
                              onClick={() => {
                                if (issue.action === 'تصفية وحذف القيود المفرغة تلقائياً') {
                                  setTransactions(prev => prev.filter(t => (t.amount || 0) > 0));
                                  alert('تمت تصفية وحذف جميع القيود المالية الخاطئة بقيمة صفر أو أقل وتصحيح الحسابات تلقائياً!');
                                }
                              }}
                              className="mr-2 underline text-rose-600 hover:text-rose-700 font-extrabold cursor-pointer block mt-1"
                            >
                              👉 انقر هنا لتنفيذ الإصلاح والموازنة التلقائية فوراً: ({issue.action})
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* 📋 TRANSACTIONS FEED GRID / TABLE */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4.5 rounded-3xl shadow-sm">
            {filteredTransactions.length === 0 ? (
              <div className="p-10 text-center text-gray-400 space-y-2">
                <Coins className="w-10 h-10 text-gray-300 mx-auto opacity-45 animate-bounce" />
                <p className="text-xs font-bold">لا توجد أي معاملات محاسبية مقيدة حالياً تتطابق مع الفلاتر ونطاق البحث المحدد.</p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-2xl max-h-[450px]">
                <table className="w-full text-right text-[11px] font-bold" dir="rtl">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 border-b border-slate-150">
                    <tr>
                      <th className="p-3 text-right">نوع السند</th>
                      <th className="p-3 text-right">التصنيف وبند القيد</th>
                      <th className="p-3 text-right">البيان والشرح التفصيلي للعملية</th>
                      <th className="p-3 text-right">وسيلة الدفع</th>
                      <th className="p-3 text-center">التاريخ الكرونولوجي</th>
                      <th className="p-3 text-center">المسؤول عن القيد</th>
                      <th className="p-3 text-left">المبلغ بالدينار د.ج</th>
                      <th className="p-3 text-center w-24">الإجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900/60 font-sans">
                    {filteredTransactions.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-950/20">
                        <td className="p-3">
                          {t.type === 'income' && <span className="bg-emerald-500/10 text-emerald-600 px-2 py-1 rounded font-black text-[9px] whitespace-nowrap">إيراد إضافي 🟢</span>}
                          {t.type === 'expense' && <span className="bg-rose-500/10 text-rose-600 px-2 py-1 rounded font-black text-[9px] whitespace-nowrap">مصروف تشغيلي 🔴</span>}
                          {t.type === 'spending' && <span className="bg-indigo-500/10 text-indigo-600 px-2 py-1 rounded font-black text-[9px] whitespace-nowrap">إنفاق استثماري 🔵</span>}
                        </td>
                        <td className="p-3 text-slate-800 dark:text-white">{t.category}</td>
                        <td className="p-3 text-slate-500 dark:text-slate-400 break-words max-w-[220px]" title={t.description}>{t.description}</td>
                        <td className="p-3 text-slate-600 dark:text-slate-350">{t.paymentMethod}</td>
                        <td className="p-3 text-center font-mono font-bold text-slate-450 whitespace-nowrap">{t.date}</td>
                        <td className="p-3 text-center text-slate-500 font-bold whitespace-nowrap">{t.recordedBy}</td>
                        <td className="p-3 text-left font-mono font-black text-xs whitespace-nowrap">
                          {t.type === 'income' ? (
                            <span className="text-emerald-600 font-black">+{t.amount.toLocaleString()} د.ج</span>
                          ) : (
                            <span className="text-rose-600 font-black">-{t.amount.toLocaleString()} د.ج</span>
                          )}
                        </td>
                        <td className="p-3 text-center">
                          <div className="flex justify-center gap-1.5 matches-action">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTransId(t.id);
                                setTransType(t.type);
                                setTransCategory(t.category);
                                setTransAmount(t.amount);
                                setTransDate(t.date);
                                setTransDescription(t.description);
                                setTransPaymentMethod(t.paymentMethod);
                                setShowTransForm(true);
                              }}
                              className="text-amber-600 hover:text-amber-700 bg-amber-500/5 hover:bg-amber-500/10 p-1 px-2 rounded text-[9.5px] cursor-pointer"
                            >
                              تعديل
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm('هل أنت متأكد من رغبتك في حذف هذا القيد المالي والعملية نهائياً من سجل المحاسبة؟')) {
                                  setTransactions(prev => prev.filter(item => item.id !== t.id));
                                }
                              }}
                              className="text-rose-600 hover:text-red-700 bg-red-500/5 hover:bg-red-500/10 p-1 px-2 rounded text-[9.5px] cursor-pointer"
                            >
                              حذف
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STREAMLINED MOBILE-OPTIMIZED UNIFIED INVOICING FORM */}
      {showAddForm && (
        <form onSubmit={handleSaveInvoice} className="bg-white dark:bg-[#111827] border-2 border-[#cca43b]/40 rounded-3xl overflow-visible shadow-xl relative animate-in slide-in-from-top-4 duration-300">
          
          {/* UNIFIED FORM HEADER */}
          <div className="bg-slate-900 dark:bg-slate-950 p-4 text-white border-b border-white/5 flex flex-col sm:flex-row justify-between items-center gap-3">
            <div className="text-right">
              <span className="text-[10px] text-amber-400 block font-mono font-bold uppercase tracking-wider">
                {editingInvoiceId ? 'تعديل الوصل الحسابي' : 'نموذج الوصل الموحد (مباشر)'}
              </span>
              <h3 className="text-xs sm:text-sm font-black text-white flex items-center gap-2 mt-0.5">
                <span>{editingInvoiceId ? `تعديل بيانات الوصل: ${customInvoiceNumber}` : 'إدخال بيانات وإصدار الوصل النهائي من صفحة واحدة لتفادي الأخطاء'}</span>
              </h3>
            </div>
          </div>

          <div className="p-5 sm:p-6 md:p-8 space-y-6">
            
            {/* SECTION 1: GUEST AND ROOM MAPPING */}
            <div className="space-y-4">
              <div className="border-b-2 border-[#0b3c5d]/20 pb-2 mb-4">
                <h4 className="text-xs sm:text-sm font-black text-[#0b3c5d] dark:text-amber-100 flex items-center gap-1.5">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-[#0b3c5d] text-white text-[10px] font-bold">1</span>
                  <span>معلومات المستفيد وتعيين الغرفة (Guest Selection & Room)</span>
                </h4>
                <p className="text-[10px] text-gray-500 mt-0.5">اختر نمط الفاتورة (فردي أو متعدد)، ثم حدد المستفيد من النزلاء المقيمين حالياً أو اكتب بياناته يدوياً.</p>
              </div>

                {/* Primary Choice: Individual Booking vs Multi-room Booking */}
                <div className="bg-[#cca43b]/5 dark:bg-[#cca43b]/2 p-3 rounded-2xl border-2 border-[#cca43b]/40 flex flex-col md:flex-row items-center justify-between gap-3 shadow-inner">
                  <div className="text-right flex-1">
                    <span className="text-[11px] font-extrabold text-[#0b3c5d] dark:text-amber-300 block">🪜 نمط الوصل المحاسبي المطلوب:</span>
                    <span className="text-[9.5px] text-gray-500 dark:text-gray-400">حدد ما إذا كان الدفع مخصصاً لحجرة واحدة فقط أو لعدة غرف بتصنيفات وأسعار مختلفة.</span>
                  </div>
                   <div className="flex flex-wrap gap-2 w-full md:w-auto shrink-0 justify-center">
                    <button
                      type="button"
                      onClick={() => { setInvoiceType('individual'); }}
                      className={`flex-1 md:flex-initial px-3 py-2 rounded-xl text-xs font-black transition-all cursor-pointer border flex items-center justify-center gap-1.5 ${
                        invoiceType === 'individual'
                          ? 'bg-[#0b3c5d] text-white border-[#0b3c5d] shadow'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <span>وصل غرفة واحدة (فردي)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setInvoiceType('group'); }}
                      className={`flex-1 md:flex-initial px-3 py-2 rounded-xl text-xs font-black transition-all cursor-pointer border flex items-center justify-center gap-1.5 ${
                        invoiceType === 'group'
                          ? 'bg-amber-500 text-slate-950 border-amber-500 shadow font-extrabold'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <span>وصل غرف متعددة (متعدد)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setInvoiceType('service_only'); }}
                      className={`flex-1 md:flex-initial px-3 py-2 rounded-xl text-xs font-black transition-all cursor-pointer border flex items-center justify-center gap-1.5 ${
                        invoiceType === 'service_only'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow font-extrabold'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <span>خدمات مرافق / مطعم (دون غرفة)</span>
                    </button>
                  </div>
                </div>

                {/* Sub-Switch: Existing registered active guest vs Manual free text info */}
                <div className="grid grid-cols-2 gap-2 bg-slate-50 dark:bg-slate-900/50 p-1 rounded-xl border border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setIsManualGuestEntry(false);
                      setSelectedGuestIds([]);
                    }}
                    className={`py-2 text-xs font-black rounded-lg transition-colors cursor-pointer ${
                      !isManualGuestEntry 
                        ? 'bg-[#0b3c5d] text-white shadow-sm' 
                        : 'text-gray-600 dark:text-gray-400 hover:text-slate-900'
                    }`}
                  >
                    زبائن مقيمين حالياً
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsManualGuestEntry(true);
                      setSelectedGuestIds([]);
                    }}
                    className={`py-2 text-xs font-black rounded-lg transition-colors cursor-pointer ${
                      isManualGuestEntry 
                        ? 'bg-[#0b3c5d] text-white shadow-sm' 
                        : 'text-gray-600 dark:text-gray-400 hover:text-slate-900'
                    }`}
                  >
                    كتابة زبون جديد يدوياً
                  </button>
                </div>

                {!isManualGuestEntry ? (
                  // GUEST CARD GRID WITH SEARCH FOR PHONES
                  <div className="space-y-3">
                    <div className="flex gap-2 items-center">
                      <span className="text-[10px] font-black text-slate-500 shrink-0">أدخل اسم النزيل للبحث السريع:</span>
                      
                      {/* Guest Search bar */}
                      <div className="relative flex-1">
                        <input
                          type="text"
                          value={guestSearchTerm}
                          onChange={(e) => setGuestSearchTerm(e.target.value)}
                          placeholder="ابحث باسم النزيل أو الغرفة..."
                          className="w-full text-xs py-1.5 px-3 pr-8 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-white bg-slate-55 dark:bg-slate-950 focus:outline-none focus:border-[#cca43b] font-bold"
                        />
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5" />
                      </div>
                    </div>

                    {/* SELECT GUEST TILES GRID */}
                    {activeUnpaidGuests.length === 0 ? (
                      <div className="text-center p-6 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-[11px] text-amber-600 bg-amber-500/5 font-extrabold">
                        لا يوجد نزلاء مقيمين ومطابقين حالياً. يرجى تصفير البحث أو النقر على "كتابة زبون يدوياً" في الأعلى.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[220px] overflow-y-auto p-1 border border-slate-100 dark:border-slate-800 rounded-2xl bg-slate-50 dark:bg-slate-900/10">
                        {activeUnpaidGuests.map((g) => {
                          const isSelected = selectedGuestIds.includes(g.id);
                          return (
                            <div
                              key={g.id}
                              onClick={() => handleToggleGuestSelection(g.id)}
                              className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex items-center justify-between ${
                                isSelected 
                                  ? 'bg-[#0b3c5d] text-white border-[#0b3c5d]' 
                                  : 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white border-slate-200 dark:border-slate-800 hover:border-slate-350'
                              }`}
                            >
                              <div className="space-y-0.5 text-right flex-1">
                                <span className={`text-[9px] font-black px-1.5 py-0.2 rounded font-mono ${isSelected ? 'bg-amber-400/20 text-amber-300' : 'bg-[#0b3c5d]/5 text-slate-655'}`}>
                                  غرفة {g.roomNumber}
                                </span>
                                <h5 className="text-xs font-black truncate max-w-[150px] mt-0.5">{g.firstNameAr} {g.lastNameAr}</h5>
                                <p className={`text-[8.5px] ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>دخل: {formatDateDMY(g.checkInDate)}</p>
                              </div>
                              <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${isSelected ? 'bg-amber-400 border-amber-400' : 'border-slate-300 bg-transparent'}`}>
                                {isSelected && <div className="w-1.5 h-1.5 bg-slate-900 rounded-full"></div>}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  // MANUAL INPUT
                  <div className="space-y-4">
                    {/* PAYER TYPE SELECTION (COMPANIES OR INDIVIDUALS) */}
                    <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-150 dark:border-slate-800">
                      <label className="block text-slate-800 dark:text-slate-200 font-extrabold text-xs mb-2">تصنيف الفئة والمسدد للوصل المالي</label>
                      <div className="grid grid-cols-2 gap-2 max-w-sm">
                        <button
                          type="button"
                          onClick={() => setPayerType('individual')}
                          className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                            payerType === 'individual' 
                              ? 'bg-[#0b3c5d] text-white border-[#0b3c5d] shadow-sm' 
                              : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          اسم النزيل (فردي)
                        </button>
                        <button
                          type="button"
                          onClick={() => setPayerType('company')}
                          className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                            payerType === 'company' 
                              ? 'bg-[#0b3c5d] text-white border-[#0b3c5d] shadow-sm' 
                              : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          شركة أو مؤسسة (أعمال)
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {payerType === 'individual' ? (
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-slate-800 dark:text-slate-200 font-extrabold text-[11px] mb-1">الاسم الكامل للنزيل المستفيد</label>
                          <input
                            type="text"
                            value={customGuestNames}
                            onChange={(e) => setCustomGuestNames(e.target.value)}
                            placeholder="مثال: صالح دودر"
                            className="w-full text-xs py-2 px-3.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:border-[#cca43b] focus:outline-none font-bold bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                            required={isManualGuestEntry && payerType === 'individual'}
                          />
                        </div>
                      ) : (
                        <div className="col-span-2 sm:col-span-1 font-sans">
                          <label className="block text-slate-800 dark:text-slate-200 font-extrabold text-[11px] mb-1">اسم الشركة أو المؤسسة المسددة للوصل</label>
                          <input
                            type="text"
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                            placeholder="مثال: مؤسسة سونلغاز الوطنية / شركة موبيليس"
                            className="w-full text-xs py-2 px-3.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:border-[#cca43b] focus:outline-none font-bold bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                            required={isManualGuestEntry && payerType === 'company'}
                          />
                        </div>
                      )}

                      {invoiceType !== 'group' && invoiceType !== 'service_only' && (
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-slate-800 dark:text-slate-200 font-extrabold text-[11px] mb-1">رقم الغرفة المعينة</label>
                          <select
                            value={roomNumber}
                            onChange={(e) => setRoomNumber(e.target.value)}
                            className="w-full text-xs py-2 px-3.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:border-[#cca43b] focus:outline-none font-sans bg-white dark:bg-slate-950 text-slate-900 dark:text-white cursor-pointer"
                            required={invoiceType !== 'group' && invoiceType !== 'service_only'}
                          >
                            <option value="" disabled>اختر الغرفة...</option>
                            {HOTEL_ROOMS_DYNAMIC.map((room) => (
                              <option key={room.id} value={room.id}>
                                غرفة {room.id} ({room.type})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {payerType === 'individual' ? (
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-slate-800 dark:text-slate-200 font-extrabold text-[11px] mb-1">رقم وثيقة التعريف للنزيل (اختياري)</label>
                          <input
                            type="text"
                            value={guestIdNumber}
                            onChange={(e) => setGuestIdNumber(e.target.value)}
                            placeholder="بطاقة تعريف / جواز السفر..."
                            className="w-full text-xs py-2 px-3.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:border-[#cca43b] focus:outline-none font-mono text-center bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                          />
                        </div>
                      ) : (
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-slate-800 dark:text-slate-200 font-extrabold text-[11px] mb-1">المعرّف الجبائي / السجل التجاري للشركة (اختياري)</label>
                          <input
                            type="text"
                            value={companyTaxId}
                            onChange={(e) => setCompanyTaxId(e.target.value)}
                            placeholder="مثال: NIF / RC / NIS..."
                            className="w-full text-xs py-2 px-3.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:border-[#cca43b] focus:outline-none font-mono text-center bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

            </div>

            {/* SECTION 2: STAY DATES & NIGHTS CALCULATION */}
            <div className="space-y-4 pt-6 border-t border-slate-105 dark:border-slate-800">
              <div className="border-b-2 border-[#0b3c5d]/20 pb-2 mb-4">
                <h4 className="text-xs sm:text-sm font-black text-[#0b3c5d] dark:text-amber-100 flex items-center gap-1.5">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-[#0b3c5d] text-white text-[10px] font-bold">2</span>
                  <span>تواريخ الإقامة وتفاصيل التسعير (Dates, Nights & Pricing)</span>
                </h4>
                <p className="text-[10px] text-gray-500 mt-0.5">يتم احتساب عدد الليالي وتكاليف الليلة تلقائياً لتقليل أخطاء الفوترة.</p>
              </div>

              {invoiceType === 'service_only' ? (
                <div className="p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/10 text-right space-y-1.5 animate-in fade-in duration-300">
                  <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 block">✔️ نمط الخدمات المباشرة نشط حالياً:</span>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed font-bold">
                    لقد حددت نمط دفع مقابل خدمة في مرافق الفندق (مثل المطعم أو المقهى أو غيرها) دون أن يكون للمستفيد غرفة محجوزة.
                    لا توجد ليالي إقامة أو تكاليف للغرف في هذا الوصل. يرجى إدراج الخدمات المستهلكة مباشرة في القسم رقم 3 بالأسفل.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Date Picker Grid */}
                  <SplitDateInput
                    label="🗓️ تاريخ الدخول للفندق / Check-In"
                    value={checkInDate}
                    onChange={(val) => setCheckInDate(val)}
                    required
                  />

                  <SplitDateInput
                    label="🏁 تاريخ المغادرة والخروج / Check-Out"
                    value={checkOutDate}
                    onChange={(val) => setCheckOutDate(val)}
                    required
                  />
                </div>

                {/* Late Checkout Toggle Option */}
                <div className="flex items-center gap-3 p-3.5 bg-rose-500/5 dark:bg-rose-950/15 border border-rose-500/20 dark:border-rose-900/30 rounded-2xl">
                  <input
                    type="checkbox"
                    id="lateCheckoutInvoiceToggle"
                    checked={isLateCheckout}
                    onChange={(e) => setIsLateCheckout(e.target.checked)}
                    className="w-4 h-4 text-rose-600 border-slate-300 dark:border-slate-700 rounded cursor-pointer focus:ring-rose-500 accent-rose-600 shrink-0"
                  />
                  <div className="text-right">
                    <label htmlFor="lateCheckoutInvoiceToggle" className="text-xs font-black text-rose-900 dark:text-rose-200 cursor-pointer select-none flex items-center gap-1.5">
                      ⏳ هل تأخر النزيل في الخروج والمغادرة بعد الساعة 12:30 مساءً؟
                    </label>
                    <span className="text-[9.5px] text-rose-700/85 dark:text-rose-400/80 block mt-0.5 font-bold">
                      عند التفعيل، سيتم احتساب يوم/ليلة إضافية (+1) تلقائياً في حساب الفاتورة ومجموع الليالي.
                    </span>
                  </div>
                </div>

                {/* Nights count interactive adjuster */}
                <div className="bg-[#cca43b]/5 border border-[#cca43b]/20 p-4 rounded-2xl flex flex-col sm:flex-row justify-between items-center gap-3">
                  <div className="text-right">
                    <span className="text-xs font-extrabold block text-slate-800 dark:text-slate-100">عدد الليالي الكلي المحسوب:</span>
                    <span className="text-[10px] text-gray-500 dark:text-slate-400">ناتج طرح تاريخ الدخول من تاريخ الخروج تلقائياً.</span>
                  </div>
                  {/* Touch controls for increments on mobile */}
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setNightsCount(prev => Math.max(1, prev - 1))}
                      className="w-9 h-9 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 cursor-pointer rounded-xl font-black text-sm flex items-center justify-center active:scale-90 select-none"
                    >
                      -
                    </button>
                    <span className="text-base font-black font-mono w-12 text-center text-[#cca43b]">
                      {nightsCount} ليلة
                    </span>
                    <button
                      type="button"
                      onClick={() => setNightsCount(prev => prev + 1)}
                      className="w-9 h-9 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 cursor-pointer rounded-xl font-black text-sm flex items-center justify-center active:scale-90 select-none"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* RATE PER NIGHT CONFIG OR MULTI ROOM CONFIG */}
                {invoiceType === 'group' ? (
                  <div className="space-y-4 bg-slate-50 dark:bg-slate-950/40 border border-[#cca43b]/20 p-4 rounded-2xl animate-fade-in text-right">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
                      <div>
                        <span className="text-[11px] font-black text-[#cca43b] block">قائمة تفصيل الغرف المحجوزة للمجموعة / الوفد:</span>
                        <span className="text-[9.5px] text-gray-500">أدخل أرقام الحجرات، اختر التصنيف الفعلي، وسيتم حساب الفاتورة ومطابقتها تلقائياً.</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddGroupRoom}
                        className="text-[10px] bg-amber-500 hover:bg-amber-600 text-slate-900 font-extrabold px-3 py-1.5 rounded-xl transition-all active:scale-95 cursor-pointer flex items-center gap-1 self-end sm:self-auto shadow-sm"
                      >
                        <span>إضافة تصنيف غرف آخر +</span>
                      </button>
                    </div>

                    {groupRooms.length === 0 ? (
                      <div className="text-center py-6 text-gray-400 text-xs font-bold">
                        لم يتم إضافة أي تصنيفات غرف للوفد بعد. اضغط على "+ إضافة تصنيف غرف آخر" في الأعلى لبدء التشغيل الفعلي.
                      </div>
                    ) : (
                      <div className="space-y-4 max-h-[400px] overflow-y-auto pr-1">
                        {groupRooms.map((item, index) => {
                          // Parse currently inputted room numbers
                          const selectedRoomsInRow = item.roomNumber
                            ? item.roomNumber.split(/[,\/]/).map(s => s.trim()).filter(Boolean)
                            : [];

                          // Attempt to query real physical rooms matching this type
                          const matchingPhysicalRooms = HOTEL_ROOMS_DYNAMIC.filter(r => {
                            if (!r.type || !item.roomType) return false;
                            const typeA = r.type.trim().toLowerCase();
                            const typeB = item.roomType.trim().toLowerCase();
                            return typeA === typeB || typeA.includes(typeB) || typeB.includes(typeA);
                          });

                          const sortedMatchingRooms = [...matchingPhysicalRooms].sort((a, b) => {
                            const numA = parseInt(a.id, 10);
                            const numB = parseInt(b.id, 10);
                            if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
                            return a.id.localeCompare(b.id);
                          });

                          return (
                            <div key={item.id} className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm relative hover:border-[#cca43b]/40 transition-colors space-y-3">
                              <div className="flex justify-between items-center pb-2 border-b border-dashed border-slate-100 dark:border-slate-800/60">
                                <span className="text-[11px] font-black text-[#0b3c5d] dark:text-amber-400 bg-[#0b3c5d]/5 dark:bg-slate-950 px-2 py-0.5 rounded-lg">البند #{index + 1}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveGroupRoom(item.id)}
                                  className="p-1 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg transition-colors cursor-pointer"
                                  title="حذف هذا التصنيف"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="grid grid-cols-12 gap-3 items-end">
                                {/* Room Type Selector */}
                                <div className="col-span-12 sm:col-span-4">
                                  <label className="text-[10px] font-black text-slate-500 block mb-1 text-right">تصنيف الغرفة</label>
                                  <select
                                    value={item.roomType}
                                    onChange={(e) => {
                                      const nextType = e.target.value;
                                      // If we change type, update state
                                      handleUpdateGroupRoom(item.id, { roomType: nextType, roomNumber: '' });
                                    }}
                                    className="w-full text-xs py-2 px-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-right font-bold text-slate-900 dark:text-white rounded-lg cursor-pointer focus:border-[#cca43b]"
                                  >
                                    {uniqueRoomTypes.map((typeOption) => (
                                      <option key={typeOption} value={typeOption}>
                                        {typeOption}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                {/* Room Number TextInput and Advanced Tag storage */}
                                <div className="col-span-12 sm:col-span-4 space-y-1.5 text-right">
                                  <div className="flex justify-between items-center px-1">
                                    <label className="text-[10px] font-black text-slate-500 block">أرقام الغرف المحددة</label>
                                    <span className="text-[9px] text-amber-500 dark:text-amber-400 font-bold">افصل بـ " / " أو ","</span>
                                  </div>

                                  {/* Interactive Tag Storage Area */}
                                  {selectedRoomsInRow.length > 0 && (
                                    <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg max-h-[70px] overflow-y-auto">
                                      {selectedRoomsInRow.map((rm, rmIdx) => (
                                        <span
                                          key={rmIdx}
                                          className="inline-flex items-center gap-1 bg-[#0b3c5d] dark:bg-[#024d38] text-white text-[9.5px] font-bold px-1.5 py-0.5 rounded shadow-sm hover:opacity-95 transition-opacity duration-150"
                                        >
                                          <span className="font-mono">{rm}</span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const nextList = selectedRoomsInRow.filter((_, i) => i !== rmIdx);
                                              const updatedStr = nextList.join(' / ');
                                              handleUpdateGroupRoom(item.id, {
                                                roomNumber: updatedStr,
                                                roomsCount: Math.max(1, nextList.length)
                                              });
                                            }}
                                            className="text-amber-400 hover:text-white hover:bg-white/10 w-3  h-3 rounded flex items-center justify-center font-bold text-[9px] transition-colors cursor-pointer"
                                            title="إزالة الغرفة"
                                          >
                                            ×
                                          </button>
                                        </span>
                                      ))}
                                    </div>
                                  )}

                                  <input
                                    type="text"
                                    value={item.roomNumber || ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      const computedCount = val.split(/[,\/]/).map(s => s.trim()).filter(Boolean).length || 1;
                                      handleUpdateGroupRoom(item.id, { roomNumber: val, roomsCount: computedCount });
                                    }}
                                    placeholder="مثال: 101 / 102"
                                    className="w-full text-xs py-2 px-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-[#cca43b] text-center font-black text-slate-900 dark:text-white rounded-lg placeholder-slate-400/60 transition-colors"
                                    required
                                  />
                                </div>

                                {/* Price per Room Night */}
                                <div className="col-span-6 sm:col-span-2">
                                  <label className="text-[10px] font-black text-slate-500 block mb-1 text-right">سعر الغرفة DZD</label>
                                  <input
                                    type="number"
                                    value={item.ratePerNight || ''}
                                    onChange={(e) => handleUpdateGroupRoom(item.id, { ratePerNight: Number(e.target.value) || 0 })}
                                    className="w-full text-xs py-2 px-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center font-mono text-slate-900 dark:text-white rounded-lg font-black"
                                    required
                                  />
                                </div>

                                {/* Rooms Count */}
                                <div className="col-span-6 sm:col-span-2">
                                  <label className="text-[10px] font-black text-slate-500 block mb-1 text-right">عدد الغرف</label>
                                  <input
                                    type="number"
                                    value={item.roomsCount || 1}
                                    min={1}
                                    onChange={(e) => handleUpdateGroupRoom(item.id, { roomsCount: Math.max(1, Number(e.target.value) || 1) })}
                                    className="w-full text-xs py-2 px-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center font-black text-slate-900 dark:text-white rounded-lg"
                                    required
                                  />
                                </div>
                              </div>

                              {/* Interactive Vacant Rooms Badges (The Simple Comfort Solution) */}
                              {sortedMatchingRooms.length > 0 ? (
                                <div className="p-2.5 bg-slate-50 dark:bg-slate-950/50 rounded-xl border border-slate-150 dark:border-slate-800/60">
                                  <span className="text-[9.5px] font-black text-[#cca43b] block mb-1">
                                    الغرف الفعلية المطابقة لتصنيف "{item.roomType.split(' ')[0]}" في الفندق (انقر للتحديد المباشر والسريع):
                                  </span>
                                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                                    {sortedMatchingRooms.map(room => {
                                      const isSelected = selectedRoomsInRow.includes(room.id);
                                      const isOccupied = occupiedRoomNumbers.has(room.id);

                                      return (
                                        <button
                                          key={room.id}
                                          type="button"
                                          onClick={() => {
                                            let nextRooms = [...selectedRoomsInRow];
                                            if (isSelected) {
                                              nextRooms = nextRooms.filter(r => r !== room.id);
                                            } else {
                                              nextRooms.push(room.id);
                                            }
                                            const updatedStr = nextRooms.join(' / ');
                                            handleUpdateGroupRoom(item.id, {
                                              roomNumber: updatedStr,
                                              roomsCount: nextRooms.length || 1
                                            });
                                          }}
                                          className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold font-mono transition-all flex items-center gap-1 cursor-pointer border ${
                                            isSelected
                                              ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-sm font-black'
                                              : isOccupied
                                              ? 'bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/40 hover:bg-rose-100/50'
                                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-350'
                                          }`}
                                        >
                                          <span>{room.id}</span>
                                          <span className="text-[8px] opacity-75">
                                            {isSelected ? '✓' : isOccupied ? '🔴 مشغولة' : '🟢 شاغرة'}
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              ) : (
                                <div className="text-[9.5px] text-gray-400 text-right">
                                  ℹ️ لم يتم العثور على أرقام غرف مسجلة مسبقاً في إعدادات الفندق لهذا التصنيف. يمكنك كتابتها بحرية يدوياً في خانة "أرقام الغرف".
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Group Total Dynamic calculation */}
                    <div className="text-right text-[11px] font-bold text-slate-650 dark:text-slate-300">
                      المجموع الكلي للغرف في الليلة الواحدة: <span className="font-mono text-[#0B3C5D] dark:text-amber-400 bg-[#0B3C5D]/5 dark:bg-slate-900 px-2 py-1 rounded-lg font-extrabold">{groupRooms.reduce((sum, r) => sum + (r.ratePerNight * r.roomsCount), 0).toLocaleString()} DZD</span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 pb-1">
                    <label className="block text-slate-700 dark:text-slate-300 font-extrabold text-[11.5px]">سعر الليلة الواحدة للغرفة يدوياً / Room Rate per Night (Manual)</label>

                    {/* Quick Preset Rates Buttons */}
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {quickRates.map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setRatePerNight(rate)}
                          className={`text-[10px] px-2.5 py-1.5 rounded-xl border font-black transition-all cursor-pointer ${
                            ratePerNight === rate
                              ? 'bg-[#cca43b] text-slate-950 border-[#cca43b] shadow-sm'
                              : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-350 border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          {rate} د.ج
                        </button>
                      ))}
                    </div>

                    {/* Manual Typewriter rate */}
                    <div className="relative mt-2">
                      <input
                        type="number"
                        value={ratePerNight || ''}
                        onChange={(e) => setRatePerNight(Number(e.target.value) || 0)}
                        placeholder="أدخل سعر الليلة يدوياً..."
                        step={100}
                        className="w-full text-xs py-3 px-3.5 border border-slate-300 dark:border-slate-700 focus:border-[#cca43b] focus:outline-none rounded-xl font-mono text-center text-slate-900 dark:text-white bg-white dark:bg-slate-950 font-black"
                        required
                      />
                      <span className="absolute left-3.5 top-3 text-[10px] text-gray-505 dark:text-gray-400 font-bold uppercase pointer-events-none">د.ج / ليلة</span>
                    </div>
                  </div>
                )}
                </>
              )}
            </div>

            {/* SECTION 3: SERVICES AND PAYMENT MANAGEMENT */}
            <div className="space-y-4 pt-6 border-t border-slate-105 dark:border-slate-800">
              <div className="border-b-2 border-[#0b3c5d]/20 pb-2 mb-4">
                <h4 className="text-xs sm:text-sm font-black text-[#0b3c5d] dark:text-amber-100 flex items-center gap-1.5">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-[#0b3c5d] text-white text-[10px] font-bold">3</span>
                  <span>الخدمات الملحقة، الضرائب والدفوعات (Services, Taxes & Final Payment)</span>
                </h4>
                <p className="text-[10px] text-gray-500 mt-0.5">أدرج أي وجبات أو مشروبات إضافية مستهلكة، وحدد طريقة الدفع والضرائب والقسم المالي الكاش.</p>
              </div>



                {/* ✍️ Custom dynamic accounting variables (addition/cancellation) */}
                <div className="p-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-2.5">
                  <span className="text-[10.5px] font-black text-slate-800 dark:text-amber-100 block flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5 text-[#cca43b]" />
                    <span>إضافة بند مالي أو رسوم إضافية أو تخفيض مخصص:</span>
                  </span>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="flex flex-col gap-1 text-right">
                      <span className="text-[10px] text-gray-400 font-bold dark:text-gray-500 font-sans">اسم البند أو الخدمة:</span>
                      <input
                        type="text"
                        value={newServiceName}
                        onChange={(e) => setNewServiceName(e.target.value)}
                        placeholder="مثال: مشروبات الغرفة، وجبة إضافية..."
                        className="w-full text-xs py-1.5 px-3 border border-slate-250 dark:border-slate-700 focus:border-[#cca43b] focus:ring-1 focus:ring-[#cca43b]/20 focus:outline-none rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-bold font-sans"
                      />
                    </div>
                    <div className="flex flex-col gap-1 text-right">
                      <span className="text-[10px] text-gray-400 font-bold dark:text-gray-500 font-sans">سعر الخدمة الفردي (DZD):</span>
                      <input
                        type="number"
                        value={newServiceAmount || ''}
                        onChange={(e) => setNewServiceAmount(Number(e.target.value) || 0)}
                        placeholder="مثال: 1500 أو -500"
                        className="w-full text-xs py-1.5 px-3 border border-slate-250 dark:border-slate-700 focus:border-[#cca43b] focus:ring-1 focus:ring-[#cca43b]/20 focus:outline-none rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono font-bold text-center"
                      />
                    </div>
                    <div className="flex flex-col gap-1 text-right">
                      <span className="text-[10px] text-gray-400 font-bold dark:text-gray-500 font-sans">الكمية / عدد الطلبات:</span>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          min="1"
                          value={newServiceQuantity || ''}
                          onChange={(e) => setNewServiceQuantity(Math.max(1, Number(e.target.value) || 1))}
                          placeholder="الكمية..."
                          className="flex-1 text-xs py-1.5 px-3 border border-slate-250 dark:border-slate-700 focus:border-[#cca43b] focus:ring-1 focus:ring-[#cca43b]/20 focus:outline-none rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono font-bold text-center"
                        />
                        <button
                          type="button"
                          onClick={handleAddService}
                          className="px-3.5 py-1.5 bg-[#cca43b] hover:bg-amber-600 text-slate-950 font-black text-xs rounded-xl transition duration-200 active:scale-95 cursor-pointer flex items-center gap-1 shrink-0"
                        >
                          <span>أضف</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sub-block showing added custom services */}
                {extraServices.length > 0 && (
                  <div className="space-y-1.5 max-h-[120px] overflow-y-auto border border-dashed border-slate-250 dark:border-slate-800 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/20">
                    {extraServices.map((srv) => (
                      <div key={srv.id} className="flex justify-between items-center text-[11px] bg-white dark:bg-slate-950 py-1.5 px-3 rounded-xl border border-slate-100 dark:border-slate-800">
                        <span className="font-bold text-slate-800 dark:text-slate-200 truncate pr-1 max-w-[200px]">
                          {srv.name} {srv.quantity && srv.quantity > 1 ? `(×${srv.quantity})` : ''}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[9px] text-gray-400">
                            {srv.quantity && srv.quantity > 1 ? `${srv.amount.toLocaleString()} د.ج` : ''}
                          </span>
                          <span className="font-mono font-black text-[#cca43b]">
                            {(srv.amount * (srv.quantity || 1)).toLocaleString()} د.ج
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveService(srv.id)}
                            className="bg-red-50 hover:bg-red-100 dark:bg-red-950/20 p-1 text-red-600 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Transaction details & Method */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-extrabold text-[11px] mb-1">🔢 رمز المعاملة / رقم الوصل (Transaction Code)</label>
                    <input
                      type="text"
                      value={customInvoiceNumber}
                      onChange={(e) => setCustomInvoiceNumber(e.target.value)}
                      placeholder="رقم الفاتورة أو المعاملة الحسابية..."
                      className="w-full text-xs py-2 px-3 border border-slate-300 dark:border-slate-700 rounded-xl focus:border-[#cca43b] focus:outline-none font-mono text-center bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-extrabold text-[11px] mb-1">طريقة الدفع (Payment Method)</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full text-xs py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-2 font-black text-slate-900 dark:text-white"
                    >
                      <option value="نقدي / Cash">دفع نقدي (كاش) / Cash</option>
                      <option value="بطاقة بنكية / Card">بطاقة بنكية (CIB) / Card</option>
                      <option value="شيك بنكي / Check">شيك بنكي رسمي / Check</option>
                      <option value="تحويل بنكي / Bank Transfer">تحويل بنكي أو CCP (BaridiMob)</option>
                    </select>
                  </div>
                </div>

                {/* Currency and discount row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-extrabold text-[11px] mb-1">العملة / Currency</label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as any)}
                      className="w-full text-xs py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-2 font-black text-slate-900 dark:text-white"
                    >
                      <option value="DZD">DZD - الدينار الجزائري</option>
                      <option value="USD">USD - الدولار الأمريكي</option>
                      <option value="EUR">EUR - اليورو الأوروبي</option>
                    </select>
                  </div>

                  {pageConfigs?.accounting?.showDiscountInputs !== false && (
                    <div>
                      <label className="block text-slate-700 dark:text-slate-300 font-extrabold text-[11.5px] mb-1">قيمة خصم أو تنازل / discount</label>
                      <input
                        type="number"
                        value={discount || ''}
                        onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                        placeholder="0"
                        className="w-full text-xs py-2 px-3 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-center text-rose-500 bg-white dark:bg-slate-950 font-black"
                      />
                    </div>
                  )}
                </div>

                {/* Optional Algerian Tax Toggles (Directly inside the form for flexible receipts) */}
                {pageConfigs?.accounting?.showTaxCalculation !== false && (
                  <div className="bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-150 dark:border-slate-800 space-y-3 text-right">
                    <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
                      <span className="text-[10.5px] font-black text-slate-800 dark:text-slate-200">الضرائب والرسوم المطبقة على الوصل:</span>
                      <div className="flex flex-wrap gap-4 items-center">
                        {hotelSettings?.customVatRate === 0 ? (
                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 select-none bg-slate-200/50 dark:bg-slate-800/55 px-2 py-0.5 rounded-md">
                            ضريبة (TVA): ملغاة (0%) 🚫
                          </span>
                        ) : (
                          <label className="flex items-center gap-2 text-[10.5px] font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={vatRate > 0}
                              onChange={(e) => setVatRate(e.target.checked ? (hotelSettings?.customVatRate !== undefined ? hotelSettings.customVatRate : 9) : 0)}
                              className="w-4 h-4 text-amber-500 dark:text-amber-400 rounded cursor-pointer border-slate-300"
                            />
                            <span>ضريبة القيمة المضافة (TVA {hotelSettings?.customVatRate !== undefined ? hotelSettings.customVatRate : 9}%)</span>
                          </label>
                        )}



                        {hotelSettings?.touristTaxRate === 0 ? (
                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 select-none bg-slate-200/50 dark:bg-slate-800/55 px-2 py-0.5 rounded-md">
                            الضريبة السياحية: ملغاة (0) 🚫
                          </span>
                        ) : (
                          <label className="flex items-center gap-2 text-[10.5px] font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={enableTouristTax}
                              onChange={(e) => {
                                setEnableTouristTax(e.target.checked);
                                if (e.target.checked && touristTax === 0) {
                                  setTouristTax(hotelSettings?.touristTaxRate || 0);
                                }
                              }}
                              className="w-4 h-4 text-amber-500 dark:text-amber-400 rounded cursor-pointer border-slate-300"
                            />
                            <span>الضريبة السياحية (Taxe de séjour)</span>
                          </label>
                        )}
                      </div>
                    </div>
 
                    {enableTouristTax && (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3.5 animate-fadeIn">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-1">قيمة الضريبة السياحية لكل ليلة ({currency}):</label>
                          <input
                            type="number"
                            value={touristTax}
                            onChange={(e) => setTouristTax(Number(e.target.value) || 0)}
                            placeholder="0"
                            className="w-full text-xs py-1.5 px-3 border border-slate-300 dark:border-slate-850 rounded-xl font-mono text-center bg-white dark:bg-slate-950 text-slate-800 dark:text-white font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-1">طريقة احتساب الضريبة السياحية المتطورة:</label>
                          <select
                            value={invoiceTouristTaxBasis}
                            onChange={(e) => setInvoiceTouristTaxBasis(e.target.value as 'guest' | 'room')}
                            className="w-full text-xs py-1.5 px-3 border border-slate-300 dark:border-slate-850 rounded-xl bg-white dark:bg-slate-950 text-slate-800 dark:text-white font-bold cursor-pointer"
                          >
                            <option value="guest">بناءً على نوع وتصنيف الغرفة (فردية = 1ش، زوجية = 2ش، ثلاثية = 3ش...)</option>
                            <option value="room">بناءً على عدد الغرف المحجوزة في الوصل</option>
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Notes and Receptionist */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-extrabold text-[11px] mb-1">ملاحظات التسجيل والظرف المالي</label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="مثال: تم الإعفاء من الفطور / حجز نقدي مستعجل..."
                      className="w-full text-xs py-2 px-3 border border-slate-300 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-950 text-slate-800 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 font-extrabold text-[11px] mb-1">موظّف الاستقبال المسؤول (Issuer)</label>
                    <input
                      type="text"
                      value={receptionistName}
                      onChange={(e) => {
                        setReceptionistName(e.target.value);
                        localStorage.setItem('last_receptionist_name', e.target.value);
                      }}
                      placeholder="اسم موظف الاستقبال المسؤول..."
                      className="w-full text-xs py-2 px-3 border border-slate-300 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-950 text-slate-800 dark:text-white"
                    />
                    {/* Quick choose badges */}
                    {profiles && profiles.length > 0 ? (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {profiles.map(p => (
                          <button
                            key={p.username}
                            type="button"
                            onClick={() => {
                              const name = p.fullName || p.username;
                              setReceptionistName(name);
                              localStorage.setItem('last_receptionist_name', name);
                            }}
                            className={`text-[9px] px-2 py-0.5 rounded-full border transition-all cursor-pointer ${
                              receptionistName === (p.fullName || p.username)
                                ? 'bg-[#cca43b]/20 text-[#cca43b] border-[#cca43b]'
                                : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-350'
                            }`}
                          >
                            {p.fullName || p.username}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {['الاستقبال الرئيسية', 'أحمد', 'محمد', 'سليم'].map((name) => (
                          <button
                            key={name}
                            type="button"
                            onClick={() => {
                              setReceptionistName(name);
                              localStorage.setItem('last_receptionist_name', name);
                            }}
                            className={`text-[9px] px-2 py-0.5 rounded-full border transition-all cursor-pointer ${
                              receptionistName === name
                                ? 'bg-[#cca43b]/20 text-[#cca43b] border-[#cca43b]'
                                : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-350'
                            }`}
                          >
                            {name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* FINAL CASH COUNTER BAR & PAY FULL (Very tap-friendly) */}
                <div className="bg-slate-950 text-white rounded-2xl p-4 border border-amber-600/30 space-y-3 shadow-inner">
                  <div className="flex justify-between items-center border-b border-white/5 pb-2">
                    <span className="text-xs text-slate-400 font-bold">الحساب النهائي المطلوب:</span>
                    <span className="font-mono text-lg font-black text-amber-400">{formatMoney(derivedTotal, currency)}</span>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="flex-1">
                      <label className="block text-slate-350 text-[10.5px] font-bold mb-1 col-span-2">المبلغ المالي المودع كاش (Cash Paid)</label>
                      <div className="relative">
                        <input
                          type="number"
                          value={amountPaid || ''}
                          onChange={(e) => {
                            setAmountPaid(Number(e.target.value) || 0);
                            setIsAmountPaidOverridden(true);
                          }}
                          placeholder="مثال: 12000"
                          className="w-full text-sm py-2 px-3 pl-12 rounded-xl font-mono text-white bg-slate-900 border border-slate-800 font-black text-center focus:border-[#cca43b] focus:outline-none"
                        />
                        <span className="absolute left-2.5 top-2.5 text-[9px] bg-[#cca43b] text-slate-950 font-black px-1.5 py-0.5 rounded leading-none">
                          {currency}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handlePayFull}
                      className="px-4 py-2 bg-amber-500 text-slate-950 rounded-xl font-black text-xs cursor-pointer active:scale-95 transition-all text-center h-10 mt-0 sm:mt-5 self-stretch sm:self-auto flex items-center justify-center gap-1 shadow"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      كامل المبلغ الكلي
                    </button>

                  </div>

                  {/* Dynamic remaining debt preview */}
                  {derivedTotal - amountPaid > 0 && (
                    <div className="flex justify-between items-center text-xs pt-1.5 border-t border-white/5 font-extrabold text-[#fda4af]">
                      <span>الديون المتبقية في الذمة:</span>
                      <span className="font-mono tracking-wider">{formatMoney(derivedTotal - amountPaid, currency)}</span>
                    </div>
                  )}
                  {amountPaid >= derivedTotal && derivedTotal > 0 && (
                    <div className="flex items-center gap-1 text-[10.5px] font-black text-[#34d399] pt-1">
                      <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>تأكيد: الفاتورة مدفوعة ومبرأ ذمتها بالكامل نقداً!</span>
                    </div>
                  )}
                </div>

            </div>

            {/* Form submission controls with cancel & submit action */}
            <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 pt-6 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={handleResetForm}
                className="px-5 py-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-gray-500 font-bold text-xs rounded-xl flex items-center justify-center gap-1 transition-colors cursor-pointer"
              >
                <span>إلغاء وإغلاق النموذج</span>
              </button>

              <button
                type="submit"
                className="px-8 py-3 bg-[#cca43b] hover:bg-[#b08b30] text-slate-950 font-black text-xs rounded-xl cursor-pointer shadow-md transition-all active:scale-95 text-center flex items-center justify-center"
              >
                {editingInvoiceId ? 'حفظ التعديلات وتحديث الوصل الحسابي' : 'حفظ وإصدار الوصل النهائي والطباعة'}
              </button>
            </div>

          </div>
        </form>
      )}

      {/* SEARCH AND LEDGER INVOICES LIST (GORGEOUS PHONE FRIENDLY CARDS) */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm overflow-hidden">
        
        {/* Ledger Toolbar */}
        <div className="p-5 bg-slate-50 dark:bg-slate-900 border-b border-slate-150 dark:border-slate-800 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="bg-[#0b3c5d] p-2.5 rounded-xl text-white shrink-0 shadow-inner">
              <ClipboardList className="w-4.5 h-4.5 text-amber-400" />
            </div>
            <div>
              <span className="text-xs font-black text-slate-900 dark:text-white block">سجل الفواتير والوصولات الصادرة</span>
              <span className="text-[10px] text-gray-500 font-bold">تتبع مدفوعات الغرف والديون المستردة تدريجياً.</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {/* Search */}
            <div className="relative">
              <input 
                type="text" 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ابحث بالغرفة، النزيل، أو رقم الوصل..."
                className="w-full sm:w-60 py-2 pr-9 pl-3 border border-slate-300 dark:border-slate-750 focus:border-[#cca43b] focus:outline-none rounded-xl text-xs font-medium bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5" />
            </div>

            {/* Filter Buttons */}
            <div className="flex bg-white dark:bg-slate-950 border border-slate-250 dark:border-slate-800 p-0.5 rounded-xl justify-between">
              {(['all', 'paid', 'partial', 'unpaid'] as const).map((stat) => (
                <button 
                  key={stat}
                  onClick={() => setFilterStatus(stat)}
                  className={`px-3 py-1.5 text-[9.5px] font-black rounded-lg transition-colors cursor-pointer ${
                    filterStatus === stat 
                      ? 'bg-[#0b3c5d] text-white shadow' 
                      : 'text-[#4b5563] dark:text-gray-400 hover:text-slate-950'
                  }`}
                >
                  {stat === 'all' ? 'الكل' : stat === 'paid' ? 'مدفوع' : stat === 'partial' ? 'جزئي' : 'دين'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Advanced Period Date Filter & Exporter Row */}
        <div className="px-5 py-3.5 bg-slate-50/50 dark:bg-slate-900/40 border-b border-slate-150 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-right">
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-gray-400 font-bold shrink-0">
              <Calendar className="w-4 h-4 text-slate-400" />
              <span>الفلترة بالفترة المحددة:</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <input 
                type="date"
                value={dateFilterStart}
                onChange={(e) => setDateFilterStart(e.target.value)}
                className="px-2 py-1.5 border border-slate-200 dark:border-slate-800 rounded-lg text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-[#cca43b]"
              />
              <span className="text-[10px] text-gray-400 font-bold">إلى</span>
              <input 
                type="date"
                value={dateFilterEnd}
                onChange={(e) => setDateFilterEnd(e.target.value)}
                className="px-2 py-1.5 border border-slate-200 dark:border-slate-800 rounded-lg text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-[#cca43b]"
              />
              {(dateFilterStart || dateFilterEnd) && (
                <button
                  type="button"
                  onClick={() => { setDateFilterStart(''); setDateFilterEnd(''); }}
                  className="text-[9px] font-black text-rose-500 hover:text-rose-600 bg-rose-500/10 px-2 py-1 rounded-lg cursor-pointer"
                >
                  إلغاء ❌
                </button>
              )}
            </div>
          </div>
          

        </div>

        {/* INVOICE CARD ITEMS (COMPACT AND POLISHED FOR MOBILES) */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-[#111827]">
          {filteredInvoices.length === 0 ? (
            <div className="py-12 text-center text-slate-400 font-extrabold text-xs space-y-1.5">
              <span className="text-2xl block">📭</span>
              <span className="block text-gray-500">سجل المعاملات الحسابية خالٍ من أي وصولات مطابقة للبحث.</span>
            </div>
          ) : (
            filteredInvoices.map((inv) => (
              <div key={inv.id} className="p-4 sm:p-5 hover:bg-slate-50/50 dark:hover:bg-slate-900/10 transition-colors flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4">
                
                {/* Visual Content Block */}
                <div className="flex items-start gap-3 text-right">
                  <div className="bg-slate-150 dark:bg-slate-900 px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col items-center justify-center shrink-0 w-13 font-mono">
                    <span className="text-[7.5px] text-gray-550 dark:text-gray-400 uppercase font-black leading-none">الغرفة</span>
                    <span className="text-sm font-black text-slate-905 dark:text-white mt-1 leading-none">{inv.roomNumber}</span>
                  </div>

                  <div className="space-y-1 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[9px] font-mono text-[#0b3c5d] dark:text-amber-200 bg-slate-100 dark:bg-slate-850 px-1.5 py-0.5 rounded font-black">{inv.invoiceNumber}</span>
                      
                      <span className={`text-[8.5px] px-2 py-0.5 rounded-full font-black border uppercase tracking-wider ${
                        inv.paymentStatus === 'paid' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' :
                        inv.paymentStatus === 'partial' ? 'bg-amber-50 text-amber-800 border-amber-200' :
                        'bg-rose-50 text-rose-800 border-rose-200'
                      }`}>
                        {inv.paymentStatus === 'paid' ? 'خالص بالكامل 🟢' : inv.paymentStatus === 'partial' ? 'مدفوع جزئياً 🟡' : 'قيد الديون / دين 🔴'}
                      </span>
                    </div>

                    <h4 className="text-[12px] font-black text-slate-900 dark:text-slate-100">
                      {inv.guestNames.join(' و ')}
                    </h4>

                    <div className="text-[10px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5 font-sans">
                      <span className="flex items-center gap-0.5">إقامة: {inv.nightsCount} ليالي</span>
                      <span>• ({formatDateDMY(inv.checkInDate)} ← {formatDateDMY(inv.checkOutDate)})</span>
                    </div>

                    {inv.notes && (
                      <p className="text-[10px] text-amber-600 dark:text-amber-400 font-bold bg-amber-500/5 px-2 py-0.5 rounded border border-amber-400/10 w-fit">
                        {inv.notes}
                      </p>
                    )}

                    {/* Tax Breakdown tags */}
                    <div className="text-[9px] text-[#cca43b] mt-1.5 flex flex-wrap gap-1.5">
                      {inv.vatRate !== undefined && inv.vatRate > 0 && (
                        <span className="bg-[#cca43b]/10 px-1.5 py-0.5 rounded font-black">TVA {inv.vatRate}%: +{formatMoney(inv.vatAmount || 0, inv.currency)}</span>
                      )}
                      {inv.stampDuty !== undefined && inv.stampDuty > 0 && (
                        <span className="bg-amber-500/10 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 rounded font-black">طابع: +{formatMoney(inv.stampDuty, inv.currency)}</span>
                      )}
                      {inv.touristTax !== undefined && inv.touristTax > 0 && (
                        <span className="bg-indigo-505 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded font-black">الضريبة السياحية: +{formatMoney(getInvoiceTouristTaxTotal(inv), inv.currency)}</span>
                      )}
                    </div>

                    {/* Sequential Payment Logs */}
                    {inv.paymentLogs && inv.paymentLogs.length > 0 && (
                      <div className="mt-2.5 bg-slate-50 dark:bg-slate-900/65 border border-slate-100 dark:border-slate-800 rounded-2xl p-2.5 space-y-1.5 text-right font-sans">
                        <div className="text-[8.5px] font-black text-slate-500 flex justify-between tracking-wide select-none">
                          <span>تواريخ الدفوعات والأقساط المسددة:</span>
                          <span>القيمة المستلمة</span>
                        </div>
                        {inv.paymentLogs.map((log) => (
                          <div key={log.id} className="text-[9px] text-slate-700 dark:text-slate-350 flex justify-between items-center border-t border-slate-100 dark:border-slate-800/80 pt-1 font-mono">
                            <span className="text-gray-400 font-sans">{new Date(log.timestamp).toLocaleDateString('ar-DZ')} {new Date(log.timestamp).toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'})}</span>
                            <span className="font-black text-emerald-600 dark:text-emerald-400">+{formatMoney(log.amount, inv.currency)} <span className="text-[8px] text-gray-400 font-sans">({log.paymentMethod})</span></span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Interactive Area (Optimized tap targets) */}
                <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-t-0 border-slate-100 dark:border-slate-800 pt-3 md:pt-0">
                  <div className="text-right sm:text-left md:text-right">
                    <span className="text-[8px] text-gray-400 block font-bold">الحساب النقدي (المدفوع / الكلي)</span>
                    <span className="text-[12.5px] font-mono font-black text-slate-900 dark:text-white mt-0.5 block leading-none">
                      {formatMoney(inv.amountPaid, inv.currency)} / <span className="text-amber-505">{formatMoney(inv.total, inv.currency)}</span>
                    </span>
                  </div>

                  {/* Actions logs row */}
                  <div className="flex items-center gap-2">
                    {inv.paymentStatus !== 'paid' && (
                      <button 
                        type="button"
                        onClick={() => {
                          setPayingInvoice(inv);
                          setPaymentAmount(Math.max(0, inv.total - inv.amountPaid));
                          setPaymentMethodForLog('نقدي / Cash');
                          setReceptionistNameForLog(inv.receptionistName || '');
                          setNotesForLog('');
                        }}
                        className="p-2.5 text-emerald-600 dark:text-emerald-400 hover:text-white dark:hover:text-slate-950 hover:bg-emerald-600 dark:hover:bg-emerald-450 border border-slate-200 dark:border-slate-800 rounded-xl transition-all shadow-sm flex items-center justify-center cursor-pointer active:scale-95 text-xs font-black gap-1.5"
                        title="تسجيل دفعة إضافية (قسط)"
                      >
                        <Coins className="w-4 h-4" />
                        <span className="text-[10px] hidden lg:inline">تسجيل دفعة</span>
                      </button>
                    )}

                    <button 
                      onClick={() => handleEditInvoice(inv)}
                      className="p-2.5 text-[#0b3c5d] dark:text-sky-450 hover:text-white dark:hover:text-slate-950 hover:bg-[#0b3c5d] dark:hover:bg-sky-400 border border-slate-200 dark:border-slate-800 rounded-xl transition-all shadow-sm flex items-center justify-center cursor-pointer active:scale-95 text-xs font-black gap-1.5"
                      title="تعديل الوصل الحسابي"
                    >
                      <Edit3 className="w-4 h-4" />
                      <span className="text-[10px] hidden lg:inline">تعديل</span>
                    </button>

                    <button 
                      onClick={() => setPrintingInvoice(inv)}
                      className="p-2.5 text-[#cca43b] dark:text-amber-400 hover:text-white dark:hover:text-[#111827] hover:bg-[#cca43b] dark:hover:bg-amber-400 border border-slate-200 dark:border-slate-800 rounded-xl transition-all shadow-sm flex items-center justify-center cursor-pointer active:scale-95 text-xs font-black gap-1.5"
                    >
                      <Printer className="w-4 h-4" />
                      <span className="text-[10px] hidden sm:inline">معاينة وطباعة الوصل</span>
                    </button>
                    
                    <button 
                      onClick={() => handleDeleteInvoice(inv.id)}
                      className="p-2.5 text-red-600 hover:text-white hover:bg-red-600 border border-slate-201 dark:border-slate-800 rounded-xl transition-all shadow-sm flex items-center justify-center cursor-pointer active:scale-95"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

              </div>
            ))
          )}
        </div>
      </div>

      {/* 🖨️ PROFESSIONAL PRINT-READY CHRONOLOGICAL FINANCIAL STATEMENT */}
      {isPrintingLedger && createPortal(
        <div id="print-ledger" className="fixed inset-0 bg-white text-black z-[9999] p-[20mm] font-sans text-right overflow-auto select-text" dir="rtl">
          {/* Logo & Header */}
          <div className="flex justify-between items-center pb-5 border-b-2 border-slate-900 mb-6">
            <div>
              <h1 className="text-xl font-black text-slate-900 leading-none">{hotelSettings?.hotelNameAr || 'فندق او مرقد'}</h1>
              <span className="text-[10px] tracking-widest text-[#cca43b] block mt-1 uppercase font-mono font-black">{hotelSettings?.hotelNameEn || 'HOTEL OR SHRINE'}</span>
              <p className="text-[10px] text-slate-500 mt-1">قسم المراجعة المالية والحسابات العامة ❖ الهاتف: {hotelSettings?.hotelPhone || '029-XX-XX-XX'}</p>
            </div>
            <div className="text-left">
              <h2 className="text-sm font-black text-slate-850">كشف حركة الخزينة والصندوق للفترة المحددة</h2>
              <p className="text-[10px] text-slate-500 mt-1">
                تاريخ الإصدار: {new Date().toLocaleDateString('ar-DZ')} - الساعة: {new Date().toLocaleTimeString('ar-DZ')}
              </p>
              <span className="text-[9px] bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md font-bold mt-2 inline-block">
                الفترة: {transDateFilter === 'all' ? 'كل الأوقات والسجلات' : transDateFilter === 'today' ? 'اليوم' : transDateFilter === 'yesterday' ? 'أمس' : transDateFilter === 'week' ? 'آخر 7 أيام' : transDateFilter === 'month' ? 'الشهر الحالي' : `من ${transStartDate} إلى ${transEndDate}`}
              </span>
            </div>
          </div>

          {/* Summary Cards Grid */}
          <div className="grid grid-cols-3 gap-4 border border-slate-300 p-4 rounded-xl mb-6 bg-slate-50">
            <div>
              <span className="text-[10px] text-slate-500 block font-bold">إجمالي مقبوضات النزلاء (الغرف):</span>
              <strong className="text-slate-900 font-mono text-sm">{(ledgerStats.roomRevenue).toLocaleString()} د.ج</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block font-bold">إجمالي الإيرادات الفرعية الأخرى:</span>
              <strong className="text-slate-900 font-mono text-sm">{(ledgerStats.filtered.income).toLocaleString()} د.ج</strong>
            </div>
            <div>
              <span className="text-[10px] text-rose-600 block font-bold">إجمالي الأعباء والإنفاق للفترة:</span>
              <strong className="text-rose-600 font-mono text-sm">{(ledgerStats.filtered.totalExpenses).toLocaleString()} د.ج</strong>
            </div>
            <div className="col-span-3 border-t border-slate-300 pt-3 flex justify-between items-center">
              <span className="text-xs font-black text-slate-800">صافي التدفق النقدي للفترة الحالية:</span>
              <strong className={`font-mono text-base ${ledgerStats.filtered.net >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                {ledgerStats.filtered.net >= 0 ? '+' : ''}{(ledgerStats.filtered.net).toLocaleString()} د.ج
              </strong>
            </div>
          </div>

          {/* Table statement */}
          <h3 className="text-xs font-black text-slate-850 mb-3 flex items-center gap-1.5">
            <span>❖ تفاصيل القيود المالية والحركات المقيدة بالصندوق:</span>
          </h3>

          <table className="w-full text-right text-[10px] font-bold border-collapse border border-slate-300 mb-8" dir="rtl">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                <th className="p-2.5 border border-slate-300 text-right">نوع الحركة</th>
                <th className="p-2.5 border border-slate-300 text-right">التصنيف وبند القيد</th>
                <th className="p-2.5 border border-slate-300 text-right">البيان والشرح التفصيلي للعملية</th>
                <th className="p-2.5 border border-slate-300 text-right">طريقة الدفع</th>
                <th className="p-2.5 border border-slate-300 text-center">تاريخ الحركة</th>
                <th className="p-2.5 border border-slate-300 text-center">المسؤول</th>
                <th className="p-2.5 border border-slate-300 text-left">القيمة بالدينار DZD</th>
              </tr>
            </thead>
            <tbody>
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-slate-400">لا توجد حركات مقيدة للفترة المحددة.</td>
                </tr>
              ) : (
                filteredTransactions.map((t) => (
                  <tr key={t.id} className="border-b border-slate-300">
                    <td className="p-2 border border-slate-300">
                      {t.type === 'income' ? 'إيراد إضافي 🟢' : t.type === 'expense' ? 'مصروف تشغيلي 🔴' : 'إنفاق استثمار مالي 🔵'}
                    </td>
                    <td className="p-2 border border-slate-300">{t.category}</td>
                    <td className="p-2 border border-slate-300 break-words max-w-[220px]">{t.description}</td>
                    <td className="p-2 border border-slate-300">{t.paymentMethod}</td>
                    <td className="p-2 border border-slate-300 text-center font-mono">{t.date}</td>
                    <td className="p-2 border border-slate-300 text-center">{t.recordedBy}</td>
                    <td className="p-2 border border-slate-300 text-left font-mono text-[10.5px]">
                      {t.type === 'income' ? `+${t.amount.toLocaleString()}` : `-${t.amount.toLocaleString()}`} د.ج
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {/* Signatures block */}
          <div className="grid grid-cols-2 gap-8 text-center pt-8 border-t border-dashed border-slate-400 mt-12">
            <div>
              <h4 className="text-xs font-black text-slate-850">إمضاء وختم مصلحة الحسابات العامة (المحاسب المالي):</h4>
              <div className="h-20 flex items-center justify-center text-[10px] text-slate-400 font-sans italic">مربع الاعتماد المحاسبي</div>
            </div>
            <div>
              <h4 className="text-xs font-black text-slate-850">توقيع ومصادقة إدارة الفندق (المدير):</h4>
              <div className="h-20 flex items-center justify-center text-[10px] text-slate-400 font-sans italic">ختم وتأشيرة المدير العام للمؤسسة</div>
            </div>
          </div>
        </div>
      , document.body)}

      {/* THEMED REALISTIC A5 HALF-PAGE OFFICIAL PRINTABLE RECEIPT MODAL */}
      {printingInvoice && createPortal(
        <div id="print-invoice-modal-backdrop" className="fixed inset-0 z-[250] bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-start p-3 sm:p-5 md:p-8 overflow-y-auto print:block print:p-0 print:bg-transparent duration-305">
          <button
            onClick={() => setPrintingInvoice(null)}
            className="fixed top-4 right-4 z-[260] bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded-full shadow-lg transition-all hover:scale-105 active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 print:hidden border border-red-500/30 text-xs font-black"
            title="إغلاق المعاينة"
          >
            <span>إغلاق المعاينة</span>
            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <div id="print-invoice-modal-container" className="print-modal-inner relative bg-slate-900 border border-slate-800/80 rounded-2xl md:rounded-3xl shadow-2xl flex flex-col lg:flex-row w-full max-w-6xl h-[95vh] lg:h-[92vh] print:h-auto overflow-hidden mt-2 lg:mt-3 print:mt-0 print:border-none print:shadow-none print:rounded-none select-text">
            
            {/* On-Screen beautiful Sticky Controls Sidebar (Hidden on print) */}
            <div className="w-full lg:w-[400px] bg-slate-900 border-b lg:border-b-0 lg:border-l border-white/10 p-5 flex flex-col justify-between print:hidden shrink-0 h-auto lg:h-full overflow-y-auto z-50">
              <div>
                {/* Main Logo & Header */}
                <div className="flex items-center gap-3 border-b border-white/10 pb-4 mb-4">
                  <div className="bg-slate-950/40 p-2.5 rounded-xl border border-white/10 shadow-inner">
                    <Receipt className="w-5 h-5 text-[#cca43b]" />
                  </div>
                  <div className="text-right font-sans">
                    <span className="font-extrabold text-[#cca43b] text-sm block leading-tight">معاينة وتخصيص الوصل المالي</span>
                    <span className="text-[10px] text-slate-400 block font-mono">FINANCIAL RECEIPT (A5 PREVIEW)</span>
                  </div>
                </div>

                {/* Quick info about current invoice */}
                <div className="bg-slate-950/50 p-3 rounded-xl border border-white/5 text-xs text-right space-y-1 mb-5 font-sans">
                  <div className="text-slate-400 text-[10px] font-bold">بيانات الوصل المالي:</div>
                  <div className="font-black text-white text-sm">
                    {printingInvoice.payerType === 'company' ? `شركة/مؤسسة: ${printingInvoice.guestNames.join(' و ')}` : `النزيل: ${printingInvoice.guestNames.join(' و ')}`}
                  </div>
                  <div className="text-[#cca43b] font-bold">رقم الغرفة: {printingInvoice.roomNumber} | رقم الوصل: {printingInvoice.invoiceNumber}</div>
                  <div className="text-emerald-400 font-bold">المبلغ الصافي: {printingInvoice.total.toLocaleString()} {printingInvoice.currency}</div>
                </div>

                {/* Print Urgent Actions */}
                <div className="space-y-3 mb-6 font-sans">
                  <button 
                    type="button"
                    onClick={() => window.print()}
                    className="w-full bg-[#cca43b] hover:bg-[#b08b30] text-slate-950 py-3.5 px-4 rounded-xl font-black transition-all shadow-md cursor-pointer text-xs md:text-sm flex items-center justify-center gap-2 active:scale-95 border border-yellow-350/20"
                  >
                    <Printer className="w-4 h-4 text-slate-950" />
                    <span>تأكيد والطباعة الفورية الرسمية</span>
                  </button>

                  {typeof window !== 'undefined' && window.self !== window.top && (
                    <button 
                      type="button"
                      onClick={() => window.open(window.location.href, '_blank')}
                      className="w-full bg-slate-800 hover:bg-slate-700/80 text-white py-3 px-4 rounded-xl font-bold transition-all border border-slate-700/50 cursor-pointer text-xs flex items-center justify-center gap-1.5 active:scale-95"
                    >
                      <span>فتح بكامل الشاشة ↗</span>
                    </button>
                  )}
                </div>

                {/* Print Size Selection */}
                <div className="border-t border-white/5 pt-4 mb-4 font-sans">
                  <h3 className="text-[#cca43b] text-[10.5px] font-black uppercase tracking-wider mb-2.5">حجم طباعة الوصل (حجم ورقة الطباعة):</h3>
                  
                  {printingInvoice.type === 'group' ? (
                    <div className="space-y-2">
                      <div className="bg-amber-950/40 border border-amber-500/20 p-2.5 rounded-xl text-[10px] text-amber-300 font-bold leading-normal text-right">
                        ⚠️ هذا الوصل مخصص لمجموعة غرف أو نزلاء (متعدد)، ولذلك يجب طباعته في الحجم الكامل (A4) تلقائياً لضمان تنسيق البنود والبيانات الممتدة بوضوح تام.
                      </div>
                      <button
                        type="button"
                        disabled
                        className="w-full py-2 px-3 rounded-xl border border-[#cca43b]/40 bg-[#cca43b]/10 text-[#cca43b] text-right flex flex-col gap-0.5 min-h-[48px] opacity-100 cursor-not-allowed"
                      >
                        <span className="font-extrabold text-[11px]">كاملة A4 (تأطير مالي كامل)</span>
                        <span className="text-[8px] text-slate-400 block leading-none">مفعل تلقائياً لوصولات المجموعات</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => setInvoicePrintSize('a6')}
                        className={`py-2 px-3 rounded-xl border text-right transition-all cursor-pointer flex flex-col gap-0.5 min-h-[48px] ${
                          invoicePrintSize === 'a6'
                            ? 'bg-[#cca43b]/15 border-[#cca43b] text-[#cca43b] shadow-inner font-extrabold'
                            : 'bg-slate-950/40 border-white/5 hover:border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        <span className="font-extrabold text-[11px]">صغير مدمج (A6)</span>
                        <span className="text-[8px] text-slate-400 block leading-none">مظهر فائق المدمج وخيار مفرغ من الملاحظات لتوفير الورق</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setInvoicePrintSize('a5')}
                        className={`py-2 px-3 rounded-xl border text-right transition-all cursor-pointer flex flex-col gap-0.5 min-h-[48px] ${
                          invoicePrintSize === 'a5'
                            ? 'bg-[#cca43b]/15 border-[#cca43b] text-[#cca43b] shadow-inner font-extrabold'
                            : 'bg-slate-950/40 border-white/5 hover:border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        <span className="font-extrabold text-[11px]">نصف صفحة عريضة (A5 - الافتراضي)</span>
                        <span className="text-[8px] text-slate-400 block leading-none">تنسيق متوازن واحترافي ممتاز للوصل الفردي</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setInvoicePrintSize('a4')}
                        className={`py-2 px-3 rounded-xl border text-right transition-all cursor-pointer flex flex-col gap-0.5 min-h-[48px] ${
                          invoicePrintSize === 'a4'
                            ? 'bg-[#cca43b]/15 border-[#cca43b] text-[#cca43b] shadow-inner font-extrabold'
                            : 'bg-slate-950/40 border-white/5 hover:border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        <span className="font-extrabold text-[11px]">كاملة A4 (تأطير مالي كامل)</span>
                        <span className="text-[8px] text-slate-400 block leading-none">مساحة واسعة جداً وتفاصيل مريحة ومقروءة</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Theme selection / Layout selection */}
                <div className="border-t border-white/5 pt-4 font-sans">
                  <h3 className="text-[#cca43b] text-[10.5px] font-black uppercase tracking-wider mb-2.5">تنسيق شكل ونموذج الوصل المالي المطبوع:</h3>
                  <div className="grid grid-cols-2 gap-2 max-h-[280px] lg:max-h-none overflow-y-auto pr-1">
                    {[
                      { id: 'classic', label: 'نموذج 1', name: 'كلاسيكي تجاري' },
                      { id: 'royal', label: 'نموذج 2', name: 'ملكي فاخر' },
                      { id: 'elegant-minimal', label: 'نموذج 3', name: 'بسيط ممتد' },
                      { id: 'zellige-accent', label: 'نموذج 4', name: 'زخرفة زليج' },
                      { id: 'desert-warmth', label: 'نموذج 5', name: 'الصحراء الدافئ' },
                      { id: 'modern-tech', label: 'نموذج 6', name: 'النموذج التقني' },
                      { id: 'retro-navy', label: 'نموذج 7', name: 'البحري التقليدي' },
                      { id: 'vintage-gold', label: 'نموذج 8', name: 'الذهبي القديم' },
                      { id: 'sleek-dark', label: 'نموذج 9', name: 'الرمادي الداكن' },
                      { id: 'corporate-blue', label: 'نموذج 10', name: 'الأزرق المؤسساتي' }
                    ].map((themeItem) => (
                      <button
                        key={themeItem.id}
                        type="button"
                        onClick={() => setInvoiceTheme(themeItem.id as any)}
                        className={`p-2.5 rounded-xl border text-right transition-all cursor-pointer flex flex-col justify-between h-[64px] ${
                          invoiceTheme === themeItem.id
                            ? 'bg-[#cca43b]/15 border-[#cca43b] text-[#cca43b] shadow-inner font-extrabold'
                            : 'bg-slate-950/40 border-white/5 hover:border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        <span className="font-extrabold text-[11px] block leading-tight">{themeItem.label}</span>
                        <span className="text-[9px] text-slate-400 block truncate">{themeItem.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Sidebar Footer with Close option */}
              <div className="pt-4 border-t border-white/10 mt-6 space-y-2 font-sans">
                <button 
                  type="button"
                  onClick={() => setPrintingInvoice(null)}
                  className="w-full bg-white/10 hover:bg-white/15 text-white py-3 px-4 rounded-xl font-bold transition-all text-xs cursor-pointer active:scale-95 text-center flex items-center justify-center gap-1"
                >
                  <span>إغلاق معاينة الوصل الحسابي ←</span>
                </button>
                <div className="text-center text-[9px] text-slate-500 font-mono">FINANCIAL MANAGEMENT SYSTEM</div>
              </div>
            </div>

            {/* On-Screen Scrollable Document preview area (Independent scroll) */}
            <div className="flex-1 flex flex-col bg-slate-950/70 print:bg-white print:p-0 h-full w-full z-10 print-preview-container overflow-hidden">
              
              {/* Scrollable Container Wrapper with always-scrollbar for desktop preview */}
              <div className="flex-1 overflow-auto p-4 md:p-8 flex justify-center items-start always-scrollbar print:p-0 print:overflow-visible">

              
              {/* Theme 1: Classic Commercial Layout */}
              {invoiceTheme === 'classic' && (
                <div 
                  id="print-invoice" 
                  className={`bg-white text-slate-900 relative p-5 flex flex-col justify-between font-sans theme-classic invoice-size-${invoicePrintSize}`}
                  dir="rtl"
                  style={getPrintSizeStyles()}
                >
                  {/* Header */}
                  <div className="print-header flex justify-between items-start border-b-2 border-black pb-1.5 z-10">
                    <div className="print-logo-section text-right">
                      <h1 className="print-logo-title font-serif font-black text-black text-lg">{hotelSettings.hotelNameAr} ({hotelSettings.hotelNameEn})</h1>
                      {hotelSettings.hotelSubtitle && <p className="print-logo-sub text-[9.5px] text-black font-bold">{hotelSettings.hotelSubtitle}</p>}
                      <p className="text-[9px] text-black font-mono mt-0.5 flex flex-wrap justify-end gap-x-1.5 leading-tight print-logo-desc">
                        <span className="whitespace-nowrap">الهاتف: {hotelSettings.hotelPhone}</span>
                        <span className="text-slate-400">|</span>
                        <span className="whitespace-nowrap font-sans text-[8.5px] print-hotel-email">البريد: {hotelSettings.hotelEmail}</span>
                      </p>
                    </div>
                    <div className="text-left">
                      <div className="print-status-box bg-white text-black border-2 border-black uppercase tracking-widest font-black inline-block px-3 py-0.5 rounded text-[10px] mb-1">
                        {hotelSettings.hotelGreeting || 'وصل محاسبة رسمي'}
                      </div>
                      <div className="text-[10px] font-black text-black block">رقم المعاملة: <span className="font-mono">{printingInvoice.invoiceNumber}</span></div>
                      {printingInvoice.paymentMethod && <div className="text-[10px] font-black text-black block">طريقة الدفع: <span>{printingInvoice.paymentMethod}</span></div>}
                      <div className="text-[10px] font-black text-black block">تاريخ الإصدار: <span className="font-mono">{new Date(printingInvoice.timestamp).toLocaleDateString('en-GB')}</span></div>
                    </div>
                  </div>

                  {/* Grid info panels */}
                  <div className="print-grid grid grid-cols-2 gap-3 z-10 select-none">
                    <div className="print-info-panel border-2 border-black rounded-lg p-2.5">
                      <h3 className="print-panel-title font-black text-[10px] mb-1 border-b border-black pb-0.5">
                        {printingInvoice.payerType === 'company' ? 'الشركة المستفيدة / Business details' : 'النزلاء المستفيدون / Client details'}
                      </h3>
                      <div className="space-y-0.5 text-[10.5px]">
                        <div className="flex">
                          <span className="w-24 text-black font-bold">
                            {printingInvoice.payerType === 'company' ? 'اسم المؤسسة:' : 'الاسم واللقب:'}
                          </span> 
                          <span className="font-black text-black">{printingInvoice.guestNames.join(' و ')}</span>
                        </div>
                        {printingInvoice.payerType === 'company' ? (
                          printingInvoice.companyTaxId && (
                            <div className="flex">
                              <span className="w-24 text-black font-bold">المعرف الجبائي:</span> 
                              <span className="font-mono font-black text-black">{printingInvoice.companyTaxId}</span>
                            </div>
                          )
                        ) : (
                          printingInvoice.guestIdNumber && (
                            <div className="flex">
                              <span className="w-24 text-black font-bold">رقم التعريف:</span> 
                              <span className="font-mono font-black text-black">{printingInvoice.guestIdNumber}</span>
                            </div>
                          )
                        )}
                        {printingInvoice.type === 'service_only' ? (
                          <div className="flex"><span className="w-24 text-black font-bold">الخدمة المستفاد منها:</span> <span className="font-mono font-black text-black">{printingInvoice.roomNumber}</span></div>
                        ) : (
                          <div className="flex"><span className="w-24 text-black font-bold">رقم الغرفة المعينة:</span> <span className="font-mono font-black text-black">{printingInvoice.type === 'group' ? '' : 'غرفة '}{printingInvoice.roomNumber}</span></div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      {printingInvoice.type !== 'service_only' ? (
                        <div className="print-info-panel border-2 border-black rounded-lg p-2.5">
                          <h3 className="print-panel-title font-black text-[10px] mb-1 border-b border-black pb-0.5">🏁 معلومات الإقامة الفندقية / Stay details</h3>
                          <div className="space-y-0.5 text-[10.5px]">
                            <div className="flex"><span className="w-24 text-black font-bold">تاريخ الدخول:</span> <span className="font-mono font-black text-black">{formatDateDMY(printingInvoice.checkInDate)}</span></div>
                            <div className="flex"><span className="w-24 text-black font-bold">تاريخ الخروج:</span> <span className="font-mono font-black text-black">{formatDateDMY(printingInvoice.checkOutDate)}</span></div>
                            <div className="flex"><span className="w-24 text-black font-bold">عدد الليالي المحسوب:</span> <span className="font-bold text-black">{printingInvoice.nightsCount} ليلة (ليالي كاملة)</span></div>
                          </div>
                        </div>
                      ) : (
                        <div className="print-info-panel border-2 border-black rounded-lg p-2.5">
                          <h3 className="print-panel-title font-black text-[10px] mb-1 border-b border-black pb-0.5">🏁 تفاصيل العملية المباشرة / Service details</h3>
                          <div className="space-y-0.5 text-[10.5px]">
                            <div className="flex"><span className="w-24 text-black font-bold">نوع الخدمة:</span> <span className="font-bold text-black">خدمات ومرافق مباشرة دون حجز غرفة</span></div>
                            <div className="flex"><span className="w-24 text-black font-bold">التاريخ والوقت:</span> <span className="font-mono font-black text-black">{formatDateDMY(printingInvoice.checkInDate)}</span></div>
                          </div>
                        </div>
                      )}
                      {invoicePrintSize !== 'a6' && printingInvoice.notes && (
                        <div className="border-2 border-black rounded-lg p-2 bg-gray-50 text-right">
                          <span className="text-[9.5px] uppercase font-black text-black border-b border-black pb-0.5 mb-1 block">✍️ ملاحظات ومعاملات الضيف:</span>
                          <p className="text-[10px] text-black leading-tight font-medium whitespace-pre-line">
                            {printingInvoice.notes}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                   {/* Items table */}
                  <div className="z-10 select-none">
                    <table className="print-table w-full text-right border-2 border-black">
                      <thead>
                        <tr className="bg-gray-100 text-black font-extrabold text-[10px] border-b-2 border-black">
                          <th className="py-1 px-2 border-r border-black text-center w-8">#</th>
                          <th className="py-1 px-2 border-r border-black">{printingInvoice.type === 'service_only' ? 'تفصيلات الخدمات والمرافق (Service Details)' : 'تفصيلات الخدمات والإقامة (Accommodation Fees)'}</th>
                          <th className="py-1 px-2 border-r border-black text-center w-20">{printingInvoice.type === 'service_only' ? 'سعر الخدمة' : 'سعر الليلة'}</th>
                          <th className="py-1 px-2 border-r border-black text-center w-12">{printingInvoice.type === 'service_only' ? 'الكمية' : 'الليالي'}</th>
                          <th className="py-1 px-2 text-left w-24">المجموع الفرعي</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black">
                        {getInvoiceRows(printingInvoice).map((row, idx) => (
                          <tr key={row.id || idx} className="text-[11px]">
                            <td className="py-1 px-2 text-center border-r border-black font-mono">{idx + 1}</td>
                            <td className="py-1 px-2 font-black text-black border-r border-black">{row.descAr}</td>
                            <td className="py-1 px-2 text-center border-r border-black font-mono">{row.rate.toLocaleString()}</td>
                            <td className="py-1 px-2 text-center border-r border-black font-mono font-extrabold">{row.qtyText}</td>
                            <td className="py-1 px-2 text-left font-mono font-black">{row.subtotal.toLocaleString()} {printingInvoice.currency}</td>
                          </tr>
                        ))}
                        {printingInvoice.extraServices.length > 0 && 
                          printingInvoice.extraServices
                            .filter(srv => srv.name !== 'وجية فطور الصباح / Breakfast' || srv.amount > 0)
                            .map((srv, idx) => (
                              <tr key={idx} className="text-[11px]">
                                <td className="py-1 px-2 text-center border-r border-black font-mono">{getInvoiceRows(printingInvoice).length + idx + 1}</td>
                                <td className="py-1 px-2 font-bold text-black border-r border-black whitespace-normal break-words">{srv.name.split(' / ')[0]}</td>
                                <td className="py-1 px-2 text-center border-r border-black font-mono">{srv.amount.toLocaleString()}</td>
                                <td className="py-1 px-2 text-center border-r border-black font-mono">{srv.quantity || 1}</td>
                                <td className="py-1 px-2 text-left font-mono font-black">{(srv.amount * (srv.quantity || 1)).toLocaleString()} {printingInvoice.currency}</td>
                              </tr>
                            ))
                        }
                      </tbody>
                    </table>
                  </div>

                  {/* Totals Section */}
                  <div className="print-totals-grid grid grid-cols-2 gap-3 items-stretch z-10 select-none">
                    {invoicePrintSize !== 'a6' ? (
                      <div className="print-notes flex flex-col justify-start border-2 border-black bg-gray-50 p-2 text-right rounded-lg">
                        <span className="text-[9.5px] uppercase font-black text-black border-b border-black pb-0.5 mb-1 block">✍️ ملاحظات ومعاملات الضيف:</span>
                        <p className="text-[11px] text-black leading-tight font-bold py-0.5 whitespace-pre-line">
                          {printingInvoice.notes || 'لا توجد ملاحظات.'}
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col justify-between border-2 border-black p-2 rounded-lg bg-gray-50/50 text-right">
                        <div>
                          <span className="text-[9px] font-black text-black block mb-1 border-b border-black pb-0.5">❖ الختم والإمضاء الرسمي:</span>
                          <div className="text-[8px] text-slate-500 font-extrabold mb-1">مسؤول الاستقبال: {printingInvoice.receptionistName || 'المستقبل'}</div>
                        </div>
                        <div className="flex items-center justify-between gap-1 mt-1">
                          <div className="w-10 h-10 border-2 border-dashed border-black rounded-full flex flex-col justify-center items-center text-[4px] font-black shrink-0 bg-white">
                            <span className="scale-75">ختم معتمد</span>
                          </div>
                          <div className="flex-1 h-10 border border-dashed border-black/30 rounded flex items-center justify-center text-[7px] text-slate-400">
                            توقيع الإدارة
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="print-sums border-2 border-black p-2.5 bg-white rounded-lg">
                      <div className="sum-row flex justify-between text-[10.5px]"><span className="text-black font-bold">الحساب الفرعي:</span> <span className="font-mono">{printingInvoice.subtotal.toLocaleString()} {printingInvoice.currency}</span></div>
                      {printingInvoice.discount > 0 && <div className="sum-row flex justify-between text-[10.5px] text-black"><span className="font-bold">تخفيض خاص:</span> <span className="font-mono">- {printingInvoice.discount.toLocaleString()} {printingInvoice.currency}</span></div>}
                      {printingInvoice.vatAmount !== undefined && printingInvoice.vatAmount > 0 && (
                        <div className="sum-row flex justify-between text-[10.5px] text-black">
                          <span className="font-bold">ضريبة القيمة المضافة (TVA {printingInvoice.vatRate !== undefined ? printingInvoice.vatRate : 9}%):</span>
                          <span className="font-mono">+ {printingInvoice.vatAmount.toLocaleString()} {printingInvoice.currency}</span>
                        </div>
                      )}
                      {printingInvoice.stampDuty !== undefined && printingInvoice.stampDuty > 0 && (
                        <div className="sum-row flex justify-between text-[10.5px] text-black">
                          <span className="font-bold">الطابع الضريبي (Timbre):</span>
                          <span className="font-mono">+ {printingInvoice.stampDuty.toLocaleString()} {printingInvoice.currency}</span>
                        </div>
                      )}
                      {printingInvoice.touristTax !== undefined && printingInvoice.touristTax > 0 && (
                        <div className="sum-row flex justify-between text-[10.5px] text-black">
                          <span className="font-bold flex items-center gap-1">
                            <span>الضريبة السياحية</span>
                            <span className="text-[9px] text-gray-550 font-normal">{getTouristTaxFormulaText(printingInvoice)}</span>
                          </span>
                          <span className="font-mono">+ {getInvoiceTouristTaxTotal(printingInvoice).toLocaleString()} {printingInvoice.currency}</span>
                        </div>
                      )}
                      <div className="sum-row flex justify-between bold-sum text-black border-t border-black pt-1 font-black text-[12px]"><span>الصافي المطلوب:</span> <span className="font-mono">{printingInvoice.total.toLocaleString()} {printingInvoice.currency}</span></div>
                      <div className="sum-row flex justify-between cash-badge-print text-black border-2 border-black font-extrabold mt-1 text-[12.5px] px-1 bg-gray-50"><span>المبلغ المقبوض:</span> <span className="font-mono">{printingInvoice.amountPaid.toLocaleString()} {printingInvoice.currency}</span></div>
                    </div>
                  </div>

                  {/* Seal container */}
                  {invoicePrintSize !== 'a6' && (
                    <div className="print-seal-container flex justify-between items-center text-[10.5px] border-t-2 border-black border-dashed pt-1.5 z-10 w-full">
                      <div className="flex items-center gap-1.5 shrink-0 text-right">
                        <span className="font-black text-black">ختم وإمضاء الإدارة:</span>
                        <div className="w-10 h-10 border-2 border-dashed border-black rounded-full">
                        </div>
                      </div>
                      <div className="text-left font-black text-black">إمضاء المعني (توقيع النزيل): _________________</div>
                    </div>
                  )}
                </div>
              )}

              {/* Theme 2: Modern Tech Block Layout */}


              {/* Theme 3: Royal Vintage Double Outline */}
              {invoiceTheme === 'royal' && (
                <div 
                  id="print-invoice" 
                  className={`bg-white text-slate-900 relative p-5 flex flex-col justify-between font-serif theme-royal invoice-size-${invoicePrintSize}`}
                  dir="rtl"
                  style={getPrintSizeStyles()}
                >
                  {/* Royal Traditional Header */}
                  <div className="print-header flex justify-between items-start border-b-2 border-double border-black pb-2 z-10">
                    <div className="text-right">
                      <span className="text-[9px] font-black tracking-widest text-[#cca43b] select-none block mb-0.5">❖ {hotelSettings?.hotelNameAr || 'فندق او مرقد'} ❖</span>
                      <h1 className="text-2xl font-serif font-black text-black">{hotelSettings.hotelNameAr} ({hotelSettings.hotelNameEn})</h1>
                      <span className="text-[9.5px] font-sans font-extrabold text-black block">مصلحة المحاسبة والوصولات المالية ❖ هاتف: {hotelSettings.hotelPhone}</span>
                    </div>
                    <div className="text-left font-sans text-[10.5px]">
                      <div className="border border-black bg-slate-55 px-3 py-1 font-black text-center text-xs mb-1 rounded">✦ وصل مخالصة نهائي ✦</div>
                      <div>رقم المخالصة: <span className="font-serif font-bold text-black">{printingInvoice.invoiceNumber}</span></div>
                      <div>بواسطة موظف: <span className="font-bold text-black">{printingInvoice.receptionistName || 'مسؤول الاستقبال'}</span></div>
                      <div>حرر في: <span className="font-serif font-bold text-black">{new Date(printingInvoice.timestamp).toLocaleDateString('en-GB')}</span></div>
                    </div>
                  </div>

                  {/* Symmetrical split classical boxes */}
                  <div className="print-grid grid grid-cols-2 gap-4 z-10 select-none">
                    <div className="border-2 border-black p-2.5 rounded text-right">
                      <div className="text-black font-serif font-black border-b-2 border-black pb-0.5 mb-1.5 text-[11px] text-center">
                        {printingInvoice.payerType === 'company' ? '❖ بيان الشركة المستفيدة ❖' : '❖ بيان النزيل المستفيد ❖'}
                      </div>
                      <div className="space-y-1 text-xs font-sans">
                        <div className="flex justify-between">
                          <span>{printingInvoice.payerType === 'company' ? 'اسم المؤسسة:' : 'الاسم الكامل للنزيل:'}</span> 
                          <strong>{printingInvoice.guestNames.join(' & ')}</strong>
                        </div>
                        {printingInvoice.payerType === 'company' ? (
                          printingInvoice.companyTaxId && <div className="flex justify-between"><span>المعرف الجبائي للشركة:</span> <span className="font-mono">{printingInvoice.companyTaxId}</span></div>
                        ) : (
                          printingInvoice.guestIdNumber && <div className="flex justify-between"><span>رقم وثيقة التعريف:</span> <span className="font-mono">{printingInvoice.guestIdNumber}</span></div>
                        )}
                        {printingInvoice.type === 'service_only' ? (
                          <div className="flex justify-between"><span>الخدمة المستفاد منها:</span> <strong className="font-mono text-black">{printingInvoice.roomNumber}</strong></div>
                        ) : (
                          <div className="flex justify-between"><span>الغرفة المفتوحة:</span> <strong className="font-mono text-black">{printingInvoice.type === 'group' ? '' : 'غرفة '}{printingInvoice.roomNumber}</strong></div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      {printingInvoice.type !== 'service_only' ? (
                        <div className="border-2 border-black p-2.5 rounded text-right">
                          <div className="text-black font-serif font-black border-b-2 border-black pb-0.5 mb-1.5 text-[11px] text-center">❖ تفاصيل مدة الإقامة ❖</div>
                          <div className="space-y-1 text-xs font-sans">
                            <div className="flex justify-between"><span>تاريخ حجز الدخول:</span> <strong className="font-mono">{formatDateDMY(printingInvoice.checkInDate)}</strong></div>
                            <div className="flex justify-between"><span>تاريخ إنهاء الإقامة:</span> <strong className="font-mono">{formatDateDMY(printingInvoice.checkOutDate)}</strong></div>
                            <div className="flex justify-between"><span>إجمالي الليالي:</span> <strong>{printingInvoice.nightsCount} ليلة كافية</strong></div>
                          </div>
                        </div>
                      ) : (
                        <div className="border-2 border-black p-2.5 rounded text-right">
                          <div className="text-black font-serif font-black border-b-2 border-black pb-0.5 mb-1.5 text-[11px] text-center">❖ تفاصيل العملية المباشرة ❖</div>
                          <div className="space-y-1 text-xs font-sans">
                            <div className="flex justify-between"><span>نوع الخدمة:</span> <strong className="text-black">خدمات ومرافق مباشرة</strong></div>
                            <div className="flex justify-between"><span>التاريخ والوقت:</span> <strong className="font-mono">{formatDateDMY(printingInvoice.checkInDate)}</strong></div>
                          </div>
                        </div>
                      )}
                      {invoicePrintSize !== 'a6' && printingInvoice.notes && (
                        <div className="border-2 border-black p-2 bg-slate-50 rounded text-right flex flex-col justify-start">
                          <span className="text-[9.5px] font-black text-black border-b border-black pb-0.5 mb-1 block">❖ ملاحظات ومعاملات الضيف ❖</span>
                          <p className="text-[10px] text-black whitespace-pre-line font-medium leading-tight">
                            {printingInvoice.notes}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Table with solid double borders */}
                  <div className="z-10 select-none">
                    <table className="w-full text-right font-sans text-[11.5px] border-2 border-black">
                      <thead>
                        <tr className="bg-slate-100 text-black font-extrabold text-[10.5px] border-b-2 border-black">
                          <th className="py-1 px-2 text-center w-8 border-l border-black">#</th>
                          <th className="py-1 px-2 text-right border-l border-black">{printingInvoice.type === 'service_only' ? 'تفصيلات الخدمات والمرافق والمشتريات والطلبات' : 'تفصيل الدفع وبنود الإعاشة الفندقية كاملة'}</th>
                          <th className="py-1 px-2 text-center w-20 border-l border-black">{printingInvoice.type === 'service_only' ? 'سعر الخدمة' : 'سعر الليلة'}</th>
                          <th className="py-1 px-2 text-center w-12 border-l border-black">{printingInvoice.type === 'service_only' ? 'الكمية' : 'الليالي'}</th>
                          <th className="py-1 px-2 text-left w-24">المجموع المطلوب</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black">
                        {getInvoiceRows(printingInvoice).map((row, idx) => (
                          <tr key={row.id || idx} className="text-[11px]">
                            <td className="py-1 px-2 text-center border-l border-black font-mono">{idx + 1}</td>
                            <td className="py-1 px-2 font-black text-black border-l border-black">{row.descAr}</td>
                            <td className="py-1 px-2 text-center border-l border-black font-mono">{row.rate.toLocaleString()}</td>
                            <td className="py-1 px-2 text-center border-l border-black font-mono font-extrabold">{row.qtyText}</td>
                            <td className="py-1 px-2 text-left font-mono font-black">{row.subtotal.toLocaleString()} {printingInvoice.currency}</td>
                          </tr>
                        ))}
                        {printingInvoice.extraServices.length > 0 && 
                          printingInvoice.extraServices
                            .filter(srv => srv.name !== 'وجية فطور الصباح / Breakfast' || srv.amount > 0)
                            .map((srv, idx) => (
                              <tr key={idx} className="text-[11px]">
                                <td className="py-1 px-2 text-center border-l border-black font-mono">{getInvoiceRows(printingInvoice).length + idx + 1}</td>
                                <td className="py-1 px-2 font-bold text-black border-l border-black whitespace-normal break-words">{srv.name.split(' / ')[0]}</td>
                                <td className="py-1 px-2 text-center border-l border-black font-mono">{srv.amount.toLocaleString()}</td>
                                <td className="py-1 px-2 text-center border-l border-black font-mono">{srv.quantity || 1}</td>
                                <td className="py-1 px-2 text-left font-mono font-black">{(srv.amount * (srv.quantity || 1)).toLocaleString()} {printingInvoice.currency}</td>
                              </tr>
                            ))
                        }
                      </tbody>
                    </table>
                  </div>

                  {/* Totals Section */}
                  <div className="print-totals-grid grid grid-cols-2 gap-4 items-stretch font-sans z-10 select-none">
                    {invoicePrintSize !== 'a6' ? (
                      <div className="border-2 border-black p-2 bg-slate-50 rounded text-right flex flex-col justify-start">
                        <span className="text-[9.5px] font-black text-black border-b border-black pb-0.5 mb-1 block">❖ ملاحظات الإدارة والمسؤولين ❖</span>
                        <p className="text-[11px] text-black whitespace-pre-line">
                          {printingInvoice.notes || 'لا توجد ملاحظات.'}
                        </p>
                      </div>
                    ) : (
                      <div className="border-2 border-black p-2 rounded bg-[#faf8f2] text-right flex flex-col justify-between gap-1 font-serif">
                        <div>
                          <span className="text-[9px] font-black text-black block mb-0.5 border-b-2 border-black pb-0.5">✦ الختم الملكي والإمضاء:</span>
                          <div className="text-[8px] text-amber-900 font-extrabold">المسؤول المستلم: {printingInvoice.receptionistName}</div>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <div className="w-12 h-12 border-4 border-double border-black rounded-full flex flex-col justify-center items-center text-[4px] font-black bg-white shrink-0">
                            <span className="scale-75">خِتم الوصل</span>
                          </div>
                          <div className="flex-1 h-12 border border-dashed border-black/40 rounded flex items-center justify-center text-[7.5px] text-slate-500 font-extrabold">
                            التوقيع المعتمد
                          </div>
                        </div>
                      </div>
                    )}
                    <div className="border-2 border-black p-2.5 rounded bg-white text-[11px] flex flex-col justify-between gap-1">
                      <div className="flex justify-between"><span>المبلغ الإجمالي الفرعي:</span> <strong className="font-mono">{printingInvoice.subtotal.toLocaleString()} {printingInvoice.currency}</strong></div>
                      {printingInvoice.discount > 0 && <div className="flex justify-between text-black"><span>الخصم العيني:</span> <strong className="font-mono">- {printingInvoice.discount.toLocaleString()} {printingInvoice.currency}</strong></div>}
                      {printingInvoice.vatAmount !== undefined && printingInvoice.vatAmount > 0 && (
                        <div className="flex justify-between text-black"><span>ضريبة القيمة المضافة (TVA {printingInvoice.vatRate !== undefined ? printingInvoice.vatRate : 9}%):</span> <strong className="font-mono">+ {printingInvoice.vatAmount.toLocaleString()} {printingInvoice.currency}</strong></div>
                      )}
                      {printingInvoice.stampDuty !== undefined && printingInvoice.stampDuty > 0 && (
                        <div className="flex justify-between text-black"><span>الطابع الضريبي (Timbre):</span> <strong className="font-mono">+ {printingInvoice.stampDuty.toLocaleString()} {printingInvoice.currency}</strong></div>
                      )}
                      {printingInvoice.touristTax !== undefined && printingInvoice.touristTax > 0 && (
                        <div className="flex justify-between text-black">
                          <span className="flex items-center gap-1">
                            <span>الضريبة السياحية</span>
                            <span className="text-[9px] text-gray-550 font-normal">{getTouristTaxFormulaText(printingInvoice)}</span>
                          </span>
                          <strong className="font-mono">+ {getInvoiceTouristTaxTotal(printingInvoice).toLocaleString()} {printingInvoice.currency}</strong>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-black pt-1 text-black font-black text-[12px]"><span>المبلغ الصافي المستوجب:</span> <strong className="font-mono">{printingInvoice.total.toLocaleString()} {printingInvoice.currency}</strong></div>
                      <div className="flex justify-between border-2 border-black bg-slate-100 p-1 font-black text-[12.5px] mt-1"><span>المقبوض الفعلي نقداً:</span> <strong className="font-mono">{printingInvoice.amountPaid.toLocaleString()} {printingInvoice.currency}</strong></div>
                    </div>
                  </div>

                  {/* Seal lines and royal stamps */}
                  {invoicePrintSize !== 'a6' && (
                    <div className="print-seal-container flex justify-between items-center text-[10.5px] border-t border-black pt-2 z-10 w-full">
                      <div className="flex items-center gap-1.5 shrink-0 text-right">
                        <span className="font-black text-black text-xs">ختم وإمضاء الإدارة:</span>
                        <div className="w-12 h-12 border-4 border-double border-black rounded-full">
                        </div>
                      </div>
                      <div className="text-left font-black text-black">توقيع المستفيد بالطلب: _________________</div>
                    </div>
                  )}

                </div>
              )}

              {/* Theme 4: Elegant Minimalist Invoice layout */}
              {invoiceTheme === 'elegant-minimal' && (
                <div 
                  id="print-invoice" 
                  className={`bg-white text-slate-900 relative p-5 flex flex-col justify-between font-sans theme-elegant-minimal invoice-size-${invoicePrintSize}`}
                  dir="rtl"
                  style={getPrintSizeStyles()}
                >
                  {/* Chic header */}
                  <div className="flex justify-between items-end border-b border-neutral-300 pb-2 z-10">
                    <div>
                      <h1 className="text-lg font-black text-slate-900 leading-none">{hotelSettings.hotelNameAr}</h1>
                      <span className="text-[10px] tracking-widest text-[#cca43b] block mt-1 uppercase font-mono">{hotelSettings.hotelNameEn} (OFFICIAL INVOICE)</span>
                      <span className="text-[8.5px] text-slate-400 block mt-0.5 leading-tight print-logo-desc flex flex-wrap gap-x-1.5">
                        <span className="whitespace-nowrap">Contact: {hotelSettings.hotelPhone}</span>
                        <span>|</span>
                        <span className="whitespace-nowrap print-hotel-email">{hotelSettings.hotelEmail}</span>
                      </span>
                    </div>
                    <div className="text-left text-[9px] font-mono text-neutral-500">
                      <div>INVOICE: <strong>{printingInvoice.invoiceNumber}</strong></div>
                      <div>DATE: {new Date(printingInvoice.timestamp).toLocaleDateString('en-GB')}</div>
                      <div>METHOD: {printingInvoice.paymentMethod || 'CASH'}</div>
                    </div>
                  </div>

                  {/* Clean side-by-side specs */}
                  <div className="grid grid-cols-2 gap-2 text-[10.5px] text-right z-10 select-none">
                    <div className="border border-neutral-200 p-2 rounded">
                      <span className="text-[8.5px] text-slate-400 uppercase tracking-widest font-mono block">
                        {printingInvoice.payerType === 'company' ? 'المؤسسة المستفيدة / COMPANY INFO' : 'النزلاء الكرام / GUEST INFORMATION'}
                      </span>
                      <div className="font-bold text-slate-900 mt-0.5">{printingInvoice.guestNames.join(' & ')}</div>
                      {printingInvoice.payerType === 'company' ? (
                        printingInvoice.companyTaxId && <div className="text-[9.5px] text-neutral-500 font-mono">TAX ID: {printingInvoice.companyTaxId}</div>
                      ) : (
                        printingInvoice.guestIdNumber && <div className="text-[9.5px] text-neutral-500 font-mono">ID: {printingInvoice.guestIdNumber}</div>
                      )}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {printingInvoice.type === 'service_only' ? (
                        <div className="border border-neutral-200 p-2 rounded">
                          <span className="text-[8.5px] text-slate-400 uppercase tracking-widest font-mono block">تفاصيل العملية المباشرة / SERVICE</span>
                          <div className="font-semibold text-slate-800">{printingInvoice.roomNumber}</div>
                          <div className="text-[9.5px] text-neutral-500 font-mono">بتاريخ {formatDateDMY(printingInvoice.checkInDate)}</div>
                        </div>
                      ) : (
                        <div className="border border-neutral-200 p-2 rounded">
                          <span className="text-[8.5px] text-slate-400 uppercase tracking-widest font-mono block">تفاصيل الإقامة ومكث الزيارة</span>
                          <div className="font-semibold text-slate-800">{printingInvoice.type === 'group' ? '' : 'غرفة '}{printingInvoice.roomNumber} ({printingInvoice.nightsCount} ليلة)</div>
                          <div className="text-[9.5px] text-neutral-500 font-mono">من {formatDateDMY(printingInvoice.checkInDate)} إلى {formatDateDMY(printingInvoice.checkOutDate)}</div>
                        </div>
                      )}
                      {invoicePrintSize !== 'a6' && printingInvoice.notes && (
                        <div className="border border-neutral-200 p-2 rounded text-right bg-neutral-50/10">
                          <span className="text-slate-500 font-extrabold block text-[8px] uppercase tracking-widest font-mono">ملاحظات ومعاملات الضيف:</span>
                          <p className="text-slate-800 font-medium text-[9px] whitespace-pre-line leading-tight">
                            {printingInvoice.notes}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Fine minimal table */}
                  <div className="z-10 select-none">
                    <table className="w-full text-right border border-neutral-200">
                      <thead>
                        <tr className="bg-neutral-50 text-neutral-600 text-[9.5px] border-b border-neutral-200">
                          <th className="py-1 px-2 text-center w-8">#</th>
                          <th className="py-1 px-2">{printingInvoice.type === 'service_only' ? 'تفصيلات البنود والخدمات والمبيعات' : 'النزول وتفاصيل الخدمات المحتسبة'}</th>
                          <th className="py-1 px-2 text-center w-16">{printingInvoice.type === 'service_only' ? 'سعر الخدمة' : 'السعر الآني'}</th>
                          <th className="py-1 px-2 text-center w-10">{printingInvoice.type === 'service_only' ? 'الكمية' : 'الليالي'}</th>
                          <th className="py-1 px-2 text-left w-24">المجموع الكلي</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-150 text-[10px]">
                        {getInvoiceRows(printingInvoice).map((row, idx) => (
                          <tr key={row.id || idx}>
                            <td className="py-1 px-2 text-center font-mono">{idx + 1}</td>
                            <td className="py-1 px-2 font-black">{row.descAr}</td>
                            <td className="py-1 px-2 text-center font-mono">{row.rate.toLocaleString()}</td>
                            <td className="py-1 px-2 text-center font-mono">{row.qtyText}</td>
                            <td className="py-1 px-2 text-left font-mono font-bold">{row.subtotal.toLocaleString()} {printingInvoice.currency}</td>
                          </tr>
                        ))}
                        {printingInvoice.extraServices.length > 0 && 
                          printingInvoice.extraServices
                            .filter(srv => srv.name !== 'وجية فطور الصباح / Breakfast' || srv.amount > 0)
                            .map((srv, idx) => (
                              <tr key={idx} className="text-neutral-650 text-neutral-600">
                                <td className="py-1 px-2 text-center font-mono">{getInvoiceRows(printingInvoice).length + idx + 1}</td>
                                <td className="py-1 px-2">{srv.name.split(' / ')[0]}</td>
                                <td className="py-1 px-2 text-center font-mono">{srv.amount.toLocaleString()}</td>
                                <td className="py-1 px-2 text-center font-mono">{srv.quantity || 1}</td>
                                <td className="py-1 px-2 text-left font-mono font-bold">{(srv.amount * (srv.quantity || 1)).toLocaleString()} {printingInvoice.currency}</td>
                              </tr>
                            ))
                        }
                      </tbody>
                    </table>
                  </div>

                  {/* Sums and Notes row */}
                  <div className="grid grid-cols-12 gap-3 items-stretch text-[10.5px] z-10 select-none">
                    {invoicePrintSize !== 'a6' ? (
                      <div className="col-span-7 border border-neutral-100 p-2 rounded bg-neutral-50/20 text-neutral-500 text-right font-sans">
                        <span className="text-[8px] font-black uppercase text-neutral-400 block pb-0.5">ملاحظات الفاتورة</span>
                        <p className="leading-tight text-[10px] whitespace-pre-line">{printingInvoice.notes || 'لا توجد ملاحظات.'}</p>
                      </div>
                    ) : (
                      <div className="col-span-6 border border-neutral-200 p-2 rounded bg-neutral-50/10 text-right flex flex-col justify-between font-sans">
                        <div>
                          <span className="text-[8px] font-black uppercase text-neutral-400 block pb-1 border-b border-neutral-200">OFFICIAL STAMP & SIGN:</span>
                          <div className="text-[8px] text-slate-500 mt-1 font-bold">AGENT: {printingInvoice.receptionistName}</div>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="w-10 h-10 rounded-full border border-neutral-300 border-dashed flex items-center justify-center text-[4px] text-neutral-400 font-bold shrink-0 bg-white">STAMP</div>
                          <div className="flex-1 h-10 border border-dashed border-neutral-200 rounded flex items-center justify-center text-[7px] text-neutral-400">SIGNATURE</div>
                        </div>
                      </div>
                    )}
                    <div className={`${invoicePrintSize === 'a6' ? 'col-span-6' : 'col-span-5'} p-2 font-semibold flex flex-col justify-between border border-neutral-200 rounded gap-0.5`}>
                      <div className="flex justify-between text-[9.5px]"><span>المبلغ الخام:</span> <span className="font-mono">{printingInvoice.subtotal.toLocaleString()} {printingInvoice.currency}</span></div>
                      {printingInvoice.discount > 0 && <div className="flex justify-between text-rose-600 text-[9.5px]"><span>خصم معطى:</span> <span className="font-mono">- {printingInvoice.discount.toLocaleString()} {printingInvoice.currency}</span></div>}
                      {printingInvoice.vatAmount !== undefined && printingInvoice.vatAmount > 0 && (
                        <div className="flex justify-between text-neutral-600 text-[9px]"><span>TVA {printingInvoice.vatRate !== undefined ? printingInvoice.vatRate : 9}%:</span> <span className="font-mono">+ {printingInvoice.vatAmount.toLocaleString()} {printingInvoice.currency}</span></div>
                      )}
                      {printingInvoice.stampDuty !== undefined && printingInvoice.stampDuty > 0 && (
                        <div className="flex justify-between text-neutral-600 text-[9px]"><span>الرسم الضريبي (Timbre):</span> <span className="font-mono">+ {printingInvoice.stampDuty.toLocaleString()} {printingInvoice.currency}</span></div>
                      )}
                      {printingInvoice.touristTax !== undefined && printingInvoice.touristTax > 0 && (
                        <div className="flex justify-between text-neutral-600 text-[9px]">
                          <span className="flex items-center gap-1">
                            <span>الضريبة السياحية (Taxe de séjour)</span>
                            <span className="text-[8px] text-gray-550 font-normal">{getTouristTaxFormulaText(printingInvoice)}</span>
                          </span>
                          <span className="font-mono">+ {getInvoiceTouristTaxTotal(printingInvoice).toLocaleString()} {printingInvoice.currency}</span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-neutral-200 pt-1 font-black text-slate-905"><span>الصافي المطلوب:</span> <span className="font-mono text-xs">{printingInvoice.total.toLocaleString()} {printingInvoice.currency}</span></div>
                      <div className="flex justify-between text-emerald-700 font-bold text-[9.5px]"><span>المبلغ المدفوع:</span> <span className="font-mono text-xs">{printingInvoice.amountPaid.toLocaleString()} {printingInvoice.currency}</span></div>
                    </div>
                  </div>

                  {/* Quick footer sign section */}
                  {invoicePrintSize !== 'a6' && (
                    <div className="border-t border-neutral-200 pt-1.5 flex justify-between items-center text-[9px] text-neutral-400 font-mono z-10">
                      <div>SIGNATURE OF AGENT: {printingInvoice.receptionistName}</div>
                      <div>THANK YOU FOR CHOOSING OUR HOSPITALITY</div>
                    </div>
                  )}
                </div>
              )}

              {/* Theme 5: Zellige Accent Invoice layout */}
              {invoiceTheme === 'zellige-accent' && (
                <div 
                  id="print-invoice" 
                  className={`bg-emerald-50/10 text-slate-950 relative p-4 flex flex-col justify-between font-sans theme-zellige-accent border border-emerald-800 invoice-size-${invoicePrintSize}`}
                  dir="rtl"
                  style={getPrintSizeStyles()}
                >
                  <div className="border border-dashed border-emerald-900/45 p-1.5 h-full flex flex-col justify-between">
                    
                    {/* Motif Header */}
                    <div className="flex justify-between items-start border-b-2 border-emerald-800 pb-1.5 z-10">
                      <div>
                        <span className="text-[8px] font-black text-emerald-800 block select-none mb-0.5">وصل ومخالصة الضيافة العريقة</span>
                        <h1 className="text-base font-black text-slate-900 leading-none">{hotelSettings.hotelNameAr} ({hotelSettings.hotelNameEn})</h1>
                        <span className="text-[9px] text-slate-500 font-serif block mt-1">قسم الحسابات المعتمدة • هاتف النزل الفندقي: {hotelSettings.hotelPhone}</span>
                      </div>
                      <div className="text-left font-serif text-[10px] text-slate-805">
                        <div className="bg-emerald-800 text-white px-2 py-0.5 text-[9px] font-black inline-block rounded mb-1 select-none">PAID RECEIPT</div>
                        <div>رقم الوصل: <strong className="font-mono">{printingInvoice.invoiceNumber}</strong></div>
                        <div>طريقة السداد: <strong>{printingInvoice.paymentMethod || 'نقدي مالي'}</strong></div>
                      </div>
                    </div>

                    {/* Guest info card row */}
                    <div className="grid grid-cols-2 gap-2 text-[10.5px] my-1 z-10 select-none">
                      <div className="border border-emerald-800/20 bg-white p-2 rounded text-right">
                        <div className="text-[8.5px] text-emerald-800 font-black mb-0.5">
                          {printingInvoice.payerType === 'company' ? 'اسم المؤسسة الوافدة / Company' : 'تفويض النزيل الوافد / Client'}
                        </div>
                        <div>
                          {printingInvoice.payerType === 'company' ? 'المؤسسة:' : 'الاسم الكريم:'} <strong className="text-slate-905">{printingInvoice.guestNames.join(' / ')}</strong>
                        </div>
                        {printingInvoice.payerType === 'company' ? (
                          printingInvoice.companyTaxId && <div className="text-[9.5px] font-mono text-slate-500">المعرف الجبائي: {printingInvoice.companyTaxId}</div>
                        ) : (
                          printingInvoice.guestIdNumber && <div className="text-[9.5px] font-mono text-slate-500">سند رقم: {printingInvoice.guestIdNumber}</div>
                        )}
                      </div>
                    <div className="flex flex-col gap-2">
                      {printingInvoice.type === 'service_only' ? (
                        <div className="border border-emerald-800/20 bg-white p-2 rounded text-right">
                          <div className="text-[8.5px] text-emerald-800 font-black mb-0.5">معالم الخدمة المباشرة / Service</div>
                          <div>مستفيد من: <strong className="font-mono text-emerald-900">{printingInvoice.roomNumber}</strong></div>
                          <div className="text-[9.5px]">بتاريخ: <strong className="font-bold text-slate-900">{formatDateDMY(printingInvoice.checkInDate)}</strong></div>
                        </div>
                      ) : (
                        <div className="border border-emerald-800/20 bg-white p-2 rounded text-right">
                          <div className="text-[8.5px] text-emerald-800 font-black mb-0.5">معالم الإقامة والغرفة / Residency</div>
                          <div>مستخدم الغرفة: <strong className="font-mono text-emerald-900">{printingInvoice.type === 'group' ? '' : 'غرفة '}{printingInvoice.roomNumber}</strong></div>
                          <div className="text-[9.5px]">المدة المقضاة: <strong className="font-bold text-slate-900">{printingInvoice.nightsCount} ليلة (ليال كاملة)</strong></div>
                        </div>
                      )}
                      {invoicePrintSize !== 'a6' && printingInvoice.notes && (
                        <div className="border border-emerald-800/20 bg-emerald-50/10 p-2 rounded text-right">
                          <span className="text-emerald-800 font-black block text-[8px]">ملاحظات ومعاملات الضيف:</span>
                          <p className="text-slate-800 font-medium text-[9px] whitespace-pre-line leading-tight">
                            {printingInvoice.notes}
                          </p>
                        </div>
                      )}
                    </div>
                    </div>

                    {/* Table */}
                    <div className="z-10 select-none">
                      <table className="w-full text-right border-2 border-emerald-800 font-sans text-[10px]">
                        <thead>
                          <tr className="bg-emerald-50 text-emerald-900 font-extrabold text-[9.5px] border-b-2 border-emerald-800">
                            <th className="py-1 px-2 border-l border-emerald-800 text-center w-8">#</th>
                            <th className="py-1 px-2 border-l border-emerald-800">{printingInvoice.type === 'service_only' ? 'بيان وتفاصيل الخدمات والمرافق المستهلكة' : 'بيان ومستحقات السكن والوجبات'}</th>
                            <th className="py-1 px-2 border-l border-emerald-800 text-center w-16">{printingInvoice.type === 'service_only' ? 'سعر الخدمة' : 'سعر الليلة'}</th>
                            <th className="py-1 px-2 border-l border-emerald-805 text-center w-10">{printingInvoice.type === 'service_only' ? 'الكمية' : 'الليالي'}</th>
                            <th className="py-1 px-2 text-left w-24">المجموع الفرعي</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-emerald-800 bg-white">
                          {getInvoiceRows(printingInvoice).map((row, idx) => (
                            <tr key={row.id || idx}>
                              <td className="py-1 px-2 text-center border-l border-emerald-800 font-mono">{idx + 1}</td>
                              <td className="py-1 px-2 border-l border-emerald-800 font-bold">{row.descAr}</td>
                              <td className="py-1 px-2 text-center border-l border-emerald-800 font-mono">{row.rate.toLocaleString()}</td>
                              <td className="py-1 px-2 text-center border-l border-emerald-800 font-mono">{row.qtyText}</td>
                              <td className="py-1 px-2 text-left font-mono font-black text-emerald-905">{row.subtotal.toLocaleString()} {printingInvoice.currency}</td>
                            </tr>
                          ))}
                          {printingInvoice.extraServices.length > 0 && 
                            printingInvoice.extraServices
                              .filter(srv => srv.name !== 'وجية فطور الصباح / Breakfast' || srv.amount > 0)
                              .map((srv, idx) => (
                                <tr key={idx} className="bg-emerald-50/[0.15]">
                                  <td className="py-1 px-2 text-center border-l border-emerald-805 font-mono">{getInvoiceRows(printingInvoice).length + idx + 1}</td>
                                  <td className="py-1 px-2 border-l border-emerald-800">{srv.name.split(' / ')[0]}</td>
                                  <td className="py-1 px-2 text-center border-l border-emerald-800 font-mono">{srv.amount.toLocaleString()}</td>
                                  <td className="py-1 px-2 text-center border-l border-emerald-808 font-mono">{srv.quantity || 1}</td>
                                  <td className="py-1 px-2 text-left font-mono font-bold text-emerald-900">{(srv.amount * (srv.quantity || 1)).toLocaleString()} {printingInvoice.currency}</td>
                                </tr>
                              ))
                          }
                        </tbody>
                      </table>
                    </div>

                    {/* Summary row */}
                    <div className="grid grid-cols-12 gap-2 items-stretch text-[10.5px] z-10 select-none">
                      {invoicePrintSize !== 'a6' ? (
                        <div className="col-span-7 border border-emerald-800/20 bg-white p-2 rounded text-slate-500 text-right">
                          <span className="text-[8px] font-black text-emerald-800 block pb-0.5">ملاحظات ووصايا النزل:</span>
                          <p className="text-[9.5px] font-sans leading-tight whitespace-pre-line">{printingInvoice.notes || 'لا توجد ملاحظات.'}</p>
                        </div>
                      ) : (
                        <div className="col-span-6 border border-emerald-800/25 bg-emerald-50/10 p-2 rounded text-right flex flex-col justify-between font-sans">
                          <div>
                            <span className="text-[8px] font-black text-emerald-850 block pb-1 border-b border-emerald-800/20">الختم والتأكيد المعتمد:</span>
                            <div className="text-[8px] text-emerald-805 mt-1">الوكيل: {printingInvoice.receptionistName}</div>
                          </div>
                          <div className="flex items-center gap-1.5 mt-1">
                            <div className="w-10 h-10 rounded-full border border-emerald-800 border-dashed flex items-center justify-center text-[4px] text-emerald-800 font-bold shrink-0 bg-white">ختم معتمد</div>
                            <div className="flex-1 h-10 border border-dashed border-emerald-800/20 rounded flex items-center justify-center text-[7px] text-emerald-700">توقيع المستلم</div>
                          </div>
                        </div>
                      )}
                      <div className={`${invoicePrintSize === 'a6' ? 'col-span-6' : 'col-span-5'} p-2 bg-emerald-50/30 border-2 border-emerald-800 rounded flex flex-col justify-between gap-0.5`}>
                        <div className="flex justify-between text-[9px]"><span>الإجمالي المجمع:</span> <span className="font-mono">{printingInvoice.subtotal.toLocaleString()} {printingInvoice.currency}</span></div>
                        {printingInvoice.discount > 0 && <div className="flex justify-between text-rose-600 text-[9px]"><span>خصومات خاصة:</span> <span className="font-mono">- {printingInvoice.discount.toLocaleString()} {printingInvoice.currency}</span></div>}
                        {printingInvoice.vatAmount !== undefined && printingInvoice.vatAmount > 0 && (
                          <div className="flex justify-between text-[9px] text-[#0f5132]"><span>ضريبة القيمة المضافة (TVA {printingInvoice.vatRate !== undefined ? printingInvoice.vatRate : 9}%):</span> <span className="font-mono">+ {printingInvoice.vatAmount.toLocaleString()} {printingInvoice.currency}</span></div>
                        )}
                        {printingInvoice.stampDuty !== undefined && printingInvoice.stampDuty > 0 && (
                          <div className="flex justify-between text-[9px] text-[#0f5132]"><span>الطابع الضريبي (Timbre):</span> <span className="font-mono">+ {printingInvoice.stampDuty.toLocaleString()} {printingInvoice.currency}</span></div>
                        )}
                        {printingInvoice.touristTax !== undefined && printingInvoice.touristTax > 0 && (
                          <div className="flex justify-between text-[9px] text-[#0f5132]">
                            <span className="flex items-center gap-1">
                              <span>الضريبة السياحية</span>
                              <span className="text-[8px] text-emerald-700/80 font-normal">{getTouristTaxFormulaText(printingInvoice)}</span>
                            </span>
                            <span className="font-mono">+ {getInvoiceTouristTaxTotal(printingInvoice).toLocaleString()} {printingInvoice.currency}</span>
                          </div>
                        )}
                        <div className="flex justify-between border-t border-emerald-800 pt-0.5 font-black text-emerald-900"><span>الصافي المطلوب:</span> <span className="font-mono text-slate-905">{printingInvoice.total.toLocaleString()} {printingInvoice.currency}</span></div>
                        <div className="flex justify-between text-emerald-850 font-bold"><span>المدفوع المستلم:</span> <span className="font-mono">{printingInvoice.amountPaid.toLocaleString()} {printingInvoice.currency}</span></div>
                      </div>
                    </div>

                    {/* Footer sign section and seal */}
                    {invoicePrintSize !== 'a6' && (
                      <div className="flex justify-between items-center text-[9px] font-sans z-10 pt-1 border-t border-dashed border-emerald-800/30">
                        <div>المسؤول المستلم: <strong>{printingInvoice.receptionistName}</strong></div>
                        <div className="flex items-center gap-1 select-none">
                          <span>الختم:</span>
                          <div className="w-5 h-5 rounded-full border border-emerald-800 border-dashed"></div>
                        </div>
                      </div>
                    )}

                  </div>
                </div>
              )}

              {/* Theme 6: Desert Warmth Invoice Layout */}
              {invoiceTheme === 'desert-warmth' && (
                <div 
                  id="print-invoice" 
                  className={`bg-[#fcfaf4] text-amber-950 relative p-4 flex flex-col justify-between font-serif theme-desert-warmth border-4 double border-amber-800 invoice-size-${invoicePrintSize}`}
                  dir="rtl"
                  style={getPrintSizeStyles()}
                >
                  <div className="border border-amber-600/60 p-1.5 h-full flex flex-col justify-between">
                    {/* Header */}
                    <div className="flex justify-between items-start border-b border-amber-600 pb-2 z-10">
                      <div>
                        <span className="text-[8px] font-black text-amber-800 block select-none">❖ وصولات الضيافة المعتمدة — {hotelSettings?.hotelNameAr || 'فندق او مرقد'}</span>
                        <h1 className="text-base font-black text-[#5c3e16] leading-none">{hotelSettings.hotelNameAr} ({hotelSettings.hotelNameEn})</h1>
                        <span className="text-[9px] text-amber-805 font-serif block mt-1">المكتب المالي الرئيسي ❖ هاتف: {hotelSettings.hotelPhone}</span>
                      </div>
                      <div className="text-left font-serif text-[10px] text-amber-900">
                        <div className="bg-amber-800 text-white px-2.5 py-0.5 text-[8.5px] font-black inline-block rounded mb-1 select-none">RECEIPT_SAHARA</div>
                        <div>رقم الإيصال: <strong className="font-mono">{printingInvoice.invoiceNumber}</strong></div>
                        <div>طريقة الدفع: <strong>{printingInvoice.paymentMethod || 'نقدي مالي'}</strong></div>
                      </div>
                    </div>

                    {/* Symmetrical split desert boxes */}
                    <div className="grid grid-cols-2 gap-2 text-[10.5px] z-10 select-none">
                      <div className="border border-amber-700/30 bg-white p-2 rounded-xl text-right">
                        <span className="text-[8.5px] text-amber-800 font-black block pb-0.5 border-b border-amber-50">
                          {printingInvoice.payerType === 'company' ? 'حساب المؤسسة المسددة' : 'حساب النزيل المستفيد'}
                        </span>
                        <div className="font-bold text-amber-950 mt-1">
                          {printingInvoice.payerType === 'company' ? 'اسم الشركة:' : 'الاسم:'} {printingInvoice.guestNames.join(' / ')}
                        </div>
                        {printingInvoice.payerType === 'company' ? (
                          printingInvoice.companyTaxId && <div className="text-[9.5px] text-slate-500 font-mono">المعرف الجبائي: {printingInvoice.companyTaxId}</div>
                        ) : (
                          printingInvoice.guestIdNumber && <div className="text-[9.5px] text-slate-500 font-mono">سند رقم: {printingInvoice.guestIdNumber}</div>
                        )}
                      </div>
                    <div className="flex flex-col gap-2">
                      {printingInvoice.type === 'service_only' ? (
                        <div className="border border-amber-700/30 bg-white p-2 rounded-xl text-right">
                          <span className="text-[8.5px] text-amber-800 font-black block pb-0.5 border-b border-amber-50">معالم الخدمة المباشرة</span>
                          <div className="font-bold text-amber-900 mt-1">الجهة: {printingInvoice.roomNumber}</div>
                          <div className="text-[9.5px] text-slate-500">بتاريخ {formatDateDMY(printingInvoice.checkInDate)}</div>
                        </div>
                      ) : (
                        <div className="border border-amber-700/30 bg-white p-2 rounded-xl text-right">
                          <span className="text-[8.5px] text-amber-800 font-black block pb-0.5 border-b border-amber-50">معالم الإشغال الفندقي</span>
                          <div className="font-bold text-amber-900 mt-1">الحجرة: {printingInvoice.type === 'group' ? '' : 'غرفة '}{printingInvoice.roomNumber} ({printingInvoice.nightsCount} ليلة)</div>
                          <div className="text-[9.5px] text-slate-500">من {formatDateDMY(printingInvoice.checkInDate)} إلى {formatDateDMY(printingInvoice.checkOutDate)}</div>
                        </div>
                      )}
                      {invoicePrintSize !== 'a6' && printingInvoice.notes && (
                        <div className="border border-amber-700/30 bg-amber-50/10 p-2 rounded-xl text-right">
                          <span className="text-amber-800 font-black block text-[8px]">ملاحظات ومعاملات الضيف:</span>
                          <p className="text-slate-800 font-medium text-[9px] whitespace-pre-line leading-tight">
                            {printingInvoice.notes}
                          </p>
                        </div>
                      )}
                    </div>
                    </div>

                    {/* Table */}
                    <div className="z-10 select-none">
                      <table className="w-full text-right border border-amber-800 font-serif text-[10px]">
                        <thead>
                          <tr className="bg-amber-50 text-amber-900 font-extrabold text-[9.5px] border-b-2 border-amber-800">
                            <th className="py-1 px-2 border-l border-[#cca43b] text-center w-8">#</th>
                            <th className="py-1 px-2 border-l border-[#cca43b]">{printingInvoice.type === 'service_only' ? 'البيان المالي للخدمات الفندقية والمرافق والمبيعات' : 'البيان المالي للخدمات الفندقية والأغذية'}</th>
                            <th className="py-1 px-2 border-l border-[#cca43b] text-center w-16">{printingInvoice.type === 'service_only' ? 'سعر الخدمة' : 'سعر الوحدة'}</th>
                            <th className="py-1 px-2 border-l border-[#cca43b] text-center w-10">{printingInvoice.type === 'service_only' ? 'الكمية' : 'الليالي'}</th>
                            <th className="py-1 px-2 text-left w-24">صافي المستحق</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-amber-800 bg-white">
                          {getInvoiceRows(printingInvoice).map((row, idx) => (
                            <tr key={row.id || idx}>
                              <td className="py-1 px-2 text-center border-l border-amber-800 font-mono">{idx + 1}</td>
                              <td className="py-1 px-2 border-l border-amber-800 font-bold">{row.descAr}</td>
                              <td className="py-1 px-2 text-center border-l border-amber-800 font-mono">{row.rate.toLocaleString()}</td>
                              <td className="py-1 px-2 text-center border-l border-amber-800 font-mono">{row.qtyText}</td>
                              <td className="py-1 px-2 text-left font-mono font-black text-amber-950">{row.subtotal.toLocaleString()} {printingInvoice.currency}</td>
                            </tr>
                          ))}
                          {printingInvoice.extraServices.length > 0 && 
                            printingInvoice.extraServices
                              .filter(srv => srv.name !== 'وجية فطور الصباح / Breakfast' || srv.amount > 0)
                              .map((srv, idx) => (
                                <tr key={idx} className="bg-amber-50/[0.08]">
                                  <td className="py-1 px-2 text-center border-l border-amber-800 font-mono">{getInvoiceRows(printingInvoice).length + idx + 1}</td>
                                  <td className="py-1 px-2 border-l border-amber-800">{srv.name.split(' / ')[0]}</td>
                                  <td className="py-1 px-2 text-center border-l border-amber-800 font-mono">{srv.amount.toLocaleString()}</td>
                                  <td className="py-1 px-2 text-center border-l border-amber-800 font-mono">{srv.quantity || 1}</td>
                                  <td className="py-1 px-2 text-left font-mono font-bold text-amber-900">{(srv.amount * (srv.quantity || 1)).toLocaleString()} {printingInvoice.currency}</td>
                                </tr>
                              ))
                          }
                        </tbody>
                      </table>
                    </div>

                    {/* Summary row */}
                    <div className="grid grid-cols-12 gap-2 items-stretch text-[10.5px] z-10 select-none">
                      {invoicePrintSize !== 'a6' ? (
                        <div className="col-span-7 border border-amber-700/20 bg-white p-2 rounded-xl text-amber-800 text-right">
                          <span className="text-[8px] font-black block pb-0.5">ملاحظات ووصايا الواحة:</span>
                          <p className="text-[9.5px] leading-tight italic whitespace-pre-line">{printingInvoice.notes || 'لا توجد ملاحظات.'}</p>
                        </div>
                      ) : (
                        <div className="col-span-6 border border-amber-700/25 bg-amber-50/10 p-2 rounded-xl text-right flex flex-col justify-between font-serif">
                          <div>
                            <span className="text-[8px] font-black text-amber-900 block pb-1 border-b border-amber-800/20">خاتم وتصديق الاستقبال:</span>
                            <div className="text-[8px] text-amber-800 mt-1">الكاتب: {printingInvoice.receptionistName}</div>
                          </div>
                          <div className="flex items-center gap-1.5 mt-1">
                            <div className="w-10 h-10 rounded-full border border-amber-800 border-dashed flex items-center justify-center text-[4px] text-amber-800 font-bold shrink-0 bg-white">الختم البيئي</div>
                            <div className="flex-1 h-10 border border-dashed border-amber-800/20 rounded flex items-center justify-center text-[7px] text-amber-700">توقيع الوكيل</div>
                          </div>
                        </div>
                      )}
                      <div className={`${invoicePrintSize === 'a6' ? 'col-span-6' : 'col-span-5'} p-2 bg-amber-50/20 border border-amber-800 rounded-xl flex flex-col justify-between gap-0.5`}>
                        <div className="flex justify-between text-[9px]"><span>المجموع:</span> <span className="font-mono">{printingInvoice.subtotal.toLocaleString()} {printingInvoice.currency}</span></div>
                        {printingInvoice.discount > 0 && <div className="flex justify-between text-rose-700 text-[9px]"><span>خصومات خاصة:</span> <span className="font-mono">- {printingInvoice.discount.toLocaleString()} {printingInvoice.currency}</span></div>}
                        {printingInvoice.vatAmount !== undefined && printingInvoice.vatAmount > 0 && (
                          <div className="flex justify-between text-[9px] text-amber-800"><span>ضريبة القيمة المضافة (TVA {printingInvoice.vatRate !== undefined ? printingInvoice.vatRate : 9}%):</span> <span className="font-mono">+ {printingInvoice.vatAmount.toLocaleString()} {printingInvoice.currency}</span></div>
                        )}
                        {printingInvoice.stampDuty !== undefined && printingInvoice.stampDuty > 0 && (
                          <div className="flex justify-between text-[9px] text-amber-800"><span>الطابع الضريبي (Timbre):</span> <span className="font-mono">+ {printingInvoice.stampDuty.toLocaleString()} {printingInvoice.currency}</span></div>
                        )}
                        {printingInvoice.touristTax !== undefined && printingInvoice.touristTax > 0 && (
                          <div className="flex justify-between text-[9px] text-amber-805">
                            <span className="flex items-center gap-1">
                              <span>الضريبة السياحية</span>
                              <span className="text-[8.5px] text-amber-700 font-normal">{getTouristTaxFormulaText(printingInvoice)}</span>
                            </span>
                            <span className="font-mono">+ {getInvoiceTouristTaxTotal(printingInvoice).toLocaleString()} {printingInvoice.currency}</span>
                          </div>
                        )}
                        <div className="flex justify-between border-t border-amber-800 pt-0.5 font-black text-amber-950"><span>الصافي المجموع المطلوب:</span> <span className="font-mono text-amber-950">{printingInvoice.total.toLocaleString()} {printingInvoice.currency}</span></div>
                        <div className="flex justify-between text-amber-900 font-bold text-[9.5px]"><span>المبلغ المقبوض:</span> <span className="font-mono">{printingInvoice.amountPaid.toLocaleString()} {printingInvoice.currency}</span></div>
                      </div>
                    </div>

                    {/* Footer sign section and seal */}
                    {invoicePrintSize !== 'a6' && (
                      <div className="flex justify-between items-center text-[9px] font-serif z-10 pt-1 border-t border-dashed border-amber-800/30">
                        <div>مسؤول الاستقبال المستلم: <strong>{printingInvoice.receptionistName}</strong></div>
                        <div className="flex items-center gap-1 select-none">
                          <span>الختم:</span>
                          <div className="w-5 h-5 rounded-full border border-amber-800 border-dashed bg-amber-50"></div>
                        </div>
                      </div>
                    )}

                  </div>
                </div>
              )}

              {/* Theme 7: Modern Tech System Receipt Layout */}
              {invoiceTheme === 'modern-tech' && (
                <div 
                  id="print-invoice" 
                  className={`bg-[#fafbfc] text-slate-900 relative p-4 flex flex-col justify-between font-mono theme-modern-tech border-2 border-slate-800 invoice-size-${invoicePrintSize}`}
                  dir="rtl"
                  style={getPrintSizeStyles()}
                >
                  {/* Header */}
                  <div className="flex justify-between items-start border-b border-slate-800 pb-2 z-10">
                    <div>
                      <span className="text-[8px] text-slate-500 font-bold block mb-0.5">SYSTEM GENERATED OFFICIAL RECEIPT</span>
                      <h1 className="text-base font-black text-slate-900 leading-none">{hotelSettings.hotelNameAr} ({hotelSettings.hotelNameEn})</h1>
                      <span className="text-[9px] text-slate-400 block mt-1">TEL: {hotelSettings.hotelPhone}</span>
                    </div>
                    <div className="text-left font-mono text-[9px] text-slate-500">
                      <div className="bg-slate-800 text-white px-2 py-0.5 text-[8px] font-bold inline-block rounded mb-1">CASH_PAID</div>
                      <div>REC-NUMBER: <strong>{printingInvoice.invoiceNumber}</strong></div>
                      <div>PAY-METHOD: <strong>{printingInvoice.paymentMethod ? printingInvoice.paymentMethod.toUpperCase() : 'CASH'}</strong></div>
                    </div>
                  </div>

                  {/* Symmetrical split tech boxes */}
                  <div className="grid grid-cols-2 gap-2 text-[10.5px] z-10 select-none">
                    <div className="border border-slate-300 p-2 bg-white text-right">
                      <span className="text-[8px] text-[#cca43b] font-bold block pb-0.5 border-b border-slate-100">
                        {printingInvoice.payerType === 'company' ? 'COMPANY_METADATA' : 'CLIENT_METADATA'}
                      </span>
                      <div className="font-black text-slate-900 mt-1">{printingInvoice.guestNames.join(' + ')}</div>
                      {printingInvoice.payerType === 'company' ? (
                        printingInvoice.companyTaxId && <div className="text-[9px] font-mono text-slate-400">[TAX-ID: {printingInvoice.companyTaxId}]</div>
                      ) : (
                        printingInvoice.guestIdNumber && <div className="text-[9px] font-mono text-slate-400">[ID-REF: {printingInvoice.guestIdNumber}]</div>
                      )}
                    </div>
                    <div className="flex flex-col gap-2">
                      {printingInvoice.type === 'service_only' ? (
                        <div className="border border-slate-300 p-2 bg-white text-right">
                          <span className="text-[8px] text-[#cca43b] font-bold block pb-0.5 border-b border-slate-100">LOG_SERVICE_FIELDS</span>
                          <div className="font-bold text-slate-800 mt-1">ALLOC: {printingInvoice.roomNumber}</div>
                          <div className="text-[9px] text-slate-400">TIMESTAMP: {formatDateDMY(printingInvoice.checkInDate)}</div>
                        </div>
                      ) : (
                        <div className="border border-slate-300 p-2 bg-white text-right">
                          <span className="text-[8px] text-[#cca43b] font-bold block pb-0.5 border-b border-slate-100">LOG_RESIDENCY_FIELDS</span>
                          <div className="font-bold text-slate-800 mt-1">ROOM_ALLOC: {printingInvoice.type === 'group' ? '' : 'غرفة '}{printingInvoice.roomNumber} ({printingInvoice.nightsCount} NIGHTS)</div>
                          <div className="text-[9px] text-slate-400">SPAN: {formatDateDMY(printingInvoice.checkInDate)} / {formatDateDMY(printingInvoice.checkOutDate)}</div>
                        </div>
                      )}
                      {invoicePrintSize !== 'a6' && printingInvoice.notes && (
                        <div className="border border-slate-300 p-2 bg-slate-50 text-right">
                          <span className="text-slate-500 font-bold block text-[8px]">GUEST_NOTES:</span>
                          <p className="text-slate-800 font-medium text-[9px] whitespace-pre-line leading-tight">
                            {printingInvoice.notes}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Table */}
                  <div className="z-10 select-none">
                    <table className="w-full text-right border border-slate-800 text-[10px]">
                      <thead>
                        <tr className="bg-slate-100 text-slate-800 font-bold text-[9px] border-b border-slate-800">
                          <th className="py-1 px-2 border-l border-slate-800 text-center w-8">#</th>
                          <th className="py-1 px-2 border-l border-slate-800">EXPENSE_DESCRIPTION_LOG</th>
                          <th className="py-1 px-2 border-l border-slate-800 text-center w-16">UNIT_PRICE</th>
                          <th className="py-1 px-2 border-l border-slate-800 text-center w-10">QTY</th>
                          <th className="py-1 px-2 text-left w-24">TOTAL_AMT</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-300 bg-white">
                        {getInvoiceRows(printingInvoice).map((row, idx) => (
                          <tr key={row.id || idx}>
                            <td className="py-1 px-2 text-center border-l border-slate-300 font-mono">{idx + 1}</td>
                            <td className="py-1 px-2 border-l border-slate-300 font-bold">{row.descAr}</td>
                            <td className="py-1 px-2 text-center border-l border-slate-300 font-mono">{row.rate.toLocaleString()}</td>
                            <td className="py-1 px-2 text-center border-l border-slate-300 font-mono">{row.qtyText}</td>
                            <td className="py-1 px-2 text-left font-mono font-black">{row.subtotal.toLocaleString()} {printingInvoice.currency}</td>
                          </tr>
                        ))}
                        {printingInvoice.extraServices.length > 0 && 
                          printingInvoice.extraServices
                            .filter(srv => srv.name !== 'وجية فطور الصباح / Breakfast' || srv.amount > 0)
                            .map((srv, idx) => (
                              <tr key={idx} className="bg-slate-50">
                                <td className="py-1 px-2 text-center border-l border-slate-300 font-mono">{getInvoiceRows(printingInvoice).length + idx + 1}</td>
                                <td className="py-1 px-2 border-l border-slate-300">{srv.name.split(' / ')[0]}</td>
                                <td className="py-1 px-2 text-center border-l border-slate-300 font-mono">{srv.amount.toLocaleString()}</td>
                                <td className="py-1 px-2 text-center border-l border-slate-300 font-mono">{srv.quantity || 1}</td>
                                <td className="py-1 px-2 text-left font-mono font-bold">{(srv.amount * (srv.quantity || 1)).toLocaleString()} {printingInvoice.currency}</td>
                              </tr>
                            ))
                        }
                      </tbody>
                    </table>
                  </div>

                  {/* Summary row */}
                  <div className="grid grid-cols-12 gap-2 items-stretch text-[10.5px] z-10 select-none">
                    {invoicePrintSize !== 'a6' ? (
                      <div className="col-span-7 border border-slate-300 bg-white p-2 text-slate-500 text-right font-mono">
                        <span className="text-[8px] font-black text-slate-500 block pb-0.5">SYS_RECEIPT_NOTES:</span>
                        <p className="text-[9px] leading-tight whitespace-pre-line">{printingInvoice.notes || 'NONE'}</p>
                      </div>
                    ) : (
                      <div className="col-span-6 border border-slate-300 bg-slate-50 p-2 text-right flex flex-col justify-between font-mono">
                        <div>
                          <span className="text-[7.5px] font-bold text-slate-500 block pb-1 border-b border-slate-200">SYS_STAMP_VERIFIED:</span>
                          <div className="text-[8px] text-slate-400 mt-1">AUTH_OPERATOR: {printingInvoice.receptionistName}</div>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="w-10 h-10 rounded border border-slate-400 border-dashed flex items-center justify-center text-[5px] text-slate-500 font-bold shrink-0 bg-white">STAMP_ID</div>
                          <div className="flex-1 h-10 border border-dashed border-slate-300 rounded flex items-center justify-center text-[7px] text-slate-400">OPERATOR_SIG</div>
                        </div>
                      </div>
                    )}
                    <div className={`${invoicePrintSize === 'a6' ? 'col-span-6' : 'col-span-5'} p-2 bg-slate-100 border border-slate-800 flex flex-col justify-between gap-0.5`}>
                      <div className="flex justify-between text-[8px]"><span>SUBTOTAL:</span> <span className="font-mono">{printingInvoice.subtotal.toLocaleString()}</span></div>
                      {printingInvoice.discount > 0 && <div className="flex justify-between text-rose-600 text-[8px]"><span>DISCOUNT:</span> <span className="font-mono">-{printingInvoice.discount.toLocaleString()}</span></div>}
                      {printingInvoice.vatAmount !== undefined && printingInvoice.vatAmount > 0 && (
                        <div className="flex justify-between text-slate-600 text-[8px]"><span>VAT (TVA {printingInvoice.vatRate !== undefined ? printingInvoice.vatRate : 9}%):</span> <span className="font-mono">+{printingInvoice.vatAmount.toLocaleString()}</span></div>
                      )}
                      {printingInvoice.stampDuty !== undefined && printingInvoice.stampDuty > 0 && (
                        <div className="flex justify-between text-slate-605 text-[8px]"><span>STAMP DUTY (Timbre):</span> <span className="font-mono">+{printingInvoice.stampDuty.toLocaleString()}</span></div>
                      )}
                      {printingInvoice.touristTax !== undefined && printingInvoice.touristTax > 0 && (
                        <div className="flex justify-between text-slate-600 text-[8px]">
                          <span className="flex items-center gap-1">
                            <span>TOURIST TAX</span>
                            <span className="text-[7.5px] text-slate-500 font-normal">{getTouristTaxFormulaText(printingInvoice)}</span>
                          </span>
                          <span className="font-mono">+{getInvoiceTouristTaxTotal(printingInvoice).toLocaleString()}</span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-slate-400 pt-0.5 font-bold text-slate-900"><span>TOTAL REQ:</span> <span className="font-mono">{printingInvoice.total.toLocaleString()} {printingInvoice.currency}</span></div>
                      <div className="flex justify-between text-emerald-850 font-bold text-[8px]"><span>PAID AMOUNT:</span> <span className="font-mono">{printingInvoice.amountPaid.toLocaleString()} {printingInvoice.currency}</span></div>
                    </div>
                  </div>

                  {/* Footer sign section and barcode */}
                  <div className="flex justify-between items-center text-[9px] z-10 pt-1 border-t border-dashed border-slate-400/50">
                    <div>RECEIVER_AGENT: {printingInvoice.receptionistName} (WIN-HOTEL-SERVER)</div>
                    <div className="flex items-center gap-1 opacity-[0.8] select-none">
                      <div className="flex gap-0.5 h-3 items-center">
                        <div className="w-[1px] h-full bg-slate-900" />
                        <div className="w-[2px] h-full bg-slate-900" />
                        <div className="w-[1px] h-full bg-slate-900" />
                        <div className="w-3 h-full bg-slate-900" />
                        <div className="w-[1px] h-full bg-slate-900" />
                        <div className="w-1.5 h-full bg-slate-900" />
                      </div>
                      <span className="text-[7.5px]">HASH_VERIFIED</span>
                    </div>
                  </div>

                </div>
              )}

              {/* Theme 7: Retro Navy Deep */}
              {invoiceTheme === 'retro-navy' && (
                <div 
                  id="print-invoice" 
                  className={`bg-[#f0f4f8] text-[#1a2d42] relative p-5 flex flex-col justify-between font-serif border-4 border-indigo-950 invoice-size-${invoicePrintSize} theme-retro-navy`}
                  dir="rtl"
                  style={getPrintSizeStyles()}
                >
                  {/* Header */}
                  <div className="flex justify-between items-start border-b-2 border-indigo-950 pb-2 z-10">
                    <div>
                      <h1 className="font-serif font-black text-indigo-950 text-base">{hotelSettings.hotelNameAr} ({hotelSettings.hotelNameEn})</h1>
                      <p className="text-[9.5px] text-[#cca43b] font-bold">{hotelSettings.hotelSubtitle || 'وصل حساب مالي معتمد'}</p>
                      <p className="text-[9px] text-slate-500 font-sans mt-0.5 flex flex-wrap justify-end gap-x-1.5 leading-tight print-logo-desc">
                        <span className="whitespace-nowrap">الهاتف: {hotelSettings.hotelPhone}</span>
                        <span className="text-slate-400">|</span>
                        <span className="whitespace-nowrap print-hotel-email">البريد: {hotelSettings.hotelEmail}</span>
                      </p>
                    </div>
                    <div className="text-left">
                      <div className="bg-indigo-950 text-white uppercase tracking-widest font-black inline-block px-3 py-0.5 rounded text-[9px] mb-1">
                        وصل الحساب التقليدي
                      </div>
                      <div className="text-[10px] font-black text-slate-800 block">رقم المعاملة: <span className="font-mono">{printingInvoice.invoiceNumber}</span></div>
                    </div>
                  </div>

                  {/* Symmetrical split tech boxes */}
                  <div className="grid grid-cols-2 gap-2 text-[10.5px] z-10">
                    <div className="border border-indigo-950/20 p-2 bg-white text-right">
                      <span className="text-[8px] text-[#cca43b] font-black block pb-0.5 border-b border-indigo-100">بيانات المستفيد</span>
                      <div className="font-black text-indigo-950 mt-1">{printingInvoice.guestNames.join(' + ')}</div>
                      {printingInvoice.guestIdNumber && <div className="text-[9px] font-mono text-slate-400">رقم الإثبات: {printingInvoice.guestIdNumber}</div>}
                    </div>
                    <div className="flex flex-col gap-2">
                      {printingInvoice.type === 'service_only' ? (
                        <div className="border border-indigo-950/20 p-2 bg-white text-right">
                          <span className="text-[8px] text-[#cca43b] font-black block pb-0.5 border-b border-indigo-100">تفاصيل العملية المباشرة</span>
                          <div className="font-bold text-indigo-900 mt-1">الخدمة المستفاد منها: {printingInvoice.roomNumber}</div>
                          <div className="text-[9px] text-slate-500">التاريخ: {formatDateDMY(printingInvoice.checkInDate)}</div>
                        </div>
                      ) : (
                        <div className="border border-indigo-950/20 p-2 bg-white text-right">
                          <span className="text-[8px] text-[#cca43b] font-black block pb-0.5 border-b border-indigo-100">تفاصيل الإقامة الفندقية</span>
                          <div className="font-bold text-indigo-900 mt-1">الغرفة المخصصة: {printingInvoice.type === 'group' ? '' : 'رقم '}{printingInvoice.roomNumber} ({printingInvoice.nightsCount} ليالٍ)</div>
                          <div className="text-[9px] text-slate-500">الفترة: {formatDateDMY(printingInvoice.checkInDate)} إلى {formatDateDMY(printingInvoice.checkOutDate)}</div>
                        </div>
                      )}
                      {invoicePrintSize !== 'a6' && printingInvoice.notes && (
                        <div className="border border-indigo-950/20 p-2 bg-white text-right">
                          <span className="text-[#cca43b] font-black block text-[8px]">ملاحظات ومعاملات الضيف:</span>
                          <p className="text-slate-800 font-medium text-[9px] whitespace-pre-line leading-tight">
                            {printingInvoice.notes}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Table */}
                  <div className="z-10">
                    <table className="w-full text-right border border-indigo-950 text-[10px]">
                      <thead>
                        <tr className="bg-indigo-950 text-white font-bold text-[9px] border-b border-indigo-950">
                          <th className="py-1 px-2 border-l border-indigo-800 text-center w-8">#</th>
                          <th className="py-1 px-2 border-l border-indigo-800">{printingInvoice.type === 'service_only' ? 'بيان وتفاصيل الخدمات والمبيعات والمرافق' : 'بيان الخدمات والخصومات'}</th>
                          <th className="py-1 px-2 border-l border-indigo-800 text-center w-16">{printingInvoice.type === 'service_only' ? 'سعر الخدمة' : 'سعر الليلة'}</th>
                          <th className="py-1 px-2 border-l border-indigo-800 text-center w-10">{printingInvoice.type === 'service_only' ? 'الكمية' : 'الأيام'}</th>
                          <th className="py-1 px-2 text-left w-24">المجموع الإجمالي</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-indigo-100 bg-white">
                        {getInvoiceRows(printingInvoice).map((row, idx) => (
                          <tr key={row.id || idx}>
                            <td className="py-1 px-2 text-center border-l border-indigo-100 font-mono">{idx + 1}</td>
                            <td className="py-1 px-2 border-l border-indigo-100 font-bold">{row.descAr}</td>
                            <td className="py-1 px-2 text-center border-l border-indigo-100 font-mono">{row.rate.toLocaleString()}</td>
                            <td className="py-1 px-2 text-center border-l border-indigo-100 font-mono">{row.qtyText}</td>
                            <td className="py-1 px-2 text-left font-mono font-black">{row.subtotal.toLocaleString()} {printingInvoice.currency}</td>
                          </tr>
                        ))}
                        {printingInvoice.extraServices.length > 0 && 
                          printingInvoice.extraServices
                            .filter(srv => srv.name !== 'وجية فطور الصباح / Breakfast' || srv.amount > 0)
                            .map((srv, idx) => (
                              <tr key={idx} className="bg-indigo-50/20">
                                <td className="py-1 px-2 text-center border-l border-indigo-100 font-mono">{getInvoiceRows(printingInvoice).length + idx + 1}</td>
                                <td className="py-1 px-2 border-l border-indigo-100">{srv.name.split(' / ')[0]}</td>
                                <td className="py-1 px-2 text-center border-l border-indigo-100 font-mono">{srv.amount.toLocaleString()}</td>
                                <td className="py-1 px-2 text-center border-l border-indigo-100 font-mono">{srv.quantity || 1}</td>
                                <td className="py-1 px-2 text-left font-mono font-bold">{(srv.amount * (srv.quantity || 1)).toLocaleString()} {printingInvoice.currency}</td>
                              </tr>
                            ))
                        }
                      </tbody>
                    </table>
                  </div>

                  {/* Summary row */}
                  <div className="grid grid-cols-12 gap-2 items-stretch text-[10.5px] z-10">
                    {invoicePrintSize !== 'a6' ? (
                      <div className="col-span-7 border border-indigo-200 bg-white p-2 text-slate-500 text-right">
                        <span className="text-[8px] font-black text-indigo-950 block pb-0.5">ملاحظات رسمية:</span>
                        <p className="text-[9px] leading-tight whitespace-pre-line">{printingInvoice.notes || 'لا توجد ملاحظات.'}</p>
                      </div>
                    ) : (
                      <div className="col-span-6 border border-indigo-950/20 bg-[#f7f9fb] p-2 text-right flex flex-col justify-between font-sans">
                        <div>
                          <span className="text-[8px] font-black text-indigo-950 block pb-1 border-b border-indigo-100">ختم وموافقة عامل الاستقبال:</span>
                          <div className="text-[8px] text-indigo-900 mt-1">الاسم: {printingInvoice.receptionistName}</div>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <div className="w-10 h-10 rounded-full border border-indigo-950 border-dashed flex items-center justify-center text-[4px] text-indigo-950 font-bold shrink-0 bg-white">ختم معتمد</div>
                          <div className="flex-1 h-10 border border-dashed border-indigo-950/20 rounded flex items-center justify-center text-[7px] text-indigo-900">توقيع المستلم</div>
                        </div>
                      </div>
                    )}
                    <div className={`${invoicePrintSize === 'a6' ? 'col-span-6' : 'col-span-5'} p-2 bg-indigo-50 border border-indigo-950 flex flex-col justify-between gap-0.5`}>
                      <div className="flex justify-between text-[8px]"><span>المجموع الفرعي:</span> <span className="font-mono">{printingInvoice.subtotal.toLocaleString()}</span></div>
                      {printingInvoice.discount > 0 && <div className="flex justify-between text-rose-600 text-[8px]"><span>الخصم الممنوح:</span> <span className="font-mono">-{printingInvoice.discount.toLocaleString()}</span></div>}
                      <div className="flex justify-between border-t border-indigo-300 pt-0.5 font-bold text-indigo-950"><span>المطلوب دفعه:</span> <span className="font-mono">{printingInvoice.total.toLocaleString()} {printingInvoice.currency}</span></div>
                      <div className="flex justify-between text-emerald-800 font-bold text-[8px]"><span>المبلغ المدفوع فعلاً:</span> <span className="font-mono">{printingInvoice.amountPaid.toLocaleString()} {printingInvoice.currency}</span></div>
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="flex justify-between items-center text-[9px] z-10 pt-1 border-t border-dashed border-indigo-300/50">
                    <div>عامل الاستقبال المسؤول: {printingInvoice.receptionistName}</div>
                    <div className="text-[8px] text-slate-400">نظام فندق وضيافة الأجواد الرقمي ✓</div>
                  </div>
                </div>
              )}

              {/* Theme 8: Vintage Gold Ornate */}
              {invoiceTheme === 'vintage-gold' && (
                <div 
                  id="print-invoice" 
                  className={`bg-[#fdfbf7] text-amber-950 relative p-5 flex flex-col justify-between font-serif border-4 double border-amber-850 invoice-size-${invoicePrintSize} theme-vintage-gold`}
                  dir="rtl"
                  style={getPrintSizeStyles()}
                >
                  <div className="text-center border-b-2 border-amber-900 pb-1.5 z-10">
                    <h1 className="font-bold text-amber-900 text-base">{hotelSettings.hotelNameAr} ({hotelSettings.hotelNameEn})</h1>
                    <p className="text-[8px] text-[#cca43b] tracking-wider uppercase">استمارة وصل الحساب الذهبية للمحاسبة الفندقية</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[10.5px] z-10">
                    <div className="border border-amber-800/25 p-2 bg-white text-right">
                      <span className="text-[8px] text-amber-600 block border-b border-amber-100">هوية الزائرين</span>
                      <div className="font-extrabold text-amber-950 mt-1">{printingInvoice.guestNames.join(' + ')}</div>
                    </div>
                    <div className="flex flex-col gap-2">
                      <div className="border border-amber-800/25 p-2 bg-white text-right">
                        <span className="text-[8px] text-amber-600 block border-b border-amber-100">رقم الفاتورة وتفاصيل النزل</span>
                        {printingInvoice.type === 'service_only' ? (
                          <div className="font-bold text-amber-900 mt-1">الخدمة: {printingInvoice.roomNumber} • الوصل: {printingInvoice.invoiceNumber}</div>
                        ) : (
                          <div className="font-bold text-amber-900 mt-1">{printingInvoice.type === 'group' ? '' : 'الغرفة: رقم '}{printingInvoice.roomNumber} • الوصل: {printingInvoice.invoiceNumber}</div>
                        )}
                      </div>
                      {invoicePrintSize !== 'a6' && printingInvoice.notes && (
                        <div className="border border-amber-800/25 p-2 bg-white text-right">
                          <span className="text-amber-700 font-bold block text-[8px]">ملاحظات ومعاملات الضيف:</span>
                          <p className="text-amber-950 font-medium text-[9px] whitespace-pre-line leading-tight">
                            {printingInvoice.notes}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Table */}
                  <div className="z-10">
                    <table className="w-full text-right border border-amber-850 text-[10px]">
                      <thead>
                        <tr className="bg-amber-900 text-white font-bold text-[9px]">
                          <th className="py-1 px-2 border-l border-amber-800">{printingInvoice.type === 'service_only' ? 'بيان وتفاصيل الخدمات والمبيعات والأغذية المستهلكة' : 'بيان الخدمات والحلول السكنية'}</th>
                          <th className="py-1 px-2 text-center w-16">{printingInvoice.type === 'service_only' ? 'سعر الخدمة' : 'سعر الليلة'}</th>
                          <th className="py-1 px-2 text-center w-10">{printingInvoice.type === 'service_only' ? 'الكمية' : 'الأيام'}</th>
                          <th className="py-1 px-2 text-left w-24">المجموع الإجمالي</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-amber-100 bg-white">
                        {getInvoiceRows(printingInvoice).map((row, idx) => (
                          <tr key={row.id || idx}>
                            <td className="py-1 px-2 font-bold">{row.descAr}</td>
                            <td className="py-1 px-2 text-center font-mono">{row.rate.toLocaleString()}</td>
                            <td className="py-1 px-2 text-center font-mono">{row.qtyText}</td>
                            <td className="py-1 px-2 text-left font-mono font-black">{row.subtotal.toLocaleString()} {printingInvoice.currency}</td>
                          </tr>
                        ))}
                        {printingInvoice.extraServices.length > 0 && 
                          printingInvoice.extraServices
                            .filter(srv => srv.name !== 'وجية فطور الصباح / Breakfast' || srv.amount > 0)
                            .map((srv, idx) => (
                              <tr key={idx} className="bg-amber-50/20">
                                <td className="py-1 px-2">{srv.name.split(' / ')[0]}</td>
                                <td className="py-1 px-2 text-center font-mono">{srv.amount.toLocaleString()}</td>
                                <td className="py-1 px-2 text-center font-mono">{srv.quantity || 1}</td>
                                <td className="py-1 px-2 text-left font-mono font-bold">{(srv.amount * (srv.quantity || 1)).toLocaleString()} {printingInvoice.currency}</td>
                              </tr>
                            ))
                        }
                      </tbody>
                    </table>
                  </div>

                  <div className="grid grid-cols-12 gap-2 items-stretch text-[10.5px] z-10">
                    {invoicePrintSize !== 'a6' ? (
                      <div className="col-span-7 border border-amber-200 bg-white p-2 text-slate-500 text-right">
                        <span className="text-[8px] font-black text-amber-900 block pb-0.5">ملاحظات:</span>
                        <p className="text-[9px] leading-tight whitespace-pre-line">{printingInvoice.notes || 'لا توجد ملاحظات.'}</p>
                      </div>
                    ) : (
                      <div className="col-span-6 border border-amber-900 bg-amber-50/10 p-2 text-right flex flex-col justify-between font-serif">
                        <div>
                          <span className="text-[8px] font-bold text-amber-905 block pb-1 border-b border-amber-900/30">الختم العتيق والتصديق:</span>
                          <div className="text-[8px] text-amber-800 mt-1">المستقبل: {printingInvoice.receptionistName}</div>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <div className="w-10 h-10 rounded-full border-2 border-double border-amber-900 flex items-center justify-center text-[4px] text-amber-900 font-bold shrink-0 bg-white">ختم ذهبي</div>
                          <div className="flex-1 h-10 border border-dashed border-amber-800/30 rounded flex items-center justify-center text-[7px] text-amber-805">إمضاء رسمي</div>
                        </div>
                      </div>
                    )}
                    <div className={`${invoicePrintSize === 'a6' ? 'col-span-6' : 'col-span-5'} p-2 bg-amber-50 border border-amber-900 flex flex-col justify-between gap-0.5`}>
                      <div className="flex justify-between border-t border-amber-300 pt-0.5 font-bold text-amber-950"><span>المطلوب دفعه:</span> <span className="font-mono">{printingInvoice.total.toLocaleString()} {printingInvoice.currency}</span></div>
                      <div className="flex justify-between text-emerald-800 font-bold text-[8px]"><span>المبلغ المدفوع:</span> <span className="font-mono">{printingInvoice.amountPaid.toLocaleString()} {printingInvoice.currency}</span></div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-[9px] z-10 pt-1 border-t border-dashed border-amber-300/50">
                    <div>تأكيد الاستقبال: {printingInvoice.receptionistName}</div>
                    <div className="text-[8px] text-[#cca43b] font-sans">تسمية وتوثيق فندق وضيافة الأجواد الممتازة ✓</div>
                  </div>
                </div>
              )}

              {/* Theme 9: Sleek Charcoal Dark */}
              {invoiceTheme === 'sleek-dark' && (
                <div 
                  id="print-invoice" 
                  className={`bg-stone-900 text-stone-100 relative p-5 flex flex-col justify-between font-sans border-2 border-stone-800 invoice-size-${invoicePrintSize} theme-sleek-dark`}
                  dir="rtl"
                  style={getPrintSizeStyles()}
                >
                  <div className="flex justify-between items-start border-b border-stone-800 pb-2 z-10">
                    <div>
                      <h1 className="font-black text-stone-100 text-base">{hotelSettings.hotelNameAr} ({hotelSettings.hotelNameEn})</h1>
                      <span className="text-[8.5px] text-[#cca43b] font-mono block">OFFICIAL RESIDENCY RECEIPT • MODEL 9</span>
                    </div>
                    <div className="bg-stone-800 text-white px-2.5 py-0.5 text-xs font-black rounded">
                      {printingInvoice.type === 'service_only' ? printingInvoice.roomNumber : `${printingInvoice.type === 'group' ? '' : 'غرفة '}${printingInvoice.roomNumber}`}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[10.5px] z-10">
                    <div className="border border-stone-800 p-2 bg-stone-950/60 text-right">
                      <span className="text-[8px] text-[#cca43b] block">بيانات النزيل</span>
                      <div className="font-black text-white mt-1">{printingInvoice.guestNames.join(' + ')}</div>
                    </div>
                    <div className="flex flex-col gap-2">
                      <div className="border border-stone-800 p-2 bg-stone-950/60 text-right">
                        <span className="text-[8px] text-[#cca43b] block">رقم المعاملة والمدفوعات</span>
                        <div className="font-bold text-stone-200 mt-1">المعرفة: {printingInvoice.invoiceNumber} • الدفع: {printingInvoice.paymentMethod || 'نقداً'}</div>
                      </div>
                      {invoicePrintSize !== 'a6' && printingInvoice.notes && (
                        <div className="border border-stone-800 p-2 bg-stone-950/60 text-right">
                          <span className="text-[#cca43b] font-bold block text-[8px]">ملاحظات ومعاملات الضيف:</span>
                          <p className="text-stone-300 font-medium text-[9px] whitespace-pre-line leading-tight">
                            {printingInvoice.notes}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Table */}
                  <div className="z-10">
                    <table className="w-full text-right border border-stone-800 text-[10px]">
                      <thead>
                        <tr className="bg-stone-800 text-stone-100">
                          <th className="py-1 px-2 border-l border-stone-700">{printingInvoice.type === 'service_only' ? 'بيان الخدمات والمبيعات والمرافق' : 'البيان'}</th>
                          <th className="py-1 px-2 text-center w-16">{printingInvoice.type === 'service_only' ? 'سعر الخدمة' : 'سعر الوحدة'}</th>
                          <th className="py-1 px-2 text-center w-10">{printingInvoice.type === 'service_only' ? 'الكمية' : 'العدد'}</th>
                          <th className="py-1 px-2 text-left w-24">الإجمالي</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-850 bg-stone-900 text-stone-300">
                        {getInvoiceRows(printingInvoice).map((row, idx) => (
                          <tr key={row.id || idx}>
                            <td className="py-1 px-2 font-bold">{row.descAr}</td>
                            <td className="py-1 px-2 text-center font-mono">{row.rate.toLocaleString()}</td>
                            <td className="py-1 px-2 text-center font-mono">{row.qtyText}</td>
                            <td className="py-1 px-2 text-left font-mono font-black text-white">{row.subtotal.toLocaleString()} {printingInvoice.currency}</td>
                          </tr>
                        ))}
                        {printingInvoice.extraServices.length > 0 && 
                          printingInvoice.extraServices
                            .filter(srv => srv.name !== 'وجية فطور الصباح / Breakfast' || srv.amount > 0)
                            .map((srv, idx) => (
                              <tr key={idx} className="bg-stone-900/40 text-stone-300">
                                <td className="py-1 px-2 font-bold">{srv.name.split(' / ')[0]}</td>
                                <td className="py-1 px-2 text-center font-mono">{srv.amount.toLocaleString()}</td>
                                <td className="py-1 px-2 text-center font-mono">{srv.quantity || 1}</td>
                                <td className="py-1 px-2 text-left font-mono font-bold text-white">{(srv.amount * (srv.quantity || 1)).toLocaleString()} {printingInvoice.currency}</td>
                              </tr>
                            ))
                        }
                      </tbody>
                    </table>
                  </div>

                  <div className="grid grid-cols-12 gap-2 items-stretch text-[10.5px] z-10">
                    {invoicePrintSize !== 'a6' ? (
                      <div className="col-span-7 bg-stone-950/40 p-2 text-stone-300 text-right border border-stone-800 font-mono">
                        <span className="text-[8px] font-black text-stone-500 block pb-0.5">REMARKS:</span>
                        <p className="text-[9px] leading-tight whitespace-pre-line">{printingInvoice.notes || 'NONE'}</p>
                      </div>
                    ) : (
                      <div className="col-span-6 border border-stone-800 bg-stone-950 p-2 text-right flex flex-col justify-between font-mono">
                        <div>
                          <span className="text-[7.5px] font-bold text-stone-500 block pb-1 border-b border-stone-800">SYS_STAMP_VERIFIED:</span>
                          <div className="text-[8px] text-stone-400 mt-1">OPERATOR: {printingInvoice.receptionistName}</div>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <div className="w-10 h-10 rounded border border-stone-700 border-dashed flex items-center justify-center text-[5px] text-stone-500 font-bold shrink-0 bg-stone-900">STAMP_ID</div>
                          <div className="flex-1 h-10 border border-dashed border-stone-800 rounded flex items-center justify-center text-[7px] text-stone-500">OPERATOR_SIG</div>
                        </div>
                      </div>
                    )}
                    <div className={`${invoicePrintSize === 'a6' ? 'col-span-6' : 'col-span-5'} p-2 bg-stone-800 border border-stone-800 flex flex-col justify-between gap-0.5 text-white`}>
                      <div className="flex justify-between font-bold"><span>الإجمالي الفعلي:</span> <span className="font-mono text-white">{printingInvoice.total.toLocaleString()} {printingInvoice.currency}</span></div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-[9px] z-10 pt-1 border-t border-dashed border-stone-800">
                    <div>Agent Ref: {printingInvoice.receptionistName}</div>
                    <div className="text-[8px] text-stone-500 font-mono">CHARCOAL HOTEL INVOICING ARCHIVE</div>
                  </div>
                </div>
              )}

              {/* Theme 10: Corporate Steel Blue */}
              {invoiceTheme === 'corporate-blue' && (
                <div 
                  id="print-invoice" 
                  className={`bg-[#f4f7f6] text-slate-800 relative p-5 flex flex-col justify-between font-sans border-2 border-slate-700 invoice-size-${invoicePrintSize} theme-corporate-blue`}
                  dir="rtl"
                  style={getPrintSizeStyles()}
                >
                  <div className="flex justify-between items-center border-b-2 border-slate-700 pb-2 z-10">
                    <div className="text-right">
                      <h1 className="text-sm font-black text-slate-800">{hotelSettings.hotelNameAr} ({hotelSettings.hotelNameEn})</h1>
                      <span className="text-[8.5px] text-slate-500 block">نظام فواتير الاستقبال المعتمد</span>
                    </div>
                    <div className="bg-slate-700 text-white px-3 py-1 font-sans text-xs font-black rounded-lg">
                      {printingInvoice.type === 'service_only' ? printingInvoice.roomNumber : `${printingInvoice.type === 'group' ? '' : 'غرفة '}${printingInvoice.roomNumber}`}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[10.5px] z-10">
                    <div className="border border-slate-200 p-2 bg-white shadow-sm text-right">
                      <span className="text-[8px] text-[#cca43b] font-black block">اسم النزيل</span>
                      <div className="font-black text-slate-900 mt-1">{printingInvoice.guestNames.join(' + ')}</div>
                    </div>
                    <div className="flex flex-col gap-2">
                      <div className="border border-slate-200 p-2 bg-white shadow-sm text-right">
                        <span className="text-[8px] text-[#cca43b] font-black block">تفاصيل الفاتورة الرسمية</span>
                        {printingInvoice.type === 'service_only' ? (
                          <div className="text-[11px] font-bold">رقم: {printingInvoice.invoiceNumber} • خدمات ومرافق مباشرة</div>
                        ) : (
                          <div className="text-[11px] font-bold">رقم: {printingInvoice.invoiceNumber} • إقامة {printingInvoice.nightsCount} ليالٍ</div>
                        )}
                      </div>
                      {invoicePrintSize !== 'a6' && printingInvoice.notes && (
                        <div className="border border-slate-200 p-2 bg-white shadow-sm text-right">
                          <span className="text-slate-500 font-bold block text-[8px]">ملاحظات ومعاملات الضيف:</span>
                          <p className="text-slate-800 font-medium text-[9px] whitespace-pre-line leading-tight">
                            {printingInvoice.notes}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Table */}
                  <div className="z-10 bg-white shadow-sm rounded border border-slate-200">
                    <table className="w-full text-right text-[10px]">
                      <thead>
                        <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-200">
                          <th className="py-1.5 px-2">{printingInvoice.type === 'service_only' ? 'البيان وتفاصيل الخدمات المستهلكة' : 'البيان الرسمي للحلول'}</th>
                          <th className="py-1.5 px-2 text-center w-16 font-sans">{printingInvoice.type === 'service_only' ? 'سعر الخدمة' : 'سعر اليوم'}</th>
                          <th className="py-1.5 px-2 text-center w-10 font-sans">{printingInvoice.type === 'service_only' ? 'الكمية' : 'الليالي'}</th>
                          <th className="py-1.5 px-2 text-left w-24 font-sans">الإجمالي المطلوب</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-150">
                        {getInvoiceRows(printingInvoice).map((row, idx) => (
                          <tr key={row.id || idx}>
                            <td className="py-1.5 px-2 font-bold">{row.descAr}</td>
                            <td className="py-1.5 px-2 text-center font-mono">{row.rate.toLocaleString()}</td>
                            <td className="py-1.5 px-2 text-center font-mono">{row.qtyText}</td>
                            <td className="py-1.5 px-2 text-left font-mono font-black">{row.subtotal.toLocaleString()} {printingInvoice.currency}</td>
                          </tr>
                        ))}
                        {printingInvoice.extraServices.length > 0 && 
                          printingInvoice.extraServices
                            .filter(srv => srv.name !== 'وجية فطور الصباح / Breakfast' || srv.amount > 0)
                            .map((srv, idx) => (
                              <tr key={idx} className="bg-slate-50/50">
                                <td className="py-1.5 px-2 font-bold">{srv.name.split(' / ')[0]}</td>
                                <td className="py-1.5 px-2 text-center font-mono">{srv.amount.toLocaleString()}</td>
                                <td className="py-1.5 px-2 text-center font-mono">{srv.quantity || 1}</td>
                                <td className="py-1.5 px-2 text-left font-mono font-bold">{(srv.amount * (srv.quantity || 1)).toLocaleString()} {printingInvoice.currency}</td>
                              </tr>
                            ))
                        }
                      </tbody>
                    </table>
                  </div>

                  <div className="grid grid-cols-12 gap-2 items-stretch text-[10.5px] z-10">
                    {invoicePrintSize !== 'a6' ? (
                      <div className="col-span-7 bg-white p-2 text-slate-500 text-right border border-slate-200 shadow-sm rounded">
                        <span className="text-[8px] font-black text-slate-400 block pb-0.5">ملاحظات إضافية:</span>
                        <p className="text-[9px] leading-tight whitespace-pre-line">{printingInvoice.notes || 'لا توجد ملاحظات.'}</p>
                      </div>
                    ) : (
                      <div className="col-span-6 border border-slate-200 bg-slate-50 p-2 text-right flex flex-col justify-between font-sans shadow-sm rounded">
                        <div>
                          <span className="text-[7.5px] font-bold text-slate-550 block pb-1 border-b border-slate-200">الختم الإداري الرسمي:</span>
                          <div className="text-[8px] text-slate-500 mt-1">الاسم: {printingInvoice.receptionistName}</div>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <div className="w-10 h-10 rounded border border-slate-300 border-dashed flex items-center justify-center text-[4px] text-slate-500 font-bold shrink-0 bg-white shadow-sm">ختم معتمد</div>
                          <div className="flex-1 h-10 border border-dashed border-slate-200 rounded flex items-center justify-center text-[7px] text-slate-400">توقيع المستلم</div>
                        </div>
                      </div>
                    )}
                    <div className={`${invoicePrintSize === 'a6' ? 'col-span-6' : 'col-span-5'} p-2 bg-slate-105 bg-slate-100 border border-slate-200 rounded flex flex-col justify-between gap-0.5`}>
                      <div className="flex justify-between font-bold text-slate-900 border-t border-slate-300 pt-0.5"><span>المجموع المطلوب:</span> <span className="font-mono">{printingInvoice.total.toLocaleString()} {printingInvoice.currency}</span></div>
                      <div className="flex justify-between text-emerald-850 font-bold text-[8px]"><span>المبلغ المسدد:</span> <span className="font-mono">{printingInvoice.amountPaid.toLocaleString()} {printingInvoice.currency}</span></div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-[9px] z-10 pt-1 border-t border-dashed border-slate-300">
                    <div>المسؤول المعتمد: {printingInvoice.receptionistName}</div>
                    <div className="text-[8px] text-slate-400 font-mono">HOTEL OFFICIAL UTILITY FOR RECEIPT CONTROL</div>
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      </div>
      , document.body)}


      {/* PROFESSIONAL MULTI-STEP / INSTALLMENT PAYMENT REGISTRATION DIALOGUE */}
      {payingInvoice && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-[250] p-4 text-right">
          <div className="bg-white/85 dark:bg-[#111827]/85 backdrop-blur-lg w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 duration-200" dir="rtl">
            {/* Header */}
            <div className="bg-slate-900 text-white p-5 flex justify-between items-center border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Coins className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-xs sm:text-sm font-black text-white">تسجيل قسط / دفعة مالية جديدة للوصولات</h3>
                  <p className="text-[10px] text-gray-400">تحديث إيداعات الغرفة {payingInvoice.roomNumber} ({payingInvoice.invoiceNumber})</p>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setPayingInvoice(null)}
                className="p-1 text-gray-400 hover:text-white rounded-lg cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddPaymentInstallment} className="p-5 space-y-4 font-sans text-right">
              
              {/* Debt outline info */}
              <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-2xl grid grid-cols-2 gap-3 text-xs border border-slate-100 dark:border-slate-800">
                <div className="text-right">
                  <span className="text-gray-400 text-[10px] block font-bold leading-normal">المبلغ الإجمالي المستحق:</span>
                  <strong className="text-slate-900 dark:text-white font-mono mt-0.5 block">{formatMoney(payingInvoice.total, payingInvoice.currency)}</strong>
                </div>
                <div className="text-right">
                  <span className="text-gray-400 text-[10px] block font-bold leading-normal">المبلغ المدفوع سابقاً:</span>
                  <strong className="text-emerald-600 dark:text-emerald-400 font-mono mt-0.5 block">{formatMoney(payingInvoice.amountPaid, payingInvoice.currency)}</strong>
                </div>
                <div className="col-span-2 border-t border-slate-100 dark:border-slate-800/80 pt-2 flex justify-between items-center text-right">
                  <span className="text-rose-500 font-black">الديون المتبقية للتحصيل:</span>
                  <strong className="text-rose-600 font-mono text-sm">{formatMoney(payingInvoice.total - payingInvoice.amountPaid, payingInvoice.currency)}</strong>
                </div>
              </div>

              {/* Installment parameters input */}
              <div className="space-y-3 text-right">
                <div className="flex flex-col gap-1.5 text-right">
                  <label className="block text-slate-700 dark:text-slate-300 font-extrabold text-xs">قيمة القسط المدفوع الآن (Payment Amount)</label>
                  <div className="relative">
                    <input 
                      type="number" 
                      value={paymentAmount || ''}
                      onChange={(e) => setPaymentAmount(Math.min(payingInvoice.total - payingInvoice.amountPaid, Math.max(0, Number(e.target.value) || 0)))}
                      placeholder="أدخل قيمة القسط الجاري..."
                      className="w-full text-xs py-2.5 px-3 border border-slate-300 dark:border-slate-700 rounded-xl focus:border-[#cca43b] focus:outline-none font-mono text-center font-black bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                      required
                    />
                    <span className="absolute left-3 top-2.5 text-[9px] bg-[#cca43b] text-slate-950 font-black px-1.5 py-0.5 rounded leading-none">{payingInvoice.currency}</span>
                  </div>
                  <div className="flex gap-1.5 justify-end mt-1 font-sans">
                    <button 
                      type="button" 
                      onClick={() => setPaymentAmount(Math.max(0, payingInvoice.total - payingInvoice.amountPaid))}
                      className="text-[9.5px] font-black text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer bg-transparent border-0"
                    >
                      تسديد المتبقي كاملاً 🧾
                    </button>
                    <span className="text-gray-300 select-none">•</span>
                    <button 
                      type="button" 
                      onClick={() => setPaymentAmount(Math.max(0, Math.round((payingInvoice.total - payingInvoice.amountPaid) / 2)))}
                      className="text-[9.5px] font-black text-slate-500 hover:underline cursor-pointer bg-transparent border-0"
                    >
                      تسديد النصف (50%)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-right">
                  <div className="flex flex-col gap-1 text-right">
                    <label className="block text-slate-700 dark:text-slate-300 font-extrabold text-[10.5px]">وسيلة دفع القسط</label>
                    <select
                      value={paymentMethodForLog}
                      onChange={(e) => setPaymentMethodForLog(e.target.value)}
                      className="w-full text-xs py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-2 font-black text-slate-900 dark:text-white focus:outline-none"
                    >
                      <option value="نقدي / Cash">دفع نقدي (كاش)</option>
                      <option value="بطاقة بنكية / Card">بطاقة بنكية (CIB)</option>
                      <option value="شيك بنكي / Check">شيك بنكي رسمي</option>
                      <option value="تحويل بنكي / CCP">تحويل CCP / BaridiMob</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1 text-right">
                    <label className="block text-slate-700 dark:text-slate-300 font-extrabold text-[10.5px]">الموظف المحصّل</label>
                    <input 
                      type="text" 
                      value={receptionistNameForLog}
                      onChange={(e) => setReceptionistNameForLog(e.target.value)}
                      placeholder="اسم موظف الاستقبال..."
                      className="w-full text-xs py-2 px-3 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-bold"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1 text-right">
                  <label className="block text-slate-700 dark:text-slate-300 font-extrabold text-[10.5px]">ملاحظات تكميلية للدفعة</label>
                  <input 
                    type="text" 
                    value={notesForLog}
                    onChange={(e) => setNotesForLog(e.target.value)}
                    placeholder="مثال: تسديد القسط الثاني / دفعة مستعجلة..."
                    className="w-full text-xs py-2 px-3 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-medium"
                  />
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex gap-2 pt-4 border-t border-slate-100 dark:border-slate-800 text-right">
                <button
                  type="submit"
                  disabled={paymentAmount <= 0}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl font-black transition-all cursor-pointer text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  حفظ الدفعة الجديدة وقيدها للغرفة
                </button>
                <button
                  type="button"
                  onClick={() => setPayingInvoice(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 rounded-xl font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
