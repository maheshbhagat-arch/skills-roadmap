# Skill Roadmap App

A smart, AI-powered learning roadmap generator for Android (via PWA).

## Features
- **AI Roadmaps**: Generates custom learning paths for any skill using ChatGPT.
- **Structured Learning**: Beginner, Intermediate, and Advanced levels with daily plans.
- **Offline Mode**: Save roadmaps to view them without internet.
- **Dark Theme**: clean, modern UI.

## How to Run
1. Open the `andriod apk roadmap` folder.
2. Double-click `index.html` to open it in your web browser (Chrome recommended).
3. To test AI Generation:
   - Click the **Settings** icon.
   - Enter your OpenAI API Key (starts with `sk-...`).
   - If you don't have a key, the app will use **Demo Mode** with mock data.

## How to Install as Android App (APK)

Since this is built as a Progressive Web App (PWA), you can install it easily:

### Option 1: Direct Install (Easiest)
1. Upload these files to a host (like GitHub Pages or Netlify), OR use a local server.
2. Open the URL on your Android phone.
3. Tap "Add to Home Screen" or "Install App". It will work exactly like a native app.

### Option 2: Convert to APK
To generate a real `.apk` file:
1. Go to [PWABuilder.com](https://www.pwabuilder.com/).
2. Enter the URL where you hosted this app.
3. Click **Build** -> **Android**.
4. Download the signed APK components.

## Technologies
- HTML5, CSS3, JavaScript (Vanilla).
- OpenAI API (for content).
- LocalStorage (for offline data).
