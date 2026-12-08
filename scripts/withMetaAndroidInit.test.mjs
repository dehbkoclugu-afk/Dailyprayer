import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { injectMetaAndroidInit, injectMetaGradleDependency } = require('../plugins/withMetaAndroidInit.js');

test('injects EEA-aware Meta SDK cold-start initialization into Kotlin MainApplication', () => {
  const sample = `package com.lumen.dailyprayer
class MainApplication : Application() {
  override fun onCreate() {
    super.onCreate()
    ApplicationLifecycleDispatcher.onApplicationCreate(this)
  }
}`;
  const updated = injectMetaAndroidInit(sample, 'kt');
  assert.match(updated, /SELAORA_META_SDK_INIT/);
  assert.match(updated, /setAutoInitEnabled\(true\)/);
  assert.match(updated, /setAutoLogAppEventsEnabled\(true\)/);
  assert.match(updated, /setAdvertiserIDCollectionEnabled\(true\)/);
  assert.match(updated, /fullyInitialize\(\)/);
  assert.equal(injectMetaAndroidInit(updated, 'kt'), updated);
});

test('injects EEA-aware Meta SDK cold-start initialization into Java MainApplication', () => {
  const sample = `package com.lumen.dailyprayer;
public class MainApplication extends Application {
  @Override
  public void onCreate() {
    super.onCreate();
  }
}`;
  const updated = injectMetaAndroidInit(sample, 'java');
  assert.match(updated, /SELAORA_META_SDK_INIT/);
  assert.match(updated, /com\.facebook\.FacebookSdk\.fullyInitialize\(\);/);
  assert.equal(injectMetaAndroidInit(updated, 'java'), updated);
});

test('adds facebook-android-sdk compile dependency to app/build.gradle idempotently', () => {
  const sample = `android {
}
dependencies {
    implementation("com.facebook.react:react-android")
}`;
  const updated = injectMetaGradleDependency(sample);
  assert.match(updated, /implementation\("com\.facebook\.android:facebook-android-sdk:18\.\+"\)/);
  assert.equal(injectMetaGradleDependency(updated), updated);
});
