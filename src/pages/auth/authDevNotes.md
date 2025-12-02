# Authentication Module - Development Notes

**Created:** 1 Aralık 2025, 15:30 GMT+3  
**Last Updated:** 2 Aralık 2025, 01:30 GMT+3  
**Branch:** auth  
**Status:** ✅ Backend API Connected - Fully Functional (Unstyled)

---

## 📁 File Structure

```
src/
├── api/
│   ├── config.ts         # API base URL configuration
│   ├── apiFetch.ts        # Generic fetch helper with credentials & 401 refresh
│   ├── auth.ts            # Auth API functions (login, register, getMe, etc.)
│   └── types.ts           # TypeScript types & Department enum
├── contexts/
│   └── AuthContext.tsx    # Global auth state management
├── components/
│   └── ProtectedRoute.tsx # Route protection component
├── pages/
│   ├── Home.tsx           # Protected home page with user info
│   └── auth/
│       ├── AuthLayout.tsx # Layout wrapper for auth pages
│       ├── Login.tsx      # Login form connected to API
│       ├── Register.tsx   # Register form with all fields
│       └── authDevNotes.md # This file
├── App.tsx                # Routes with protection
├── main.tsx               # App entry with AuthProvider
└── vite.config.ts         # Dev proxy configuration
```

---

## 🔧 Backend API Integration

### API Configuration

#### `src/api/config.ts`
```typescript
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';
export const ACCESS_TOKEN_KEY = 'itu_tree_access_token';
```

#### Vite Proxy (`vite.config.ts`)
Development proxy forwards `/api/*` requests to backend:
```typescript
proxy: {
  '/api': {
    target: 'http://localhost:3000',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api/, ''),
  },
}
```

### API Helper (`src/api/apiFetch.ts`)

Generic fetch wrapper with these features:
- ✅ `credentials: 'include'` for cookie support
- ✅ Automatic `Authorization: Bearer <token>` header
- ✅ JSON body serialization
- ✅ Error response parsing with `ApiException` class
- ✅ **401 Auto-Refresh**: On 401 response, attempts `/auth/refresh` then retries

### Auth API Functions (`src/api/auth.ts`)

| Function | Endpoint | Description |
|----------|----------|-------------|
| `loginApi(data)` | `POST /auth/login` | Login, saves access token |
| `registerApi(data)` | `POST /auth/register` | Register, saves access token |
| `getMe()` | `GET /me` | Get current user info |
| `refreshAccess()` | `POST /auth/refresh` | Refresh access token |
| `logoutApi()` | `POST /auth/logout` | Logout current session |
| `logoutAllApi()` | `POST /auth/logout-all` | Logout all devices |

---

## 🔐 Authentication Flow

### Token Strategy
- **Access Token**: Short-lived JWT stored in `localStorage`
- **Refresh Token**: Long-lived, stored as `httpOnly` cookie by backend
- **Device ID**: Cookie for session tracking per device

### Login Flow
```
1. User submits email/password
2. Frontend calls POST /api/auth/login
3. Backend validates, returns { access: "jwt..." }
4. Frontend stores access token in localStorage
5. Frontend calls GET /api/me to fetch user info
6. AuthContext updates with user data
7. User redirected to protected route
```

### Register Flow
```
1. User fills all fields (firstName, lastName, email, password, department, matchSignature)
2. Frontend validates (email @itu.edu.tr, password 8+ chars, matchSignature 20 chars)
3. Frontend calls POST /api/auth/register
4. Backend creates User + Participant records
5. Same token flow as login
```

### Auto-Refresh Flow
```
1. Any API call returns 401
2. apiFetch intercepts, calls POST /api/auth/refresh
3. If successful, retries original request with new token
4. If refresh fails, clears auth state, redirects to login
```

---

## 🛡️ Route Protection

### AuthContext (`src/contexts/AuthContext.tsx`)

Provides global auth state:
```typescript
interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (data: LoginRequest) => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}
```

**On App Mount:**
1. Checks for existing access token
2. If no token, attempts refresh from cookie
3. Calls `/me` to validate and fetch user
4. Sets `isLoading: false` when complete

### ProtectedRoute Component

Wraps protected pages:
```tsx
<ProtectedRoute>
  <Home />
</ProtectedRoute>
```
- Shows loading spinner while checking auth
- Redirects to `/auth/login` if not authenticated
- Preserves intended destination in location state

### PublicOnlyRoute (in App.tsx)

For auth pages:
- Redirects authenticated users to `/` (home)
- Prevents logged-in users from seeing login/register

---

## 📝 Component Updates

### Login.tsx
- ✅ Connected to `loginApi`
- ✅ Uses `useAuth().login()` method
- ✅ Redirects to intended destination after login
- ✅ Displays API error messages (Turkish)
- ✅ Loading state during submission
- ✅ Disabled inputs while submitting

### Register.tsx
- ✅ **New Fields Added:**
  - `firstName` (min 2 chars)
  - `lastName` (min 2 chars)
  - `department` (dropdown with all ITU departments)
  - `matchSignature` (exactly 20 characters)
