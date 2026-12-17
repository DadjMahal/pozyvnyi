FROM node:20-alpine
WORKDIR /app
# серверні SSR-запити під час зборки й рантайму; NEXT_PUBLIC_* свідомо не задаємо (same-origin)
ENV API_INTERNAL_URL=http://backend:8000
COPY package.json ./
RUN npm install
COPY . .
# same-origin: NEXT_PUBLIC_API_URL свідомо не задається (localhost у браузері клієнта = попап Chrome)
RUN npm run build
EXPOSE 3000
CMD ["npm", "run", "start"]
