const config = {
  appId: "com.lumora.ai",
  appName: "Lumora AI",
  webDir: "public",
  server: process.env.LUMORA_ANDROID_SERVER_URL
    ? {
        url: process.env.LUMORA_ANDROID_SERVER_URL,
        cleartext: false,
        androidScheme: "https",
      }
    : {
        androidScheme: "https",
      },
  android: {
    backgroundColor: "#056357",
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: "#056357",
      showSpinner: false,
    },
  },
};

export default config;
