# Keep this version the same as @playwright/test in package.json.
FROM mcr.microsoft.com/playwright:v1.66.1-noble
WORKDIR /tests
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
CMD ["npx", "playwright", "test"]
