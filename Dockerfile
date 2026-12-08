FROM node:24.23.0-slim AS build

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

# Environment variable'ı build arg olarak al
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
# Admin paneli butonunu görecek hesaplar (virgülle ayrılmış e-postalar)
ARG VITE_ADMIN_EMAILS
ENV VITE_ADMIN_EMAILS=$VITE_ADMIN_EMAILS

RUN npm run build

# ------------------------------------------------------------

FROM nginx:1.30.8-alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf

# CSP connect-src: the API origin the bundle was built with, for REST (https) and sockets (wss).
# A same-origin path such as /api needs nothing beyond 'self'. Anything else, an empty value
# included, fails the build: a forgotten --build-arg once shipped a CSP that blocked every API call.
ARG VITE_API_BASE_URL
RUN case "$VITE_API_BASE_URL" in \
      http://*|https://*) \
        api="$(printf '%s' "$VITE_API_BASE_URL" | sed -E 's#^(https?://[^/]+).*#\1#')"; \
        origins="$api $(printf '%s' "$api" | sed -E 's#^http#ws#')" ;; \
      /*) origins="" ;; \
      *) echo "VITE_API_BASE_URL must be an http(s) URL or a same-origin path like /api, got '$VITE_API_BASE_URL'. Pass it with --build-arg." >&2; \
         exit 1 ;; \
    esac; \
    sed -i "s#__API_ORIGINS__#${origins}#" /etc/nginx/snippets/security-headers.conf; \
    ! grep -q __API_ORIGINS__ /etc/nginx/snippets/security-headers.conf

COPY --from=build /app/dist /usr/share/nginx/html

HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -qO- http://127.0.0.1/health || exit 1

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]