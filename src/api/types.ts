// AppState enum - mirrors backend
export type AppState =
  | 'REGISTRATION_OPEN'
  | 'REGISTRATION_CLOSED'
  | 'MATCHED_PHASE'
  | 'DELIVERY_AND_CHAT_PHASE'
  | 'OVER';


// TODO: Edit Labels
// AppState display names for UI
export const APP_STATE_LABELS: Record<AppState, string> = {
  REGISTRATION_OPEN: 'Kayıt Açık',
  REGISTRATION_CLOSED: 'Kayıt Kapandı',
  MATCHED_PHASE: 'Eşleşme Tamamlandı',
  DELIVERY_AND_CHAT_PHASE: 'Hediyeleşme Dönemi',
  OVER: 'Etkinlik Sona Erdi',
};

// App Status response
export interface AppStatus {
  currentState: AppState;
  registrationDeadline: string;
  matchingDate: string;
  revealDate: string;
}

// Gender enum - mirrors backend
export type Gender = 'MALE' | 'FEMALE' | 'OTHER';

// Gender display names for UI
export const GENDER_LABELS: Record<Gender, string> = {
  MALE: 'Erkek',
  FEMALE: 'Kadın',
  OTHER: 'Diğer',
};

// Department enum - mirrors backend
export type Department =
  | 'BILGISAYAR_MUHENDISLIGI'
  | 'YAPAY_ZEKA_VE_VERI_MUHENDISLIGI'
  | 'ELEKTRIK_MUHENDISLIGI'
  | 'ELEKTRONIK_VE_HABERLESME_MUHENDISLIGI'
  | 'KONTROL_VE_OTOMASYON_MUHENDISLIGI'
  | 'ENDUSTRI_MUHENDISLIGI'
  | 'ISLETME_MUHENDISLIGI'
  | 'EKONOMI'
  | 'CEVRE_MUHENDISLIGI'
  | 'INSAAT_MUHENDISLIGI'
  | 'GEOMATIK_MUHENDISLIGI'
  | 'ULAŞTIRMA_MUHENDISLIGI'
  | 'KIMYA_MUHENDISLIGI'
  | 'GIDA_MUHENDISLIGI'
  | 'METALURJI_VE_MALZEME_MUHENDISLIGI'
  | 'MADEN_MUHENDISLIGI'
  | 'CEVHER_HAZIRLAMA_MUHENDISLIGI'
  | 'PETROL_VE_DOGALGAZ_MUHENDISLIGI'
  | 'JEOFİZİK_MUHENDISLIGI'
  | 'JEOLOJİ_MUHENDISLIGI'
  | 'MAKINE_MUHENDISLIGI'
  | 'IMLAT_MUHENDISLIGI'
  | 'MEKATRONIK_MUHENDISLIGI'
  | 'UZAY_MUHENDISLIGI'
  | 'UCAR_UZAY_MUHENDISLIGI'
  | 'METEOROLOJI_MUHENDISLIGI'
  | 'DENIZ_U_MUHENDISLIGI'
  | 'GEMI_INSAATI_VE_GEMI_MAKINELERI_MUHENDISLIGI'
  | 'DENIZCILIK_ISLETMELERI_YONETIMI'
  | 'GEMI_MAKINELERI_ISLETME_MUHENDISLIGI'
  | 'DENIZ_TRANSPORTU_VE_YONETIMI'
  | 'MIMARLIK'
  | 'IC_MIMARLIK'
  | 'PEYZAJ_MIMARLIGI'
  | 'SEHIR_VE_BOLGE_PLANLAMA'
  | 'ENDUSTRI_YAPIM_TASARIMI'
  | 'KIMYA'
  | 'MATEMATIK_MUHENDISLIGI'
  | 'FIZIK_MUHENDISLIGI'
  | 'TEKSTIL_MUHENDISLIGI'
  | 'MODA_TASARIMI'
  | 'TURK_MUSIKISI'
  | 'MUZIKOLOJI'
  | 'SES_MUHENDISLIGI'
  | 'CEVIRI_BILIMI'
  | 'INGILIZCE_OGRETMENLIGI'
  | 'DIGER';

