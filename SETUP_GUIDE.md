# E-Football Center Setup Guide

คู่มือนี้สำหรับคนที่มาช่วย setup หรือ deploy โปรเจกต์นี้แทนเจ้าของโปรเจกต์

## 1. ภาพรวมระบบ

โปรเจกต์นี้แบ่งเป็น 2 ส่วน:

- `client/` คือ React + Vite frontend
- `server/` คือ Node.js + Express + Socket.IO backend
- ฐานข้อมูลใช้ SQLite อยู่ที่ `server/data/efootball.db`
- ไฟล์อัปโหลดอยู่ที่ `server/uploads/`

โหมด deploy ที่แนะนำคือ build frontend แล้วให้ server ตัวเดียวเสิร์ฟทั้งเว็บ, API, uploads, และ Socket.IO ผ่าน domain เดียวกัน

ตัวอย่าง:

- Website: `https://your-domain.com`
- API: `https://your-domain.com/api`
- Socket.IO: `https://your-domain.com/socket.io`
- Uploads: `https://your-domain.com/uploads/...`

## 2. Requirements

ติดตั้งบนเครื่องหรือ server:

- Node.js 22 ขึ้นไป แนะนำใช้ LTS
- npm
- Git
- Reverse proxy เช่น Nginx, Caddy, หรือ Cloudflare Tunnel ถ้าจะใช้ domain จริง
- SSL certificate สำหรับ HTTPS

เช็กเวอร์ชัน:

```bash
node -v
npm -v
git --version
```

## 3. Install Dependencies

รันจาก root โปรเจกต์:

```bash
npm install
cd client && npm install
cd ../server && npm install
cd ..
```

## 4. Environment Files

ต้องสร้างไฟล์ `.env` เอง ห้าม commit secret จริงขึ้น Git

### Client Env

สร้างไฟล์:

```bash
cp client/.env.example client/.env
```

สำหรับ deploy domain เดียวกับ API ให้ใช้:

```env
VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
VITE_API_URL=/api
```

ถ้า frontend กับ API แยก domain:

```env
VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
VITE_API_URL=https://api.your-domain.com/api
VITE_SOCKET_URL=https://api.your-domain.com
```

### Server Env

สร้างไฟล์:

```bash
cp server/.env.example server/.env
```

ตัวอย่างสำหรับ domain เดียว:

```env
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
JWT_SECRET=replace-with-long-random-secret
HOST=127.0.0.1
PORT=3001
CORS_ORIGIN=https://your-domain.com
APP_ORIGIN=https://your-domain.com
```

ถ้าใช้ API แยก domain ให้เพิ่ม frontend domain ใน `CORS_ORIGIN`:

```env
CORS_ORIGIN=https://your-domain.com,https://www.your-domain.com
```

ถ้ามีระบบเสริม ให้ตั้งค่าตามที่ใช้งานจริง:

```env
SLIP2GO_API_KEY=your-slip2go-key
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@example.com
SMTP_PASS=your-email-app-password
SMTP_FROM="E-Football Center" <your-email@example.com>
ADMIN_PASSWORD=replace-with-strong-admin-password
```

สำคัญ:

- `JWT_SECRET` ต้องเป็นค่ายาวและสุ่ม
- `ADMIN_PASSWORD`, SMTP password, API keys ต้องเก็บเป็น secret
- ถ้า secret เคยหลุดใน repo หรือถูกส่งต่อ ให้ rotate ใหม่

## 5. Run Locally

รันทั้ง client และ server พร้อมกัน:

```bash
npm run dev
```

ค่า default:

- Client: `http://localhost:5174`
- Server API: `http://localhost:3001/api`

ตรวจ API:

```bash
curl http://localhost:3001/api/health
```

ควรได้ JSON ประมาณนี้:

```json
{"status":"ok","time":"..."}
```

## 6. Production Build

รันจาก root โปรเจกต์:

```bash
npm run build
```

คำสั่งนี้จะ build frontend ไปที่:

```text
client/dist/
```

จากนั้น start server:

```bash
npm start
```

server จะเสิร์ฟ:

- `client/dist/index.html`
- `/api/*`
- `/uploads/*`
- `/socket.io/*`

## 7. Domain Setup แบบแนะนำ

ให้ reverse proxy domain ไปหา backend port `3001`

### Nginx Example

