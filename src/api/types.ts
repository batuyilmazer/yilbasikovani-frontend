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

// Campus enum - mirrors backend
export type Campus = 'AYAZAGA' | 'TASKSILA' | 'MACKA' | 'TUZLA' | 'GUMUSSUYU';

// Campus display names for UI
export const CAMPUS_LABELS: Record<Campus, string> = {
  AYAZAGA: 'Ayazağa',
  TASKSILA: 'Taşkışla',
  MACKA: 'Maçka',
  TUZLA: 'Tuzla',
  GUMUSSUYU: 'Gümüşsuyu',
};

// Department enum - mirrors backend
export type Department =
  | 'BILGISAYAR_MUHENDISLIGI'
  | 'YAPAY_ZEKA_VE_VERI_MUHENDISLIGI'
  | 'SIBER_GUVENLIK_MUHENDISLIGI'
  | 'ELEKTRIK_MUHENDISLIGI'
  | 'ELEKTRONIK_VE_HABERLESME_MUHENDISLIGI'
  | 'KONTROL_VE_OTOMASYON_MUHENDISLIGI'
  | 'ENDUSTRI_MUHENDISLIGI'
  | 'ISLETME_MUHENDISLIGI'
  | 'EKONOMI'
  | 'CEVRE_MUHENDISLIGI'
  | 'INSAAT_MUHENDISLIGI'
  | 'GEOMATIK_MUHENDISLIGI'
  | 'ULASTIRMA_MUHENDISLIGI'
  | 'KIMYA_MUHENDISLIGI'
  | 'GIDA_MUHENDISLIGI'
  | 'METALURJI_VE_MALZEME_MUHENDISLIGI'
  | 'MADEN_MUHENDISLIGI'
  | 'CEVHER_HAZIRLAMA_MUHENDISLIGI'
  | 'PETROL_VE_DOGALGAZ_MUHENDISLIGI'
  | 'JEOFIZIK_MUHENDISLIGI'
  | 'JEOLOJI_MUHENDISLIGI'
  | 'MAKINA_MUHENDISLIGI'
  | 'IMLAT_MUHENDISLIGI'
  | 'MEKATRONIK_MUHENDISLIGI'
  | 'UCAK_MUHENDISLIGI'
  | 'UZAY_MUHENDISLIGI'
  | 'METEOROLOJI_MUHENDISLIGI'
  | 'GEMI_INSAATI_VE_GEMI_MAKINELERI_MUHENDISLIGI'
  | 'GEMI_VE_DENIZ_TEKNOLOJISI_MUHENDISLIGI'
  | 'DENIZCILIK_ISLETMELERI_YONETIMI'
  | 'GEMI_MAKINELERI_ISLETME_MUHENDISLIGI'
  | 'DENIZ_ULASTIRMA_ISLETME_MUHENDISLIGI'
  | 'MIMARLIK'
  | 'IC_MIMARLIK'
  | 'PEYZAJ_MIMARLIGI'
  | 'SEHIR_VE_BOLGE_PLANLAMA'
  | 'ENDUSTRIYEL_TASARIM'
  | 'KIMYA'
  | 'MATEMATIK_MUHENDISLIGI'
  | 'FIZIK_MUHENDISLIGI'
  | 'MOLEKULER_BIYOLOJI_VE_GENETIK'
  | 'INSAN_VE_TOPLUM_BILIMLERI'
  | 'TEKSTIL_MUHENDISLIGI'
  | 'MODA_TASARIM'
  | 'TEKSTIL_GELISTIRME_VE_PAZARLAMA'
  | 'BESTECILIK'
  | 'CALGI_EGITIMI'
  | 'MUZIK_TEKNOLOJISI'
  | 'MUZIK_TEORISI'
  | 'MUZIKOLOJI'
  | 'SES_EGITIMI'
  | 'TURK_HALK_OYUNLARI'
  | 'SES_MUHENDISLIGI'
  | 'CEVIRI_BILIMI'
  | 'INGILIZCE_OGRETMENLIGI'
  | 'DIGER';

