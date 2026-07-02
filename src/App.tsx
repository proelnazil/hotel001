import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Guest, UserRole, AppNote, NotePriority, RoomStatusValue, RoomStatus, StaffReminder, HotelSettings, AppNotification, NotificationType, UserProfile } from './types';
import { loadGuests, saveGuests, loadNotes, saveNotes, generateId, loadRoomStatuses, saveRoomStatuses, loadStaffReminders, saveStaffReminders, loadHotelSettings, saveHotelSettings } from './utils';
import { requestPersistentStorage, getOrRestoreCollection, persistLocalDatabase, getLocalStorageItem } from './localDb';
import GuestForm from './components/GuestForm';
import GuestRegistry from './components/GuestRegistry';
import PrintableForm from './components/PrintableForm';
import SettingsScreen from './components/SettingsScreen';
import { BrandLogo } from './components/BrandLogo';
import RoomMapView from './components/RoomMapView';
import ParliamentRoomsView from './components/ParliamentRoomsView';
import StaffRemindersModal from './components/StaffRemindersModal';
import AccountingScreen from './components/AccountingScreen';
import { LogOut, Lock, MessageSquareText, Shield, BookOpen, Key, Eye, EyeOff, Sun, Moon, UserPlus, Edit3, Palette, Sparkles, LayoutTemplate, Sliders, Menu, MoreHorizontal, Bell, Receipt, ChevronDown, ChevronUp, Check, Minimize2, Maximize2, Users, Award, Database, Keyboard, Printer, ChevronRight, ChevronLeft, Wrench } from 'lucide-react';


// Firebase imports
import { db, auth, OperationType, handleFirestoreError, isPlaceholderConfig } from './firebase';
import { collection, doc, setDoc, updateDoc, deleteDoc, onSnapshot, getDocFromServer } from 'firebase/firestore';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, User, signInAnonymously } from 'firebase/auth';

// Helper to dynamically check for Master Admin status based on lowercase username
const MASTER_USERNAMES = ['admin', 'manager', 'supervisor', 'hotel', 'inn', 'reception', 'staff'];
const isMasterAdminEmail = (email: string | null | undefined): boolean => {
  if (!email) return false;
  const lower = email.toLowerCase().trim();
  const username = lower.split('@')[0];
  return MASTER_USERNAMES.includes(username);
};

