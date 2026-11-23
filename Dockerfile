# One process serves the static bundle and the API proxy.
# The API key is supplied at run time and is never baked into the image.
FROM node:26-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:26-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/src ./src
COPY tsconfig.json ./
RUN npm i -g tsx@4
EXPOSE 8080
CMD ["tsx", "server/index.ts"]
