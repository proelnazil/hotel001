import { Guest, AppNote, RoomStatusValue, StaffReminder } from "./types";
import { persistLocalDatabase, getLocalStorageItem } from "./localDb";

export const generateId = () => {
  return Math.random().toString(36).substring(2, 9);
};

export const saveGuests = (guests: Guest[]) => {
  persistLocalDatabase("hotel-palms-guests", "guests", guests);
};

const defaultGuests: Guest[] = [];

export const loadGuests = (): Guest[] => {
  const data = getLocalStorageItem("hotel-palms-guests");
  if (data) {
    try {
      const parsed = JSON.parse(data) as Guest[];
      const seen = new Set<string>();
      return parsed.filter(g => {
        const id = g.id || '';
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
      });
    } catch (e) {
      return defaultGuests;
    }
  }
  return defaultGuests;
};

export const saveNotes = (notes: AppNote[]) => {
  persistLocalDatabase("hotel-palms-notes", "notes", notes);
};

export const loadNotes = (): AppNote[] => {
  const data = getLocalStorageItem("hotel-palms-notes");
  if (data) {
    try {
      const parsed = JSON.parse(data) as AppNote[];
      const seen = new Set<string>();
      return parsed.filter(n => {
        const id = n.id || '';
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
      });
    } catch (e) {
      return [];
    }
  }
  return [];
};

export const calculateNights = (checkInStr: string, checkOutStr?: string, isLateCheckout?: boolean): number => {
  if (!checkInStr) return 0;
  const start = new Date(checkInStr);
  
  // Use current local date at midnight, but force correct year-month-day elements
  const end = checkOutStr ? new Date(checkOutStr) : new Date();
  
  const d1 = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const d2 = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  
  const diffTime = d2.getTime() - d1.getTime();
  let nights = diffTime <= 0 ? 1 : Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)));
  
  if (isLateCheckout) {
    nights += 1;
  }
  
  return nights;
};

export const saveRoomStatuses = (statuses: Record<string, RoomStatusValue>) => {
  persistLocalDatabase("hotel-palms-room-statuses", "room_statuses", statuses);
};

export const loadRoomStatuses = (): Record<string, RoomStatusValue> => {
  const data = getLocalStorageItem("hotel-palms-room-statuses");
  if (data) {
    try {
      return JSON.parse(data);
    } catch (e) {
      return {};
    }
  }
  return {};
};

export const saveStaffReminders = (reminders: StaffReminder[]) => {
  persistLocalDatabase("hotel-palms-staff-reminders", "reminders", reminders);
};

export const loadStaffReminders = (): StaffReminder[] => {
  const data = getLocalStorageItem("hotel-palms-staff-reminders");
  if (data) {
    try {
      return JSON.parse(data);
    } catch (e) {
      return [];
    }
  }
  return [];
};

import { HotelSettings } from "./types";

