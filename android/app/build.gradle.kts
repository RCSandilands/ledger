import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Not in the repository. Without it the release build is left unsigned.
val key = Properties().apply { rootProject.file("key.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) } }

// Samsung's own kit for reading Samsung Health, if it is in app/libs. It is not in the repository. Without it that part of Ledger is left out.
val samsung = fileTree("libs") { include("samsung-health-data-api-*.aar") }

android {
    namespace = "app.ledger.fitness"
    compileSdk = 36
    defaultConfig {
        applicationId = "app.ledger.fitness"
        minSdk = 26
        targetSdk = 36
        // Always above the watch app's number. The two share a name, so the higher one wins if both files are opened on a phone.
        versionCode = 2046
        versionName = "3.22.1"
        ndk { abiFilters += if (project.hasProperty("emu")) listOf("x86_64") else listOf("arm64-v8a", "armeabi-v7a") }
    }
    if (key.isNotEmpty()) signingConfigs.create("release") {
        storeFile = rootProject.file(key.getProperty("file"))
        storePassword = key.getProperty("password")
        keyAlias = key.getProperty("alias")
        keyPassword = key.getProperty("password")
    }
    buildTypes { release { isMinifyEnabled = false; if (key.isNotEmpty()) signingConfig = signingConfigs.getByName("release") } }
    // What the phone and the watch both need: reading the day, and drawing it.
    sourceSets.getByName("main") { kotlin.srcDir("../shared/kotlin"); kotlin.srcDir(if (samsung.isEmpty) "src/plain/kotlin" else "src/samsung/kotlin"); res.srcDir("../shared/res") }
    testOptions { unitTests { isIncludeAndroidResources = true; all { it.jvmArgs("-Xmx2g"); System.getProperty("shots")?.let { d -> it.systemProperty("shots", d) } } } }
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
/** The watch app travels inside the released phone app, so it can be sent to a watch from there and the two always match. */
abstract class PackWatch : DefaultTask() {
    @get:InputDirectory abstract val built: DirectoryProperty
    @get:OutputDirectory abstract val out: DirectoryProperty
    @TaskAction fun run() {
        val to = out.get().asFile.resolve("watch"); to.deleteRecursively(); to.mkdirs()
        // An unsigned one could not be installed, so it is left out, and Ledger then does not offer to send it.
        built.get().asFile.listFiles().orEmpty().filter { it.name.endsWith(".apk") && "unsigned" !in it.name }.singleOrNull()?.copyTo(to.resolve("Ledger-Watch.apk"))
    }
}
val packWatch = tasks.register<PackWatch>("packWatch") { dependsOn(":wear:assembleRelease"); built.set(rootProject.layout.projectDirectory.dir("wear/build/outputs/apk/release")) }
androidComponents.onVariants {
    it.sources.assets?.addGeneratedSourceDirectory(copyPages, CopyPages::out)
    if (it.buildType == "release") it.sources.assets?.addGeneratedSourceDirectory(packWatch, PackWatch::out)
}
// The tests run on a computer, which has its own build of this library.
configurations.matching { it.name.endsWith("UnitTestRuntimeClasspath") }.configureEach { exclude(group = "org.conscrypt", module = "conscrypt-android") }

dependencies {
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.health.connect:connect-client:1.1.0")
    implementation("com.google.mlkit:text-recognition:16.0.1")
    implementation("com.google.android.gms:play-services-wearable:19.0.0")
    // For the safe line to a watch. Android keeps the part of its own copy that this needs out of reach.
    implementation("org.conscrypt:conscrypt-android:2.5.3")
    if (!samsung.isEmpty) { implementation(samsung); implementation("com.google.code.gson:gson:2.13.2") }
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.18.1")
    testImplementation("androidx.test:core:1.7.0")
    testImplementation("org.conscrypt:conscrypt-openjdk-uber:2.5.2")
}