// Department display names for UI
export const DEPARTMENT_LABELS: Record<Department, string> = {
  BILGISAYAR_MUHENDISLIGI: 'Bilgisayar Mühendisliği',
  YAPAY_ZEKA_VE_VERI_MUHENDISLIGI: 'Yapay Zeka ve Veri Mühendisliği',
  ELEKTRIK_MUHENDISLIGI: 'Elektrik Mühendisliği',
  ELEKTRONIK_VE_HABERLESME_MUHENDISLIGI: 'Elektronik ve Haberleşme Mühendisliği',
  KONTROL_VE_OTOMASYON_MUHENDISLIGI: 'Kontrol ve Otomasyon Mühendisliği',
  ENDUSTRI_MUHENDISLIGI: 'Endüstri Mühendisliği',
  ISLETME_MUHENDISLIGI: 'İşletme Mühendisliği',
  EKONOMI: 'Ekonomi',
  CEVRE_MUHENDISLIGI: 'Çevre Mühendisliği',
  INSAAT_MUHENDISLIGI: 'İnşaat Mühendisliği',
  GEOMATIK_MUHENDISLIGI: 'Geomatik Mühendisliği',
  ULAŞTIRMA_MUHENDISLIGI: 'Ulaştırma Mühendisliği',
  KIMYA_MUHENDISLIGI: 'Kimya Mühendisliği',
  GIDA_MUHENDISLIGI: 'Gıda Mühendisliği',
  METALURJI_VE_MALZEME_MUHENDISLIGI: 'Metalurji ve Malzeme Mühendisliği',
  MADEN_MUHENDISLIGI: 'Maden Mühendisliği',
  CEVHER_HAZIRLAMA_MUHENDISLIGI: 'Cevher Hazırlama Mühendisliği',
  PETROL_VE_DOGALGAZ_MUHENDISLIGI: 'Petrol ve Doğalgaz Mühendisliği',
  JEOFİZİK_MUHENDISLIGI: 'Jeofizik Mühendisliği',
  JEOLOJİ_MUHENDISLIGI: 'Jeoloji Mühendisliği',
  MAKINE_MUHENDISLIGI: 'Makine Mühendisliği',
  IMLAT_MUHENDISLIGI: 'İmalat Mühendisliği',
  MEKATRONIK_MUHENDISLIGI: 'Mekatronik Mühendisliği',
  UZAY_MUHENDISLIGI: 'Uzay Mühendisliği',
  UCAR_UZAY_MUHENDISLIGI: 'Uçak Uzay Mühendisliği',
  METEOROLOJI_MUHENDISLIGI: 'Meteoroloji Mühendisliği',
  DENIZ_U_MUHENDISLIGI: 'Deniz Ulaştırma Mühendisliği',
  GEMI_INSAATI_VE_GEMI_MAKINELERI_MUHENDISLIGI: 'Gemi İnşaatı ve Gemi Makineleri Müh.',
  DENIZCILIK_ISLETMELERI_YONETIMI: 'Denizcilik İşletmeleri Yönetimi',
  GEMI_MAKINELERI_ISLETME_MUHENDISLIGI: 'Gemi Makineleri İşletme Mühendisliği',
  DENIZ_TRANSPORTU_VE_YONETIMI: 'Deniz Transportu ve Yönetimi',
  MIMARLIK: 'Mimarlık',
  IC_MIMARLIK: 'İç Mimarlık',
  PEYZAJ_MIMARLIGI: 'Peyzaj Mimarlığı',
  SEHIR_VE_BOLGE_PLANLAMA: 'Şehir ve Bölge Planlama',
  ENDUSTRI_YAPIM_TASARIMI: 'Endüstri Yapım Tasarımı',
  KIMYA: 'Kimya',
  MATEMATIK_MUHENDISLIGI: 'Matematik Mühendisliği',
  FIZIK_MUHENDISLIGI: 'Fizik Mühendisliği',
  TEKSTIL_MUHENDISLIGI: 'Tekstil Mühendisliği',
  MODA_TASARIMI: 'Moda Tasarımı',
  TURK_MUSIKISI: 'Türk Musikisi',
  MUZIKOLOJI: 'Müzikoloji',
  SES_MUHENDISLIGI: 'Ses Mühendisliği',
  CEVIRI_BILIMI: 'Çeviri Bilimi',
  INGILIZCE_OGRETMENLIGI: 'İngilizce Öğretmenliği',
  DIGER: 'Diğer',
};

// User types
export interface Participant {
  firstName: string;
  lastName: string;
  gender: Gender;
  department: Department;
  matchSignature: string;
}

export interface User {
  id: string;
  email: string;
  emailVerified: boolean;
  participant: Participant | null;
}

export interface Session {
  userAgent: string | null;
  ip: string | null;
  deviceId: string;
  createdAt: string;
  expiresAt: string;
}

// API Response types
export interface LoginResponse {
  access: string;
}

export interface RegisterResponse {
  newUser: User;
  access: string;
}

export interface MeResponse {
  user: User;
  sessions: Session[];
}

export interface RefreshResponse {
  access: string;
}

export interface LogoutResponse {
  msg: string;
}

// API Request types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  department: Department;
  matchSignature: string;
}

