FROM node:20-alpine

# Install OpenSSL so Prisma engines run cleanly on Alpine Linux
RUN apk add --no-cache openssl

WORKDIR /app

# Copy package manifests and Prisma schema first for better layer caching
COPY package*.json ./
COPY prisma ./prisma/

# Install all dependencies (including devDependencies needed for Prisma generate & Next.js build)
RUN npm install --legacy-peer-deps

# Copy remaining application source
COPY . .

# Generate Prisma Client and build the Next.js production bundle
RUN npx prisma generate
RUN npm run build

# Runtime configuration for Hugging Face Spaces (Docker SDK)
ENV NODE_ENV=production
ENV PORT=7860

EXPOSE 7860

# Start the custom Next.js + Socket.io server (matches package.json "start")
CMD ["node", "server.js"]