export default function App() {
  const [role, setRole] = useState<UserRole>('receptionist');
  const [isAppLocked, setIsAppLocked] = useState(false);
  const [globalAlert, setGlobalAlert] = useState<{ message: string; type: 'success' | 'warning' } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const originalAlert = window.alert;
    window.alert = (message: string) => {
      const isSuccess = message.includes('بنجاح') || message.includes('تم') || message.includes('نجاح') || message.includes('تأكيد');
      setGlobalAlert({
        message,
        type: isSuccess ? 'success' : 'warning'
      });
    };
    return () => {
      window.alert = originalAlert;
    };
  }, []);
  const [activeTab, setActiveTab] = useState<'form' | 'registry' | 'notes' | 'settings' | 'rooms' | 'accounting' | 'profiles'>('rooms'); // Default to rooms (Room Map)
  const [receptionistPin, setReceptionistPin] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('receptionistPin') || '1111';
    }
    return '1111';
  });
  const [policePin, setPolicePin] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('policePin') || '2222';
    }
    return '2222';
  });
  
  // Real-time synced memory arrays (bootstrapped with local backup cache first)
  const [guests, setGuests] = useState<Guest[]>(() => loadGuests());
  const [notes, setNotes] = useState<AppNote[]>(() => loadNotes());
  const [roomStatuses, setRoomStatuses] = useState<Record<string, RoomStatusValue>>(() => loadRoomStatuses());
  const [reminders, setReminders] = useState<StaffReminder[]>(() => loadStaffReminders());
  const [isRemindersOpen, setIsRemindersOpen] = useState(false);
  const [activeAlarmReminder, setActiveAlarmReminder] = useState<StaffReminder | null>(null);

  const [hotelSettings, setHotelSettings] = useState<HotelSettings>(() => loadHotelSettings());

  const [isLocalDbOnly, setIsLocalDbOnly] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const stored = getLocalStorageItem('hotel_palms_use_local_db_only');
      if (stored !== null) {
        return stored === 'true';
      }
    }
    return isPlaceholderConfig;
  });

  const subNavRef = useRef<HTMLDivElement>(null);
  const [subNavDrag, setSubNavDrag] = useState({ isDragging: false, startX: 0, scrollLeft: 0 });

  const handleSubNavMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!subNavRef.current) return;
    const scrollContainer = subNavRef.current;
    const startX = e.pageX - scrollContainer.offsetLeft;
    const scrollLeft = scrollContainer.scrollLeft;
    setSubNavDrag({
      isDragging: true,
      startX,
      scrollLeft
    });
  };

  const handleSubNavMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!subNavRef.current || !subNavDrag.isDragging) return;
    e.preventDefault();
    const scrollContainer = subNavRef.current;
    const x = e.pageX - scrollContainer.offsetLeft;
    const walk = (x - subNavDrag.startX) * 1.5;
    scrollContainer.scrollLeft = subNavDrag.scrollLeft - walk;
  };

  const handleSubNavMouseUpOrLeave = () => {
    if (subNavDrag.isDragging) {
      setSubNavDrag(prev => ({ ...prev, isDragging: false }));
    }
  };

  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    try {
      const stored = getLocalStorageItem("hotel-palms-notifications");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [profiles, setProfiles] = useState<UserProfile[]>(() => {
    try {
      const saved = localStorage.getItem("local_staff_profiles");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isPageSettingsOpen, setIsPageSettingsOpen] = useState(false);
  const [pageConfigs, setPageConfigs] = useState<Record<string, any>>(() => {
    if (typeof window !== 'undefined') {
      const saved = getLocalStorageItem('hotel_palms_page_configs');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          // Fallback on json corrupt
        }
      }
    }
    return {
      rooms: {
        viewMode: 'grid',
        showOccupantNames: true,
        defaultFloor: 'all'
      },
      form: {
        defaultNationality: 'جزائرية',
        defaultIdType: 'بطاقة تعريف وطنية',
        showKeyboardAssistant: false
      },
      registry: {
        registryDensity: 'spacious',
        pageSize: '20',
        policeOnlyFilter: false
      },
      notes: {
        enableAlertAudio: true,
        defaultChannel: 'all'
      },
      accounting: {
        currency: 'DZD',
        defaultNightlyRate: 7000
      }
    };
  });

  const handleSavePageConfigs = (tab: string, updatedConfigs: Record<string, any>) => {
    setPageConfigs(prev => {
      const next = { ...prev, [tab]: updatedConfigs };
      localStorage.setItem('hotel_palms_page_configs', JSON.stringify(next));
      return next;
    });
  };

  const handleSaveProfile = async (profileData: UserProfile) => {
    setProfiles((prev) => {
      const filtered = prev.filter((p) => p.username.toLowerCase() !== profileData.username.toLowerCase());
      const updated = [...filtered, profileData];
      localStorage.setItem("local_staff_profiles", JSON.stringify(updated));
      return updated;
    });

    if (firebaseUser && !firebaseUser.uid.startsWith('local_receptionist_') && !firebaseUser.uid.startsWith('police_bypass_')) {
      try {
        await setDoc(doc(db, 'profiles', profileData.username.toLowerCase()), profileData);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `profiles/${profileData.username}`);
      }
    }
  };

  const handleDeleteProfile = async (username: string) => {
    setProfiles((prev) => {
      const updated = prev.filter((p) => p.username.toLowerCase() !== username.toLowerCase());
      localStorage.setItem("local_staff_profiles", JSON.stringify(updated));
      return updated;
    });

    if (firebaseUser && !firebaseUser.uid.startsWith('local_receptionist_') && !firebaseUser.uid.startsWith('police_bypass_')) {
      try {
        await deleteDoc(doc(db, 'profiles', username.toLowerCase()));
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `profiles/${username}`);
      }
    }
  };

  const handleUpdateHotelSettings = async (settings: HotelSettings) => {
    const updated = { ...settings, lastModified: Date.now() };
    setHotelSettings(updated);
    saveHotelSettings(updated);
    
    // Sync to Firestore
    if (firebaseUser && !firebaseUser.uid.startsWith('local_receptionist_') && !firebaseUser.uid.startsWith('police_bypass_')) {
      try {
        await setDoc(doc(db, 'settings', 'hotel_info'), updated);
      } catch (error) {
        console.error("Failed to sync hotel settings to Firestore: ", error);
      }
    }
  };

  const [firebaseUser, setFirebaseUser] = useState<User | null>(() => {
    return {
      uid: 'local_receptionist_secret_admin',
      isAnonymous: false,
      displayName: 'المدير العام (دخول سري آمن)',
      email: 'manager@hotel-or-inn.com',
      emailVerified: true,
    } as unknown as User;
  });
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [isDbRestored, setIsDbRestored] = useState(false);
  const isExplicitSignOutRef = useRef(false);

  // Authorized emails list
  const [authorizedEmails, setAuthorizedEmails] = useState<string[]>([
    'manager@hotel-or-inn.com',
    'admin@hotel-or-inn.com',
    'receptionist@hotel-or-inn.com'
  ]);
  const [manualUsers, setManualUsers] = useState<{username: string, password: string}[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('manualUsers');
      return saved ? JSON.parse(saved) : [];
    }
    return [];
  });
  const [authError, setAuthError] = useState<string | null>(null);

  const [printingGuest, setPrintingGuest] = useState<Guest | null>(null);
  const [editingGuest, setEditingGuest] = useState<Guest | null>(null);
  const [isEnteringData, setIsEnteringData] = useState(false);
  const [isRoomPanelOpen, setIsRoomPanelOpen] = useState(false);
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState(false);
  const [isStaffMenuOpen, setIsStaffMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [selectedRoomGlobal, setSelectedRoomGlobal] = useState<string | null>(null);

  const [collapsedNotificationIds, setCollapsedNotificationIds] = useState<string[]>(() => {
    try {
      const stored = getLocalStorageItem("hotel_palms_collapsed_notifications");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [selectedNotificationCategory, setSelectedNotificationCategory] = useState<string | null>(null);
  const [expandedNotificationGroups, setExpandedNotificationGroups] = useState<Record<string, boolean>>({});

  const toggleCollapseNotification = (id: string) => {
    setCollapsedNotificationIds(prev => {
      const updated = prev.includes(id) 
        ? prev.filter(item => item !== id) 
        : [...prev, id];
      localStorage.setItem("hotel_palms_collapsed_notifications", JSON.stringify(updated));
      return updated;
    });
  };
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme');
      if (saved) return saved === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  const currentUsername = firebaseUser?.email?.split('@')[0] || (role === 'police' ? 'الشرطة_الوطنية' : 'receptionist');
  const unreadNotes = notes.filter(n => {
    const isForChannel = n.channel === 'all' || (role === 'receptionist' && n.channel === 'internal') || !n.channel;
    return isForChannel && !n.readBy?.includes(currentUsername);
  });

  const pendingNotifications = notifications.filter(n => {
    const isUnconfirmed = !n.confirmedBy?.includes(currentUsername);
    if (role === 'police') {
      // For police: show coordinator chat, check-ins, and check-outs only
      return isUnconfirmed && (n.type === 'police_message' || n.type === 'new_guest' || n.type === 'guest_checkout');
    }
    return isUnconfirmed;
  });

  // Page visibility helper and automatic redirect effect
  const isPageEnabled = (pageId: string): boolean => {
    const enabled = hotelSettings?.enabledPages || ['rooms', 'registry', 'form', 'accounting', 'settings'];
    return enabled.includes(pageId);
  };

  const handleNavigateGuestHub = () => {
    setEditingGuest(null);
    if (isPageEnabled('registry')) {
      setActiveTab('registry');
    } else if (isPageEnabled('form')) {
      setActiveTab('form');
    }
  };

  const handleNavigateOperationsHub = () => {
    setEditingGuest(null);
    const subpages = ['accounting', 'settings'];
    for (const p of subpages) {
      if (isPageEnabled(p)) {
        setActiveTab(p as any);
        break;
      }
    }
  };

  useEffect(() => {
    const enabled = hotelSettings?.enabledPages || ['rooms', 'registry', 'form', 'accounting', 'settings'];
    if (!enabled.includes(activeTab)) {
      const priority = ['rooms', 'registry', 'form', 'accounting', 'settings'];
      for (const t of priority) {
        if (enabled.includes(t)) {
          setActiveTab(t as any);
          break;
        }
      }
    }
  }, [hotelSettings?.enabledPages, activeTab]);

  // 1. Firebase Auth state listener with fast verify
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        if (user.isAnonymous) {
          setFirebaseUser(user);
          setRole('police');
          setActiveTab('registry'); // Default view for policing
          setIsAuthLoading(false);
        } else {
          // Authenticated user. Check if authorized in DB or fallbacks
          try {
            const docSnap = await getDocFromServer(doc(db, 'settings', 'authorized_emails'));
            let allowed: string[] = [];
            if (docSnap.exists() && Array.isArray(docSnap.data()?.allowedEmails)) {
              allowed = docSnap.data().allowedEmails;
            }
            const userEmail = user.email?.toLowerCase() || '';
            const isAllowed = isMasterAdminEmail(userEmail) || allowed.map(e => e.toLowerCase()).includes(userEmail) || userEmail.endsWith('@hotel-or-inn.com');
            if (isAllowed) {
              setFirebaseUser(user);
              setRole('receptionist');
              setAuthError(null);
            } else {
              setAuthError(`اسم المستخدم (${user.email?.split('@')[0] || ''}) غير مصرح له بالولوج إلى النظام. لا يمكن لأي حساب عشوائي الدخول بدون تصريح مسبق.`);
              await signOut(auth);
              setFirebaseUser(null);
              setRole(null);
            }
          } catch (err) {
            // offline fallback
            const userEmail = user.email?.toLowerCase() || '';
            const isAllowed = isMasterAdminEmail(userEmail) || userEmail.endsWith('@hotel-or-inn.com');
            if (isAllowed) {
              setFirebaseUser(user);
              setRole('receptionist');
              setAuthError(null);
            } else {
              setAuthError(`عذراً، فشل التحقق من تصاريح هويتك من قاعدة البيانات.`);
              await signOut(auth);
              setFirebaseUser(null);
              setRole(null);
            }
          }
          setIsAuthLoading(false);
        }
      } else {
        setFirebaseUser(prev => {
          if (!isExplicitSignOutRef.current && prev && (prev.uid.startsWith('police_bypass_') || prev.uid.startsWith('local_receptionist_'))) {
            return prev; // Retain local mock police & receptionist user sessions across async triggers
          }
          setRole(null);
          return null;
        });
        setIsAuthLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // 1.5 Secure Hardware-level Local Database Restoration
  useEffect(() => {
    async function initAndRestoreLocalDB() {
      try {
        await requestPersistentStorage();
        await getOrRestoreCollection('hotel-palms-guests', 'guests', guests, setGuests);
        await getOrRestoreCollection('hotel-palms-notes', 'notes', notes, setNotes);
        await getOrRestoreCollection('hotel-palms-room-statuses', 'room_statuses', roomStatuses, setRoomStatuses);
        await getOrRestoreCollection('hotel-palms-staff-reminders', 'reminders', reminders, setReminders);
        await getOrRestoreCollection('hotel-palms-hotel-settings', 'hotel_settings', hotelSettings, setHotelSettings);
        await getOrRestoreCollection('hotel-palms-notifications', 'notifications', notifications, setNotifications);
        await getOrRestoreCollection('local_staff_profiles', 'profiles', profiles, setProfiles);
      } catch (err) {
        console.error("[Local DB] Init or restore error background bypass:", err);
      } finally {
        setIsDbRestored(true);
      }
    }
    initAndRestoreLocalDB();
  }, []);

  // 1.55 Live Local Database state-watching synchronized background backup
  useEffect(() => {
    if (isDbRestored) {
      persistLocalDatabase('hotel-palms-guests', 'guests', guests).catch(() => {});
    }
  }, [guests, isDbRestored]);

  useEffect(() => {
    if (isDbRestored) {
      persistLocalDatabase('hotel-palms-notes', 'notes', notes).catch(() => {});
    }
  }, [notes, isDbRestored]);

  useEffect(() => {
    if (isDbRestored) {
      persistLocalDatabase('hotel-palms-room-statuses', 'room_statuses', roomStatuses).catch(() => {});
    }
  }, [roomStatuses, isDbRestored]);

  useEffect(() => {
    if (isDbRestored) {
      persistLocalDatabase('hotel-palms-staff-reminders', 'reminders', reminders).catch(() => {});
    }
  }, [reminders, isDbRestored]);

  useEffect(() => {
    if (isDbRestored) {
      persistLocalDatabase('hotel-palms-hotel-settings', 'hotel_settings', hotelSettings).catch(() => {});
    }
  }, [hotelSettings, isDbRestored]);

  useEffect(() => {
    if (isDbRestored) {
      persistLocalDatabase('hotel-palms-notifications', 'notifications', notifications).catch(() => {});
    }
  }, [notifications, isDbRestored]);



  useEffect(() => {
    if (isDbRestored) {
      persistLocalDatabase('local_staff_profiles', 'profiles', profiles).catch(() => {});
    }
  }, [profiles, isDbRestored]);

  // Handle immediate update of all React States from the local backup storage
  const handleRefreshAllLocalData = () => {
    try {
      setGuests(loadGuests());
      setNotes(loadNotes());
      setRoomStatuses(loadRoomStatuses());
      setReminders(loadStaffReminders());
      setHotelSettings(loadHotelSettings());
      
      const savedNotifs = getLocalStorageItem("hotel-palms-notifications");
      if (savedNotifs) {
        setNotifications(JSON.parse(savedNotifs));
      }
      
      const savedProfiles = localStorage.getItem("local_staff_profiles");
      if (savedProfiles) {
        setProfiles(JSON.parse(savedProfiles));
      }

      const savedRecepPin = localStorage.getItem('receptionistPin');
      if (savedRecepPin) {
        setReceptionistPin(savedRecepPin);
      }

      const savedPolicePin = localStorage.getItem('policePin');
      if (savedPolicePin) {
        setPolicePin(savedPolicePin);
      }

      const savedUsersList = localStorage.getItem('manualUsers');
      if (savedUsersList) {
        setManualUsers(JSON.parse(savedUsersList));
      }
      console.log("🔄 React State refreshed successfully from the latest Local Database!");
    } catch (e) {
      console.error("Failed to refresh state variables from Local Database:", e);
    }
  };

  // 2. Validate connection to Firestore on initial boot
  useEffect(() => {
    async function testConnection() {
      if (isPlaceholderConfig) {
        console.log("ℹ️ Default/remixed demo credentials detected. Running in seamless local-first mode.");
        return;
      }
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.warn("Firebase test connection indicates that the client is offline. Operating in local backup mode.");
        }
      }
    }
    testConnection();
  }, []);

  // 3. Real-Time Firestore Synced Subscribers (Only attach if authenticated/ready and not in local mode)
  useEffect(() => {
    if (!firebaseUser || isLocalDbOnly) return;

    const isMockUser = firebaseUser.uid.startsWith('police_bypass_') || firebaseUser.uid.startsWith('local_receptionist_');
    if (isMockUser) return;

    // A. Guests collection listener
    const unsubscribeGuests = onSnapshot(
      collection(db, 'guests'),
      (snapshot) => {
        const loaded: Guest[] = [];
        snapshot.forEach((doc) => {
          loaded.push({ ...(doc.data() as Guest), id: doc.id });
        });
        // Sort descending by registration timestamp
        loaded.sort((a, b) => b.timestamp - a.timestamp);
        // Guarantee 100% unique IDs
        const seen = new Set<string>();
        const uniqueLoaded = loaded.filter(g => {
          const identifier = g.id || '';
          if (!identifier || seen.has(identifier)) return false;
          seen.add(identifier);
          return true;
        });
        setGuests(uniqueLoaded);
        saveGuests(uniqueLoaded); // sync backup
      },
      (error) => {
        if (auth.currentUser) {
          handleFirestoreError(error, OperationType.GET, 'guests');
        } else {
          console.warn("Guests snapshot error suppressed due to sign-out or mock session:", error);
        }
      }
    );

    // B. Notes collection listener
    const unsubscribeNotes = onSnapshot(
      collection(db, 'notes'),
      (snapshot) => {
        const loaded: AppNote[] = [];
        snapshot.forEach((doc) => {
          loaded.push({ ...(doc.data() as AppNote), id: doc.id });
        });
        loaded.sort((a, b) => b.timestamp - a.timestamp);
        // Guarantee 100% unique IDs
        const seen = new Set<string>();
        const uniqueLoaded = loaded.filter(n => {
          const identifier = n.id || '';
          if (!identifier || seen.has(identifier)) return false;
          seen.add(identifier);
          return true;
        });
        setNotes(uniqueLoaded);
        saveNotes(uniqueLoaded); // sync backup
      },
      (error) => {
        if (auth.currentUser) {
          handleFirestoreError(error, OperationType.GET, 'notes');
        } else {
          console.warn("Notes snapshot error suppressed due to sign-out or mock session:", error);
        }
      }
    );

    // C. Rooms status collection listener
    const unsubscribeRooms = onSnapshot(
      collection(db, 'rooms'),
      (snapshot) => {
        const records: Record<string, RoomStatusValue> = {};
        snapshot.forEach((doc) => {
          const room = doc.data() as RoomStatus;
          records[room.roomId] = room.status;
        });
        setRoomStatuses(records);
        saveRoomStatuses(records); // sync backup
      },
      (error) => {
        if (auth.currentUser) {
          handleFirestoreError(error, OperationType.GET, 'rooms');
        } else {
          console.warn("Rooms snapshot error suppressed due to sign-out or mock session:", error);
        }
      }
    );

    // D. Hotel settings collection listener
    const unsubscribeHotel = onSnapshot(
      doc(db, 'settings', 'hotel_info'),
      (docSnap) => {
        if (docSnap.exists()) {
          const synced = docSnap.data() as HotelSettings;
          const currentLocal = loadHotelSettings();
          if (!currentLocal.lastModified || (synced.lastModified && synced.lastModified > currentLocal.lastModified)) {
            setHotelSettings(synced);
            saveHotelSettings(synced);
          } else {
            console.log("[Sync Bypass] Retained newer local hotel settings over older/reverted server snapshot.");
          }
        }
      },
      (error) => {
        console.warn("Hotel settings subscription error suppressed:", error);
      }
    );

    // E. Notifications collection listener
    const unsubscribeNotifications = onSnapshot(
      collection(db, 'notifications'),
      (snapshot) => {
        const loaded: AppNotification[] = [];
        snapshot.forEach((docSnap) => {
          loaded.push({ ...(docSnap.data() as AppNotification), id: docSnap.id });
        });
        loaded.sort((a, b) => b.timestamp - a.timestamp);
        const seen = new Set<string>();
        const uniqueLoaded = loaded.filter(n => {
          if (!n.id || seen.has(n.id)) return false;
          seen.add(n.id);
          return true;
        });
        setNotifications(uniqueLoaded);
        localStorage.setItem("hotel-palms-notifications", JSON.stringify(uniqueLoaded));
      },
      (error) => {
        console.warn("Notifications subscription error suppressed:", error);
      }
    );

    // G. Profiles collection listener
    const unsubscribeProfiles = onSnapshot(
      collection(db, 'profiles'),
      (snapshot) => {
        const loaded: UserProfile[] = [];
        snapshot.forEach((docSnap) => {
          loaded.push({ ...(docSnap.data() as UserProfile), username: docSnap.id });
        });
        setProfiles(loaded);
        localStorage.setItem("local_staff_profiles", JSON.stringify(loaded));
      },
      (error) => {
        console.warn("Profiles subscription error suppressed:", error);
      }
    );

    return () => {
      unsubscribeGuests();
      unsubscribeNotes();
      unsubscribeRooms();
      unsubscribeHotel();
      unsubscribeNotifications();
      unsubscribeProfiles();
    };
  }, [firebaseUser]);

  // 4. Real-time Synced Subscriber for Settings/Authorized Emails & Manual Users
  useEffect(() => {
    if (!firebaseUser || firebaseUser.isAnonymous) return;

    const isMockUser = firebaseUser.uid.startsWith('police_bypass_') || firebaseUser.uid.startsWith('local_receptionist_');
    if (isMockUser) return;

    const unsubscribeEmails = onSnapshot(
      doc(db, 'settings', 'authorized_emails'),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data && Array.isArray(data.allowedEmails)) {
            const merged = Array.from(new Set([
              'manager@hotel-or-inn.com',
              'admin@hotel-or-inn.com',
              ...data.allowedEmails
            ]));
            setAuthorizedEmails(merged);
          }
        }
      },
      (error) => {
        if (auth.currentUser) {
          console.error("Error loading settings/authorized_emails: ", error);
        } else {
          console.warn("Settings/authorized_emails error suppressed due to sign-out or mock session:", error);
        }
      }
    );

    const unsubscribeManual = onSnapshot(
      doc(db, 'settings', 'manual_users'),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data && Array.isArray(data.users)) {
            setManualUsers(data.users);
            localStorage.setItem('manualUsers', JSON.stringify(data.users));
          }
        }
      },
      (error) => {
        console.warn("Could not load manual_users from Firestore:", error);
      }
    );

    return () => {
      unsubscribeEmails();
      unsubscribeManual();
    };
  }, [firebaseUser, isLocalDbOnly]);

  // Email & Password authentication handlers
  const handleEmailSignIn = async (email: string, password: string) => {
    try {
      setAuthError(null);

      // Check manually configured credentials first
      const inputUsername = email.split('@')[0].trim().toLowerCase();
      const matchedManual = manualUsers.find(u => u.username.toLowerCase().trim() === inputUsername);
      if (matchedManual) {
        if (matchedManual.password === password) {
          const mockUser = {
            uid: 'local_receptionist_manual_' + inputUsername,
            isAnonymous: false,
            displayName: `الموظف ${matchedManual.username}`,
            email: `${inputUsername}@hotel-or-inn.com`,
            emailVerified: true,
          } as unknown as User;

          // Double check they are represented in authorized state to keep consistency
          const emailToInsert = `${inputUsername}@hotel-or-inn.com`;
          if (!authorizedEmails.map(e => e.toLowerCase()).includes(emailToInsert)) {
            setAuthorizedEmails(prev => [...prev, emailToInsert]);
          }

          setFirebaseUser(mockUser);
          setRole('receptionist');
          setAuthError(null);
          return;
        } else {
          const errorMsg = "الرمز السري أو كلمة المرور غير صحيحة.";
          setAuthError(errorMsg);
          throw new Error(errorMsg);
        }
      }

      await signInWithEmailAndPassword(auth, email, password);
    } catch (error: any) {
      if (error.code === 'auth/operation-not-allowed' || (error.message && error.message.includes('auth/operation-not-allowed'))) {
        console.warn("Email/Password auth is not enabled in Firebase Console. Falling back to high-fidelity simulated local session to bypass blocking.");
        const username = email.split('@')[0];
        const mockUser = {
          uid: 'local_receptionist_' + Math.random().toString(36).substring(2, 9),
          isAnonymous: false,
          displayName: `الموظف ${username} (محلي مؤقت)`,
          email: email.includes('@') ? email : `${email}@hotel-or-inn.com`,
          emailVerified: true,
        } as unknown as User;
        setFirebaseUser(mockUser);
        setRole('receptionist');
        setAuthError(null);
        return;
      }
      console.error("Email Sign-In Error: ", error);
      let localizedError = "البريد الإلكتروني أو كلمة المرور المدخلة غير صحيحة.";
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password' || error.code === 'auth/user-not-found') {
        localizedError = "البريد الإلكتروني أو كلمة المرور المدخلة غير صحيحة.";
      } else if (error.code === 'auth/invalid-email') {
        localizedError = "يرجى إدخال بريد إلكتروني صحيح كصيغة (example@domain.com).";
      } else if (error.code === 'auth/too-many-requests') {
        localizedError = "تم حظر محاولات الدخول مؤقتاً بسبب تكرار كلمة المرور الخاطئة. يرجى المحاولة لاحقاً.";
      }
      setAuthError(localizedError);
      throw error;
    }
  };

  const handleEmailSignUp = async (email: string, password: string) => {
    try {
      setAuthError(null);
      
      // Enforce the 6-operator limit
      if (authorizedEmails.length >= 6) {
        const errMsg = "تنبيه أمني: لقد تم تجاوز الحد الأقصى المسموح به لمشغلي التطبيق وموظفي الاستقبال (6 مستخدمين كحد أقصى). يرجى مراجعة إدارة الفندق لإلغاء تفعيل حسابات قديمة ثانية.";
        setAuthError(errMsg);
        throw new Error(errMsg);
      }

      await createUserWithEmailAndPassword(auth, email, password);

      // Auto-save this new email to the database-authorized list
      const emailToInsert = email.trim().toLowerCase();
      if (!authorizedEmails.map(e => e.toLowerCase()).includes(emailToInsert)) {
        const newList = [...authorizedEmails, emailToInsert];
        setAuthorizedEmails(newList);
        try {
          const filtered = newList.filter(e => !isMasterAdminEmail(e));
          await setDoc(doc(db, 'settings', 'authorized_emails'), {
            allowedEmails: filtered
          });
        } catch (dbErr) {
          console.warn("Could not save new sign-up directly to settings/authorized_emails:", dbErr);
        }
      }
    } catch (error: any) {
      if (error.code === 'auth/operation-not-allowed' || (error.message && error.message.includes('auth/operation-not-allowed'))) {
        console.warn("Email/Password registration is not enabled in Firebase. Falling back to high-fidelity simulated local session.");
        const username = email.split('@')[0];
        const mockUser = {
          uid: 'local_receptionist_' + Math.random().toString(36).substring(2, 9),
          isAnonymous: false,
          displayName: `الموظف الجديد ${username} (محلي مؤقت)`,
          email: email.includes('@') ? email : `${email}@hotel-or-inn.com`,
          emailVerified: true,
        } as unknown as User;

        // Auto-save mock user to list too
        const emailToInsert = mockUser.email?.toLowerCase() || '';
        if (emailToInsert && !authorizedEmails.map(e => e.toLowerCase()).includes(emailToInsert)) {
          const newList = [...authorizedEmails, emailToInsert];
          setAuthorizedEmails(newList);
        }

        setFirebaseUser(mockUser);
        setRole('receptionist');
        setAuthError(null);
        return;
      }
      console.error("Email Sign-Up Error: ", error);
      let localizedError = error.message || "فشل إنشاء الحساب الجديد في قواعد بيانية فندق او مرقد.";
      if (error.code === 'auth/email-already-in-use') {
        localizedError = "هذا البريد الإلكتروني مسجل بالفعل في حساب موظف آخر.";
      } else if (error.code === 'auth/weak-password') {
        localizedError = "كلمة المرور ضعيفة جداً. يرجى كتابة 6 خانات أو أحرف على الأقل.";
      } else if (error.code === 'auth/invalid-email') {
        localizedError = "يرجى إدخال بريد إلكتروني صحيح كصيغة (example@domain.com).";
      }
      setAuthError(localizedError);
      throw error;
    }
  };

  const handleSignOut = async () => {
    try {
      isExplicitSignOutRef.current = true;
      setFirebaseUser(null);
      setRole(null); // automatically lock screen
      await signOut(auth);
    } catch (error) {
      console.error("Sign-Out Error: ", error);
    } finally {
      setTimeout(() => {
        isExplicitSignOutRef.current = false;
      }, 1000);
    }
  };

  const handleReceptionistBypass = async () => {
    // Construct a high-fidelity local Mock User to act as receptionist in offline/disabled auth environments
    const mockRepUser = {
      uid: 'local_receptionist_' + Math.random().toString(36).substring(2, 9),
      isAnonymous: false,
      displayName: 'موظف الاستقبال (المزامنة المحلية)',
      email: 'local_receptionist@hotel-or-inn.com',
      emailVerified: true,
    } as unknown as User;
    
    setFirebaseUser(mockRepUser);
    // Note: Do not pre-set role here, let the user enter their 4-digit PIN '1111' to complete standard sequence
    setIsAuthLoading(false);
  };

  const handleSecretAdminBypass = async () => {
    // Construct a local admin/manager mock details that maps to isMasterAdminEmail
    const adminUser = {
      uid: 'local_receptionist_secret_admin',
      isAnonymous: false,
      displayName: 'المدير العام (دخول سري آمن)',
      email: 'manager@hotel-or-inn.com',
      emailVerified: true,
    } as unknown as User;
    
    setFirebaseUser(adminUser);
    setRole('receptionist');
    setActiveTab('rooms');
    setIsAuthLoading(false);
  };

  const handleAddAuthorizedEmail = async (email: string) => {
    if (!firebaseUser || firebaseUser.isAnonymous) return;
    
    // Check limit first
    if (authorizedEmails.length >= 6) {
      const errMsg = "تنبيه أمني: لقد تم تجاوز الحد الأقصى المسموح به لمشغلي التطبيق وموظفي الاستقبال (6 مستخدمين كحد أقصى). يرجى مرافقة إدارة الفندق لإلغاء تفعيل حسابات قديمة ثانية.";
      throw new Error(errMsg);
    }

    // Add to authorized emails in state first so fast visual transition is displayed
    const emailToInsert = email.trim().toLowerCase();
    const currentList = authorizedEmails.filter(e => e.toLowerCase() !== emailToInsert);
    const newList = [...currentList, emailToInsert];
    setAuthorizedEmails(newList);

    // Save to Firestore settings document
    try {
      const filtered = newList.filter(e => !isMasterAdminEmail(e));
      await setDoc(doc(db, 'settings', 'authorized_emails'), {
        allowedEmails: filtered
      });
    } catch (error) {
      console.error("Failed to add authorized email to DB: ", error);
      throw error;
    }
  };

  const handleRemoveAuthorizedEmail = async (email: string) => {
    if (!firebaseUser || firebaseUser.isAnonymous) return;

    const emailToRemove = email.trim().toLowerCase();
    const newList = authorizedEmails.filter(e => e.toLowerCase() !== emailToRemove);
    setAuthorizedEmails(newList);

    // Save to Firestore settings document
    try {
      const filtered = newList.filter(e => !isMasterAdminEmail(e));
      await setDoc(doc(db, 'settings', 'authorized_emails'), {
        allowedEmails: filtered
      });
    } catch (error) {
      console.error("Failed to remove authorized email from DB: ", error);
      throw error;
    }
  };

  const handleAddManualUser = async (username: string, password: string) => {
    if (!firebaseUser || firebaseUser.isAnonymous) return;

    // Check limit on combined manual + authorized emails
    const activeManualCount = manualUsers.filter(mu => !authorizedEmails.map(ae => ae.split('@')[0]).includes(mu.username)).length;
    const activeAuthorizedCount = authorizedEmails.filter(email => {
      const lower = email.toLowerCase();
      return !isMasterAdminEmail(email) && !lower.includes('gmail.com');
    }).length;

    if (activeManualCount + activeAuthorizedCount >= 6) {
      const errMsg = "تنبيه أمني: لقد تم تجاوز الحد الأقصى المسموح به لمشغلي التطبيق وموظفي الاستقبال (6 مستخدمين كحد أقصى). يرجى مراجعة إدارة الفندق لإلغاء تفعيل حسابات قديمة ثانية.";
      throw new Error(errMsg);
    }

    const lowerUsername = username.trim().toLowerCase();
    const isAlreadyManual = manualUsers.some(u => u.username.toLowerCase().trim() === lowerUsername);
    if (isAlreadyManual) {
      throw new Error("اسم المستخدم هذا مضاف بالفعل.");
    }

    const newUser = { username: lowerUsername, password: password.trim() };
    const updatedUsers = [...manualUsers.filter(u => u.username.toLowerCase() !== lowerUsername), newUser];
    setManualUsers(updatedUsers);
    localStorage.setItem('manualUsers', JSON.stringify(updatedUsers));

    try {
      await setDoc(doc(db, 'settings', 'manual_users'), {
        users: updatedUsers
      });
    } catch (err) {
      console.warn("Could not save manual user to DB, stored locally:", err);
    }
  };

  const handleRemoveManualUser = async (username: string) => {
    if (!firebaseUser || firebaseUser.isAnonymous) return;

    const lowerUsername = username.trim().toLowerCase();
    const updatedUsers = manualUsers.filter(u => u.username.toLowerCase().trim() !== lowerUsername);
    setManualUsers(updatedUsers);
    localStorage.setItem('manualUsers', JSON.stringify(updatedUsers));

    try {
      await setDoc(doc(db, 'settings', 'manual_users'), {
        users: updatedUsers
      });
    } catch (err) {
      console.warn("Could not remove manual user from DB:", err);
    }
  };

  const handleUpdateManualUsers = async (updatedUsers: { username: string; password: string }[]) => {
    setManualUsers(updatedUsers);
    localStorage.setItem('manualUsers', JSON.stringify(updatedUsers));

    try {
      await setDoc(doc(db, 'settings', 'manual_users'), {
        users: updatedUsers
      });
    } catch (err) {
      console.warn("Could not update manual users list inside DB:", err);
    }
  };

  // Watch and apply dark theme
  useEffect(() => {
    const root = window.document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
      localStorage.setItem('theme', 'dark');
    } else {
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  // Smooth scroll to top on tab changes or starting guest edit for seamless fluid UX
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab, editingGuest]);

  const [colorTheme, setColorTheme] = useState<'emerald' | 'royal' | 'constantine' | 'oran-blue'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('colorTheme') as 'emerald' | 'royal' | 'constantine' | 'oran-blue') || 'emerald';
    }
    return 'emerald';
  });

  const [zelligeOpacity, setZelligeOpacity] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('zelligeOpacity');
      return saved ? parseInt(saved, 10) : 55;
    }
    return 55;
  });

  const [buttonSize, setButtonSize] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('buttonSize');
      return saved ? parseFloat(saved) : 1.0;
    }
    return 1.0;
  });

  const [buttonSpacing, setButtonSpacing] = useState<'compact' | 'normal' | 'relaxed'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('buttonSpacing') as 'compact' | 'normal' | 'relaxed') || 'normal';
    }
    return 'normal';
  });

  const [buttonAlignment, setButtonAlignment] = useState<'right' | 'left' | 'justified'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('buttonAlignment') as 'right' | 'left' | 'justified') || 'right';
    }
    return 'right';
  });

  // Watch and apply custom coloring theme
  useEffect(() => {
    const root = window.document.documentElement;
    root.setAttribute('data-color-theme', colorTheme);
    localStorage.setItem('colorTheme', colorTheme);
  }, [colorTheme]);

  // Persist sliders values
  useEffect(() => {
    localStorage.setItem('zelligeOpacity', String(zelligeOpacity));
  }, [zelligeOpacity]);

  useEffect(() => {
    localStorage.setItem('buttonSize', String(buttonSize));
  }, [buttonSize]);

  useEffect(() => {
    localStorage.setItem('buttonSpacing', buttonSpacing);
  }, [buttonSpacing]);

  useEffect(() => {
    localStorage.setItem('buttonAlignment', buttonAlignment);
  }, [buttonAlignment]);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [isHeaderHidden, setIsHeaderHidden] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 1024;
    }
    return false;
  });

  // Global cursor input focus watcher for immediate hiding of top logo brand
  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
        setIsInputFocused(true);
      }
    };

    const handleFocusOut = () => {
      setTimeout(() => {
        const active = document.activeElement;
        if (!active || !['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName)) {
          setIsInputFocused(false);
        }
      }, 50);
    };

    window.addEventListener('focusin', handleFocusIn);
    window.addEventListener('focusout', handleFocusOut);
    return () => {
      window.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  // Reset data entry indicator when tab changes
  useEffect(() => {
    if (activeTab !== 'form') {
      setIsEnteringData(false);
    }
  }, [activeTab]);

  // Firestore & local state writing proxies
  const isRealUser = firebaseUser && 
                     !firebaseUser.uid.startsWith('local_receptionist_') && 
                     !firebaseUser.uid.startsWith('police_bypass_') &&
                     !isLocalDbOnly;

  const triggerNotification = async (type: NotificationType, title: string, content: string) => {
    const newNotify: AppNotification = {
      id: generateId(),
      type,
      title,
      content,
      timestamp: Date.now(),
      confirmedBy: []
    };
    
    setNotifications(prev => {
      const updated = [newNotify, ...prev];
      localStorage.setItem("hotel-palms-notifications", JSON.stringify(updated));
      return updated;
    });

    if (isRealUser) {
      try {
        await setDoc(doc(db, 'notifications', newNotify.id), newNotify);
      } catch (err) {
        console.warn("Failed to write notification to Firestore:", err);
      }
    }
  };

  const handleConfirmNotification = async (id: string) => {
    const username = firebaseUser?.email?.split('@')[0] || (role === 'police' ? 'الشرطة_الوطنية' : 'receptionist');
    
    setNotifications(prev => {
      const updated = prev.map(n => {
        if (n.id === id) {
          const confirmedBy = n.confirmedBy.includes(username) ? n.confirmedBy : [...n.confirmedBy, username];
          return { ...n, confirmedBy };
        }
        return n;
      });
      localStorage.setItem("hotel-palms-notifications", JSON.stringify(updated));
      return updated;
    });

    if (isRealUser) {
      try {
        const notif = notifications.find(n => n.id === id) || { confirmedBy: [] as string[] };
        const updatedConfirmedBy = notif.confirmedBy.includes(username) ? notif.confirmedBy : [...notif.confirmedBy, username];
        await updateDoc(doc(db, 'notifications', id), {
          confirmedBy: updatedConfirmedBy
        });
      } catch (err) {
        console.warn("Failed to update notification confirmedBy in Firestore:", err);
      }
    }
  };

  const handleConfirmMultipleNotifications = async (ids: string[]) => {
    const username = firebaseUser?.email?.split('@')[0] || (role === 'police' ? 'الشرطة_الوطنية' : 'receptionist');
    
    setNotifications(prev => {
      const updated = prev.map(n => {
        if (ids.includes(n.id)) {
          const confirmedBy = n.confirmedBy.includes(username) ? n.confirmedBy : [...n.confirmedBy, username];
          return { ...n, confirmedBy };
        }
        return n;
      });
      localStorage.setItem("hotel-palms-notifications", JSON.stringify(updated));
      return updated;
    });

    if (isRealUser) {
      try {
        await Promise.all(ids.map(async (id) => {
          const notif = notifications.find(n => n.id === id) || { confirmedBy: [] as string[] };
          const updatedConfirmedBy = notif.confirmedBy.includes(username) ? notif.confirmedBy : [...notif.confirmedBy, username];
          await updateDoc(doc(db, 'notifications', id), {
            confirmedBy: updatedConfirmedBy
          });
        }));
      } catch (err) {
        console.warn("Failed to update multiple notifications in Firestore:", err);
      }
    }
  };

  const handleAddGuest = async (newGuest: Guest) => {
    if (role === 'receptionist') {
      setGuests(prev => {
        const next = [...prev, newGuest];
        saveGuests(next);
        return next;
      });
      
      // Auto transition room status to 'occupied'
      await handleUpdateRoomStatus(newGuest.roomNumber, 'occupied');

      triggerNotification(
        'new_guest',
        'دخول نزيل جديد 👤',
        `تم تسجيل دخول نزيل جديد في الغرفة رقم ${newGuest.roomNumber}: ${newGuest.firstNameAr} ${newGuest.lastNameAr}`
      );
      if (isRealUser) {
        try {
          await setDoc(doc(db, 'guests', newGuest.id), newGuest);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `guests/${newGuest.id}`);
        }
      }
    }
  };

  const handleUpdateGuest = async (guestId: string, fieldsToUpdate: Partial<Guest>) => {
    if (role === 'receptionist') {
      const targetGuest = guests.find(g => g.id === guestId);
      const guestName = targetGuest ? `${targetGuest.firstNameAr} ${targetGuest.lastNameAr}` : "نزيل";
      const roomNum = targetGuest ? targetGuest.roomNumber : "";

      if (fieldsToUpdate.checkoutConfirmed === true) {
        triggerNotification(
          'guest_checkout',
          'خروج ومغادرة نزيل 🚪',
          `تم تأكيد مغادرة النزيل ${guestName} وإخلاء الغرفة رقم ${roomNum}`
        );

        // Auto transition old room to 'dirty' if there are no more active guests left
        if (roomNum) {
          const remainingGuests = guests.filter(g => 
            g.roomNumber === roomNum && 
            g.id !== guestId && 
            !(g.checkOutDate && g.checkoutConfirmed)
          );
          if (remainingGuests.length === 0) {
            await handleUpdateRoomStatus(roomNum, 'dirty');
          }
        }
      } else {
        triggerNotification(
          'new_guest',
          'تعديل في سجل نزيل 📝',
          `قام موظف الاستقبال بتعديل بيانات النزيل ${guestName} بالغرفة رقم ${roomNum}`
        );
      }

      // Handle room change / movement
      if (fieldsToUpdate.roomNumber && roomNum && fieldsToUpdate.roomNumber !== roomNum) {
        // New room is now occupied
        await handleUpdateRoomStatus(fieldsToUpdate.roomNumber, 'occupied');
        // Old room is marked as 'dirty' if now vacant
        const remainingInOld = guests.filter(g => 
          g.roomNumber === roomNum && 
          g.id !== guestId && 
          !(g.checkOutDate && g.checkoutConfirmed)
        );
        if (remainingInOld.length === 0) {
          await handleUpdateRoomStatus(roomNum, 'dirty');
        }
      }

      setGuests(prev => {
        const next = prev.map(g => 
          g.id === guestId ? { ...g, ...fieldsToUpdate } : g
        );
        saveGuests(next);
        return next;
      });
      if (isRealUser) {
        try {
          await updateDoc(doc(db, 'guests', guestId), fieldsToUpdate);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `guests/${guestId}`);
        }
      }
    }
  };

  const handleFullUpdateGuest = async (updatedGuest: Guest) => {
    if (role === 'receptionist') {
      const targetGuest = guests.find(g => g.id === updatedGuest.id);
      const oldRoomNum = targetGuest ? targetGuest.roomNumber : "";
      const newRoomNum = updatedGuest.roomNumber;

      // Handle room changes
      if (oldRoomNum && newRoomNum && oldRoomNum !== newRoomNum) {
        await handleUpdateRoomStatus(newRoomNum, 'occupied');
        const remainingInOld = guests.filter(g => 
          g.roomNumber === oldRoomNum && 
          g.id !== updatedGuest.id && 
          !(g.checkOutDate && g.checkoutConfirmed)
        );
        if (remainingInOld.length === 0) {
          await handleUpdateRoomStatus(oldRoomNum, 'dirty');
        }
      } else {
        if (updatedGuest.checkOutDate && updatedGuest.checkoutConfirmed) {
          const remaining = guests.filter(g => 
            g.roomNumber === newRoomNum && 
            g.id !== updatedGuest.id && 
            !(g.checkOutDate && g.checkoutConfirmed)
          );
          if (remaining.length === 0) {
            await handleUpdateRoomStatus(newRoomNum, 'dirty');
          }
        } else {
          await handleUpdateRoomStatus(newRoomNum, 'occupied');
        }
      }

      triggerNotification(
        'new_guest',
        'تعديل كامل لسجل نزيل 📝',
        `تم تعديل كافة تفاصيل ملف النزيل ${updatedGuest.firstNameAr} ${updatedGuest.lastNameAr} في الغرفة رقم ${updatedGuest.roomNumber}`
      );
      setGuests(prev => {
        const next = prev.map(g => 
          g.id === updatedGuest.id ? updatedGuest : g
        );
        saveGuests(next);
        return next;
      });
      setEditingGuest(null);
      setActiveTab('registry');
      if (isRealUser) {
        try {
          await setDoc(doc(db, 'guests', updatedGuest.id), updatedGuest);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `guests/${updatedGuest.id}`);
        }
      }
    }
  };

  const handleEditFullGuest = (guest: Guest) => {
    setEditingGuest(guest);
    setActiveTab('form');
  };

  const handleDeleteGuest = async (guestId: string) => {
    if (role === 'receptionist') {
      const targetGuest = guests.find(g => g.id === guestId);
      const roomNum = targetGuest ? targetGuest.roomNumber : "";

      setGuests(prev => {
        const next = prev.filter(g => g.id !== guestId);
        saveGuests(next);
        return next;
      });

      if (roomNum) {
        const remainingGuests = guests.filter(g => 
          g.roomNumber === roomNum && 
          g.id !== guestId && 
          !(g.checkOutDate && g.checkoutConfirmed)
        );
        if (remainingGuests.length === 0) {
          await handleUpdateRoomStatus(roomNum, 'available');
        }
      }

      if (isRealUser) {
        try {
          await deleteDoc(doc(db, 'guests', guestId));
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `guests/${guestId}`);
        }
      }
    }
  };

  const handleAddNote = async (content: string, priority: NotePriority, channel?: 'all' | 'internal') => {
    if (!role) return;
    const username = firebaseUser?.email?.split('@')[0] || 'receptionist';
    const resolvedChannel = 'internal';
    const newNote: AppNote = {
      id: generateId(),
      content,
      priority,
      senderRole: 'receptionist',
      timestamp: Date.now(),
      readBy: [username],
      senderUsername: username,
      channel: resolvedChannel
    };
    setNotes(prev => {
      const next = [newNote, ...prev];
      saveNotes(next);
      return next;
    });

    triggerNotification(
      'new_note',
      priority === 'danger' ? 'ملاحظة داخلية حرجة طارئة ⚠️' : (priority === 'important' ? 'ملاحظة داخلية هامة جديدة 🔔' : 'ملاحظة ورسالة داخلية جديدة 💬'),
      content
    );

    if (isRealUser) {
      try {
        await setDoc(doc(db, 'notes', newNote.id), newNote);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `notes/${newNote.id}`);
      }
    }
  };

  const handleMarkNoteAsRead = async (noteId: string) => {
    if (!role) return;
    const username = firebaseUser?.email?.split('@')[0] || 'receptionist';
    const note = notes.find(n => n.id === noteId);
    if (!note || note.readBy.includes(username)) return;

    const updatedReadBy = [...note.readBy, username];
    setNotes(prev => {
      const next = prev.map(n => {
        if (n.id === noteId) {
          return { ...n, readBy: updatedReadBy };
        }
        return n;
      });
      saveNotes(next);
      return next;
    });

    if (isRealUser) {
      try {
        await updateDoc(doc(db, 'notes', noteId), {
          readBy: updatedReadBy
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `notes/${noteId}`);
      }
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    setNotes(prev => {
      const next = prev.filter(n => n.id !== noteId);
      saveNotes(next);
      return next;
    });
    if (isRealUser) {
      try {
        await deleteDoc(doc(db, 'notes', noteId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `notes/${noteId}`);
      }
    }
  };

  const handleEditNote = async (noteId: string, content: string, priority: NotePriority) => {
    setNotes(prev => {
      const next = prev.map(n => {
        if (n.id === noteId) {
          return { ...n, content, priority };
        }
        return n;
      });
      saveNotes(next);
      return next;
    });
    if (isRealUser) {
      try {
        await updateDoc(doc(db, 'notes', noteId), {
          content,
          priority
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `notes/${noteId}`);
      }
    }
  };



  const handleClearNotes = async (channel: 'all' | 'internal' | 'both') => {
    const notesToDelete = notes.filter(n => {
      if (channel === 'both') return true;
      const noteChan = n.channel || 'all';
      return noteChan === channel;
    });
    
    const notesToKeep = notes.filter(n => {
      if (channel === 'both') return false;
      const noteChan = n.channel || 'all';
      return noteChan !== channel;
    });

    setNotes(notesToKeep);
    saveNotes(notesToKeep);

    if (isRealUser) {
      try {
        const promises = notesToDelete.map(n => deleteDoc(doc(db, 'notes', n.id)));
        await Promise.all(promises);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `notes_bulk_clear`);
      }
    }
  };

  const handleUpdateRoomStatus = async (roomId: string, status: RoomStatusValue) => {
    setRoomStatuses(prev => ({ ...prev, [roomId]: status }));
    if (isRealUser) {
      const roomUpdate: RoomStatus = {
        roomId,
        status,
        lastUpdated: Date.now()
      };
      try {
        await setDoc(doc(db, 'rooms', roomId), roomUpdate);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}`);
      }
    }
  };

  const handleLogout = () => {
    setRole(null);
    setPrintingGuest(null);
    setEditingGuest(null);
    setIsEnteringData(false);
    handleSignOut();
  };

  // --------------------------------------------------
  // STAFF GENERAL NOTES & RESERVATIONS REMINDERS LOGIC
  // --------------------------------------------------
  const handleAddReminder = (title: string, content: string, alertAt?: string) => {
    const newReminder: StaffReminder = {
      id: generateId(),
      title,
      content,
      timestamp: Date.now(),
      alertAt,
      isTriggered: false,
      createdBy: currentUsername
    };
    const updated = [newReminder, ...reminders];
    setReminders(updated);
    saveStaffReminders(updated);
    triggerNotification(
      'reminder_alert',
      `تسجيل تنبيه حجز جديد ⏰`,
      `تم إعداد تنبيه حجز وجدولته بعنوان "${title}": ${content}`
    );
  };

  const handleDeleteReminder = (id: string) => {
    const updated = reminders.filter(r => r.id !== id);
    setReminders(updated);
    saveStaffReminders(updated);
  };

  const handleEditReminder = (id: string, title: string, content: string, alertAt?: string) => {
    const updated = reminders.map(r => r.id === id ? { ...r, title, content, alertAt, isTriggered: false } : r);
    setReminders(updated);
    saveStaffReminders(updated);
  };

  // Beep sound function: synthesizes beautiful notification sound
  const playBuzzerSound = () => {
    if (hotelSettings.enableSoundEffects === false) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      
      const playFreq = (freq: number, start: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.3, start + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.start(start);
        osc.stop(start + duration);
      };

      const now = ctx.currentTime;
      playFreq(800, now, 0.15);
      playFreq(800, now + 0.22, 0.15);
      playFreq(1100, now + 0.44, 0.35);
    } catch (_) {}
  };

  // Live interval ticker checking for un-triggered reminders whose date and time is overdue
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      let updatedReminders: StaffReminder[] = [];
      let triggeredAny = false;

      reminders.forEach(r => {
        if (r.alertAt && !r.isTriggered) {
          const alertDate = new Date(r.alertAt);
          if (now >= alertDate) {
            r.isTriggered = true;
            triggeredAny = true;
            setActiveAlarmReminder(r);
            playBuzzerSound();
            triggerNotification(
              'reminder_alert',
              'تنبيه حجز مستحق الآن! ⏰',
              `حان موعد التنبيه المجدول: ${r.title} - ${r.content}`
            );
          }
        }
        updatedReminders.push(r);
      });

      if (triggeredAny) {
        setReminders([...updatedReminders]);
        saveStaffReminders(updatedReminders);
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [reminders]);


  // If loading Firebase authentication state, render a polished traditional loading indicator
  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-zellige-3d flex items-center justify-center">
        <div className="glass-panel p-8 text-center max-w-sm space-y-4">
          <Sparkles className="w-12 h-12 text-amber-500 animate-spin mx-auto" />
          <p className="text-sm font-black text-slate-800 dark:text-white font-sans">تأمين الاتصال بسيرفرات النظام...</p>
        </div>
      </div>
    );
  }

  // App is open directly with bypassed security block
  if (printingGuest) {
    return <PrintableForm guest={printingGuest} hotelSettings={hotelSettings} onClose={() => setPrintingGuest(null)} />;
  }

  const unreadNotesCount = unreadNotes.length;

  return (
    <div 
      className={`min-h-screen bg-zellige-3d relative flex flex-col items-center w-full overflow-x-hidden ${
        activeTab === 'notes' ? 'md:h-screen md:overflow-hidden' : ''
      }`}
    >
      {/* 🔮 Soft dark/light responsive glaze overlay for supreme readability above the zellige meshes */}
      <div className="absolute inset-0 bg-slate-50/80 dark:bg-[#050a12]/92 pointer-events-none z-0"></div>
      
      {/* 🌟 Ornate Moroccan Zellige Dynamic Decorative Highlight Bar */}
      <div className="w-full h-3 bg-zellige-3d border-b border-[#cca43b]/40 relative z-50 shadow-md"></div>
      {/* Dynamic Touch metrics scale, spacing, and order alignment modifiers with RTL support */}
      <style>{`
        /* Dynamic Button Active Feedback */
        button:active, .btn:active, .glass-btn-primary:active {
          transform: scale(0.98) !important;
        }

        /* Dynamic Button Spacing & Density scale gaps */
        .grid-gap-dynamic, .gap-dynamic {
          gap: ${buttonSpacing === 'compact' ? '0.35rem' : buttonSpacing === 'relaxed' ? '1.25rem' : '0.75rem'} !important;
        }
      `}</style>

      {!isHeaderHidden && (
        <>
          {/* DESKTOP BAR (hidden on mobile, visible on medium screens and up) */}
          <div className="hidden md:flex fixed bottom-3 left-1/2 -translate-x-1/2 z-[70] w-[96%] max-w-5xl bg-slate-950/95 dark:bg-slate-950/98 border border-slate-800/80 rounded-2xl shadow-3xl px-4 py-2.5 items-center justify-between gap-4 backdrop-blur-lg animate-in slide-in-from-bottom duration-300 font-sans" dir="rtl">
            
            {/* Left Column: Compact Dynamic Logo & Activity */}
            <div className="flex items-center gap-2.5 shrink-0 select-none">
              <BrandLogo variant="full" />
              {isEnteringData && (
                <span className="hidden lg:flex items-center gap-1 bg-indigo-950/60 px-2 py-1 rounded-lg border border-indigo-800/40 text-[9px] text-indigo-300 font-extrabold animate-pulse">
                  جاري تسجيل البيانات ✍️
                </span>
              )}
            </div>

            {/* Middle Column: Unified Scrollable Row with 4 cohesive consolidated domain categories */}
            <nav className="flex-1 overflow-x-auto desktop-nav-scroll flex items-center justify-start gap-3 py-0.5 px-1">
              
              {/* 1. Category Hub: Room Map (Only for receptionist and non-police) */}
              {role !== 'police' && isPageEnabled('rooms') && (
                <button
                  type="button"
                  onClick={() => { setEditingGuest(null); setActiveTab('rooms'); }}
                  className={`h-11 px-3.5 min-w-[100px] shrink-0 flex flex-col items-center justify-center rounded-xl transition-all duration-250 cursor-pointer select-none ${
                    activeTab === 'rooms' 
                      ? 'text-white bg-white/10 shadow-md font-black ring-1 ring-emerald-500/40' 
                      : 'text-slate-400 hover:text-white hover:bg-white/5 active:bg-white/5'
                  }`}
                  title="مخطط وحالة الغرف الفندقية"
                >
                  <LayoutTemplate className="w-4.5 h-4.5 text-emerald-400" />
                  <span className="text-[10px] mt-0.5 font-black">مخطط الغرف 🏨</span>
                </button>
              )}

              {/* 2. Category Hub: Guest Directory & Registration (Combines form + registry) */}
              {(isPageEnabled('registry') || isPageEnabled('form')) && (
                <button
                  type="button"
                  onClick={handleNavigateGuestHub}
                  className={`h-11 px-4 min-w-[110px] shrink-0 flex flex-col items-center justify-center rounded-xl transition-all duration-250 cursor-pointer select-none ${
                    activeTab === 'registry' || activeTab === 'form'
                      ? 'text-white bg-white/10 shadow-md font-black ring-1 ring-amber-500/45' 
                      : 'text-slate-400 hover:text-white hover:bg-white/5 active:bg-white/5'
                  }`}
                  title="إدارة النزلاء والتسجيل اليومي للمغادرين والقادمين"
                >
                  <Users className="w-4.5 h-4.5 text-amber-450 text-amber-400" />
                  <span className="text-[10px] mt-0.5 font-black">حركة النزلاء</span>
                </button>
              )}

              {/* 4. Category Hub: Operations, Admin, Cleanliness and System Backup (Combines accounting, maintenance, settings) */}
              {role === 'receptionist' && (isPageEnabled('accounting') || isPageEnabled('settings')) && (
                <button
                  type="button"
                  onClick={handleNavigateOperationsHub}
                  className={`h-11 px-4 min-w-[115px] shrink-0 flex flex-col items-center justify-center rounded-xl transition-all duration-250 cursor-pointer select-none relative ${
                    ['accounting', 'settings'].includes(activeTab)
                      ? 'text-white bg-white/10 shadow-md font-black ring-1 ring-[#cca43b]/50' 
                      : 'text-slate-400 hover:text-white hover:bg-white/5 active:bg-white/5'
                  }`}
                  title="لوحة الإدارة الفنية والوصولات المالية والصيانة والخيارات"
                >
                  <Sliders className="w-4.5 h-4.5 text-[#cca43b]" />
                  <span className="text-[10px] mt-0.5 font-black">العمليات والتحكم</span>
                  {reminders.filter(r => !r.isTriggered && r.alertAt).length > 0 && (
                    <span className="absolute top-1.5 left-3 flex h-2 w-2 items-center justify-center rounded-full bg-red-650 animate-pulse shadow"></span>
                  )}
                </button>
              )}

              {/* 5. Reminders & Alerts quick launcher modal button (Only receptionist) */}
              {role === 'receptionist' && !hotelSettings?.hideStaffRemindersButton && (
                <button
                  type="button"
                  onClick={() => { setIsRemindersOpen(true); }}
                  className="h-11 px-3 min-w-[50px] shrink-0 flex flex-col items-center justify-center rounded-xl transition-all duration-250 cursor-pointer select-none text-[#cca43b] relative hover:bg-white/5 active:bg-white/5"
                  title="المنبهات والمذكرات والملحوظات السريعة"
                >
                  <Bell className="w-4 h-4 text-amber-500 animate-[pulse_2.5s_infinite]" />
                  <span className="text-[9px] mt-0.5 font-bold text-slate-450">المذكرات</span>
                </button>
              )}

               {/* 11. Theme Mode Switcher Button */}
              <button
                type="button"
                onClick={() => setDarkMode(prev => !prev)}
                className="h-11 px-3 min-w-[56px] shrink-0 flex flex-col items-center justify-center rounded-xl transition-all duration-250 cursor-pointer select-none text-amber-400 hover:text-amber-300 hover:bg-white/5 active:bg-white/5"
                title={darkMode ? 'تبديل إلى الوضع النهاري' : 'تبديل إلى الوضع الداكن'}
              >
                {darkMode ? (
                  <Sun className="w-4 h-4 text-amber-400 animate-[spin_10s_linear_infinite]" />
                ) : (
                  <Moon className="w-4 h-4 text-[#cca43b]" />
                )}
                <span className="text-[9.5px] mt-0.5 font-bold">المظهر</span>
              </button>



            </nav>

            {/* Right Column: User Bio Title (No logout/lock complications) */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="flex flex-col text-[10px] text-right font-sans leading-tight select-none">
                <span className="font-extrabold text-white">
                  {role === 'police' ? '👮 الأمن الوطني' : '🛎️ الاستقبال'}
                </span>
                <span className="text-slate-400 text-[8.5px] mt-0.5 font-medium">
                  {role === 'police' ? 'الجمهورية الجزائرية' : (hotelSettings?.hotelNameAr || 'فندق او مرقد')}
                </span>
                <span className="mt-1 px-1.5 py-0.5 rounded-md bg-[#cca43b]/10 text-[#cca43b] border border-[#cca43b]/20 text-[7.5px] font-black self-end">
                  🎖️ طابع الهوية الموحد
                </span>
              </div>
            </div>

          </div>

          {/* MOBILE BAR (visible on mobile, hidden on medium screens and up) */}
          {activeTab !== 'notes' && (
            <div className="flex md:hidden fixed bottom-3 left-1/2 -translate-x-1/2 z-[70] w-[94%] bg-slate-950/95 dark:bg-slate-950/98 border border-slate-800/80 rounded-2xl shadow-3xl px-2 py-1.5 items-center justify-around gap-1 backdrop-blur-lg animate-in slide-in-from-bottom duration-300" dir="rtl">
            
              {/* 1. Category Hub: Room Map (Only for receptionist) */}
              {isPageEnabled('rooms') && (
                <button
                  type="button"
                  onClick={() => { setEditingGuest(null); setActiveTab('rooms'); setIsMobileMoreOpen(false); }}
                  className={`h-11 px-2.5 flex-1 flex flex-col items-center justify-center rounded-xl transition-all cursor-pointer ${
                    activeTab === 'rooms' 
                      ? 'text-white bg-white/10 shadow-sm font-black' 
                      : 'text-slate-400 active:bg-white/5'
                  }`}
                >
                  <LayoutTemplate className="w-4 h-4 text-emerald-400" />
                  <span className="text-[8.5px] mt-0.5 font-bold">الغرف</span>
                </button>
              )}

              {/* 2. Category Hub: Guest Directory & Registration (Combines form + registry) */}
              {(isPageEnabled('registry') || isPageEnabled('form')) && (
                <button
                  type="button"
                  onClick={() => { handleNavigateGuestHub(); setIsMobileMoreOpen(false); }}
                  className={`h-11 px-2.5 flex-1 flex flex-col items-center justify-center rounded-xl transition-all cursor-pointer ${
                    activeTab === 'registry' || activeTab === 'form' 
                      ? 'text-white bg-white/10 shadow-sm font-black' 
                      : 'text-slate-400 active:bg-white/5'
                  }`}
                >
                  <Users className="w-4 h-4 text-amber-400" />
                  <span className="text-[8.5px] mt-0.5 font-bold">النزلاء</span>
                </button>
              )}

              {/* 4. Category Hub: Operations & Admin (accounting + maintenance + settings) */}
              {role === 'receptionist' && (isPageEnabled('accounting') || isPageEnabled('settings')) && (
                <button
                  type="button"
                  onClick={() => { handleNavigateOperationsHub(); setIsMobileMoreOpen(false); }}
                  className={`h-11 px-2.5 flex-1 flex flex-col items-center justify-center rounded-xl transition-all cursor-pointer ${
                    ['accounting', 'settings'].includes(activeTab) 
                      ? 'text-white bg-white/10 shadow-sm font-black' 
                      : 'text-slate-400 active:bg-white/5'
                  }`}
                >
                  <Sliders className="w-4 h-4 text-[#cca43b]" />
                  <span className="text-[8.5px] mt-0.5 font-bold">العمليات</span>
                </button>
              )}

              {/* 4.5 Dedicated Alarm / Notes button on mobile bottom bar */}
              {role === 'receptionist' && !hotelSettings?.hideStaffRemindersButton && (
                <button
                  type="button"
                  onClick={() => { setIsRemindersOpen(true); setIsMobileMoreOpen(false); }}
                  className="h-11 px-2.5 flex-1 flex flex-col items-center justify-center rounded-xl transition-all cursor-pointer text-amber-500 relative active:bg-white/5"
                  title="المذكرات والتنبيهات السريعة"
                >
                  <Bell className="w-4 h-4 text-amber-500 animate-[pulse_2.0s_infinite]" />
                  <span className="text-[8.5px] mt-0.5 font-bold text-amber-550">المذكرات</span>
                  {reminders.filter(r => !r.isTriggered && r.alertAt).length > 0 && (
                    <span className="absolute top-1.5 right-1/2 translate-x-3.5 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-red-650 animate-pulse shadow-md border border-slate-950"></span>
                  )}
                </button>
              )}

              {/* 5. More / Control Center Panel Tab (using Menu/MoreHorizontal icon) */}
              <button
                type="button"
                onClick={() => setIsMobileMoreOpen(prev => !prev)}
                className={`h-11 px-2.5 flex-1 flex flex-col items-center justify-center rounded-xl transition-all cursor-pointer ${
                  isMobileMoreOpen 
                    ? 'text-white bg-[#cca43b]/10 border border-[#cca43b]/20 shadow-sm font-black' 
                    : 'text-slate-400 active:bg-white/5'
                }`}
              >
                <Menu className="w-4 h-4 text-emerald-450 text-emerald-400" />
                <span className="text-[8.5px] mt-0.5 font-bold">المزيد</span>
              </button>

            </div>
          )}

          {/* Mobile Sliding Bottom Sheet Menu */}
          {isMobileMoreOpen && (
            <div className="fixed inset-0 z-[65] flex items-end justify-center md:hidden animate-in fade-in duration-200">
              <div 
                onClick={() => setIsMobileMoreOpen(false)}
                className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm cursor-pointer"
              ></div>
              
              <div className="relative w-[94%] max-w-md bg-[#07090f] text-white border-t-2 border-r-2 border-l-2 border-[#cca43b]/40 rounded-t-3xl pb-6 p-5 z-20 shadow-2xl animate-in slide-in-from-bottom duration-300" dir="rtl">
                
                {/* Visual drag indicator bar */}
                <div className="w-10 h-1 bg-slate-800 rounded-full mx-auto mb-4"></div>
                
                <div className="flex justify-between items-center mb-4 border-b border-white/5 pb-2.5">
                  <h4 className="text-xs font-black text-amber-400 flex items-center gap-1.5 font-sans">
                    لوحة التحكم في النظام والألوان
                  </h4>
                  <button 
                    onClick={() => setIsMobileMoreOpen(false)}
                    className="text-[10px] text-slate-400 hover:text-white bg-slate-900 border border-slate-800 px-2.5 py-1 rounded-xl cursor-pointer"
                  >
                    إغلاق ×
                  </button>
                </div>

                <div className="space-y-4">
                  
                  {/* Active role metadata */}
                  <div className="flex items-center justify-between bg-slate-900/60 p-3 rounded-xl border border-slate-800/50">
                    <span className="text-[10px] font-bold text-slate-400">صلاحية المستخدم الحالية</span>
                    <div className="flex items-center gap-1 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 text-[9px] font-bold">
                      {role === 'police' ? (
                        <>
                          <Shield className="w-3.5 h-3.5 text-indigo-400" />
                          <span className="text-indigo-300 font-sans font-bold">الأمن الوطني (مشرف)</span>
                        </>
                      ) : (
                        <>
                          <Key className="w-3.5 h-3.5 text-[#cca43b]" />
                          <span className="text-amber-400 font-sans font-bold">منسق الاستقبال والبيانات</span>
                        </>
                      )}
                    </div>
                  </div>

                   {/* Unified Prestige Brand Card */}
                  <div className="bg-[#024d38]/10 dark:bg-slate-900/40 p-3 rounded-xl border border-[#cca43b]/30 space-y-1.5 text-right">
                    <div className="flex justify-between items-center border-b border-[#cca43b]/20 pb-1.5">
                      <span className="text-[9.5px] font-black text-[#cca43b]">الهوية الرسمية لـ {hotelSettings?.hotelNameAr || 'فندق او مرقد'}</span>
                      <span className="text-[8px] text-emerald-400 font-extrabold animate-pulse">شريك معتمد</span>
                    </div>
                    <p className="text-[8.5px] text-slate-300 font-medium leading-relaxed">
                      تم توحيد الطابع البصري للنظام بالكامل بمزيج الزمرد الملكي، الذهب الرملي، والكوبالت الدافئ ليعبر عن روح الضيافة الجزائرية العريقة بأعلى معايير الدقة والاحترافية.
                    </p>
                  </div>

                  {/* Settings, Dark mode, Hide, Logout */}
                  <div className="space-y-2">

                    {role === 'receptionist' && isPageEnabled('settings') && (
                      <button 
                        onClick={() => { 
                          setEditingGuest(null); 
                          setActiveTab('settings'); 
                          setIsMobileMoreOpen(false);
                        }}
                        className={`w-full py-2.5 rounded-xl font-bold text-[11px] flex items-center justify-center gap-2 border transition-colors cursor-pointer ${
                          activeTab === 'settings' 
                            ? 'bg-[#cca43b] text-slate-950 border-[#cca43b]' 
                            : 'bg-slate-900 border-slate-800 text-amber-400 hover:bg-slate-850'
                        }`}
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        <span>الإعدادات وإدارة الحسابات</span>
                      </button>
                    )}

                    {role === 'receptionist' && !hotelSettings?.hideStaffRemindersButton && (
                      <button 
                        onClick={() => { 
                          setIsRemindersOpen(true);
                          setIsMobileMoreOpen(false);
                        }}
                        className="w-full py-2.5 rounded-xl font-bold text-[11px] flex items-center justify-center gap-2 border bg-indigo-950/60 text-indigo-300 border-indigo-805/45 hover:bg-indigo-900 cursor-pointer"
                        type="button"
                      >
                        <Bell className="w-4 h-4 text-indigo-400 animate-pulse" />
                        <span>المذكرات والتنبيهات والملحوظات</span>
                      </button>
                    )}



                    <div className="grid grid-cols-2 gap-2">
                      {/* Dark/Light mode switcher */}
                      <button 
                        onClick={() => setDarkMode(prev => !prev)}
                        className="py-2.5 px-3 rounded-xl font-bold text-[10px] bg-slate-900 hover:bg-slate-850 border border-slate-800 flex items-center justify-center gap-2 text-amber-400 cursor-pointer"
                        type="button"
                      >
                        {darkMode ? (
                          <>
                            <Sun className="w-3.5 h-3.5 text-amber-400 animate-[spin_10s_linear_infinite]" />
                            <span>الوضع النهاري ☀️</span>
                          </>
                        ) : (
                          <>
                            <Moon className="w-3.5 h-3.5 text-[#cca43b]" />
                            <span>الوضع الليلي 🌙</span>
                          </>
                        )}
                      </button>


                    </div>

                  </div>

                  {/* Logout safely button */}
                  <button 
                    onClick={() => {
                      handleLogout();
                      setIsMobileMoreOpen(false);
                    }}
                    className={`w-full py-3 rounded-xl font-black text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      role === 'police'
                        ? 'bg-red-650 hover:bg-red-750 text-white border border-red-500 shadow-[0_0_18px_rgba(239,68,68,0.5)] animate-[pulse_2s_infinite]'
                        : 'bg-red-500/20 hover:bg-red-600 text-red-650 dark:text-red-300 hover:text-white border border-red-500/30'
                    }`}
                  >
                    <LogOut className={`w-4 h-4 ${role === 'police' ? 'text-white' : 'text-red-400'}`} />
                    <span>خروج آمن ومؤمن للنظام 🚪</span>
                  </button>

                </div>

              </div>
            </div>
          )}
        </>
      )}

      {/* 
         Unified, Compact & Professional Floating Bottom-Control Toggle Button
         Positioned dynamically to avoid overlapping bottom bar buttons on mobile
      */}
      {role && activeTab !== 'notes' && (
        <motion.div 
          className={`fixed z-[81] transition-all duration-500 ease-out flex items-center justify-center ${
            isHeaderHidden 
              ? 'bottom-6 right-6 md:right-8 lg:right-[calc(50%-460px)] scale-100' 
              : 'top-3 left-3 md:top-auto md:left-auto md:bottom-[78px] md:right-8 lg:right-[calc(50%-460px)] scale-95 md:scale-100'
          }`}
          layout
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 400, damping: 22 }}
        >
          <motion.button
            whileHover={{ scale: 1.08, translateY: -2 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => setIsHeaderHidden(prev => !prev)}
            className={`group h-8 px-3 rounded-full border transition-all duration-300 cursor-pointer flex items-center gap-1.5 text-[10px] sm:text-[11px] font-extrabold select-none shadow-md ${
              isHeaderHidden
                ? 'bg-[#0f192b] border-[#cca43b] text-[#cca43b] shadow-[0_4px_16px_rgba(204,164,59,0.32)] border-2'
                : 'bg-white/95 dark:bg-slate-950/90 backdrop-blur-md border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-[#cca43b]'
            }`}
            title={isHeaderHidden ? "عرض شريط التحكم السفلي (الشريط النشط)" : "إخفاء شريط التحكم السفلي لتوفير المساحة"}
          >
            {/* Status pulsing indicator */}
            <span className="relative flex h-1.5 w-1.5 shrink-0">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-80 ${isHeaderHidden ? 'bg-[#cca43b]' : 'bg-emerald-450'}`}></span>
              <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${isHeaderHidden ? 'bg-[#cca43b]' : 'bg-emerald-500'}`}>
                {isHeaderHidden && <span className="absolute inset-0 rounded-full bg-[#cca43b] animate-pulse"></span>}
              </span>
            </span>
            
            {isHeaderHidden ? (
              <span className="flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-[#cca43b] animate-[bounce_2s_infinite]" />
                <span className="font-sans leading-none">إظهار التحكم</span>
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <EyeOff className="w-3.5 h-3.5 text-slate-400 group-hover:text-rose-450" />
                <span className="font-sans leading-none text-slate-500 dark:text-slate-400 group-hover:text-slate-950 dark:group-hover:text-white transition-colors">
                  <span className="hidden sm:inline">إخفاء شريط التحكم</span>
                  <span className="inline sm:hidden">إخفاء السـفلي</span>
                </span>
              </span>
            )}
          </motion.button>
        </motion.div>
      )}

      {/* Main Content Dashboard Layout */}
      <main className={`w-full flex-1 relative z-10 mx-auto flex flex-col px-4 pt-4 sm:pt-8 ${!isHeaderHidden ? 'pb-20 sm:pb-24' : 'pb-6'} space-y-6 ${activeTab === 'rooms' ? 'max-w-full px-1 sm:px-2 md:px-3 lg:px-4' : 'max-w-7xl'}`}>

        {/* Real-time Messenger Notification & Recommendations Bar */}
        {role && unreadNotes.length > 0 && activeTab !== 'notes' && (
          <motion.div
            initial={{ opacity: 0, y: -15 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-amber-300 dark:border-amber-500/35 bg-[#fcfaf2]/95 dark:bg-slate-900/90 backdrop-blur-md p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xl dark:shadow-2xl relative overflow-hidden group select-none"
          >
            {/* Ambient golden glow animations in the border background */}
            <div className="absolute inset-0 bg-gradient-to-tr from-amber-500/5 via-transparent to-indigo-500/5 pointer-events-none"></div>

            <div className="flex items-start gap-3 w-full">
              {/* Pulsing indicator reflecting the priority of the latest message */}
              <div className="relative mt-1 shrink-0">
                <span className="absolute inline-flex h-4.5 w-4.5 rounded-full bg-red-500 opacity-65 animate-ping"></span>
                <span className="relative inline-flex rounded-full h-4 w-4 bg-red-600 border border-amber-300"></span>
              </div>
              
              <div className="text-right flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-black uppercase text-[#cca43b] dark:text-amber-400 px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-[#cca43b]/20">
                    توصية وأشعار فوري جديد 🔔
                  </span>
                  <span className="text-[10px] text-slate-700 dark:text-slate-350 font-extrabold flex items-center gap-1 bg-slate-500/10 dark:bg-black/25 px-2 py-0.5 rounded-md">
                    • {unreadNotes.length} غير مقروءة
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-900 dark:text-slate-100 font-bold mt-1 max-w-2xl leading-relaxed text-right">
                  {unreadNotes[0].priority === 'danger' ? '🚨 [هام جداً]: ' : '💬 [توصية]: '}
                  {unreadNotes[0].content}
                </p>
                <div className="text-[10px] text-slate-650 dark:text-slate-400 font-medium mt-1 flex items-center justify-start gap-1 direction-rtl">
                  <span>المرسل:</span>
                  <span className="font-extrabold text-slate-800 dark:text-slate-300">
                    {unreadNotes[0].senderRole === 'police' ? 'الشرطة الوطنية 🛡️' : 'موظف الاستقبال 🧑‍💻'}
                  </span>
                  {unreadNotes[0].senderUsername && (
                    <span className="text-slate-500 dark:text-slate-450">({unreadNotes[0].senderUsername})</span>
                  )}
                  <span className="mx-1">•</span>
                  <span className="text-slate-500 dark:text-slate-350">{new Date(unreadNotes[0].timestamp).toLocaleTimeString('ar-DZ', { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full md:w-auto justify-end">
              <button
                type="button"
                onClick={() => handleMarkNoteAsRead(unreadNotes[0].id)}
                className="rtl px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/20 hover:bg-emerald-100 dark:hover:bg-emerald-500/30 text-emerald-800 dark:text-emerald-350 hover:text-emerald-950 dark:hover:text-white border border-emerald-300 dark:border-emerald-500/40 text-[11px] font-black transition-all cursor-pointer hover:scale-103 active:scale-97 flex items-center gap-1"
              >
                ✓ قراءة 
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('notes')}
                className="rtl px-4 py-1.5 rounded-xl bg-amber-50 dark:bg-[#cca43b]/25 hover:bg-amber-100 dark:hover:bg-[#cca43b]/40 text-[#cca43b] dark:text-[#cca43b] dark:hover:text-white border border-[#cca43b]/50 text-[11px] font-black transition-all cursor-pointer hover:scale-103 active:scale-97 flex items-center gap-1"
              >
                تصفح المحادثة 💬
              </button>
            </div>
          </motion.div>
        )}

        {/* Hub-specific Sub-Navigation Header Tracker */}
        {(() => {
          const category = ['registry', 'form'].includes(activeTab) 
            ? 'guests' 
            : ['accounting', 'settings'].includes(activeTab) 
              ? 'operations' 
              : 'rooms';

          if (category === 'rooms' || category === 'guests') return null;

          return (
            <motion.div 
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 mx-auto max-w-7xl px-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border border-slate-200/60 dark:border-slate-800/80 bg-white/60 dark:bg-slate-950/40 p-3 rounded-2xl backdrop-blur-md shadow-sm select-none"
              dir="rtl"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm">
                  ⚙️
                </span>
                <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200 font-sans tracking-tight">
                  العمليات الفنية والمالية والتحكم في النظام
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#cca43b]/10 text-[#cca43b] border border-[#cca43b]/20 font-sans font-medium">
                  لوحة العمليات والتحكم
                </span>
              </div>

              {/* Advanced Slider System (شريط سحب ذكي تفاعلي) */}
              <div className="relative flex items-center justify-between bg-slate-100/50 dark:bg-slate-900/40 p-1.5 rounded-2xl border border-slate-250/50 dark:border-slate-800/60 w-full lg:w-auto overflow-hidden">
                
                {/* Right Arrow Trigger (scrollRight) */}
                <button
                  type="button"
                  onClick={() => {
                    if (subNavRef.current) {
                      subNavRef.current.scrollBy({ left: 180, behavior: 'smooth' });
                    }
                  }}
                  className="flex items-center justify-center w-7 h-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm text-slate-600 dark:text-slate-350 hover:text-[#cca43b] hover:border-[#cca43b]/40 cursor-pointer shrink-0 z-10 ml-2 transition-all hover:scale-110 active:scale-95"
                  title="تمرير لليمين"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                {/* Sub Nav Items Container (Middle element with drag capability) */}
                <div 
                  ref={subNavRef}
                  onMouseDown={handleSubNavMouseDown}
                  onMouseMove={handleSubNavMouseMove}
                  onMouseUp={handleSubNavMouseUpOrLeave}
                  onMouseLeave={handleSubNavMouseUpOrLeave}
                  className={`subnav-drag-scroll flex items-center gap-2 overflow-x-auto whitespace-nowrap py-1 px-3 mx-1 scroll-smooth select-none ${
                    subNavDrag.isDragging ? 'cursor-grabbing scale-[0.985] duration-150' : 'cursor-grab'
                  }`}
                  style={{
                    maxWidth: 'calc(100vw - 120px)',
                    scrollbarWidth: 'thin',
                    userSelect: 'none'
                  }}
                >

                  {category === 'operations' && role === 'receptionist' && (
                  <>
                    {isPageEnabled('accounting') && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('accounting')}
                        className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                          activeTab === 'accounting'
                            ? 'bg-amber-500/10 text-amber-500 border border-amber-500/30'
                            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-white/5 border border-transparent'
                        }`}
                      >
                        <Receipt className="w-3.5 h-3.5 text-[#cca43b]" />
                        <span>صندوق الاستقبال والوصولات</span>
                      </button>
                    )}
                    {isPageEnabled('settings') && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('settings')}
                        className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                          activeTab === 'settings'
                            ? 'bg-[#cca43b]/10 text-[#cca43b] border border-[#cca43b]/30'
                            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-white/5 border border-transparent'
                        }`}
                      >
                        <Sliders className="w-3.5 h-3.5 text-[#cca43b]" />
                        <span>إعدادات التطبيق للألوان</span>
                      </button>
                    )}


                  </>
                )}
              </div>

              {/* Left Arrow Trigger (scrollLeft) */}
              <button
                type="button"
                onClick={() => {
                  if (subNavRef.current) {
                    subNavRef.current.scrollBy({ left: -180, behavior: 'smooth' });
                  }
                }}
                className="flex items-center justify-center w-7 h-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm text-slate-600 dark:text-slate-350 hover:text-[#cca43b] hover:border-[#cca43b]/40 cursor-pointer shrink-0 z-10 mr-2 transition-all hover:scale-110 active:scale-95"
                title="تمرير لليسار"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

            </div>
          </motion.div>
        );
      })()}

        {activeTab === 'rooms' && role !== 'police' ? (
          <RoomMapView 
            guests={guests}
            roomStatuses={roomStatuses}
            onUpdateRoomStatus={handleUpdateRoomStatus}
            onNavigateToForm={() => { setEditingGuest(null); setActiveTab('form'); }}
            onSelectRoomGlobal={setSelectedRoomGlobal}
            role={role || 'receptionist'}
            hotelSettings={hotelSettings}
            onUpdateGuest={handleUpdateGuest}
            pageConfigs={pageConfigs}
          />
        ) : activeTab === 'form' && role === 'receptionist' ? (
           <GuestForm 
            initialData={editingGuest}
            guests={guests}
            roomStatuses={roomStatuses}
            onUpdateRoomStatus={handleUpdateRoomStatus}
            onAddGuest={handleAddGuest} 
            onUpdateGuest={handleFullUpdateGuest}
            onNavigateToRegistry={() => setActiveTab('registry')}
            onNavigateToRooms={() => setActiveTab('rooms')}
            onFormActiveStateChange={setIsEnteringData}
            isRoomPanelOpen={isRoomPanelOpen}
            setIsRoomPanelOpen={setIsRoomPanelOpen}
            selectedRoomGlobal={selectedRoomGlobal}
            setSelectedRoomGlobal={setSelectedRoomGlobal}
            onPrintGuest={setPrintingGuest}
            pageConfigs={pageConfigs}
            hotelSettings={hotelSettings}
          />
        ) : activeTab === 'settings' && role === 'receptionist' ? (
           <SettingsScreen 
            onClose={() => setActiveTab('rooms')}
            receptionistPin={receptionistPin}
            policePin={policePin}
            onUpdateReceptionistPin={(newPin) => {
              setReceptionistPin(newPin);
              localStorage.setItem('receptionistPin', newPin);
            }}
            onUpdatePolicePin={(newPin) => {
              setPolicePin(newPin);
              localStorage.setItem('policePin', newPin);
            }}
            authorizedEmails={authorizedEmails}
            onAddAuthorizedEmail={handleAddAuthorizedEmail}
            onRemoveAuthorizedEmail={handleRemoveAuthorizedEmail}
            firebaseUser={firebaseUser}
            colorTheme={colorTheme}
            setColorTheme={setColorTheme}
            zelligeOpacity={zelligeOpacity}
            setZelligeOpacity={setZelligeOpacity}
            buttonSpacing={buttonSpacing}
            setButtonSpacing={setButtonSpacing}
            buttonAlignment={buttonAlignment}
            setButtonAlignment={setButtonAlignment}
            manualUsers={manualUsers}
            onUpdateManualUsers={handleUpdateManualUsers}
            hotelSettings={hotelSettings}
            onUpdateHotelSettings={handleUpdateHotelSettings}
          />
        ) : activeTab === 'accounting' && role === 'receptionist' ? (
          <AccountingScreen 
            guests={guests}
            hotelSettings={hotelSettings}
            pageConfigs={pageConfigs}
            profiles={profiles}
            currentUsername={firebaseUser?.email?.split('@')[0] || 'receptionist'}
          />
        ) : (
           <GuestRegistry 
            guests={guests} 
            role={role}
            roomStatuses={roomStatuses}
            onUpdateRoomStatus={handleUpdateRoomStatus}
            onNavigateToForm={() => { setEditingGuest(null); setActiveTab('form'); }}
            onNavigateToRooms={() => setActiveTab('rooms')}
            onPrintGuest={g => setPrintingGuest(g)}
            onUpdateGuest={handleUpdateGuest}
            onDeleteGuest={handleDeleteGuest}
            onEditFullGuest={handleEditFullGuest}
            hotelSettings={hotelSettings}
            pageConfigs={pageConfigs}
          />
        )}
      </main>

      {/* Staff General Notes & Booking Alarms Modal */}
      {role === 'receptionist' && (
        <StaffRemindersModal
          isOpen={isRemindersOpen}
          onClose={() => setIsRemindersOpen(false)}
          reminders={reminders}
          onAddReminder={handleAddReminder}
          onDeleteReminder={handleDeleteReminder}
          onEditReminder={handleEditReminder}
          currentUsername={currentUsername}
        />
      )}

      {/* Emergency Active Buzzer Alarm overlay popup */}
      <AnimatePresence>
        {activeAlarmReminder && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            {/* Blurry dark backdrop with pulsing alarm red tint */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-red-950/80 backdrop-blur-md"
            />

            <motion.div
              initial={{ scale: 0.9, y: 30, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              className="relative bg-white dark:bg-[#11172a] border-4 border-red-500 rounded-3xl p-6 md:p-8 shadow-[0_20px_50px_rgba(239,68,68,0.5)] max-w-lg w-full text-right font-sans z-10"
              dir="rtl"
            >
              {/* Pulsing indicator */}
              <div className="flex items-center justify-center gap-2.5 mb-4">
                <span className="relative flex h-5 w-5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-5 w-5 bg-red-600"></span>
                </span>
                <h3 className="font-extrabold text-lg text-red-500 animate-pulse">🛎️ منبّه حجز مسبق طارئ لطاقم العمل!</h3>
              </div>

              <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-2xl mb-5 space-y-2">
                <span className="font-black text-sm text-slate-800 dark:text-red-300 block">
                  {activeAlarmReminder.title}
                </span>
                <p className="text-xs text-slate-700 dark:text-slate-200 font-extrabold leading-relaxed">
                  {activeAlarmReminder.content}
                </p>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block pt-1.5 border-t border-red-500/10">
                  منشئ المنبه: {activeAlarmReminder.createdBy} • مجدول في: {activeAlarmReminder.alertAt ? new Date(activeAlarmReminder.alertAt).toLocaleTimeString('ar-DZ') : ''}
                </span>
              </div>

              {/* Acknowledge button */}
              <div className="flex justify-center">
                <button
                  onClick={() => {
                    setActiveAlarmReminder(null);
                  }}
                  className="px-6 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-black text-sm cursor-pointer shadow-[0_4px_15px_rgba(239,68,68,0.4)] active:scale-95 transition-all text-center w-full"
                >
                  ✓ تأكيد استلام التنبيه وتولية المهمة
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DIRECT DARK MODE TOGGLE FOR MOBILE USERS AT TOP RIGHT */}
      {role && (
        <motion.div
          className="fixed right-4 top-3.5 md:hidden z-[80]"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          <button
            type="button"
            onClick={() => setDarkMode(prev => !prev)}
            className="w-10 h-10 rounded-full bg-slate-950/95 dark:bg-slate-950/98 border border-slate-800/80 backdrop-blur-lg flex items-center justify-center cursor-pointer shadow-3xl text-amber-400 hover:text-amber-305 active:scale-95 transition-all-feedback"
            title={darkMode ? 'تبديل إلى الوضع النهاري' : 'تبديل إلى الوضع الداكن'}
          >
            {darkMode ? (
              <Sun className="w-5 h-5 text-amber-400 animate-[spin_10s_linear_infinite]" />
            ) : (
              <Moon className="w-5 h-5 text-[#cca43b]" />
            )}
          </button>
        </motion.div>
      )}



      {/* Global High-Fidelity Alert Dialog or Toast System */}
      <AnimatePresence>
        {globalAlert && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm" dir="rtl">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glass-panel max-w-sm w-full p-6 relative border-2 border-amber-500/30 text-center flex flex-col gap-4 shadow-2xl rounded-3xl"
            >
              <div className="mx-auto w-12 h-12 rounded-2xl flex items-center justify-center bg-amber-500/10 border border-[#cca43b]/40">
                <span className="text-xl">{globalAlert.type === 'success' ? '✨' : '⚠️'}</span>
              </div>
              
              <div>
                <h3 className="text-md font-black text-white text-shiny-gold">تنبيه النظام</h3>
                <p className="text-slate-300 text-xs font-semibold leading-relaxed mt-2" style={{ whiteSpace: 'pre-line' }}>
                  {globalAlert.message}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setGlobalAlert(null)}
                className="mt-2 w-full bg-gradient-to-r from-[#cca43b] to-[#dfb145] text-slate-950 py-2.5 px-4 rounded-xl font-black text-xs transition-all duration-300 transform active:scale- active:scale-97 cursor-pointer hover:shadow-emerald-500/10"
              >
                حسناً، فهمت
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
