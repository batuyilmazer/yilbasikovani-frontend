import { describeApiError } from '../api/errorMessages';

/** Turkish text for the codes the admin API sends. */
export const ADMIN_ERRORS: Record<string, string> = {
  INVALID_CREDENTIALS: 'Admin e-postası ya da şifresi hatalı.',
  UNAUTHORIZED: 'Admin oturumunun süresi doldu. Tekrar giriş yap.',
  FORBIDDEN: 'Admin oturumu geçersiz. Tekrar giriş yap.',
  RATE_LIMITED: 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.',
  VALIDATION_ERROR: 'Girilen bilgilerden bazıları geçersiz.',
  ADMIN_READ_ONLY: 'Gözlemci olarak yalnızca görüntüleyebilirsin; bu işlemi ana admin yapabilir.',
  ADMIN_FORBIDDEN_FOR_OBSERVER: 'Bu bölüm gözlemcilere kapalı; yalnızca ana admin görebilir.',
  NOT_AN_OBSERVER: 'Gözlemci yetkin yok.',

  EMAIL_CONFIRMATION_MISMATCH: 'Yazılan e-posta bu kullanıcının e-postasıyla aynı değil.',
  ALREADY_OBSERVER: 'Bu kullanıcı zaten gözlemci.',
  OBSERVER_NOT_FOUND: 'Bu kullanıcı gözlemci değil.',

  USER_NOT_FOUND: 'Kullanıcı bulunamadı.',
  ALREADY_SUSPENDED: 'Kullanıcı zaten askıya alınmış.',
  NOT_SUSPENDED: 'Kullanıcı askıda değil.',
  EMAIL_ALREADY_VERIFIED: 'E-posta zaten doğrulanmış.',

  MATCH_NOT_FOUND: 'Eşleşme bulunamadı.',
  PARTICIPANT_NOT_FOUND: 'Katılımcı bulunamadı.',
  SAME_PARTICIPANT: 'Bir katılımcı kendisiyle eşleştirilemez.',
  ALREADY_MATCHED: 'Katılımcılardan biri zaten eşleşmiş.',
  PREVIOUSLY_MATCHED: 'Bu iki kişi daha önce eşleşip ayrılmış; yeniden eşleştirilemez.',
  NOTHING_TO_REMATCH: 'Yeniden eşleştirilecek kimse yok.',
  NO_NEW_PARTNER: 'Bazı kişilere yalnızca eski eşleri kalıyor, bu yüzden yeniden eşleştirme yapılamadı.',
  NOT_ELIGIBLE:
    'Katılımcı eşleşmeye uygun değil (doğrulanmamış, askıda ya da eşleştirmeye katılmamayı seçmiş bir gözlemci).',
  MATCHING_NOT_DONE: 'Eşleşme fazına geçmeden önce eşleştirmeyi çalıştır.',
  MATCHING_ALREADY_DONE: 'Eşleştirme zaten çalıştırıldı. Yeniden çalıştırmak için önce eşleşmeleri sıfırla.',
  NOT_ENOUGH_PARTICIPANTS: 'Eşleştirme için yeterli uygun katılımcı yok (en az 2).',
  POOL_CHANGED: 'Eşleştirme sırasında katılımcı havuzu değişti. Tekrar çalıştır.',
  PREVIEW_RUNNING: 'Şu anda başka bir önizleme çalışıyor. Birkaç saniye sonra tekrar dene.',
  PREVIEW_NOT_FOUND: 'Henüz önizleme yok.',
  ALREADY_PRESET: 'Kişilerden biri zaten önceden belirlenen bir eşleşmede.',
  PRESET_NOT_FOUND: 'Önceden belirlenen eşleşme bulunamadı.',

  REPORT_NOT_FOUND: 'Rapor bulunamadı.',
  ACTION_NOT_ALLOWED: 'Bu işlem bu rapor için yapılamaz.',
  QUESTION_NOT_FOUND: 'Soru bulunamadı.',
  TOPIC_NOT_FOUND: 'Konu bulunamadı.',
  TOPIC_EXISTS: 'Bu isimde bir konu zaten var.',

  FEATURE_NOT_FOUND: 'Böyle bir özellik yok.',
  PUSH_NOT_CONFIGURED: 'Sunucuda push bildirimleri ayarlanmamış (VAPID anahtarları yok).',

  NO_CHANNEL: 'En az bir kanal seç (uygulama içi, push ya da e-posta).',
  INVALID_PUBLISH_AT: 'Yayın zamanı geçmişte olamaz.',
  PUSH_NOT_AVAILABLE: 'Push kanalı şu anda kullanılamıyor.',
  ANNOUNCEMENT_NOT_EDITABLE: 'Yalnızca zamanlanmış duyurular düzenlenebilir.',
  ANNOUNCEMENT_NOT_FOUND: 'Duyuru bulunamadı.',

  NO_RECIPIENTS: 'Bu hedef kitlede alıcı yok.',
  PHASE_NOT_OPEN: 'Bu işlem şu anki fazda yapılamaz.',

  INVALID_DATES: 'Tarihler geçersiz: kayıt bitişi ≤ eşleştirme ≤ açıklanma olmalı.',
  GLOBAL_SETTINGS_NOT_SET: 'Etkinlik ayarları henüz yok. Önce üç tarihi kaydet.',
  CONFIRMATION_REQUIRED: 'Onay metni yanlış yazıldı.',
  INVALID_PHASE_TRANSITION:
    'Yalnızca bir sonraki faza geçilebilir. Başka bir faz için "zorla" seçeneğini işaretle.',
};

/** `overrides` words a code for one place (e.g. NOT_ELIGIBLE when granting an observer). */
export const describeAdminError = (error: unknown, overrides?: Record<string, string>): string =>
  describeApiError(error, overrides ? { ...ADMIN_ERRORS, ...overrides } : ADMIN_ERRORS);
