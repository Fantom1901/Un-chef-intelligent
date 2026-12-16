import java.util.Properties
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("rust")
}

val tauriProperties = Properties().apply {
    val propFile = file("tauri.properties")
    if (propFile.exists()) {
        propFile.inputStream().use { load(it) }
    }
}

// Параметры подписи release-сборки. Приоритет: keystore.properties (локально,
// файл в .gitignore) -> переменные окружения (CI/GitHub Actions secrets).
val keystoreProperties = Properties().apply {
    val propFile = rootProject.file("keystore.properties")
    if (propFile.exists()) {
        propFile.inputStream().use { load(it) }
    }
}

fun signingProp(key: String): String? =
    keystoreProperties.getProperty(key) ?: System.getenv(key)

android {
    compileSdk = 37
    namespace = "com.leftoverchef.app"
    defaultConfig {
        manifestPlaceholders["usesCleartextTraffic"] = "false"
        applicationId = "com.leftoverchef.app"
        minSdk = 24
        targetSdk = 37
        versionCode = tauriProperties.getProperty("tauri.android.versionCode", "1").toInt()
        versionName = tauriProperties.getProperty("tauri.android.versionName", "1.0")
    }
    signingConfigs {
        create("release") {
            storeFile = file(signingProp("storeFile") ?: "../sous-release.keystore")
            storePassword = signingProp("storePassword")
            keyAlias = signingProp("keyAlias") ?: "sous"
            keyPassword = signingProp("keyPassword")
        }
    }
    buildTypes {
        getByName("debug") {
            manifestPlaceholders["usesCleartextTraffic"] = "true"
            isDebuggable = true
            isJniDebuggable = true
            isMinifyEnabled = false
            packaging {
                jniLibs.keepDebugSymbols.add("*/arm64-v8a/*.so")
                jniLibs.keepDebugSymbols.add("*/armeabi-v7a/*.so")
                jniLibs.keepDebugSymbols.add("*/x86/*.so")
                jniLibs.keepDebugSymbols.add("*/x86_64/*.so")
            }
        }
        getByName("release") {
            signingConfig = signingConfigs.getByName("release")
            optimization {
               enable = true
            }
            proguardFiles(
                *fileTree(".") {
                  include("**/*.pro")
                  exclude("build/**")
                }.files.toTypedArray()
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
    buildFeatures {
        buildConfig = true
    }

    // Понятное имя выходного APK: Sous-v0.1.0-arm64.apk (вместо app-universal-release.apk).
    // Когда Tauri запускается с --target aarch64, он собирает flavor "universal" (один .so),
    // поэтому ABI-фильтр у вывода пустой — берём целевую архитектуру из свойства `archList`
    // (Tauri прокидывает его как -ParchList=arm64, -PtargetList=aarch64).
    val requestedArch = (findProperty("archList") as? String)?.split(',')?.firstOrNull()?.trim()
    applicationVariants.all {
        val variantName = name
        outputs.all {
            val output = this as com.android.build.gradle.internal.api.BaseVariantOutputImpl
            val abi = output.getFilter(com.android.build.OutputFile.ABI)
            val rawAbi = abi ?: requestedArch ?: "universal"
            val shortAbi = when (rawAbi) {
                "arm64-v8a", "arm64" -> "arm64"
                "armeabi-v7a", "arm", "armv7" -> "armv7"
                "x86_64", "x64" -> "x64"
                "x86", "i686" -> "x86"
                else -> rawAbi
            }
            val buildType = if (variantName.contains("release", ignoreCase = true)) "release" else "debug"
            // Релизный APK называем коротко и понятно: Sous-v0.1.0-arm64.apk (без суффикса -release).
            output.outputFileName = if (buildType == "release") {
                "Sous-v${versionName}-${shortAbi}.apk"
            } else {
                "Sous-v${versionName}-${shortAbi}-debug.apk"
            }
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_1_8
    }
}

rust {
    rootDirRel = "../../../"
}

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.lifecycle:lifecycle-process:2.10.0")
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test.ext:junit:1.1.4")
    androidTestImplementation("androidx.test.espresso:espresso-core:3.5.0")
}

apply(from = file("tauri.build.gradle.kts"))