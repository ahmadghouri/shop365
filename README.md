# Shop365

Shop365 is a multi-vendor shopping and delivery platform. Customers order from local shops, shop owners manage products and orders, and riders deliver them with live tracking.

This repository holds all four parts of the platform:

| Folder | What it is | Built with |
|---|---|---|
| [`Backend-Node/`](Backend-Node) | REST API and real-time server | Node.js, Express 5, MongoDB (Mongoose), Socket.IO |
| [`Frontend/`](Frontend) | Website, with the admin and shop panels | Vue 3, Vite, Pinia, Tailwind CSS |
| [`mobile/`](mobile) | Customer app (`com.nbthub.shop365`) | Expo 58, React Native, NativeWind |
| [`rider-app/`](rider-app) | Rider app (`com.nbthub.riderapp`) | Expo 58, React Native, NativeWind |

```mermaid
flowchart LR
    W[Website + admin and shop panels] --> API
    M[Customer app] --> API
    R[Rider app] --> API
    API[Backend-Node<br/>REST + Socket.IO] --> DB[(MongoDB)]
    API --> C[Cloudinary<br/>images]
```

## Features

**Customers**
- Browse shops by category, search products, and order from several shops in one checkout (one order is created per shop)
- Monthly grocery lists that can be ordered as a package
- Pay by cash on delivery, or by JazzCash or Meezan transfer with a payment screenshot
- Live rider tracking on a map, order notifications, and reviews

**Shops and admins**
- Manage products, categories, discounts, vouchers and riders
- Live order board with new-order alerts
- Review rider applications and cancellations

**Riders**
- Apply from the app, go online or offline, and accept delivery requests
- Navigate on a map and swipe to confirm each delivery step
- Wallet with earnings and delivery history

## Getting started

### You need

- Node.js 22 or newer
- MongoDB, either local or Atlas
- For the mobile apps: a phone or emulator, and an [Expo](https://expo.dev) account for APK builds

### 1. Backend

```bash
cd Backend-Node
npm install
cp .env.example .env    # skip if you already have a .env
npm run dev
```

Fill in `.env` before starting. `PORT` falls back to 5000 if it is not set, but everything else in this project expects **8000**.

| Variable | Required | Purpose |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Long random text used to sign login tokens |
| `PORT` | Use `8000` | API port |
| `CORS_ORIGINS` | No | Allowed sites, comma separated (default: all) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | For uploads | Image storage |

Check that it is running: http://localhost:8000/health

### 2. Website

```bash
cd Frontend
npm install --legacy-peer-deps
npm run dev
```

Set the API address and Google Maps key (`VITE_API_BASE_URL`, `VITE_GOOGLE_MAPS_KEY`) in `local.env` for development and `web.env` for production. Do not edit `.env` directly: the `dev` and `build` scripts overwrite it.

> `npm run dev` uses the Windows `copy` command. On macOS or Linux, run `cp local.env .env && npx vite` instead.

### 3. Mobile apps

The steps are the same for `mobile` and `rider-app`:

```bash
cd mobile        # or: cd rider-app
npm install
npx expo start
```

Create a `.env` file in the app's folder:

```env
EXPO_PUBLIC_API_URL=http://YOUR-PC-IP:8000
EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY=
EXPO_PUBLIC_GOOGLE_MAPS_IOS_KEY=
```

Use your computer's network IP, not `localhost`, when testing on a real phone. The phone and computer must be on the same Wi-Fi.

Push notifications do not work in Expo Go. Use a development build or an APK to test them.

### Or run the backend and website with Docker

```bash
docker compose up --build
```

The API opens at http://localhost:8000 and the website at http://localhost:8080. See [DOCKER.md](DOCKER.md) for details.

## Building the APKs

```bash
cd mobile        # or: cd rider-app
npx eas-cli@latest build -p android --profile preview
```

The `preview` profile creates an APK you can share directly. Builds take the API address from `eas.json`, not from your local `.env`. The Google Maps key must be set as an environment variable in the Expo project.

## Deployment

[deploy.sh](deploy.sh) runs on the server. It installs packages, restarts the API in PM2 (`shoptest`), builds the website and reloads Nginx. Its `git pull` line is commented out, so pull the latest code first:

```bash
cd /var/www/shop365
git pull
./deploy.sh
```

The website builds into `Frontend/cordova-app/www`.

Deploy the backend **before** sharing a new APK, so that the API already supports the app's new features.

## Useful backend scripts

Run these from `Backend-Node/`:

| Command | What it does |
|---|---|
| `npm run format` | Formats the code with Prettier |
| `npm run import:prod` | Previews a catalog import from the live site. Add `-- --apply` to write to the database |
| `npm run seed` | Loads sample data. **⚠️ Deletes existing users, towns, shops and products first** |

Check `MONGODB_URI` before running `seed`, and never run it against the live database.

## Contributing

1. Create a branch from `master`.
2. Open a pull request. GitHub Actions checks changes to the backend, website and customer app. The rider app has no automatic checks yet.
3. Keep unfinished work as a **draft** pull request. Ready pull requests that pass these checks are set to merge automatically.

Never commit passwords, API keys or signing keys.
