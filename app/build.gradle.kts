plugins {
    id("com.android.application")
}

android {
    namespace = "com.jimmy0933.monsterracer"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.jimmy0933.monsterracer"
        minSdk = 30
        targetSdk = 35
        versionCode = 32
        versionName = "3.2"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
