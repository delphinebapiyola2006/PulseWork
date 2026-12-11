FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY --chown=node:node src ./src
RUN mkdir -p /app/logs && chown -R node:node /app
USER node
ENV NODE_ENV=production
EXPOSE 10000
CMD ["npm", "start"]
