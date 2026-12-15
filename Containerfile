FROM docker.io/library/node:22-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY src ./src
ENV NODE_ENV=production
ENV PORT=9090
EXPOSE 9090
CMD ["node", "src/server.mjs"]
