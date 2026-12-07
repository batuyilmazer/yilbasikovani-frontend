// AppState enum - mirrors backend
export type AppState =
  'REGISTRATION_OPEN' | 'REGISTRATION_CLOSED' | 'MATCHED_PHASE' | 'DELIVERY_AND_CHAT_PHASE' | 'OVER';

// App Status response
export interface AppStatus {
  currentState: AppState;
  registrationDeadline: string;
  matchingDate: string;
  revealDate: string;
  /** End of the gift exchange / event; optional, set by the admin (null or missing: not set). */
  eventEndDate?: string | null;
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

/**
 * Registration questionnaire (backend #12, replaces the 15-character `matchSignature`, which
 * the backend no longer accepts or returns): see docs/backend/kayit-sorulari-sozlesmesi.md.
 */
export interface RegistrationAnswers {
  /** 3–7 distinct hobby keys (registrationQuestions.ts HOBBIES). */
  interests: string[];
  /** 1-based option number of each single-choice question (questions 2–11), 10 entries. */
  answers: number[];
  /** Question 12, optional: what the gift should avoid. Shown only to the gift buyer. */
  giftAvoidance?: string;
}

// User types
export interface Participant {
  firstName: string;
  lastName: string;
  gender: Gender;
  department: Department;
  interests?: string[];
  answers?: number[];
  giftAvoidance?: string | null;
}

export interface User {
  id: string;
  email: string;
  emailVerified: boolean;
  participant: Participant | null;
  /** Name shown in games played with strangers; null until chosen (or reset by an admin). */
  nickname?: string | null;
  /** Organizer account: sees the admin panel button. Not sent by the backend yet (see src/admin/access.ts). */
  isAdmin?: boolean;
  /** `observer`: a read-only admin (club managers), granted from the admin panel. Null otherwise. */
  adminRole?: 'observer' | null;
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

export interface RegisterRequest extends RegistrationAnswers {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  department: Department;
}

// Match types
// GET /match sends firstName/lastName masked (e.g. "A***") and no gender or department.
export interface MatchedParticipant {
  firstName: string;
  lastName: string;
  gender?: Gender;
  department?: Department;
  interests?: string[];
  /** Question 12 of the partner: what your gift should avoid. Missing or null when left empty. */
  giftAvoidance?: string | null;
  campus: Campus;
}

/** What the two share (backend #13): common hobby keys, or else the 3 rarest shared tags. */
export interface MatchCommonGround {
  hobbies: string[];
  tags: string[];
}

export interface MatchInfoResponse {
  matchedParticipant: MatchedParticipant;
  /** Sent since backend #13. Deliberately not shown (December 2026 decision). */
  common?: MatchCommonGround;
  /**
   * 0–1 compatibility of the 2025 backend. Backend #13 dropped it from GET /match (the new
   * score is admin-only and is points, not a percentage); the score box hides when it is missing.
   * Asked back as a 0–1 value in arcaerdogar/itu-secretsanta-backend#30.
   */
  blend?: number;
}

// Discovery Questions types
/**
 * TEXT: free-text answer. CHOICE: the answer is one of `options`, sent as its text.
 * A backend that does not send `type` yet only has free-text questions.
 */
export type DiscoveryQuestionType = 'TEXT' | 'CHOICE';

export interface DiscoveryQuestion {
  id: string;
  text: string;
  type?: DiscoveryQuestionType;
  options?: string[];
  createdAt: string;
}

/** True when the question is answered by picking one of its options. */
export const isChoiceQuestion = (question: DiscoveryQuestion): boolean =>
  question.type === 'CHOICE' && !!question.options?.length;

/** Longest free-text answer the backend accepts. */
export const MAX_DISCOVERY_ANSWER_LENGTH = 1000;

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
