FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci
COPY . .
# npm ci on a lockfile generated on Windows can omit native optional binaries
# for Alpine. Install the three platform binaries needed by Vite and Tailwind.
RUN npm install --no-save --ignore-scripts @rollup/rollup-linux-x64-musl@4.71.1 lightningcss-linux-x64-musl@1.30.2 @tailwindcss/oxide-linux-x64-musl@4.1.18
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --omit=dev -w server
COPY server server
COPY --from=build /app/client/dist client/dist
RUN mkdir -p /app/data/tts /app/data/tmp && chown -R node:node /app/data
USER node
EXPOSE 8000
CMD ["node", "server/src/index.js"]
