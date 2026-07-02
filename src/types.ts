export type RoomStatusValue = 'available' | 'occupied' | 'reserved' | 'out_of_order' | 'dirty';

export interface RoomStatus {
  roomId: string;
  status: RoomStatusValue;
  lastUpdated: number;
}

export interface Guest {
  id: string;
  roomNumber: string;
  idType: string;
  idNumber: string;
  firstNameAr: string;
  lastNameAr: string;
  firstNameEn: string;
  lastNameEn: string;
  dob: string;
  pob: string;
  fatherName: string;
  motherFullName: string;
  checkInDate: string;
  checkOutDate: string;
  notes: string;
  nationality?: string;
  roomClassification?: string;
  checkoutConfirmed?: boolean;
  phoneNumber?: string;
  isPaid?: boolean;
  paidDays?: number;
  isLateCheckout?: boolean;
  timestamp: number;
}

export type UserRole = 'receptionist' | null;

export type NotePriority = 'normal' | 'important' | 'danger';

export interface AppNote {
  id: string;
  content: string;
  priority: NotePriority;
  senderRole: 'receptionist';
  timestamp: number;
  readBy: any[];
  senderUsername?: string;
  channel?: 'all' | 'internal';
}

export interface InvoiceRoomItem {
  id: string; // for React keys
  roomNumber: string;
  roomType: string;
  ratePerNight: number;
  roomsCount: number; // number of rooms of this type
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  type: 'individual' | 'group' | 'service_only';
  guestNames: string[];
  roomNumber: string;
  checkInDate: string;
  checkOutDate: string;
  nightsCount: number;
  ratePerNight: number;
  touristTax: number;
  touristTaxBasis?: 'guest' | 'room';
  extraServices: { name: string; amount: number; quantity?: number }[];
  subtotal: number;
  discount: number;
  total: number;
  amountPaid: number;
  paymentStatus: 'paid' | 'partial' | 'unpaid';
  currency: 'DZD' | 'USD' | 'EUR';
  notes: string;
  timestamp: number;
  paymentMethod?: string;
  receptionistName?: string;
  guestIdNumber?: string;
  payerType?: 'individual' | 'company';
  companyName?: string;
  companyTaxId?: string;
  vatRate?: number; // e.g. 0, 9, 19
  vatAmount?: number;
  stampDuty?: number;
  paymentLogs?: { id: string; timestamp: number; amount: number; paymentMethod: string; receptionistName?: string; notes?: string }[];
  groupRooms?: InvoiceRoomItem[];
  isLateCheckout?: boolean;
}

export interface StaffReminder {
  id: string;
  title: string;
  content: string;
  timestamp: number;
  alertAt?: string; // ISO format string, e.g. "2026-06-04T12:00"
  isTriggered: boolean;
  createdBy: string;
}

export interface HotelSettings {
  hotelNameAr: string;
  hotelNameEn: string;
  hotelSubtitle: string;
  hotelPhone: string;
  hotelEmail: string;
  hotelGreeting: string;
  defaultRatePerNight?: number;
  defaultCheckInTime?: string;
  defaultCheckOutTime?: string;
  touristTaxRate?: number;
  touristTaxCalculationBasis?: 'guest' | 'room';
  enableSoundEffects?: boolean;
  enableZelligeBackground?: boolean;
  enableCalculatorAndPackages?: boolean;
  customPopularServices?: { name: string; amount: number }[];
  quickRatesPresets?: number[];
  hotelSecretCode?: string;
  disableLoginFirewall?: boolean;
  customHotelRooms?: { id: string; floor: string; floorName: string; type: string }[];
  floorConfigs?: {
    floorId: string;
    floorName: string;
    roomsCount: number;
    roomType: string;
    startRoomNumber: number;
    roomTypes?: {
      type: string;
      count: number;
    }[];
  }[];
  enabledPages?: string[];
  hideCheckoutBtn?: boolean;
  hideTransferBtn?: boolean;
  hideEditGuestBtn?: boolean;
  hideDeleteGuestBtn?: boolean;
  hideExportRegistryBtn?: boolean;
  hideQuickRegisterBtn?: boolean;
  hideParliamentLayout?: boolean;
  hideQuickRoomStatusEdit?: boolean;
  hideNotesClearAction?: boolean;
  hideStaffRemindersButton?: boolean;
  hidePrintFormDirectly?: boolean;
  defaultPrintSize?: 'compact' | 'a5' | 'a4_full_frame';
  defaultPrintNotesAr?: string;
  defaultPrintNotesEn?: string;
  defaultReceptionStampTitle?: string;
  watermarkOpacity?: number;
  watermarkColorAr?: string;
  watermarkColorEn?: string;
  watermarkDensity?: number;
  watermarkSize?: number;
  roomsPerRowDesktop?: number;
  optionalFatherAndMotherName?: boolean;
  defaultPoliceNotesAr?: string;
  enableCalculatedTaxes?: boolean;
  customVatRate?: number;
  customStampDutyRate?: number;
  customStampDutyFixed?: boolean;
  customStampDutyValue?: number;
  lastModified?: number;
}

export type NotificationType = 'new_guest' | 'guest_checkout' | 'new_note' | 'reminder_alert';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  content: string;
  timestamp: number;
  confirmedBy: string[]; // List of usernames who acknowledged/read this notification
}

export interface UserProfile {
  username: string;
  fullName: string;
  phoneNumber: string;
  whatsAppNumber: string;
  customNotes?: string;
  updatedAt: number;
}

export interface FinanceTransaction {
  id: string;
  type: 'income' | 'expense' | 'spending'; // income = مداخيل, expense = مصاريف, spending = إنفاق
  category: string; // تصنيف: نظافة، صيانة، رخص، خدمات، إلخ
  amount: number;
  date: string;
  description: string;
  paymentMethod: string;
  recordedBy: string;
  timestamp: number;
}




