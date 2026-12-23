# Node.js runtime
FROM node:24-bookworm-slim

# Application working directory
WORKDIR /app

# Production environment
ENV NODE_ENV=production

# Copy dependency configuration
COPY package.json package-lock.json ./

# Install locked application dependencies
RUN npm ci --omit=dev

# Copy application source code
COPY config/ ./config/
COPY public/ ./public/
COPY services/ ./services/
COPY scripts/ ./scripts/
COPY server.js ./

# Create private file storage directory
RUN mkdir -p /app/data/resumes \
    && chown -R node:node /app/data

# Run application as non-root user
USER node

# Application and microservice ports
EXPOSE 3000 3001 3002 3003 3004 3005

# Default startup command
CMD ["node", "server.js"]