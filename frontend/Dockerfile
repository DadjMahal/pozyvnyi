FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
# same-origin: NEXT_PUBLIC_API_URL свідомо не задається (localhost у браузері клієнта = попап Chrome)
RUN npm run build
EXPOSE 3000
CMD ["npm", "run", "start"]
