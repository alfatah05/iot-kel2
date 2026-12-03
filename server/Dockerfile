FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production

# Dependensi dipasang setelah package.json diisi (lihat README, bagian Memulai)
COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src
EXPOSE 3000
USER node
CMD ["node", "src/index.js"]
