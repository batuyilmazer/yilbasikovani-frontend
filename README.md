# ITÜ Secret Santa Frontend

ITÜ (İstanbul Teknik Üniversitesi) öğrencileri için geliştirilmiş Secret Santa (Gizli Hediye) uygulamasının web arayüzü (frontend) uygulaması.

Bu proje, **ITÜ Secret Santa Backend** servisine bağlanan, kullanıcıların kayıt olmasını, giriş yapmasını, fazlara göre ekranları görmesini, keşif sorularını doldurmasını ve eşleştikten sonra chat özelliğini kullanmasını sağlayan tek sayfa uygulamadır (SPA).

---

## 📋 İçindekiler

- [Genel Bakış](#-genel-bakış)
- [Teknolojiler](#-teknolojiler)
- [Kurulum](#-kurulum)
  - [Gereksinimler](#gereksinimler)
  - [Adımlar](#adımlar)
- [Yapılandırma](#-yapılandırma)
  - [Environment Değişkenleri](#environment-değişkenleri)
- [Proje Yapısı](#-proje-yapısı)
- [Geliştirme Ortamı](#-geliştirme-ortamı)
  - [NPM Script’leri](#npm-scriptleri)
- [Docker ile Çalıştırma](#-docker-ile-çalıştırma)
- [Backend ile Entegrasyon](#-backend-ile-entegrasyon)
- [Uygulama Ekranları & Fazlar](#-uygulama-ekranları--fazlar)
- [Kod Kalitesi & Stil](#-kod-kalitesi--stil)
- [Katkıda Bulunma](#-katkıda-bulunma)
- [Lisans & İletişim](#-lisans--iletişim)

---

## 🎯 Genel Bakış

ITÜ Secret Santa Frontend uygulaması, ITÜ’lü öğrencilerin:

- Secret Santa etkinliğine **kayıt olmasını**,
- **Giriş yapmasını** ve hesaplarını yönetmesini,
- **Uygulama fazlarına** göre:
  - Kayıt ekranlarını,
  - Keşif sorularını,
  - Eşleşme bilgisini,
  - Chat ekranını
  görmesini sağlayan modern bir web arayüzüdür.

Uygulama:

- **Backend API** (REST + WebSocket) ile konuşur,
- JWT tabanlı auth mekanizmasını kullanır,
- Faz bazlı backend mantığını UI’da yansıtır (örneğin: bazı fazlarda butonlar/sayfalar devre dışı).

---

## 🛠 Teknolojiler

- **Build Tool / Dev Server**: [Vite](https://vitejs.dev/)
- **Frontend Framework**: React (SPA)
- **Dil**: TypeScript (*veya JavaScript – projeye göre uyarlayabilirsiniz*)
- **Stil**: Tailwind CSS
- **State Yönetimi**: React context / hooks tabanlı lokal state (veya proje yapısına göre ek kütüphane)
- **HTTP İstekleri**: Fetch API / Axios
- **Gerçek Zamanlı**: Socket.IO client (backend chat ile entegrasyon için)
- **Paket Yönetimi**: npm
- **Konteyner**: Docker, docker-compose
- **Versiyon Kontrol**: Git

---

## 📦 Kurulum

### Gereksinimler

- Node.js (v18 veya üzeri, önerilen: v20)
- npm
- Git
- (Opsiyonel) Docker & Docker Compose

### Adımlar

1. **Projeyi klonlayın**

   ```bash
   git clone <repository-url>
   cd itu-secretsanta-frontend