export const defaultHotelSettings: HotelSettings = {
  hotelNameAr: "فندق او مرقد",
  hotelNameEn: "Hotel or Inn",
  hotelSubtitle: "لوحة الاستقبال والتحكم الذكي",
  hotelPhone: "0555000000",
  hotelEmail: "info@hotel-or-inn.com",
  hotelGreeting: "وصل استلام مالي رسمي (نقدي)",
  defaultRatePerNight: 7000,
  defaultCheckInTime: "14:00",
  defaultCheckOutTime: "12:00",
  touristTaxRate: 0,
  enableSoundEffects: true,
  enableZelligeBackground: true,
  enableCalculatorAndPackages: true,
  roomsPerRowDesktop: 5,
  customPopularServices: [
    { name: 'فطور الصباح / Breakfast', amount: 500 },
    { name: 'وجبة غداء فاخرة / Lunch', amount: 1200 },
    { name: 'وجبة عشاء كامل ممتد / Dinner', amount: 1500 },
    { name: 'مواقف سيارات محروسة / Protected Parking', amount: 400 },
    { name: 'خدمة غسيل وكي ملابس / Laundry', amount: 600 }
  ],
  quickRatesPresets: [3000, 4000, 5000, 6000, 7500, 10000],
  hotelSecretCode: "5454",
  disableLoginFirewall: false,
  customHotelRooms: [
    ...Array.from({ length: 14 }, (_, i) => ({ id: String(101 + i), floor: '1', floorName: 'الطابق الأول', type: 'غرفة زوجية' })),
    ...Array.from({ length: 6 }, (_, i) => ({ id: String(201 + i), floor: '2', floorName: 'الطابق الثاني', type: 'غرفة فردية' })),
    ...Array.from({ length: 2 }, (_, i) => ({ id: String(301 + i), floor: '3', floorName: 'الطابق الثالث', type: 'غرفة ممتازة' }))
  ],
  floorConfigs: [
    { floorId: '1', floorName: 'الطابق الأول', roomsCount: 14, roomType: 'غرفة زوجية', startRoomNumber: 101, roomTypes: [{ type: 'غرفة زوجية', count: 14 }] },
    { floorId: '2', floorName: 'الطابق الثاني', roomsCount: 6, roomType: 'غرفة فردية', startRoomNumber: 201, roomTypes: [{ type: 'غرفة فردية', count: 6 }] },
    { floorId: '3', floorName: 'الطابق الثالث', roomsCount: 2, roomType: 'غرفة ممتازة', startRoomNumber: 301, roomTypes: [{ type: 'غرفة ممتازة', count: 2 }] }
  ],
  enabledPages: ['rooms', 'registry', 'form', 'notes', 'accounting', 'profiles', 'settings'],
  hideCheckoutBtn: false,
  hideTransferBtn: false,
  hideEditGuestBtn: false,
  hideDeleteGuestBtn: false,
  hideExportRegistryBtn: false,
  hideQuickRegisterBtn: false,
  hideParliamentLayout: false,
  hideQuickRoomStatusEdit: false,
  hideNotesClearAction: false,
  hideStaffRemindersButton: false,
  hidePrintFormDirectly: false,
  optionalFatherAndMotherName: false,
  defaultPoliceNotesAr: "",
  enableCalculatedTaxes: false,
  customVatRate: 0,
  customStampDutyRate: 0,
  customStampDutyFixed: false,
  customStampDutyValue: 0,
};

export const saveHotelSettings = (settings: HotelSettings) => {
  persistLocalDatabase("hotel-palms-hotel-settings", "hotel_settings", settings);
};

export const loadHotelSettings = (): HotelSettings => {
  const data = getLocalStorageItem("hotel-palms-hotel-settings");
  if (data) {
    try {
      return { ...defaultHotelSettings, ...JSON.parse(data) };
    } catch (e) {
      return defaultHotelSettings;
    }
  }
  return defaultHotelSettings;
};

/**
 * Formats a date string representation to DD/MM/YYYY format.
 * Extremely safe and works for formats like YYYY-MM-DD or standard ISO strings.
 */
export const formatDateDMY = (dateStr: string | undefined | null): string => {
  if (!dateStr || dateStr.trim() === '') return '---';
  
  const trimmed = dateStr.trim();
  
  // Custom: If it starts with ../../ or is just a 4-digit number, return it directly
  if (trimmed.startsWith('../../') || /^\d{4}$/.test(trimmed)) {
    return trimmed;
  }
  
  // If already in DD/MM/YYYY format, keep as is
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
    return trimmed;
  }
  
  // Pattern: YYYY-MM-DD
  const ymdMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymdMatch) {
    return `${ymdMatch[3]}/${ymdMatch[2]}/${ymdMatch[1]}`;
  }

  // Try parsing generic ISO string or custom format via Date object
  try {
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      return `${dd}/${mm}/${yyyy}`;
    }
  } catch (e) {
    // Falls back to returning original trimmed value
  }
  
  return trimmed;
};



