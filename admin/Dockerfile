FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
# same-origin: NEXT_PUBLIC_* свідомо не задаємо
ENV API_INTERNAL_URL=http://backend:8000
RUN npm run build
EXPOSE 3001
CMD ["npm", "run", "start"]