```nginx
server {
  server_name your-domain.com www.your-domain.com;

  location / {
    proxy_pass http://127.0.0.1:3001;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  location /socket.io/ {
    proxy_pass http://127.0.0.1:3001;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

หลังตั้งค่า SSL แล้วเว็บควรเปิดผ่าน:

```text
https://your-domain.com
```

## 8. Process Manager

แนะนำใช้ `pm2` เพื่อให้ server รันต่อหลังปิด terminal หรือ reboot

ติดตั้ง:

```bash
npm install -g pm2
```

เริ่มระบบ:

```bash
pm2 start "npm start" --name efootball-center
pm2 save
pm2 startup
```

ดู logs:

```bash
pm2 logs efootball-center
```

restart หลังแก้ไฟล์หรือเปลี่ยน env:

```bash
pm2 restart efootball-center
```

## 9. Deploy Checklist

ก่อนเปิดใช้งานจริงให้เช็ก:

- สร้าง `client/.env` แล้ว
- สร้าง `server/.env` แล้ว
- `VITE_API_URL=/api` ถ้าใช้ domain เดียว
- `CORS_ORIGIN` มี domain frontend จริง
- `GOOGLE_CLIENT_ID` ตรงกันทั้ง client และ server
- `JWT_SECRET` เปลี่ยนจากค่า default แล้ว
- `ADMIN_PASSWORD` เป็นรหัสแข็งแรง
- `npm run build` ผ่าน
- `npm start` รันได้
- เปิด `https://your-domain.com/api/health` ได้
- เปิด deep link เช่น `https://your-domain.com/room/1` แล้วไม่ 404
- Socket.IO ใช้งานได้ ไม่มี error ใน browser console
- อัปโหลดรูปแล้วเปิด `/uploads/...` ได้

## 10. Troubleshooting

### เปิด domain แล้วบางฟังก์ชันใช้ไม่ได้

เช็ก `server/.env`:

```env
CORS_ORIGIN=https://your-domain.com
```

ถ้ามี `www` ต้องใส่ด้วย:

```env
CORS_ORIGIN=https://your-domain.com,https://www.your-domain.com
```

restart server หลังแก้ env:

```bash
pm2 restart efootball-center
```

### เปิด `/room/1` แล้ว 404

ต้อง build client ก่อน:

```bash
npm run build
npm start
```

server จะ fallback React route ให้เองถ้ามี `client/dist/index.html`

### รูปอัปโหลดไม่ขึ้น

เช็กว่า reverse proxy ส่ง `/uploads/` ไป backend ตัวเดียวกับ API

ลองเปิด:

```text
https://your-domain.com/uploads/file-name.png
```

ถ้าใช้ API แยก domain ให้ตั้ง:

```env
VITE_API_URL=https://api.your-domain.com/api
```

แล้ว build client ใหม่:

```bash
npm run build
pm2 restart efootball-center
```

### Socket.IO ไม่ต่อ

เช็ก reverse proxy ต้องรองรับ WebSocket โดยเฉพาะ header:

```nginx
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection "upgrade";
```

ถ้า API แยก domain ให้ตั้งใน client:

```env
VITE_SOCKET_URL=https://api.your-domain.com
```

แล้ว build ใหม่

### Google Login ใช้ไม่ได้

ใน Google Cloud Console ต้องเพิ่ม authorized origins:

```text
https://your-domain.com
https://www.your-domain.com
```

และตั้งค่า:

```env
VITE_GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_ID=...
```

ทั้งสองค่าควรเป็น client id เดียวกัน

## 11. Update Code บน Server

เมื่อมี code ใหม่:

```bash
git pull
npm install
cd client && npm install
cd ../server && npm install
cd ..
npm run build
pm2 restart efootball-center
```

## 12. Backup

ควร backup อย่างน้อย:

```text
server/data/efootball.db
server/uploads/
server/.env
```

แนะนำ backup ก่อน deploy หรือ migrate ทุกครั้ง

## 13. Security Notes

- ห้าม commit `.env`
- ห้ามส่ง secret ในแชทสาธารณะ
- rotate key ทันทีถ้าคิดว่า secret หลุด
- ใช้ HTTPS เท่านั้นบน production
- จำกัด permission ของ `server/data/` และ `server/uploads/`
- backup database เป็นประจำ
