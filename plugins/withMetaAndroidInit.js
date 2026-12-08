const {
  createRunOncePlugin,
  withAppBuildGradle,
  withMainApplication,
} = require('@expo/config-plugins');

const MARKER = 'SELAORA_META_SDK_INIT';
const GRADLE_DEP = 'implementation("com.facebook.android:facebook-android-sdk:18.+")';

const KOTLIN_SNIPPET = `    // ${MARKER}
    try {
      val fbPrefs = getSharedPreferences("com.facebook.sdk.USER_SETTINGS", MODE_PRIVATE)
      val storedPref = fbPrefs.getString("com.facebook.sdk.AutoLogAppEventsEnabled", null)
      val explicitPref = storedPref?.let {
        val json = org.json.JSONObject(it)
        if (json.has("value")) json.getBoolean("value") else null
      }
      val country = java.util.Locale.getDefault().country.uppercase(java.util.Locale.US)
      val isEea = setOf(
        "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR",
        "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL",
        "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO",
        "GB", "CH"
      ).contains(country)
      if (explicitPref ?: !isEea) {
        com.facebook.FacebookSdk.setAutoInitEnabled(true)
        com.facebook.FacebookSdk.setAutoLogAppEventsEnabled(true)
        com.facebook.FacebookSdk.setAdvertiserIDCollectionEnabled(true)
        com.facebook.FacebookSdk.fullyInitialize()
      }
    } catch (_: Throwable) {
      // Never block app startup if the Meta SDK fails to initialize.
    }`;

const JAVA_SNIPPET = `    // ${MARKER}
    try {
      android.content.SharedPreferences fbPrefs = getSharedPreferences("com.facebook.sdk.USER_SETTINGS", MODE_PRIVATE);
      String storedPref = fbPrefs.getString("com.facebook.sdk.AutoLogAppEventsEnabled", null);
      Boolean explicitPref = null;
      if (storedPref != null) {
        org.json.JSONObject json = new org.json.JSONObject(storedPref);
        if (json.has("value")) {
          explicitPref = json.getBoolean("value");
        }
      }
      String country = java.util.Locale.getDefault().getCountry().toUpperCase(java.util.Locale.US);
      boolean isEea = java.util.Arrays.asList(
        "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR",
        "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL",
        "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO",
        "GB", "CH"
      ).contains(country);
      if (explicitPref != null ? explicitPref : !isEea) {
        com.facebook.FacebookSdk.setAutoInitEnabled(true);
        com.facebook.FacebookSdk.setAutoLogAppEventsEnabled(true);
        com.facebook.FacebookSdk.setAdvertiserIDCollectionEnabled(true);
        com.facebook.FacebookSdk.fullyInitialize();
      }
    } catch (Throwable ignored) {
      // Never block app startup if the Meta SDK fails to initialize.
    }`;

function injectMetaAndroidInit(contents, language) {
  if (contents.includes(MARKER)) return contents;
  const isKotlin = language === 'kt' || /override\s+fun\s+onCreate\s*\(/.test(contents);
  const pattern = isKotlin ? /(super\.onCreate\(\))/ : /(super\.onCreate\(\);)/;
  if (!pattern.test(contents)) {
    throw new Error('withMetaAndroidInit: could not locate super.onCreate() in MainApplication');
  }
  const snippet = isKotlin ? KOTLIN_SNIPPET : JAVA_SNIPPET;
  return contents.replace(pattern, `$1\n${snippet}`);
}

function injectMetaGradleDependency(contents) {
  if (contents.includes('com.facebook.android:facebook-android-sdk')) return contents;
  const pattern = /(dependencies\s*\{)/;
  if (!pattern.test(contents)) {
    throw new Error('withMetaAndroidInit: could not locate dependencies block in app/build.gradle');
  }
  return contents.replace(pattern, `$1\n    ${GRADLE_DEP}`);
}

const withMetaAndroidInit = (config) => {
  config = withAppBuildGradle(config, (modConfig) => {
    modConfig.modResults.contents = injectMetaGradleDependency(modConfig.modResults.contents);
    return modConfig;
  });
  return withMainApplication(config, (modConfig) => {
    modConfig.modResults.contents = injectMetaAndroidInit(
      modConfig.modResults.contents,
      modConfig.modResults.language,
    );
    return modConfig;
  });
};

const plugin = createRunOncePlugin(withMetaAndroidInit, 'with-meta-android-init', '1.0.0');
plugin.injectMetaAndroidInit = injectMetaAndroidInit;
plugin.injectMetaGradleDependency = injectMetaGradleDependency;

module.exports = plugin;
