import com.android.build.api.dsl.ApplicationExtension
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// The watch only talks to the phone app if both have the same id and the same key.
evaluationDependsOn(":app")
val phone = project(":app").extensions.getByType<ApplicationExtension>().defaultConfig
val key = Properties().apply { rootProject.file("key.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) } }

// Samsung's own kit for the watch's sensors, if it is in wear/libs. It is not in the repository. Without it the Measure page is left out.
val samsung = fileTree("libs") { include("samsung-health-sensor-api-*.aar") }

android {
    namespace = "app.ledger.fitness.watch"
    compileSdk = 36
    defaultConfig {
        applicationId = phone.applicationId
        minSdk = 30
        targetSdk = 36
        versionCode = phone.versionCode!! - 1000
        versionName = phone.versionName
    }
    if (key.isNotEmpty()) signingConfigs.create("release") {
        storeFile = rootProject.file(key.getProperty("file"))
        storePassword = key.getProperty("password")
        keyAlias = key.getProperty("alias")
        keyPassword = key.getProperty("password")
    }
    buildTypes { release { isMinifyEnabled = false; if (key.isNotEmpty()) signingConfig = signingConfigs.getByName("release") } }
    sourceSets.getByName("main") { kotlin.srcDir("../shared/kotlin"); kotlin.srcDir(if (samsung.isEmpty) "src/plain/kotlin" else "src/samsung/kotlin"); res.srcDir("../shared/res") }
    testOptions { unitTests { isIncludeAndroidResources = true; all { it.jvmArgs("-Xmx2g"); it.maxParallelForks = 2; System.getProperty("shots")?.let { d -> it.systemProperty("shots", d) } } } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }

dependencies {
    implementation("androidx.wear.tiles:tiles:1.6.2")
    implementation("androidx.wear.protolayout:protolayout:1.4.2")
    implementation("androidx.wear.watchface:watchface-complications-data-source-ktx:1.3.0")
    implementation("androidx.health:health-services-client:1.1.0")
    implementation("androidx.wear:wear-ongoing:1.1.0")
    implementation("androidx.wear:wear:1.4.0")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("com.google.android.gms:play-services-wearable:19.0.0")
    implementation("com.google.guava:guava:33.4.8-android")
    if (!samsung.isEmpty) implementation(samsung)
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.18.1")
    testImplementation("androidx.test:core:1.7.0")
    // Draws tiles as the watch does, for the tests (gradle :wear:testDebugUnitTest). Never in the release.
    debugImplementation("androidx.wear.tiles:tiles-renderer:1.6.2")
}
