matrix glass qc team tools

## Progressive Web App

The production build is installable and precaches the app shell and static assets for offline use. Service workers require HTTPS in deployment (localhost is supported for development). Run `npm run build` and serve the `dist` directory to test the installed app.

## Android app

The Android app is a Capacitor shell that loads `https://matrixqctools.vercel.app` rather than bundling the web app. Vercel deploys changes pushed to GitHub, so web app changes appear the next time the Android app is opened or reloaded after deployment, without rebuilding or reinstalling the APK. The app needs an internet connection to load the latest site; offline behavior is not guaranteed.

To build from the command line, install Node.js, JDK 21, Android SDK command-line tools, and Android SDK Platform 37. Set `ANDROID_HOME` to your SDK directory, then run:

```sh
npm run android:build
```

The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. To install it on a connected device with USB debugging enabled, run `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`. You can also use Android Studio by running `npm run android:open`.

Repeat `npm run android:build` only for native Android changes, Capacitor/plugin changes, or app metadata changes. Changes to the React app alone are deployed by Vercel.
