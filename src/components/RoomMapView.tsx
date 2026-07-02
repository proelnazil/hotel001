import React, { useState, useMemo, useEffect } from 'react';
import { Guest, RoomStatusValue } from '../types';
import { calculateNights } from '../utils';
import { 
  Sparkles, 
  Edit, 
  LayoutTemplate, 
  UserPlus, 
  MessageSquareText, 
  Users, 
  Bed, 
  CheckCircle2, 
  AlertCircle,
  HelpCircle,
  TrendingUp,
  FileCheck2,
  CalendarCheck2,
  Clock,
  X,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { STATUS_CONFIGS, getEffectiveRoomStatus, HOTEL_ROOMS, getHotelRooms } from './GuestForm';
import ParliamentRoomsView from './ParliamentRoomsView';
import { saveToIndexedDB } from '../localDb';
import InlineCalendarDatePicker from './InlineCalendarDatePicker';

interface RoomMapViewProps {
  guests: Guest[];
  roomStatuses: Record<string, RoomStatusValue>;
  onUpdateRoomStatus: (roomId: string, status: RoomStatusValue) => void;
  onNavigateToForm: () => void;
  onSelectRoomGlobal: (roomId: string | null) => void;
  role: 'receptionist' | 'police';
  hotelSettings?: any;
  onUpdateGuest?: (guestId: string, fieldsToUpdate: Partial<Guest>) => Promise<void>;
  pageConfigs?: any;
}

export default function RoomMapView({
  guests,
  roomStatuses,
  onUpdateRoomStatus,
  onNavigateToForm,
  onSelectRoomGlobal,
  role,
  hotelSettings,
  onUpdateGuest,
  pageConfigs
}: RoomMapViewProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'circular'>('grid');
  
  // No Excel and synchronization states needed

  // Excel and synchronization operations removed

  const roomsPerRow = hotelSettings?.roomsPerRowDesktop || 5;

  let xlCardPadding = "xl:p-3";
  let xlCardHeight = "xl:h-[135px]";
  let xlRoomNumberText = "xl:text-2xl";
  let xlRoomTypeText = "xl:text-[9.5px]";
  let xlBedIconSize = "xl:w-[13px] xl:h-[13px]";
  let xlBedSvgSize = "xl:w-2.5 xl:h-2.5";
  let xlGroupTextSize = "xl:text-[8px]";

  if (roomsPerRow >= 6) {
    xlCardPadding = "xl:p-2.5";
    xlRoomNumberText = "xl:text-xl";
    xlRoomTypeText = "xl:text-[8.5px]";
    xlBedIconSize = "xl:w-[11px] xl:h-[11px]";
    xlBedSvgSize = "xl:w-2 xl:h-2";
    xlGroupTextSize = "xl:text-[7.5px]";
  }
  if (roomsPerRow >= 7) {
    xlCardPadding = "xl:p-2";
    xlCardHeight = "xl:h-[128px]";
    xlRoomNumberText = "xl:text-lg";
    xlRoomTypeText = "xl:text-[8px]";
    xlBedIconSize = "xl:w-[10px] xl:h-[10px]";
    xlBedSvgSize = "xl:w-1.5 xl:h-1.5";
    xlGroupTextSize = "xl:text-[7px]";
  }

  const getGridColsClass = (count: number) => {
    switch (count) {
      case 2:
        return 'lg:grid-cols-2 xl:grid-cols-2';
      case 3:
        return 'lg:grid-cols-3 xl:grid-cols-3';
      case 4:
        return 'lg:grid-cols-4 xl:grid-cols-4';
      case 5:
        return 'lg:grid-cols-5 xl:grid-cols-5';
      case 6:
        return 'lg:grid-cols-6 xl:grid-cols-6';
      case 7:
        return 'lg:grid-cols-7 xl:grid-cols-7';
      case 8:
        return 'lg:grid-cols-8 xl:grid-cols-8';
      default:
        return 'lg:grid-cols-5 xl:grid-cols-5';
    }
  };

  const [capacityFilter, setCapacityFilter] = useState<'all' | 'ready' | 'occupied' | 'full' | 'reserved' | 'dirty' | 'out_of_order'>('all');
  const [statusEditingRoomId, setStatusEditingRoomId] = useState<string | null>(null);
  const [isStatsCollapsed, setIsStatsCollapsed] = useState<boolean>(false);

  // New Dynamic Floor Navigation & Grouping States
  const [selectedFloorTab, setSelectedFloorTab] = useState<string>('all');
  const [isGroupedByFloor, setIsGroupedByFloor] = useState<boolean>(true);

  const HOTEL_ROOMS_DYNAMIC = useMemo(() => {
    return getHotelRooms(hotelSettings);
  }, [hotelSettings]);

  // Dynamically compile a list of all floors available in settings
  const floorsList = useMemo(() => {
    const floorsMap: Record<string, { id: string; name: string }> = {};
    HOTEL_ROOMS_DYNAMIC.forEach(r => {
      const fId = r.floor || '1';
      const fName = r.floorName || `الطابق ${fId}`;
      if (!floorsMap[fId]) {
        floorsMap[fId] = { id: fId, name: fName };
      }
    });
    return Object.values(floorsMap).sort((a, b) => {
      const numA = parseInt(a.id, 10);
      const numB = parseInt(b.id, 10);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return a.id.localeCompare(b.id);
    });
  }, [HOTEL_ROOMS_DYNAMIC]);

  const isPageEnabled = (pageId: string): boolean => {
    const enabled = hotelSettings?.enabledPages || ['rooms', 'registry', 'form', 'accounting', 'settings'];
    return enabled.includes(pageId);
  };

  // Sync viewMode from page settings with fallback/constraint checks
  React.useEffect(() => {
    if (hotelSettings?.hideParliamentLayout) {
      setViewMode('grid');
    } else if (pageConfigs?.rooms?.viewMode) {
      setViewMode(pageConfigs.rooms.viewMode);
    }
  }, [pageConfigs?.rooms?.viewMode, hotelSettings?.hideParliamentLayout]);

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
      // Apply Dynamic Floor Tab Selection filter
      if (selectedFloorTab !== 'all' && (r.floor || '1') !== selectedFloorTab) return false;

      // Apply Page Floor Level Filter Config legacy fallback
      const floorConf = pageConfigs?.rooms?.defaultFloor || 'all';
      if (floorConf !== 'all') {
        if (floorConf === 'ground' && r.floor !== 'ground') return false;
        if (floorConf === '1' && r.floor !== '1') return false;
        if (floorConf === '2' && r.floor !== '2') return false;
        if (floorConf === '3' && r.floor !== '3') return false;
      }

      const count = activeGuestsByRoom[r.id]?.length || 0;
      const status = getEffectiveRoomStatus(r.id, count, roomStatuses);

      if (capacityFilter === 'ready' && status !== 'available') return false;
      if (capacityFilter === 'occupied' && status !== 'occupied') return false;
      if (capacityFilter === 'full' && count !== 6) return false;
      if (capacityFilter === 'reserved' && status !== 'reserved') return false;
      if (capacityFilter === 'dirty' && status !== 'dirty') return false;
      if (capacityFilter === 'out_of_order' && status !== 'out_of_order') return false;
      return true;
    });
  }, [HOTEL_ROOMS_DYNAMIC, capacityFilter, activeGuestsByRoom, roomStatuses, pageConfigs?.rooms?.defaultFloor, selectedFloorTab]);

  // Classify filtered rooms into categories
  const roomsByFloorGroups = useMemo(() => {
    const groups: Record<string, typeof HOTEL_ROOMS_DYNAMIC> = {};
    filteredRooms.forEach(r => {
      const fId = r.floor || '1';
      if (!groups[fId]) {
        groups[fId] = [];
      }
      groups[fId].push(r);
    });
    return groups;
  }, [filteredRooms]);

  const readyRoomsCount = useMemo(() => {
    return HOTEL_ROOMS_DYNAMIC.filter(r => {
      const count = activeGuestsByRoom[r.id]?.length || 0;
      const status = getEffectiveRoomStatus(r.id, count, roomStatuses);
      return status === 'available';
    }).length;
  }, [HOTEL_ROOMS_DYNAMIC, activeGuestsByRoom, roomStatuses]);

  const occupiedRoomsCount = useMemo(() => {
    return HOTEL_ROOMS_DYNAMIC.filter(r => {
      const count = activeGuestsByRoom[r.id]?.length || 0;
      const status = getEffectiveRoomStatus(r.id, count, roomStatuses);
      return status === 'occupied';
    }).length;
  }, [HOTEL_ROOMS_DYNAMIC, activeGuestsByRoom, roomStatuses]);

  const fullRoomsCount = useMemo(() => {
    return HOTEL_ROOMS_DYNAMIC.filter(r => (activeGuestsByRoom[r.id]?.length || 0) === 6).length;
  }, [HOTEL_ROOMS_DYNAMIC, activeGuestsByRoom]);

  const reservedRoomsCount = useMemo(() => {
    return HOTEL_ROOMS_DYNAMIC.filter(r => {
      const count = activeGuestsByRoom[r.id]?.length || 0;
      const status = getEffectiveRoomStatus(r.id, count, roomStatuses);
      return status === 'reserved';
    }).length;
  }, [HOTEL_ROOMS_DYNAMIC, activeGuestsByRoom, roomStatuses]);

  const dirtyRoomsCount = useMemo(() => {
    return HOTEL_ROOMS_DYNAMIC.filter(r => {
      const count = activeGuestsByRoom[r.id]?.length || 0;
      const status = getEffectiveRoomStatus(r.id, count, roomStatuses);
      return status === 'dirty';
    }).length;
  }, [HOTEL_ROOMS_DYNAMIC, activeGuestsByRoom, roomStatuses]);

  const outOfOrderRoomsCount = useMemo(() => {
    return HOTEL_ROOMS_DYNAMIC.filter(r => {
      const count = activeGuestsByRoom[r.id]?.length || 0;
      const status = getEffectiveRoomStatus(r.id, count, roomStatuses);
      return status === 'out_of_order';
    }).length;
  }, [HOTEL_ROOMS_DYNAMIC, activeGuestsByRoom, roomStatuses]);

  const totalGuestsInHouse = useMemo(() => {
    return Object.values(activeGuestsByRoom).reduce((sum: number, list) => sum + (list as any[]).length, 0);
  }, [activeGuestsByRoom]);

  const occupancyRatio = useMemo(() => {
    const maxCapacity = HOTEL_ROOMS_DYNAMIC.length * 6; // Dynamic beds
    return maxCapacity > 0 ? Math.round((totalGuestsInHouse / maxCapacity) * 100) : 0;
  }, [HOTEL_ROOMS_DYNAMIC, totalGuestsInHouse]);

  // Selected room operation action states for premium fluidity
  const [activeActionsRoomId, setActiveActionsRoomId] = useState<string | null>(null);
  const [transferringGuest, setTransferringGuest] = useState<Guest | null>(null);
  const [targetTransferRoomId, setTargetTransferRoomId] = useState<string>('');
  const [customCheckoutDates, setCustomCheckoutDates] = useState<Record<string, string>>({});

  // Initialize custom checkout dates when room modal is opened
  useEffect(() => {
    if (activeActionsRoomId) {
      const guestsInRoom = activeGuestsByRoom[activeActionsRoomId] || [];
      const newDates: Record<string, string> = {};
      guestsInRoom.forEach(g => {
        newDates[g.id] = g.checkOutDate || new Date().toISOString().slice(0, 10);
      });
      setCustomCheckoutDates(prev => ({ ...prev, ...newDates }));
    }
  }, [activeActionsRoomId, activeGuestsByRoom]);

  const handleExecuteTransfer = async (guest: Guest, targetRoom: string) => {
    if (!onUpdateGuest) return;
    try {
      await onUpdateGuest(guest.id, { roomNumber: targetRoom });
      setTransferringGuest(null);
      setTargetTransferRoomId('');
      setActiveActionsRoomId(null);
      alert(`تم بنجاح نقل النزيل ${guest.firstNameAr} ${guest.lastNameAr} إلى الغرفة رقم ${targetRoom}`);
    } catch (e) {
      alert("عذراً، فشلت عملية نقل النزيل.");
    }
  };

  // Quick select a room to register instantly
  const handleQuickRegisterRoom = (roomId: string) => {
    if (role !== 'receptionist') return;
    onSelectRoomGlobal(roomId);
    onNavigateToForm();
  };

  const renderRoomCard = (room: typeof HOTEL_ROOMS_DYNAMIC[0]) => {
    const checkedInGuests = activeGuestsByRoom[room.id] || [];
    const count = checkedInGuests.length;
    
    const currentStatus = getEffectiveRoomStatus(room.id, count, roomStatuses);
    const conf = STATUS_CONFIGS[currentStatus];
    
    let cardColor = conf.cardColor;
    let badgeStyle = conf.badgeStyle;
    const showCount = pageConfigs?.rooms?.showOccupantsCount !== false;
    let statusLabel = showCount ? `${conf.label} (${count}/6)` : conf.label;

    const isAvailable = count < 6;

    // Highly tangible 3D physical borders and shadows reflecting real hotel room status
    const enable3D = pageConfigs?.rooms?.enable3DShadows !== false;
    let border3DClass = "";
    let accentColorClass = "";
    switch (currentStatus) {
      case 'available':
        border3DClass = enable3D
          ? "border-b-[6px] border-b-emerald-600 dark:border-b-emerald-500 shadow-[0_12px_24px_rgba(16,185,129,0.08)] hover:shadow-[0_18px_32px_rgba(16,185,129,0.18)]"
          : "border border-slate-200 dark:border-slate-800 shadow-sm";
        accentColorClass = "group-hover:text-emerald-500 text-emerald-600 dark:text-emerald-400";
        break;
      case 'occupied':
        border3DClass = enable3D
          ? "border-b-[6px] border-b-indigo-700 dark:border-b-indigo-500 shadow-[0_12px_24px_rgba(99,102,241,0.08)] hover:shadow-[0_18px_32px_rgba(99,102,241,0.18)]"
          : "border border-slate-200 dark:border-slate-800 shadow-sm";
        accentColorClass = "group-hover:text-indigo-500 text-indigo-600 dark:text-indigo-400";
        break;
      case 'reserved':
        border3DClass = enable3D
          ? "border-b-[6px] border-b-[#cca43b] shadow-[0_12px_24px_rgba(204,164,59,0.08)] hover:shadow-[0_18px_32px_rgba(204,164,59,0.18)]"
          : "border border-slate-200 dark:border-slate-800 shadow-sm";
        accentColorClass = "group-hover:text-amber-500 text-amber-600 dark:text-amber-400";
        break;
      case 'out_of_order':
        border3DClass = enable3D
          ? "border-b-[6px] border-b-rose-700 dark:border-b-rose-500 shadow-[0_12px_24px_rgba(239,68,68,0.05)] hover:shadow-[0_18px_32px_rgba(239,68,68,0.12)]"
          : "border border-slate-200 dark:border-slate-800 shadow-sm";
        accentColorClass = "group-hover:text-rose-500 text-rose-600 dark:text-rose-400";
        break;
      case 'dirty':
        border3DClass = enable3D
          ? "border-b-[6px] border-b-orange-600 dark:border-b-orange-500 shadow-[0_12px_24px_rgba(249,115,22,0.08)] hover:shadow-[0_18px_32px_rgba(249,115,22,0.18)]"
          : "border border-slate-200 dark:border-slate-800 shadow-sm";
        accentColorClass = "group-hover:text-orange-500 text-orange-600 dark:text-orange-400";
        break;
    }

    const isInteractive = role === 'receptionist' && (count > 0 || currentStatus === 'dirty' || currentStatus === 'out_of_order' || isPageEnabled('form'));

    return (
      <motion.div
        key={room.id}
        whileHover={isInteractive ? { 
          scale: 1.03, 
          y: -8,
          z: 15,
        } : undefined}
        whileTap={isInteractive ? { 
          scale: 0.98, 
          y: 0,
          z: 0,
        } : undefined}
        transition={{ type: "spring", stiffness: 380, damping: 20 }}
        onClick={() => {
          if (!isInteractive) return;
          if (statusEditingRoomId === room.id) return;
          if (count > 0 || currentStatus === 'dirty' || currentStatus === 'out_of_order' || hotelSettings?.hideQuickRegisterBtn) {
            setActiveActionsRoomId(room.id);
          } else {
            handleQuickRegisterRoom(room.id);
          }
        }}
        className={`p-2.5 sm:p-3.5 md:p-[14px] ${xlCardPadding} rounded-2xl border text-right flex flex-col justify-between min-h-[145px] sm:min-h-[160px] xl:min-h-[145px] h-auto relative select-none group transition-all duration-300 ${cardColor} [transform-style:preserve-3d] ${border3DClass} ${isInteractive ? 'cursor-pointer' : 'cursor-default'}`}
        title={role === 'receptionist' && isInteractive ? `الغرفة ${room.id} - انقر لتسكين نزيل مباشر` : `الغرفة ${room.id}`}
      >
        {/* Gloss layer */}
        {pageConfigs?.rooms?.showCardGloss !== false && (
          <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/[0.06] to-transparent pointer-events-none rounded-t-2xl"></div>
        )}

        {/* ROOM STATUS ADJUSTER ICON */}
        {statusEditingRoomId === room.id && (
          <div 
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 bg-slate-50 dark:bg-slate-900 rounded-xl p-3 flex flex-col justify-between z-20 animate-in fade-in zoom-in-95 duration-150 shadow-2xl border-2 border-slate-300 dark:border-[#cca43b] [transform:translateZ(30px)]"
          >
            <div className="flex justify-between items-center pb-1.5 border-b border-slate-200 dark:border-slate-800">
              <span className="text-[12px] font-black text-slate-900 dark:text-amber-400 flex items-center gap-1 font-sans">
                تعديل حالة الغرفة {room.id}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setStatusEditingRoomId(null);
                }}
                className="text-[13px] text-slate-650 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 font-black px-1.5 py-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                ✕
              </button>
            </div>
            <div className="flex flex-col gap-1.5 pt-1.5 scrollbar-none flex-1 overflow-y-auto">
              {(['available', 'occupied', 'reserved', 'out_of_order', 'dirty'] as RoomStatusValue[]).map(st => {
                const sConf = STATUS_CONFIGS[st];
                const isCurrent = currentStatus === st;
                const Icon = sConf.icon;
                
                let btnStyle = '';
                let iconColor = '';
                
                if (st === 'available') {
                  btnStyle = isCurrent 
                    ? 'bg-emerald-100 dark:bg-[#07301e] text-emerald-950 dark:text-emerald-50 border-2 border-emerald-600 dark:border-emerald-400 font-extrabold ring-2 ring-emerald-500/30' 
                    : 'bg-emerald-50/95 hover:bg-emerald-100 dark:bg-[#042014]/65 dark:hover:bg-[#062c1c] text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-600/40';
                  iconColor = 'text-emerald-600 dark:text-emerald-400';
                } else if (st === 'occupied') {
                  btnStyle = isCurrent 
                    ? 'bg-indigo-100 dark:bg-[#151c4e] text-indigo-950 dark:text-indigo-50 border-2 border-indigo-600 dark:border-indigo-400 font-extrabold ring-2 ring-indigo-500/30' 
                    : 'bg-indigo-50/95 hover:bg-indigo-100 dark:bg-[#101438]/65 dark:hover:bg-[#161c4c] text-indigo-900 dark:text-indigo-200 border border-indigo-300 dark:border-indigo-600/40';
                  iconColor = 'text-indigo-600 dark:text-indigo-400';
                } else if (st === 'reserved') {
                  btnStyle = isCurrent 
                    ? 'bg-amber-100 dark:bg-[#3d2e0b] text-amber-950 dark:text-amber-50 border-2 border-amber-600 dark:border-amber-400 font-extrabold ring-2 ring-amber-500/30' 
                    : 'bg-amber-50/95 hover:bg-amber-100 dark:bg-[#201804]/65 dark:hover:bg-[#2f2307] text-[#cca43b] text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-600/40';
                  iconColor = 'text-amber-600 dark:text-amber-450';
                } else if (st === 'out_of_order') {
                  btnStyle = isCurrent 
                    ? 'bg-rose-100 dark:bg-[#47121b] text-rose-950 dark:text-rose-50 border-2 border-rose-600 dark:border-rose-450 font-extrabold ring-2 ring-rose-500/30' 
                    : 'bg-rose-50/95 hover:bg-rose-100 dark:bg-[#280a0f]/65 dark:hover:bg-[#3b0f16] text-rose-900 dark:text-rose-200 border border-rose-300 dark:border-rose-600/40';
                  iconColor = 'text-rose-600 dark:text-rose-400';
                } else if (st === 'dirty') {
                  btnStyle = isCurrent 
                    ? 'bg-orange-100 dark:bg-[#3d1a04] text-orange-950 dark:text-orange-50 border-2 border-orange-600 dark:border-orange-400 font-extrabold ring-2 ring-orange-500/30' 
                    : 'bg-orange-50/95 hover:bg-orange-100 dark:bg-[#200d02]/65 dark:hover:bg-[#301403] text-orange-900 dark:text-orange-200 border border-orange-300 dark:border-orange-600/40';
                  iconColor = 'text-orange-600 dark:text-orange-400';
                }

                return (
                  <button
                    key={st}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateRoomStatus(room.id, st);
                      setStatusEditingRoomId(null);
                    }}
                    className={`flex items-center justify-between w-full py-1.5 px-3 rounded-xl transition-all text-[12px] sm:text-xs font-black text-right ${btnStyle} ${
                      isCurrent ? 'scale-[1.02] shadow-sm' : 'hover:scale-[1.01]'
                    }`}
                  >
                    <span className="font-extrabold flex items-center gap-1">
                      {sConf.label}
                      {isCurrent && <span className="text-[10px] text-slate-500 dark:text-slate-400">(الحالية)</span>}
                    </span>
                    <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex justify-between items-start w-full [transform:preserve-3d]">
          <div className="[transform:translateZ(20px)] text-right">
            <span className="text-[9px] sm:text-[10px] font-black text-slate-450 dark:text-slate-550 block">غرفة</span>
            <div className={`text-2xl sm:text-3xl ${xlRoomNumberText} font-black font-sans leading-none mt-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.22)] ${accentColorClass}`}>
              {room.id}
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5 [transform:translateZ(15px)] text-right">
            <span className={`text-[10px] ${xlRoomTypeText} bg-slate-100/10 dark:bg-black/40 text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded border border-slate-300/10 select-none truncate max-w-[100px]`} title={room.type}>
              {room.type}
            </span>
            <div className="flex items-center gap-1">
              <span className={`text-[9px] sm:text-[11px] ${badgeStyle}`}>
                {statusLabel}
              </span>
              {role === 'receptionist' && !hotelSettings?.hideQuickRoomStatusEdit && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setStatusEditingRoomId(room.id);
                  }}
                  className="p-1 rounded-lg text-slate-450 dark:text-slate-550 hover:text-[#cca43b] hover:bg-slate-200 dark:hover:bg-slate-800 transition-all border border-transparent hover:border-slate-300 dark:hover:border-slate-700 bg-black/5 dark:bg-black/20 cursor-pointer"
                  title="تغيير حالة الغرفة يدوياً"
                >
                  <Edit className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="text-[8px] text-slate-400 dark:text-slate-500 font-bold [transform:translateZ(10px)] text-right">
          📍 {room.floorName || `الطابق ${room.floor || '1'}`}
        </div>

        <div className="flex justify-center items-center gap-1.5 my-1 [transform:translateZ(10px)]">
          <div className="w-10 sm:w-16 h-[1.5px] bg-gradient-to-r from-transparent via-[#cca43b]/35 to-transparent"></div>
          <div className="absolute w-1.5 h-1.5 bg-[#cca43b] rotate-45 opacity-75 group-hover:rotate-180 group-hover:scale-125 transition-all duration-700 pointer-events-none"></div>
          <div className="w-10 sm:w-16 h-[1.5px] bg-gradient-to-r from-transparent via-[#cca43b]/35 to-transparent"></div>
        </div>

        {pageConfigs?.rooms?.showOccupantNames && count > 0 && (
          <div className={`text-[7px] sm:text-[7.5px] ${xlGroupTextSize} text-slate-800 dark:text-neutral-200 font-bold tracking-tight text-right w-full mb-1 border-t border-slate-350 dark:border-slate-850 pt-1 border-dashed break-words whitespace-normal leading-tight [transform:translateZ(15px)] bg-black/5 dark:bg-black/30 px-1 py-0.5 rounded`}>
            {checkedInGuests.map(g => `${g.firstNameAr}`).join(' • ')}
          </div>
        )}

        {(!pageConfigs?.rooms?.hideEmptyBeds || count > 0) && (
          <div className="flex items-center gap-0.5 mt-0.5 pt-1.5 border-t border-slate-200/60 dark:border-slate-800/80 w-full justify-between [transform:translateZ(20px)]">
            <div className="flex gap-0.5 sm:gap-1 xl:gap-[3px]">
              {[0, 1, 2, 3, 4, 5].map(bedIndex => {
                const isOccupied = bedIndex < count;
                const gBooked = isOccupied ? checkedInGuests[bedIndex] : null;
                const gName = gBooked ? `${gBooked.firstNameAr} ${gBooked.lastNameAr}` : "";
                const nights = gBooked ? calculateNights(gBooked.checkInDate, gBooked.checkOutDate) : 0;
                return (
                  <div key={bedIndex} className="relative font-sans group/bed">
                    {isOccupied && gBooked && (
                      <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#cca43b] text-slate-950 font-black text-[7px] px-1 py-0.5 rounded leading-none z-10 scale-85 shadow border border-amber-300/30">
                        {nights}ل
                      </span>
                    )}
                    <div
                      title={isOccupied ? `سرير مأهول: ${gName} (${nights} ليلة)` : 'سرير شاغر ومجهز'}
                      className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${xlBedIconSize} rounded-md flex items-center justify-center border transition-all ${
                        isOccupied 
                          ? 'bg-[#0B3C5D] border-[#cca43b] text-[#cca43b] scale-105 shadow-md' 
                          : 'bg-transparent border-dashed border-slate-300 dark:border-slate-800 text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      <svg viewBox="0 0 24 24" fill={isOccupied ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.5" className={`w-2.5 h-2.5 sm:w-3 sm:h-3 ${xlBedSvgSize}`}>
                        <rect x="2" y="10" width="20" height="10" rx="2" />
                        <path d="M6 10V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4" />
                      </svg>
                    </div>
                  </div>
                );
              })}
            </div>

            {role === 'receptionist' && isAvailable ? (
              <span className="text-[8.5px] sm:text-[10px] text-[#cca43b] font-black hover:underline flex items-center gap-0.5 animate-pulse shrink-0">
                تسكين
              </span>
            ) : (
              <span className="text-[8.5px] sm:text-[10px] text-slate-450 dark:text-slate-550 font-extrabold shrink-0">
                {isAvailable ? "متاح ✓" : "كامل ✕"}
              </span>
            )}
          </div>
        )}
      </motion.div>
    );
  };

  return (
    <div className="max-w-full mx-auto space-y-6 animate-in fade-in duration-500 text-right select-none" dir="rtl">
      
      {/* SECTION 1: MASTER HERO BANNER & STATS INSPIRED BY ALGERIAN TILES */}
      <div className="zellige-panel-header text-white p-6 rounded-3xl flex flex-col justify-between gap-4 relative overflow-hidden select-none border border-amber-500/20 shadow-lg">
        {/* Decorative backgrounds */}
        <div className="absolute inset-0 bg-zellige-3d opacity-15 pointer-events-none"></div>
        <div className="absolute right-0 top-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl"></div>
        <div className="absolute left-0 bottom-0 w-48 h-48 bg-indigo-700/15 rounded-full blur-3xl"></div>

        <div className="relative z-10 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-6">
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-4 relative z-10 text-center md:text-right w-full md:w-auto justify-center md:justify-start">
              <div className="bg-slate-950/40 p-3 rounded-2xl border border-amber-500/30 shadow-md">
                <LayoutTemplate className="w-5 h-5 text-[#cca43b]" />
              </div>
              <div>
                <h2 className="text-base md:text-lg font-black tracking-tight flex items-center gap-2 justify-center md:justify-start">
                  <span>{(hotelSettings?.hotelNameAr || 'فندق او مرقد')} — الاستقبال</span>
                  <span className="text-[10px] bg-amber-400/20 text-amber-400 font-extrabold px-2 py-0.5 rounded-full border border-amber-400/40 font-mono">ROOMS</span>
                </h2>
                <p className="text-[10px] text-slate-350 mt-1 font-bold">
                  متابعة مباشرة للإشغال والحيازة لجميع غرف الفندق.
                </p>
              </div>
            </div>
          </div>

          {/* DUAL ACTION BUTTON EXPLICITRY REQUESTED BY USER */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              onClick={() => setIsStatsCollapsed(!isStatsCollapsed)}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 hover:border-white/20 text-white font-black text-xs transition-all cursor-pointer flex items-center justify-center gap-2 select-none"
              title={isStatsCollapsed ? "إظهار تفاصيل الجرد الكلي" : "إخفاء تفاصيل الجرد الكلي"}
            >
              <span>{isStatsCollapsed ? "إظهار الجرد الفوري" : "إخفاء الجرد الفوري"}</span>
            </button>

            {role === 'receptionist' && isPageEnabled('form') && (
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  onSelectRoomGlobal(null);
                  onNavigateToForm();
                }}
                className="px-5 py-3 rounded-2xl bg-gradient-to-br from-[#cca43b] to-[#dfb145] text-slate-950 hover:from-amber-600 hover:to-amber-500 font-black text-xs md:text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer transform transition-all active:scale-95 border-b-2 border-amber-600"
              >
                <UserPlus className="w-4.5 h-4.5" />
                <span>تسجيل نزيل جديد</span>
              </motion.button>
            )}
          </div>
        </div>

        {/* STATS TILES GRID (COLLAPSIBLE) */}
        <AnimatePresence initial={false}>
          {!isStatsCollapsed && (
            <motion.div
              initial={{ opacity: 0, height: 0, marginTop: 0, paddingTop: 0 }}
              animate={{ opacity: 1, height: "auto", marginTop: "1.5rem", paddingTop: "1.5rem" }}
              exit={{ opacity: 0, height: 0, marginTop: 0, paddingTop: 0 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="grid grid-cols-2 md:grid-cols-4 gap-4 border-t border-white/5 relative z-10 select-none overflow-hidden"
            >
              
              <div className="bg-slate-950/40 p-3.5 border border-amber-500/30 rounded-2xl relative overflow-hidden flex flex-col justify-between">
                <span className="text-[10px] font-black text-amber-400 block">عدد المقيمين حالياً</span>
                <div className="flex items-baseline gap-1 mt-1.5">
                  <span className="text-xl md:text-2xl font-black text-slate-100">{totalGuestsInHouse}</span>
                  <span className="text-[10px] text-amber-500 font-bold">نزيل مقيم حالياً</span>
                </div>
                <div className="w-full bg-slate-800 h-1 rounded-full mt-2 overflow-hidden">
                  <div 
                    className="bg-[#cca43b] h-1 rounded-full transition-all duration-1000" 
                    style={{ width: `${Math.min(100, Math.round((totalGuestsInHouse / ((HOTEL_ROOMS_DYNAMIC.length * 6) || 1)) * 100))}%` }}
                  ></div>
                </div>
              </div>

              <div className="bg-slate-950/40 p-3.5 border border-emerald-500/30 rounded-2xl relative overflow-hidden flex flex-col justify-between">
                <span className="text-[10px] font-black text-emerald-400 block">غرف جاهزة للاستقبال</span>
                <div className="flex items-baseline gap-1.5 mt-1.5">
                  <span className="text-xl md:text-2xl font-black text-emerald-400">{readyRoomsCount} غرف</span>
                  <span className="text-[10px] text-slate-400 font-bold">من أصل {HOTEL_ROOMS_DYNAMIC.length}</span>
                </div>
                <span className="text-[8.5px] text-emerald-500 font-black mt-2 inline-flex items-center gap-1">● جاهزة للاستقبال الفوري</span>
              </div>

              <div className="bg-slate-950/40 p-3.5 border border-indigo-500/20 rounded-2xl relative overflow-hidden flex flex-col justify-between">
                <span className="text-[10px] font-black text-slate-400 block">غرف مأهولة (جزئي/كلي)</span>
                <div className="flex items-baseline gap-1.5 mt-1.5">
                  <span className="text-xl md:text-2xl font-black text-indigo-400">{(occupiedRoomsCount + fullRoomsCount)} غرف</span>
                  <span className="text-[10px] text-slate-400 font-bold">بها نزلاء مقيمين ({totalGuestsInHouse})</span>
                </div>
                <span className="text-[8.5px] text-indigo-400 font-bold mt-2 inline-flex items-center gap-1">● قيد الخدمة الفندقية</span>
              </div>

              <div className="bg-slate-950/40 p-3.5 border border-rose-500/25 rounded-2xl relative overflow-hidden flex flex-col justify-between">
                <span className="text-[10px] font-black text-rose-400/90 block">غرف غير جاهزة مؤقتاً</span>
                <div className="flex items-baseline gap-1.5 mt-1.5">
                  <span className="text-xl md:text-2xl font-black text-rose-450">{(dirtyRoomsCount + outOfOrderRoomsCount + reservedRoomsCount)} غرف</span>
                  <span className="text-[10px] text-slate-400 font-bold">لأسباب مختلفة</span>
                </div>
                <span className="text-[8.5px] text-rose-500 font-black mt-2 inline-flex items-center gap-1">
                  ● {outOfOrderRoomsCount} معطلة | {dirtyRoomsCount} متسخة | {reservedRoomsCount} محجوزة
                </span>
              </div>

            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Excel sync and backup boards completely removed */}

      {/* VIEW MODE SELECTION SEGMENT */}
      {!hotelSettings?.hideParliamentLayout && (
        <div className="flex bg-slate-100 dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 p-1.5 rounded-2xl max-w-sm mx-auto items-center justify-between gap-2 shadow-inner relative z-20">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              viewMode === 'grid'
                ? 'bg-[#cca43b] text-slate-950 shadow-md font-black'
                : 'text-slate-650 dark:text-slate-400 hover:text-[#cca43b] dark:hover:text-white'
            }`}
          >
            <LayoutTemplate className="w-3.5 h-3.5 shrink-0" />
            <span>عرض شبكة الغرف</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('circular')}
            className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              viewMode === 'circular'
                ? 'bg-[#cca43b] text-slate-950 shadow-md font-black'
                : 'text-slate-650 dark:text-slate-400 hover:text-[#cca43b] dark:hover:text-white'
            }`}
          >
            <span className="text-sm font-sans font-black leading-none shrink-0">⭕</span>
            <span>المخطط الدائري</span>
          </button>
        </div>
      )}

      {viewMode === 'circular' ? (
        <ParliamentRoomsView
          guests={guests}
          roomStatuses={roomStatuses}
          onUpdateRoomStatus={onUpdateRoomStatus}
          onNavigateToForm={onNavigateToForm}
          onSelectRoomGlobal={onSelectRoomGlobal}
          role={role}
          hotelSettings={hotelSettings}
          onUpdateGuest={onUpdateGuest}
        />
      ) : (
        /* SECTION 2: INTERACTIVE FILTERS & ROOM CARDS GRID */
        <div className="bg-white dark:bg-[#0c101d] border border-slate-200 dark:border-slate-850 p-6 rounded-3xl shadow-xl space-y-6">
        
        {/* FILTERS & LEGEND CONTAINER */}
        {pageConfigs?.rooms?.hideStatusBanner !== true && (
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-slate-150 dark:border-slate-800">
          <div>
            <h3 className="font-extrabold text-sm sm:text-base text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <span className="w-2.5 h-2.5 bg-[#cca43b] rounded-full"></span>
              مخطط الغرف والتحكم بالاستيعاب
            </h3>
            <p className="text-[10.5px] text-slate-500 font-bold mt-0.5">
              انقر على أي تصنيف أدناه لفرز الغرف والمخطط تلقائياً:
            </p>
          </div>

          {/* Interactive filter badges */}
          <div className="flex flex-wrap gap-2 text-[10px]">
            <button
              type="button"
              onClick={() => setCapacityFilter('all')}
              className={`px-3 py-1.5 rounded-xl border transition-all cursor-pointer select-none active:scale-95 ${
                capacityFilter === 'all'
                  ? 'bg-gradient-to-br from-[#121929] to-[#04060b] text-white border-[#cca43b] font-black shadow-md scale-102'
                  : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-850 text-slate-600 dark:text-slate-400 hover:bg-slate-200/50'
              }`}
            >
              عرض الكل: ({HOTEL_ROOMS_DYNAMIC.length})
            </button>

            <button
              type="button"
              onClick={() => setCapacityFilter(prev => prev === 'ready' ? 'all' : 'ready')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-all cursor-pointer select-none active:scale-95 ${
                capacityFilter === 'ready'
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black shadow-md scale-102'
                  : 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/30 text-emerald-600 dark:text-emerald-400 font-bold hover:bg-emerald-100/50'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${capacityFilter === 'ready' ? 'bg-slate-950' : 'bg-emerald-500'}`}></span>
              <span>جاهزة فورا: ({readyRoomsCount})</span>
            </button>
            
            <button
              type="button"
              onClick={() => setCapacityFilter(prev => prev === 'occupied' ? 'all' : 'occupied')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-all cursor-pointer select-none active:scale-95 ${
                capacityFilter === 'occupied'
                  ? 'bg-amber-500 text-slate-950 border-amber-400 font-black shadow-md scale-102'
                  : 'bg-amber-50 dark:bg-amber-950/20 border-amber-100 dark:border-amber-900/30 text-amber-600 dark:text-amber-400 font-bold hover:bg-amber-100/50'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${capacityFilter === 'occupied' ? 'bg-slate-950' : 'bg-amber-500'}`}></span>
              <span>مأهولة (جزئي): ({occupiedRoomsCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setCapacityFilter(prev => prev === 'full' ? 'all' : 'full')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-all cursor-pointer select-none active:scale-95 ${
                capacityFilter === 'full'
                  ? 'bg-indigo-500 text-white border-indigo-400 font-black shadow-md scale-102'
                  : 'bg-indigo-50 dark:bg-indigo-950/20 border-indigo-100 dark:border-indigo-900/30 text-indigo-600 dark:text-indigo-400 font-bold hover:bg-indigo-100/50'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${capacityFilter === 'full' ? 'bg-white' : 'bg-indigo-500'}`}></span>
              <span>مكتملة (6/6): ({fullRoomsCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setCapacityFilter(prev => prev === 'reserved' ? 'all' : 'reserved')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-all cursor-pointer select-none active:scale-95 ${
                capacityFilter === 'reserved'
                  ? 'bg-[#cca43b] text-slate-950 border-[#cca43b] font-black shadow-md scale-102'
                  : 'bg-amber-50 dark:bg-amber-950/20 border-amber-100 dark:border-amber-900/30 text-amber-600 dark:text-amber-400 font-bold hover:bg-amber-100/50'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${capacityFilter === 'reserved' ? 'bg-slate-950' : 'bg-[#cca43b]'}`}></span>
              <span>محجوزة: ({reservedRoomsCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setCapacityFilter(prev => prev === 'dirty' ? 'all' : 'dirty')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-all cursor-pointer select-none active:scale-95 ${
                capacityFilter === 'dirty'
                  ? 'bg-orange-500 text-white border-orange-400 font-black shadow-md scale-102'
                  : 'bg-orange-50 dark:bg-orange-950/20 border-orange-100 dark:border-orange-900/30 text-orange-600 dark:text-orange-400 font-bold hover:bg-orange-100/50'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${capacityFilter === 'dirty' ? 'bg-white' : 'bg-orange-500'}`}></span>
              <span>غير نظيفة: ({dirtyRoomsCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setCapacityFilter(prev => prev === 'out_of_order' ? 'all' : 'out_of_order')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-all cursor-pointer select-none active:scale-95 ${
                capacityFilter === 'out_of_order'
                  ? 'bg-rose-500 text-white border-rose-400 font-black shadow-md scale-102'
                  : 'bg-rose-50 dark:bg-rose-950/20 border-rose-100 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 font-bold hover:bg-rose-100/50'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${capacityFilter === 'out_of_order' ? 'bg-white' : 'bg-rose-500'}`}></span>
              <span>خارج الخدمة: ({outOfOrderRoomsCount})</span>
            </button>
          </div>
        </div>
        )}

        {/* Dynamic Floor Navigation & Grouping Panels */}
        <div className="bg-slate-50/70 dark:bg-slate-900/40 p-4 rounded-3xl border border-slate-200/60 dark:border-slate-850 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <LayoutTemplate className="w-4 h-4 text-[#cca43b]" />
              <div className="text-right">
                <span className="text-[11px] font-black text-slate-700 dark:text-amber-400 block pb-0.5">فرز وتصنيف الغرف حسب غرف الفندق والطوابق</span>
                <p className="text-[9px] text-slate-550 dark:text-slate-400">يمكنك تصفية الغرف المعروضة حسب طابق معين أو عرضها مقسمة بوضوح.</p>
              </div>
            </div>

            {/* Group by Floor Toggle Button */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsGroupedByFloor(!isGroupedByFloor)}
                className={`px-3 py-1.5 rounded-xl border text-[10px] font-black cursor-pointer transition-all flex items-center gap-1.5 active:scale-95 ${
                  isGroupedByFloor
                    ? 'bg-[#cca43b]/10 text-[#cca43b] border-[#cca43b]/30'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 border-slate-200 dark:border-slate-850'
                }`}
              >
                <span>{isGroupedByFloor ? 'عرض مقسم حسب الطوابق' : 'عرض كل الغرف معاً'}</span>
              </button>
            </div>
          </div>

          {/* Dynamic Floor Selector Tabs Grid */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedFloorTab('all')}
              className={`px-3 py-2 rounded-xl text-[10px] font-black transition-all cursor-pointer border select-none active:scale-95 ${
                selectedFloorTab === 'all'
                  ? 'bg-gradient-to-br from-[#121929] to-[#04060b] text-white border-[#cca43b] shadow-md'
                  : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-850 text-slate-650 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900'
              }`}
            >
              كافة الطوابق ({filteredRooms.length} غرف مفلترة)
            </button>

            {floorsList.map((floor) => {
              const floorRoomsCount = HOTEL_ROOMS_DYNAMIC.filter(r => (r.floor || '1') === floor.id).length;
              const activeOnFloorCount = HOTEL_ROOMS_DYNAMIC.filter(r => {
                if ((r.floor || '1') !== floor.id) return false;
                return (activeGuestsByRoom[r.id]?.length || 0) > 0;
              }).length;

              return (
                <button
                  key={floor.id}
                  type="button"
                  onClick={() => setSelectedFloorTab(floor.id)}
                  className={`px-3 py-2 rounded-xl text-[10px] font-black transition-all cursor-pointer border select-none active:scale-95 flex items-center gap-1 ${
                    selectedFloorTab === floor.id
                      ? 'bg-[#cca43b] text-slate-950 border-[#cca43b] font-black shadow-md'
                      : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-850 text-slate-650 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900'
                  }`}
                >
                  <span>{floor.name}</span>
                  <span className="text-[8.5px] opacity-75 font-mono">({activeOnFloorCount}/{floorRoomsCount})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ROOM CARDS CONTAINER WITH MULTI-FLOOR ARCHITECTURE */}
        {isGroupedByFloor ? (
          <div className="space-y-8">
            {floorsList
              .filter(floor => (roomsByFloorGroups[floor.id] || []).length > 0)
              .map(floor => {
                const floorRooms = roomsByFloorGroups[floor.id] || [];
                const occupiedOnFloor = floorRooms.filter(r => (activeGuestsByRoom[r.id]?.length || 0) > 0).length;
                const vacantOnFloor = floorRooms.length - occupiedOnFloor;

                return (
                  <div key={floor.id} className="space-y-4 border-b border-slate-150/60 dark:border-slate-850/60 pb-6 last:border-none last:pb-0 font-sans" dir="rtl">
                    {/* Floor Header Badge */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-r-4 border-amber-500 pr-3.5 text-right">
                      <div>
                        <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-amber-400 flex items-center gap-2">
                          <span>{floor.name}</span>
                          <span className="text-[9px] bg-slate-150 dark:bg-slate-900 text-slate-650 dark:text-slate-400 font-extrabold px-1.5 py-0.5 rounded font-mono">
                            {floorRooms.length} غرف
                          </span>
                        </h4>
                      </div>
                      
                      <div className="flex items-center gap-2 text-[8px] sm:text-[9.5px]">
                        <span className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-black px-2 py-0.5 rounded-lg border border-emerald-500/10">
                          🟢 شاغرة: {vacantOnFloor}
                        </span>
                        <span className="bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-black px-2 py-0.5 rounded-lg border border-indigo-500/10">
                          🔵 مأهولة: {occupiedOnFloor}
                        </span>
                      </div>
                    </div>

                    {/* Floor Rooms Grid */}
                    <div className={`grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 ${getGridColsClass(roomsPerRow)} gap-3 sm:gap-4 md:gap-4 lg:gap-4.5 [perspective:1200px]`}>
                      {floorRooms.map(room => renderRoomCard(room))}
                    </div>
                  </div>
                );
              })}
          </div>
        ) : (
          /* SINGLE FLAT GRID VIEW FALLBACK */
          <div className={`grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 ${getGridColsClass(roomsPerRow)} gap-3 sm:gap-4 md:gap-4 lg:gap-4.5 [perspective:1200px]`}>
            {filteredRooms.map(room => renderRoomCard(room))}
          </div>
        )}

        {/* Hidden original mapping container to ensure complete compile safety */}
        <div className="hidden">
          {filteredRooms.map(room => {
            const checkedInGuests = activeGuestsByRoom[room.id] || [];
            const count = checkedInGuests.length;
            
            const currentStatus = getEffectiveRoomStatus(room.id, count, roomStatuses);
            const conf = STATUS_CONFIGS[currentStatus];
            
            let cardColor = conf.cardColor;
            let badgeStyle = conf.badgeStyle;
            const showCount = pageConfigs?.rooms?.showOccupantsCount !== false;
            let statusLabel = showCount ? `${conf.label} (${count}/6)` : conf.label;

            const isAvailable = count < 6;

            // Highly tangible 3D physical borders and shadows reflecting real hotel room status
            const enable3D = pageConfigs?.rooms?.enable3DShadows !== false;
            let border3DClass = "";
            let accentColorClass = "";
            switch (currentStatus) {
              case 'available':
                border3DClass = enable3D
                  ? "border-b-[6px] border-b-emerald-600 dark:border-b-emerald-500 shadow-[0_12px_24px_rgba(16,185,129,0.08)] hover:shadow-[0_18px_32px_rgba(16,185,129,0.18)] dark:hover:shadow-[0_18px_32px_rgba(16,185,129,0.25)]"
                  : "border border-slate-200 dark:border-slate-800 shadow-sm";
                accentColorClass = "group-hover:text-emerald-500 text-emerald-600 dark:text-emerald-400";
                break;
              case 'occupied':
                border3DClass = enable3D
                  ? "border-b-[6px] border-b-indigo-700 dark:border-b-indigo-500 shadow-[0_12px_24px_rgba(99,102,241,0.08)] hover:shadow-[0_18px_32px_rgba(99,102,241,0.18)] dark:hover:shadow-[0_18px_32px_rgba(99,102,241,0.25)]"
                  : "border border-slate-200 dark:border-slate-800 shadow-sm";
                accentColorClass = "group-hover:text-indigo-500 text-indigo-600 dark:text-indigo-400";
                break;
              case 'reserved':
                border3DClass = enable3D
                  ? "border-b-[6px] border-b-[#cca43b] shadow-[0_12px_24px_rgba(204,164,59,0.08)] hover:shadow-[0_18px_32px_rgba(204,164,59,0.18)] dark:hover:shadow-[0_18px_32px_rgba(204,164,59,0.25)]"
                  : "border border-slate-200 dark:border-slate-800 shadow-sm";
                accentColorClass = "group-hover:text-amber-500 text-amber-600 dark:text-amber-400";
                break;
              case 'out_of_order':
                border3DClass = enable3D
                  ? "border-b-[6px] border-b-rose-700 dark:border-b-rose-500 shadow-[0_12px_24px_rgba(239,68,68,0.05)] hover:shadow-[0_18px_32px_rgba(239,68,68,0.12)]"
                  : "border border-slate-200 dark:border-slate-800 shadow-sm";
                accentColorClass = "group-hover:text-rose-500 text-rose-600 dark:text-rose-400";
                break;
              case 'dirty':
                border3DClass = enable3D
                  ? "border-b-[6px] border-b-orange-600 dark:border-b-orange-500 shadow-[0_12px_24px_rgba(249,115,22,0.08)] hover:shadow-[0_18px_32px_rgba(249,115,22,0.18)]"
                  : "border border-slate-200 dark:border-slate-800 shadow-sm";
                accentColorClass = "group-hover:text-orange-500 text-orange-600 dark:text-orange-400";
                break;
            }

            const isInteractive = role === 'receptionist' && (count > 0 || currentStatus === 'dirty' || currentStatus === 'out_of_order' || isPageEnabled('form'));

            return (
              <motion.div
                key={room.id}
                whileHover={isInteractive ? { 
                  scale: 1.03, 
                  y: -8,
                  z: 15,
                } : undefined}
                whileTap={isInteractive ? { 
                  scale: 0.98, 
                  y: 0,
                  z: 0,
                } : undefined}
                transition={{ type: "spring", stiffness: 380, damping: 20 }}
                onClick={() => {
                  if (!isInteractive) return;
                  if (statusEditingRoomId === room.id) return;
                  if (count > 0 || currentStatus === 'dirty' || currentStatus === 'out_of_order' || hotelSettings?.hideQuickRegisterBtn) {
                    setActiveActionsRoomId(room.id);
                  } else {
                    handleQuickRegisterRoom(room.id);
                  }
                }}
                className={`p-3.5 sm:p-5 rounded-2xl border text-right flex flex-col justify-between h-36 sm:h-42 relative select-none group transition-all duration-300 ${cardColor} [transform-style:preserve-3d] ${border3DClass} ${isInteractive ? 'cursor-pointer' : 'cursor-default'}`}
                title={role === 'receptionist' && isInteractive ? `الغرفة ${room.id} - انقر لتسكين نزيل مباشر` : `الغرفة ${room.id}`}
              >
                {/* Gloss layer */}
                {pageConfigs?.rooms?.showCardGloss !== false && (
                  <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/[0.06] to-transparent pointer-events-none rounded-t-2xl"></div>
                )}

                {/* ROOM STATUS ADJUSTER ICON */}
                {statusEditingRoomId === room.id && (
                  <div 
                    onClick={(e) => e.stopPropagation()}
                    className="absolute inset-0 bg-white dark:bg-slate-900 rounded-xl p-3 flex flex-col justify-between z-20 animate-in fade-in zoom-in-95 duration-150 shadow-2xl border-2 border-slate-300 dark:border-[#cca43b] [transform:translateZ(30px)]"
                  >
                    <div className="flex justify-between items-center pb-1.5 border-b border-slate-200 dark:border-slate-800">
                      <span className="text-[12px] font-black text-slate-900 dark:text-amber-400 flex items-center gap-1 font-sans">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0 animation-pulse" />
                        تعديل حالة الغرفة {room.id}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setStatusEditingRoomId(null);
                        }}
                        className="text-[13px] text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 font-black px-1.5 py-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="flex flex-col gap-1.5 pt-1.5 scrollbar-none flex-1 overflow-y-auto">
                      {(['available', 'occupied', 'reserved', 'out_of_order', 'dirty'] as RoomStatusValue[]).map(st => {
                        const sConf = STATUS_CONFIGS[st];
                        const isCurrent = currentStatus === st;
                        const Icon = sConf.icon;
                        
                        // Create high-contrast colored styling for each state selection option button
                        let btnStyle = '';
                        let iconColor = '';
                        
                        if (st === 'available') {
                          btnStyle = isCurrent 
                            ? 'bg-emerald-100 dark:bg-[#07301e] text-emerald-950 dark:text-emerald-50 border-2 border-emerald-600 dark:border-emerald-400 font-extrabold ring-2 ring-emerald-500/30' 
                            : 'bg-emerald-50/95 hover:bg-emerald-100 dark:bg-[#042014]/65 dark:hover:bg-[#062c1c] text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-600/40';
                          iconColor = 'text-emerald-600 dark:text-emerald-400';
                        } else if (st === 'occupied') {
                          btnStyle = isCurrent 
                            ? 'bg-indigo-100 dark:bg-[#151c4e] text-indigo-950 dark:text-indigo-50 border-2 border-indigo-600 dark:border-indigo-400 font-extrabold ring-2 ring-indigo-500/30' 
                            : 'bg-indigo-50/95 hover:bg-indigo-100 dark:bg-[#101438]/65 dark:hover:bg-[#161c4c] text-indigo-900 dark:text-indigo-200 border border-indigo-300 dark:border-indigo-600/40';
                          iconColor = 'text-indigo-600 dark:text-indigo-400';
                        } else if (st === 'reserved') {
                          btnStyle = isCurrent 
                            ? 'bg-amber-100 dark:bg-[#3d2e0b] text-amber-950 dark:text-amber-50 border-2 border-amber-600 dark:border-amber-400 font-extrabold ring-2 ring-amber-500/30' 
                            : 'bg-amber-50/95 hover:bg-amber-100 dark:bg-[#201804]/65 dark:hover:bg-[#2f2307] text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-600/40';
                          iconColor = 'text-amber-600 dark:text-amber-450';
                        } else if (st === 'out_of_order') {
                          btnStyle = isCurrent 
                            ? 'bg-rose-100 dark:bg-[#47121b] text-rose-950 dark:text-rose-50 border-2 border-rose-600 dark:border-rose-450 font-extrabold ring-2 ring-rose-500/30' 
                            : 'bg-rose-50/95 hover:bg-rose-100 dark:bg-[#280a0f]/65 dark:hover:bg-[#3b0f16] text-rose-900 dark:text-rose-200 border border-rose-300 dark:border-rose-600/40';
                          iconColor = 'text-rose-600 dark:text-rose-400';
                        } else if (st === 'dirty') {
                          btnStyle = isCurrent 
                            ? 'bg-orange-100 dark:bg-[#3d1a04] text-orange-950 dark:text-orange-50 border-2 border-orange-600 dark:border-orange-400 font-extrabold ring-2 ring-orange-500/30' 
                            : 'bg-orange-50/95 hover:bg-orange-100 dark:bg-[#200d02]/65 dark:hover:bg-[#301403] text-orange-900 dark:text-orange-200 border border-orange-300 dark:border-orange-600/40';
                          iconColor = 'text-orange-600 dark:text-orange-400';
                        }

                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpdateRoomStatus(room.id, st);
                              setStatusEditingRoomId(null);
                            }}
                            className={`flex items-center justify-between w-full py-1.5 px-3 rounded-xl transition-all text-[12px] sm:text-xs font-black text-right ${btnStyle} ${
                              isCurrent ? 'scale-[1.02] shadow-sm' : 'hover:scale-[1.01]'
                            }`}
                          >
                            <span className="font-extrabold flex items-center gap-1">
                              {sConf.label}
                              {isCurrent && <span className="text-[10px] text-slate-500 dark:text-slate-400">(الحالية)</span>}
                            </span>
                            <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex justify-between items-start w-full [transform:preserve-3d]">
                  <div className="[transform:translateZ(20px)]">
                    <span className="text-[9px] sm:text-[10px] font-black text-slate-400 dark:text-slate-500 block">غرفة</span>
                    <div className={`text-2xl sm:text-3xl font-black font-sans leading-none mt-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.22)] ${accentColorClass}`}>
                      {room.id}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 [transform:translateZ(15px)]">
                    <div className="flex items-center gap-1">
                      <span className={`text-[9px] sm:text-[11px] ${badgeStyle}`}>
                        {statusLabel}
                      </span>
                      {role === 'receptionist' && !hotelSettings?.hideQuickRoomStatusEdit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setStatusEditingRoomId(room.id);
                          }}
                          className="p-1 rounded-lg text-slate-450 dark:text-slate-500 hover:text-[#cca43b] hover:bg-slate-200 dark:hover:bg-slate-800 transition-all border border-transparent hover:border-slate-300 dark:hover:border-slate-700 bg-black/5 dark:bg-black/20 cursor-pointer"
                          title="تغيير حالة الغرفة يدوياً"
                        >
                          <Edit className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    {count > 0 && checkedInGuests.slice(0, 1).map(g => {
                      const nights = calculateNights(g.checkInDate, g.checkOutDate) || 1;
                      const isPaid = !!g.isPaid;
                      const paidDays = typeof g.paidDays === 'number' ? g.paidDays : (isPaid ? nights : 0);
                      const relativeBalance = paidDays - nights;
                      const displayBalance = relativeBalance;

                      let badgeText = "";
                      let colorClass = "";
                      
                      if (displayBalance > 0) {
                        badgeText = `+${displayBalance}`;
                        colorClass = "text-emerald-700 bg-emerald-500/10 border-emerald-500/30 dark:text-emerald-400 dark:bg-emerald-500/5 dark:border-emerald-500/25";
                      } else if (displayBalance === 0) {
                        badgeText = "خالص 🟢";
                        colorClass = "text-emerald-800 bg-emerald-50 border-emerald-250 dark:text-emerald-300 dark:bg-emerald-950/20 dark:border-emerald-500/20 font-black";
                      } else {
                        badgeText = `دين ${Math.abs(displayBalance)} 🔴`;
                        colorClass = "text-rose-600 bg-rose-500/10 border-rose-500/25 dark:text-rose-400 dark:bg-rose-500/5 dark:border-rose-500/20 font-black";
                      }

                      return (
                        <div key={g.id} className="flex items-center" onClick={(e) => e.stopPropagation()}>
                          <span 
                            className={`text-[8.5px] font-sans px-2 py-0.5 rounded-full border text-center font-extrabold shadow-inner ${colorClass}`}
                            title={displayBalance > 0 ? "قام بالدفع بالكامل وزيادة" : displayBalance === 0 ? "خالص الدفع بالكامل" : "مستحق عليه دين"}
                          >
                            {badgeText}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Separator ornament line */}
                <div className="flex-1 flex items-center justify-center py-1 sm:py-2 relative pointer-events-none [transform:translateZ(10px)]">
                  <div className="w-10 sm:w-16 h-[1.5px] bg-gradient-to-r from-transparent via-[#cca43b]/35 to-transparent"></div>
                  <div className="absolute w-1.5 h-1.5 bg-[#cca43b] rotate-45 opacity-75 group-hover:rotate-180 group-hover:scale-125 transition-all duration-700 pointer-events-none"></div>
                  <div className="w-10 sm:w-16 h-[1.5px] bg-gradient-to-r from-transparent via-[#cca43b]/35 to-transparent"></div>
                </div>

                {/* Compact occupants display configured via Page Settings */}
                {pageConfigs?.rooms?.showOccupantNames && count > 0 && (
                  <div className="text-[7px] sm:text-[7.5px] text-slate-800 dark:text-neutral-200 font-bold tracking-tight text-right w-full mb-1 border-t border-slate-350 dark:border-slate-800 pt-1 border-dashed break-words whitespace-normal leading-tight [transform:translateZ(15px)] bg-black/5 dark:bg-black/30 px-1 py-0.5 rounded">
                    {checkedInGuests.map(g => `${g.firstNameAr}`).join(' • ')}
                  </div>
                )}

                {/* Bed occupancy grid */}
                {(!pageConfigs?.rooms?.hideEmptyBeds || count > 0) && (
                  <div className="flex items-center gap-1 mt-0.5 pt-1.5 border-t border-slate-200/60 dark:border-slate-800/80 w-full justify-between [transform:translateZ(20px)]">
                    <div className="flex gap-1">
                      {[0, 1, 2, 3, 4, 5].map(bedIndex => {
                        const isOccupied = bedIndex < count;
                        const gBooked = isOccupied ? checkedInGuests[bedIndex] : null;
                        const gName = gBooked ? `${gBooked.firstNameAr} ${gBooked.lastNameAr}` : "";
                        const nights = gBooked ? calculateNights(gBooked.checkInDate, gBooked.checkOutDate) : 0;
                        return (
                          <div key={bedIndex} className="relative font-sans group/bed">
                            {isOccupied && gBooked && (
                              <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#cca43b] text-slate-950 font-black text-[7px] px-1 py-0.5 rounded leading-none z-10 scale-85 shadow border border-amber-300/30">
                                {nights}ل
                              </span>
                            )}
                            <div
                              title={isOccupied ? `سرير مأهول: ${gName} (${nights} ليلة)` : 'سرير شاغر ومجهز'}
                              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-md flex items-center justify-center border transition-all ${
                                isOccupied 
                                  ? 'bg-[#0B3C5D] border-[#cca43b] text-[#cca43b] scale-105 shadow-md' 
                                  : 'bg-transparent border-dashed border-slate-300 dark:border-slate-800 text-slate-400 dark:text-slate-600'
                              }`}
                            >
                              <svg viewBox="0 0 24 24" fill={isOccupied ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.5" className="w-2.5 h-2.5 sm:w-3 sm:h-3">
                                <rect x="2" y="10" width="20" height="10" rx="2" />
                                <path d="M6 10V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4" />
                              </svg>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {role === 'receptionist' && isAvailable ? (
                      <span className="text-[8px] sm:text-[10px] text-[#cca43b] font-black hover:underline flex items-center gap-0.5 animate-pulse shrink-0">
                        تسكين
                      </span>
                    ) : (
                      <span className="text-[8px] sm:text-[10px] text-slate-450 dark:text-slate-550 font-extrabold shrink-0">
                        {isAvailable ? "متاح ✓" : "كامل ✕"}
                      </span>
                    )}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>

      </div>
      )}

      {/* 24. Quick Room Operations & Fluid Guest Transfer Modal */}
      <AnimatePresence>
        {activeActionsRoomId && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            {/* Dark glass backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setActiveActionsRoomId(null);
                setTransferringGuest(null);
              }}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm cursor-pointer"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.93, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.93, y: 20 }}
              className="relative bg-white dark:bg-slate-950 border-2 border-[#cca43b]/40 dark:border-[#cca43b]/50 rounded-3xl p-6 shadow-3xl max-w-5xl lg:max-w-6xl w-[95vw] h-[92vh] md:h-[85vh] text-right font-sans z-[150] flex flex-col overflow-hidden text-slate-850 dark:text-white"
              dir="rtl"
            >
              {/* Header */}
              <div className="flex justify-between items-center pb-4 border-b border-slate-100 dark:border-slate-900 mb-2 shrink-0">
                <div className="flex items-center gap-2">
                  <LayoutTemplate className="w-5 h-5 text-[#cca43b]" />
                  <div>
                    <h3 className="font-black text-sm text-slate-900 dark:text-white leading-none">إدارة وعمليات الغرفة {activeActionsRoomId}</h3>
                    <span className="text-[10px] text-[#cca43b] font-bold block mt-1">
                      الموقع: {HOTEL_ROOMS_DYNAMIC.find(r => r.id === activeActionsRoomId)?.floorName || 'الطابق الأول والوحيد'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveActionsRoomId(null);
                    setTransferringGuest(null);
                  }}
                  className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-800 text-slate-400 hover:text-rose-500 hover:bg-rose-500/5 flex items-center justify-center transition-all cursor-pointer font-bold"
                >
                  ✕
                </button>
              </div>

              {/* Scrollable contents in two-column grid on desktop */}
              <div className="flex-1 overflow-hidden flex flex-col md:flex-row gap-6 min-h-0 py-2">
                
                {/* Right Column: Room details & controls (Sidebar) */}
                <div className="w-full md:w-80 shrink-0 flex flex-col gap-4 border-l border-slate-100 dark:border-slate-900 pl-0 md:pl-6 overflow-y-auto pr-1 order-first md:order-last">
                  
                  {/* Room metadata card */}
                  <div className="p-4 rounded-2xl border border-amber-500/20 bg-amber-500/5 relative overflow-hidden text-right shrink-0">
                    <div className="absolute top-0 left-0 bg-[#cca43b]/10 text-[#cca43b] border-r border-b border-[#cca43b]/30 px-3 py-1 rounded-bl-xl text-[10px] font-black">
                      {HOTEL_ROOMS_DYNAMIC.find(r => r.id === activeActionsRoomId)?.type || 'غرفة مريحة'}
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 block">تفاصيل وتصنيف الغرفة</span>
                      <span className="text-3xl font-black font-sans text-slate-850 dark:text-slate-100 block">غرفة {activeActionsRoomId}</span>
                    </div>
                    <div className="mt-4 flex items-center justify-between text-xs pt-3 border-t border-slate-300/20">
                      <span className="text-slate-450 dark:text-slate-400 font-bold">الموقع والطابق:</span>
                      <span className="font-black text-[#cca43b]">
                        {HOTEL_ROOMS_DYNAMIC.find(r => r.id === activeActionsRoomId)?.floorName || 'الطابق الأول'}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className="text-slate-450 dark:text-slate-400 font-bold">السعة الاستيعابية الحالية:</span>
                      <span className="font-black text-slate-800 dark:text-white">
                        ({activeGuestsByRoom[activeActionsRoomId]?.length || 0} من 6) نزلاء مسجلين
                      </span>
                    </div>
                  </div>

                  {/* Transferring panel */}
                  {transferringGuest && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="p-4 rounded-2xl border border-[#cca43b]/40 bg-[#cca43b]/5 space-y-3.5 text-right shrink-0"
                    >
                      <div className="flex justify-between items-center pb-2 border-b border-white/10">
                        <span className="text-xs font-black text-amber-500 flex items-center gap-1.5">
                          نقل النزيل المقيم: {transferringGuest.firstNameAr} {transferringGuest.lastNameAr}
                        </span>
                        <button
                          type="button"
                          onClick={() => setTransferringGuest(null)}
                          className="text-amber-500 hover:text-rose-500 text-xs font-black cursor-pointer"
                        >
                          إلغاء ×
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 block">اختر الغرفة الشاغرة البديلة للنقل فورا:</label>
                        <div className="grid grid-cols-3 gap-1.5 max-h-36 overflow-y-auto p-1 border border-slate-200 dark:border-slate-850 rounded-xl bg-white dark:bg-slate-900">
                          {HOTEL_ROOMS_DYNAMIC.filter(r => r.id !== activeActionsRoomId).map(r => {
                            const occCount = activeGuestsByRoom[r.id]?.length || 0;
                            const roomStat = getEffectiveRoomStatus(r.id, occCount, roomStatuses);
                            const isEligible = occCount < 6 && r.id !== activeActionsRoomId && roomStat !== 'out_of_order' && roomStat !== 'dirty';
                            
                            if (!isEligible) return null;
                            const isSelected = targetTransferRoomId === r.id;

                            return (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() => setTargetTransferRoomId(r.id)}
                                className={`py-1.5 rounded-lg text-[10px] font-black border text-center transition-all cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#cca43b] text-slate-950 border-[#cca43b] shadow font-black scale-103'
                                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 dark:bg-slate-950 dark:hover:bg-slate-800 dark:text-slate-350 border-slate-200 dark:border-slate-800'
                                }`}
                              >
                                غ {r.id} ({occCount}/6)
                              </button>
                            );
                          })}
                        </div>

                        {targetTransferRoomId && (
                          <div className="pt-2 border-t border-white/5 flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleExecuteTransfer(transferringGuest, targetTransferRoomId)}
                              className="bg-gradient-to-r from-emerald-600 to-[#0b3c5d] hover:from-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-black transition-all shadow cursor-pointer active:scale-97 w-full"
                            >
                              تأكيد النقل المباشر ✓
                            </button>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {/* Room extra actions */}
                  <div className="p-4 rounded-2xl border border-slate-150 dark:border-slate-850 bg-slate-50/50 dark:bg-slate-900/20 space-y-3 shrink-0">
                    <h4 className="text-xs font-black text-slate-800 dark:text-slate-200">التحكم والإجراءات الإضافية:</h4>
                    <div className="flex flex-col gap-2">
                      {activeGuestsByRoom[activeActionsRoomId]?.length < 6 && isPageEnabled('form') && !hotelSettings?.hideQuickRegisterBtn && (
                        <button
                          type="button"
                          onClick={() => {
                            handleQuickRegisterRoom(activeActionsRoomId);
                            setActiveActionsRoomId(null);
                          }}
                          className="py-2.5 px-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10 text-emerald-800 dark:text-emerald-400 text-xs font-black text-center flex items-center justify-center gap-1 cursor-pointer w-full transition-colors"
                        >
                          تسجيل نزيل إضافي
                        </button>
                      )}
                      {!hotelSettings?.hideQuickRoomStatusEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setStatusEditingRoomId(activeActionsRoomId);
                            setActiveActionsRoomId(null);
                          }}
                          className="py-2.5 px-3 rounded-xl border border-[#cca43b]/30 bg-[#cca43b]/5 hover:bg-[#cca43b]/10 text-amber-700 dark:text-amber-400 text-xs font-black text-center flex items-center justify-center gap-1 cursor-pointer w-full transition-colors"
                        >
                          تغيير حالة الغرفة يدوياً
                        </button>
                      )}
                    </div>
                  </div>

                </div>

                {/* Left Column: Occupants List with checkout date picker */}
                <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                  <h4 className="text-xs font-black text-[#0b3c5d] dark:text-amber-400 flex items-center gap-1">
                    النزلاء بهذه الغرفة ({activeGuestsByRoom[activeActionsRoomId]?.length || 0}/6):
                  </h4>
                  
                  {(!activeGuestsByRoom[activeActionsRoomId] || activeGuestsByRoom[activeActionsRoomId].length === 0) ? (
                    <div className="p-12 rounded-2xl border border-dashed border-slate-250 dark:border-slate-850 text-center text-slate-400 text-xs font-bold bg-slate-50/50 dark:bg-slate-900/15">
                      الغرفة شاغرة ولا يوجد نزيل مسجّل بداخلها حالياً.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {activeGuestsByRoom[activeActionsRoomId].map(g => (
                        <div key={g.id} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-850 bg-slate-50/40 dark:bg-slate-900/10 flex flex-col gap-4 text-right hover:border-amber-500/35 dark:hover:border-[#cca43b]/30 transition-all shadow-sm" dir="rtl">
                          
                          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-900">
                            <div className="text-right flex-1">
                              <span className="text-xs font-black text-slate-800 dark:text-slate-200 block">
                                {g.firstNameAr} {g.lastNameAr}
                              </span>
                              <span className="text-[10px] text-slate-400 font-bold block mt-1 leading-none">
                                تاريخ التسكين: {g.checkInDate} • ({g.idType}: {g.idNumber})
                              </span>
                            </div>

                            {/* Move & Immediate Checkout action triggers */}
                            {role === 'receptionist' && onUpdateGuest && (
                              <div className="flex gap-1.5 shrink-0">
                                {!hotelSettings?.hideTransferBtn && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTransferringGuest(g);
                                      setTargetTransferRoomId('');
                                    }}
                                    className="px-2.5 py-1.5 rounded-xl bg-[#0b3c5d] hover:bg-[#154466] text-white text-[10px] font-black transition-all cursor-pointer shadow-sm hover:scale-104 flex items-center gap-1"
                                    title="نقل النزيل لغرفة أخرى"
                                  >
                                    <span>نقل ⇄</span>
                                  </button>
                                )}

                                {!hotelSettings?.hideCheckoutBtn && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const outDate = customCheckoutDates[g.id] || g.checkOutDate || new Date().toISOString().slice(0, 10);
                                      if (window.confirm(`هل أنت متأكد من تسجيل المغادرة الفورية للنزيل ${g.firstNameAr} ${g.lastNameAr} بتاريخ مغادرة ${outDate} وإخلاء سريره؟`)) {
                                        await onUpdateGuest(g.id, {
                                          checkOutDate: outDate,
                                          checkoutConfirmed: true
                                        });
                                        const occupantsInRoom = activeGuestsByRoom[activeActionsRoomId] || [];
                                        const otherGuestsInRoom = occupantsInRoom.filter(og => og.id !== g.id);
                                        if (otherGuestsInRoom.length === 0) {
                                          onUpdateRoomStatus(activeActionsRoomId, 'dirty');
                                        }
                                      }
                                    }}
                                    className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black transition-all cursor-pointer shadow-sm hover:scale-104 flex items-center gap-1"
                                  >
                                    <span>🏃‍♂️ مغادرة فورية</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Interactive Payment Counter */}
                          {role === 'receptionist' && onUpdateGuest && (() => {
                            const nights = calculateNights(g.checkInDate, g.checkOutDate) || 1;
                            const isPaid = !!g.isPaid;
                            const paidDays = typeof g.paidDays === 'number' ? g.paidDays : (isPaid ? nights : 0);
                            const relativeBalance = paidDays - nights;

                            let statusText = "";
                            let badgeColor = "";
                            if (relativeBalance > 0) {
                              statusText = `دفع زائد (+${relativeBalance} يوم)`;
                              badgeColor = "text-emerald-700 bg-emerald-500/10 border-emerald-500/35 dark:text-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-500/30 font-black";
                            } else if (relativeBalance === 0) {
                              statusText = "خالص الدفع بالكامل ✓";
                              badgeColor = "text-emerald-800 bg-emerald-50 border-emerald-250 dark:text-emerald-300 dark:bg-emerald-950/20 dark:border-emerald-500/20 font-black";
                            } else {
                              statusText = `مستحق عليه دين (${Math.abs(relativeBalance)} ليلة)`;
                              badgeColor = "text-rose-600 bg-rose-500/10 border-rose-500/30 dark:text-rose-400 dark:bg-rose-500/10 dark:border-rose-500/25 font-black";
                            }

                            return (
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1" dir="rtl">
                                <div className="flex flex-col text-right">
                                  <span className="text-[10px] font-black text-[#0b3c5d] dark:text-amber-400 flex items-center gap-1">
                                    حالة حساب النزيل:
                                  </span>
                                  <span className="text-[9px] text-slate-400 font-bold mt-0.5">
                                    الإجمالي المحسوب: {nights} ليال • مدفوع: {paidDays} يوم
                                  </span>
                                </div>

                                <div className="flex items-center gap-2">
                                  <span className={`text-[9.5px] px-2.5 py-1 rounded-lg border text-center ${badgeColor}`}>
                                    {statusText}
                                  </span>

                                  <div className="flex items-center bg-slate-100 dark:bg-slate-900 rounded-xl p-1 border border-slate-200 dark:border-slate-800 shadow-inner">
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const nextDays = Math.max(0, paidDays - 1);
                                        await onUpdateGuest(g.id, { 
                                          paidDays: nextDays,
                                          isPaid: nextDays >= nights 
                                        });
                                      }}
                                      className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-black flex items-center justify-center border border-slate-300 dark:border-slate-700 shadow-sm transition-all active:scale-90 cursor-pointer"
                                    >
                                      -
                                    </button>
                                    <span className="mx-2.5 text-xs font-sans font-black text-slate-800 dark:text-slate-100 min-w-[20px] text-center">
                                      {paidDays}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const nextDays = paidDays + 1;
                                        await onUpdateGuest(g.id, { 
                                          paidDays: nextDays,
                                          isPaid: nextDays >= nights 
                                        });
                                      }}
                                      className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-black flex items-center justify-center border border-slate-300 dark:border-slate-700 shadow-sm transition-all active:scale-90 cursor-pointer"
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })()}

                          {/* Quick Checkout Date Selector */}
                          {role === 'receptionist' && onUpdateGuest && (
                            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200/40 dark:border-slate-800/40" dir="rtl">
                              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 shrink-0">تحديد تاريخ الخروج والمغادرة:</span>
                              <InlineCalendarDatePicker
                                value={customCheckoutDates[g.id] || g.checkOutDate || new Date().toISOString().slice(0, 10)}
                                onChange={(newVal) => {
                                  setCustomCheckoutDates(prev => ({ ...prev, [g.id]: newVal }));
                                }}
                                showSaveButton={false}
                              />
                            </div>
                          )}

                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>

              {/* Close footer */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-900 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setActiveActionsRoomId(null);
                    setTransferringGuest(null);
                  }}
                  className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-black px-5 py-2.5 rounded-xl text-xs cursor-pointer shadow-sm"
                >
                  إغلاق النافذة
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
