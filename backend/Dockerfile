# ---------- builder ----------
# Compila o código-fonte de verdade. NODE_OPTIONS alto usa o swap da VPS
# (micro de 952Mi) — sem isso o `nest build` morre com heap out of memory.
FROM node:22-alpine AS builder

WORKDIR /app

RUN apk add --no-cache openssl

COPY package*.json ./
RUN npm ci

COPY . .

ENV NODE_OPTIONS=--max-old-space-size=2048
RUN npx prisma generate
RUN npm run build

# ---------- runtime ----------
FROM node:22-alpine AS runtime

WORKDIR /app

RUN apk add --no-cache openssl

ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY prisma ./prisma
RUN npx prisma generate

COPY --from=builder /app/dist ./dist

RUN mkdir -p uploads

EXPOSE 3000

# O main compilado fica em dist/src/main.js (tsconfig inclui prisma/).
CMD ["node", "dist/src/main.js"]