- ✅ Connected to `registerApi`
- ✅ Uses `useAuth().register()` method
- ✅ Character counter for matchSignature (X/20)
- ✅ Displays API error messages (Turkish)
- ✅ Handles `EMAIL_IN_USE` and `PHASE_NOT_OPEN` errors

### Home.tsx
- ✅ Shows logged-in user info
- ✅ Displays profile card with:
  - Email
  - Email verification status
  - First/Last name (from Participant)
  - Department (Turkish label)
- ✅ Logout button (calls `useAuth().logout()`)

---

## 📦 Types (`src/api/types.ts`)

### Department Enum
Full list of ITU departments matching backend Prisma schema:
```typescript
type Department = 
  | 'BILGISAYAR_MUHENDISLIGI'
  | 'YAPAY_ZEKA_VE_VERI_MUHENDISLIGI'
  | ... // 45+ departments
```

With Turkish display labels:
```typescript
DEPARTMENT_LABELS: Record<Department, string>
// e.g., 'BILGISAYAR_MUHENDISLIGI' → 'Bilgisayar Mühendisliği'
```

### User Types
```typescript
interface User {
  id: string;
  email: string;
  emailVerified: boolean;
  participant: Participant | null;
}

interface Participant {
  firstName: string;
  lastName: string;
  department: Department;
  matchSignature: string;
}
```

---

## 🛤️ Routing Structure

```
/ (Home) ─────────────────── [ProtectedRoute]
│
/auth ────────────────────── [PublicOnlyRoute + AuthLayout]
  ├── /auth ─────────────── (redirects to /auth/login)
  ├── /auth/login ────────── Login component
  └── /auth/register ─────── Register component

/* (catch-all) ──────────── (redirects to /)
```

---

## ⚠️ Backend Requirements

### Phase Guard
Registration only works when `GlobalSetting.currentState = 'REGISTRATION_OPEN'`

If you get `PHASE_NOT_OPEN` error:
```sql
UPDATE "GlobalSetting" SET "currentState" = 'REGISTRATION_OPEN' WHERE id = 1;
```

### Required Backend Endpoints
| Endpoint | Method | Auth | Phase Guard |
|----------|--------|------|-------------|
| `/auth/register` | POST | No | REGISTRATION_OPEN |
| `/auth/login` | POST | No | None |
| `/auth/refresh` | POST | No (cookie) | None |
| `/auth/logout` | POST | No (cookie) | None |
| `/auth/logout-all` | POST | Bearer | None |
| `/me` | GET | Bearer | None |

---

## ✅ Completed Tasks

### Backend Integration (2 Aralık 2025)
- [x] Created `apiFetch` helper with credentials & error handling
- [x] Implemented 401 auto-refresh mechanism
- [x] Created `loginApi`, `registerApi`, `getMe`, `refreshAccess` functions
- [x] Created AuthContext with login, register, logout methods
- [x] Created ProtectedRoute component
- [x] Connected Login.tsx to loginApi
- [x] Connected Register.tsx to registerApi
- [x] Added department dropdown with all ITU departments
- [x] Added matchSignature field (20 char validation)
- [x] Updated Home.tsx with user profile display
- [x] Added logout functionality
- [x] Configured vite proxy for development
- [x] Created nginx.conf.example for production

### Form Validation (1 Aralık 2025)
- [x] Email validation (@itu.edu.tr domain)
- [x] Password length validation (8+ characters)
- [x] Password confirmation match
- [x] Turkish error messages

---

## 🚀 Remaining TODO

### Styling
- [ ] Choose styling approach (Tailwind CSS configured but unused)
- [ ] Design auth pages with ITU branding
- [ ] Style form components
- [ ] Add responsive design
- [ ] Loading spinners/skeletons

### UX Enhancements
- [ ] Show/hide password toggle
- [ ] Inline field validation
- [ ] Success toast notifications
- [ ] "Remember Me" option
- [ ] "Forgot Password" flow

### Security
- [ ] Password strength indicator
- [ ] Rate limiting awareness
- [ ] CSRF token handling (if needed)

---

## 🐳 Production Deployment

### Environment Variable
```env
VITE_API_BASE_URL=/api
```

### Nginx Configuration
See `nginx.conf.example` for:
- Static file serving
- API proxy to backend container
- WebSocket support for chat
- Client-side routing (SPA fallback)

---

## 📝 Error Handling

### API Error Codes (Backend)
| Code | Status | Turkish Message |
|------|--------|-----------------|
| `INVALID_CREDENTIALS` | 401 | E-posta veya şifre hatalı |
| `EMAIL_IN_USE` | 409 | Bu e-posta adresi zaten kullanılıyor |
| `VALIDATION_ERROR` | 400 | (Field-specific from Zod) |
| `PHASE_NOT_OPEN` | 400 | Kayıtlar şu anda kapalı |
| `UNAUTHORIZED` | 401 | Oturum süreniz doldu |

### Frontend Error Display
All errors displayed in Turkish above the form with red text styling.
