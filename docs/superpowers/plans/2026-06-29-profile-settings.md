# Profile Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a dedicated profile settings page where players can set their in-game User name and avatar, with reminders that the User name must match eFootball.

**Architecture:** Profile updates continue through the existing `/api/auth/profile` endpoint. The new React page owns the profile form and uses the existing authenticated `/api/upload` endpoint for avatar images. Navigation exposes the page from sidebar, navbar, and the home profile card.

**Tech Stack:** React, React Router, Express, SQLite, multer upload endpoint.

---

### Task 1: Harden Profile Update API

**Files:**
- Modify: `server/src/routes/auth.ts`

- [x] Validate `display_name` as the required in-game User name with 2-40 characters.
- [x] Trim optional phone/contact values and cap them at 30 characters.
- [x] Accept avatar URLs only from `/uploads/` or existing HTTPS provider images.
- [x] Return `phone` in the public user payload so the frontend can populate the profile form.

### Task 2: Add Profile Settings Page

**Files:**
- Create: `client/src/pages/ProfileSettingsPage.tsx`
- Modify: `client/src/context/AuthContext.tsx`

- [x] Build a dedicated form for in-game User name, avatar image, and contact field.
- [x] Upload avatar images through `/api/upload`.
- [x] Show clear success and error states.
- [x] Display an in-page warning that the User name must match the eFootball in-game name.

### Task 3: Wire Navigation

**Files:**
- Modify: `client/src/App.tsx`
- Modify: `client/src/components/Sidebar.tsx`
- Modify: `client/src/components/Navbar.tsx`
- Modify: `client/src/pages/HomePage.tsx`

- [x] Add the protected `/profile` route.
- [x] Add a sidebar profile settings link for logged-in users.
- [x] Make the navbar user name link to profile settings.
- [x] Make the home profile card link to the new page.

### Task 4: Add User Name Warnings Across Key Flows

**Files:**
- Modify: `client/src/pages/AuthPage.tsx`
- Modify: `client/src/pages/FindRoomPage.tsx`
- Modify: `client/src/pages/CreateRoomPage.tsx`
- Modify: `client/src/pages/RoomDetailPage.tsx`
- Modify: `client/src/pages/HomePage.tsx`

- [x] Add warnings on registration, room discovery, room creation, room detail, evidence upload, and home profile areas.
- [x] Use Thai copy that tells players the User name must match the eFootball in-game name for evidence review.

### Task 5: Verification

**Files:**
- Verify: frontend build
- Verify: server TypeScript

- [x] Run `npm run build --prefix client`.
- [x] Run `./server/node_modules/.bin/tsc -p server/tsconfig.json --noEmit`.
