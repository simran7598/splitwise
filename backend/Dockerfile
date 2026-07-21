FROM node:20-alpine AS base

WORKDIR /usr/src/app

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

RUN mkdir -p logs uploads

EXPOSE 5000

ENV NODE_ENV=production

CMD ["node", "server.js"]