// Department display names for UI
export const DEPARTMENT_LABELS: Record<Department, string> = {
  BILGISAYAR_MUHENDISLIGI: 'Bilgisayar Mühendisliği',
  YAPAY_ZEKA_VE_VERI_MUHENDISLIGI: 'Yapay Zeka ve Veri Mühendisliği',
  SIBER_GUVENLIK_MUHENDISLIGI: 'Siber Güvenlik Mühendisliği',
  ELEKTRIK_MUHENDISLIGI: 'Elektrik Mühendisliği',
  ELEKTRONIK_VE_HABERLESME_MUHENDISLIGI: 'Elektronik ve Haberleşme Mühendisliği',
  KONTROL_VE_OTOMASYON_MUHENDISLIGI: 'Kontrol ve Otomasyon Mühendisliği',
  ENDUSTRI_MUHENDISLIGI: 'Endüstri Mühendisliği',
  ISLETME_MUHENDISLIGI: 'İşletme Mühendisliği',
  EKONOMI: 'Ekonomi',
  CEVRE_MUHENDISLIGI: 'Çevre Mühendisliği',
  INSAAT_MUHENDISLIGI: 'İnşaat Mühendisliği',
  GEOMATIK_MUHENDISLIGI: 'Geomatik Mühendisliği',
  ULASTIRMA_MUHENDISLIGI: 'Ulaştırma Mühendisliği',
  KIMYA_MUHENDISLIGI: 'Kimya Mühendisliği',
  GIDA_MUHENDISLIGI: 'Gıda Mühendisliği',
  METALURJI_VE_MALZEME_MUHENDISLIGI: 'Metalurji ve Malzeme Mühendisliği',
  MADEN_MUHENDISLIGI: 'Maden Mühendisliği',
  CEVHER_HAZIRLAMA_MUHENDISLIGI: 'Cevher Hazırlama Mühendisliği',
  PETROL_VE_DOGALGAZ_MUHENDISLIGI: 'Petrol ve Doğalgaz Mühendisliği',
  JEOFIZIK_MUHENDISLIGI: 'Jeofizik Mühendisliği',
  JEOLOJI_MUHENDISLIGI: 'Jeoloji Mühendisliği',
  MAKINA_MUHENDISLIGI: 'Makine Mühendisliği',
  IMLAT_MUHENDISLIGI: 'İmalat Mühendisliği',
  MEKATRONIK_MUHENDISLIGI: 'Mekatronik Mühendisliği',
  UCAK_MUHENDISLIGI: 'Uçak Mühendisliği',
  UZAY_MUHENDISLIGI: 'Uzay Mühendisliği',
  METEOROLOJI_MUHENDISLIGI: 'Meteoroloji Mühendisliği',
  GEMI_INSAATI_VE_GEMI_MAKINELERI_MUHENDISLIGI: 'Gemi İnşaatı ve Gemi Makineleri Müh.',
  GEMI_VE_DENIZ_TEKNOLOJISI_MUHENDISLIGI: 'Gemi ve Deniz Teknolojisi Mühendisliği',
  DENIZCILIK_ISLETMELERI_YONETIMI: 'Denizcilik İşletmeleri Yönetimi',
  GEMI_MAKINELERI_ISLETME_MUHENDISLIGI: 'Gemi Makineleri İşletme Mühendisliği',
  DENIZ_ULASTIRMA_ISLETME_MUHENDISLIGI: 'Deniz Ulaştırma İşletme Mühendisliği',
  MIMARLIK: 'Mimarlık',
  IC_MIMARLIK: 'İç Mimarlık',
  PEYZAJ_MIMARLIGI: 'Peyzaj Mimarlığı',
  SEHIR_VE_BOLGE_PLANLAMA: 'Şehir ve Bölge Planlama',
  ENDUSTRIYEL_TASARIM: 'Endüstriyel Tasarım',
  KIMYA: 'Kimya',
  MATEMATIK_MUHENDISLIGI: 'Matematik Mühendisliği',
  FIZIK_MUHENDISLIGI: 'Fizik Mühendisliği',
  MOLEKULER_BIYOLOJI_VE_GENETIK: 'Moleküler Biyoloji ve Genetik',
  INSAN_VE_TOPLUM_BILIMLERI: 'İnsan ve Toplum Bilimleri',
  TEKSTIL_MUHENDISLIGI: 'Tekstil Mühendisliği',
  MODA_TASARIM: 'Moda Tasarım',
  TEKSTIL_GELISTIRME_VE_PAZARLAMA: 'Tekstil Geliştirme ve Pazarlama',
  BESTECILIK: 'Bestecilik',
  CALGI_EGITIMI: 'Çalgı Eğitimi',
  MUZIK_TEKNOLOJISI: 'Müzik Teknolojisi',
  MUZIK_TEORISI: 'Müzik Teorisi',
  MUZIKOLOJI: 'Müzikoloji',
  SES_EGITIMI: 'Ses Eğitimi',
  TURK_HALK_OYUNLARI: 'Türk Halk Oyunları',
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

// Statistics types
export interface InterestAreaStatistic {
  area: string;
  count: number;
  percentage: number;
}

export interface TestAnswerStatistic {
  answer: string;
  count: number;
  percentage: number;
}

export interface TestQuestionStatistic {
  questionOrder: string;
  answers: TestAnswerStatistic[];
}

export interface Statistics {
  interestAreas: InterestAreaStatistic[];
  testAnswerStatistics: TestQuestionStatistic[];
}

export interface StatisticsResponse {
  statistics: Statistics;
}

// Match types
export interface MatchedParticipant {
  firstName: string;
  lastName: string;
  gender: Gender;
  department: Department;
  matchSignature: string;
  campus: Campus;
}

export interface MatchInfoResponse {
  matchedParticipant: MatchedParticipant;
  blend: number;
}

// Discovery Questions types
export interface DiscoveryQuestion {
  id: string;
  text: string;
  createdAt: string;
}

export interface QuestionAnswer {
  id: string;
  participantId: string;
  questionId: string;
  answerText: string | null;
  createdAt: string;
  question: {
    id: string;
    text: string;
    createdAt: string;
  };
}

// Chat types
export interface ChatMessage {
  id: string;
  content: string;
  senderId: string; // Backendden çekip frontendde participantId ile karşılaştır
  createdAt: string;
}

export interface ChatMessagesResponse {
  messages: ChatMessage[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

// Socket.IO event types
export interface JoinedRoomEvent {
  matchId: string;
}

export interface ChatErrorEvent {
  code: string;
  message: string;
}

// Socket.IO send message request
export interface SendMessageRequest {
  content: string; // 1-5000 karakter arası, trim edilmiş
}

// Socket.IO new message event (server'dan gelen yeni mesaj)
// Backend'den ChatMessage formatında gelir
export type NewMessageEvent = ChatMessage;

