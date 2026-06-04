# syntax=docker/dockerfile:1

############################
# Stage 1: build
############################
FROM node:20-alpine AS build

WORKDIR /app

# Install dependencies based on lockfile first (better layer caching)
COPY package.json package-lock.json ./
RUN npm ci

# Copy source + tsconfig and build
COPY tsconfig.json ./
COPY src ./src

RUN npm run build

############################
# Stage 2: production runtime
############################
FROM node:20-alpine AS runner

# Security hardening
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

ENV NODE_ENV=production

# Copy only what we need at runtime
COPY package.json package-lock.json ./
COPY --from=build /app/dist ./dist

# Install only production dependencies
RUN npm ci --omit=dev && npm cache clean --force

# Switch to non-root user
USER appuser

EXPOSE 3000

CMD ["npm", "start"]

