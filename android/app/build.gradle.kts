import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Not in the repository. Without it the release build is left unsigned.
val key = Properties().apply { rootProject.file("key.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) } }

android {
    namespace = "app.ledger.fitness"
    compileSdk = 36
    defaultConfig {
        applicationId = "app.ledger.fitness"
        minSdk = 26
        targetSdk = 36
        versionCode = 11
        versionName = "2.0"
        ndk { abiFilters += if (project.hasProperty("emu")) listOf("x86_64") else listOf("arm64-v8a", "armeabi-v7a") }
    }
    if (key.isNotEmpty()) signingConfigs.create("release") {
        storeFile = rootProject.file(key.getProperty("file"))
        storePassword = key.getProperty("password")
        keyAlias = key.getProperty("alias")
        keyPassword = key.getProperty("password")
    }
    buildTypes { release { isMinifyEnabled = false; if (key.isNotEmpty()) signingConfig = signingConfigs.getByName("release") } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }

/** The app's pages are the same files the website uses, copied in at build time. */
abstract class CopyPages : DefaultTask() {
    @get:InputFiles abstract val pages: ConfigurableFileCollection
    @get:Internal abstract val from: DirectoryProperty
    @get:OutputDirectory abstract val out: DirectoryProperty
    @get:javax.inject.Inject abstract val fs: FileSystemOperations
    @TaskAction fun run() { fs.sync { from(from) { include("index.html", "css/**", "js/**", "fonts/**", "icons/**", "data/**") }; into(out) } }
}
val copyPages = tasks.register<CopyPages>("copyPages") {
    val root = rootProject.layout.projectDirectory.dir("..")
    from.set(root)
    pages.from(root.file("index.html"), root.dir("css"), root.dir("js"), root.dir("fonts"), root.dir("icons"), root.dir("data"))
}
androidComponents.onVariants { it.sources.assets?.addGeneratedSourceDirectory(copyPages, CopyPages::out) }

dependencies {
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.health.connect:connect-client:1.1.0")
    implementation("com.google.mlkit:text-recognition:16.0.1")
}
