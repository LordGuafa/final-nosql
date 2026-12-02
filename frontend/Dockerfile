FROM node:22-bookworm-slim
WORKDIR /app
RUN npm install --global pnpm@9.15.9
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig*.json ./
COPY packages ./packages
COPY services ./services
RUN pnpm install --frozen-lockfile && pnpm run build
COPY frontend ./frontend
CMD ["node", "frontend/iniciar.mjs"]
