"""Assemble the universal OTTPrime debug variant only inside an isolated CI checkout."""
import os,re
from pathlib import Path
import xml.etree.ElementTree as ET
assert os.environ.get('GITHUB_ACTIONS')=='true'
tv=Path('clients/android-tv')
phone=Path('clients/android-mobile')
def edit(p,old,new):
 s=p.read_text()
 assert old in s,(p,old)
 p.write_text(s.replace(old,new,1))
settings=tv/'settings.gradle.kts'
edit(settings,'dependencyResolutionManagement {','''dependencyResolutionManagement {
    versionCatalogs { create("touchLibs") { from(files("../android-mobile/gradle/libs.versions.toml")) } }
''')
with settings.open('a') as f:f.write('\ninclude(":touch")\nproject(":touch").projectDir = file("../android-mobile/app")\n')
p=tv/'app/build.gradle.kts'
edit(p,'applicationId = "app.ottprime.tv"','applicationId = "app.ottprime.player"')
edit(p,'dependencies {','dependencies {\n    implementation(project(":touch"))')
edit(p,'kotlin.srcDir("../../radio-shared/src/main/java")','// The touch module supplies shared radio classes.')
p=phone/'app/build.gradle.kts'
s=p.read_text()
deps=s[s.index('dependencies {'):].replace('libs.','touchLibs.').replace('baselineProfile(project(":baselineprofile"))','')
p.write_text('''plugins {
    alias(libs.plugins.android.library)
    alias(libs.plugins.compose.compiler)
}
val playStore = false
android {
    namespace = "tv.own.owntv.mobile"
    compileSdk { version = release(37) }
    defaultConfig {
        minSdk = 26
        buildConfigField("int", "VERSION_CODE", System.getenv("VERSION_CODE") ?: "1")
        buildConfigField("String", "VERSION_NAME", "\\""+(System.getenv("VERSION_NAME") ?: "0.1.0")+"\\"")
        for (flag in listOf("BETA","DEV_TOOLS","DIAGNOSTIC_BUILD","SELF_UPDATE","RADIO")) {
            buildConfigField("boolean",flag,(flag == "RADIO" || flag == "DIAGNOSTIC_BUILD").toString())
        }
        buildConfigField("String","TMDB_EDGE_KEY","\\"\\"")
    }
    buildFeatures { compose = true; buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
'''+deps)
# AGP's library source-set bridge cannot cast the Kotlin DSL receiver.
# Stage only the radio sources in the standard layout of this disposable checkout.
import shutil
for source,kind in [(phone/'app/src/radio/java','java'),(Path('clients/radio-shared/src/main/java'),'java'),(phone/'app/src/radio/res','res')]:
 for original in source.rglob('*'):
  if not original.is_file():continue
  dest=phone/'app/src/main'/kind/original.relative_to(source)
  if dest.exists():
   if dest.read_bytes()==original.read_bytes():continue
   if kind=='res' and dest.parent.name.startswith('values'):
    dest=dest.with_name('radio_'+dest.name)
   else:raise ValueError(f'Radio source conflict: {dest}')
  dest.parent.mkdir(parents=True,exist_ok=True)
  shutil.copyfile(original,dest)
src='app/src/main/java/tv/own/owntv' 
app=phone/src/'mobile/OwnTVMobileApp.kt'
edit(app,'class OwnTVMobileApp :','open class OwnTVMobileApp :')
edit(app,'super.onCreate()','super.onCreate()\n        if (!DeviceRoute.mobile(this)) return')
edit(app,'super.onTrimMemory(level)','super.onTrimMemory(level)\n        if (!DeviceRoute.mobile(this)) return')
(app.parent/'DeviceRoute.kt').write_text('''package tv.own.owntv.mobile

import android.content.Context
import android.content.pm.PackageManager
import android.content.res.Configuration

object DeviceRoute {
    fun mobile(context: Context): Boolean {
        val pm = context.packageManager
        val mode = context.resources.configuration.uiMode and Configuration.UI_MODE_TYPE_MASK
        return mode != Configuration.UI_MODE_TYPE_TELEVISION &&
            !pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK) &&
            !pm.hasSystemFeature(PackageManager.FEATURE_TELEVISION) &&
            pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN)
    }
}
''')
p=tv/src/'OwnTVApp.kt'
edit(p,'class OwnTVApp : Application(), SingletonImageLoader.Factory, androidx.work.Configuration.Provider','class OwnTVApp : tv.own.owntv.mobile.OwnTVMobileApp(), SingletonImageLoader.Factory')
edit(p,'override fun onCreate() {','''override fun onCreate() {
        if (tv.own.owntv.mobile.DeviceRoute.mobile(this)) {
            super.onCreate()
            return
        }''')
for call in ['startActivity(intent)', 'startActivity(intent, options)']:
 edit(p,'tv.own.owntv.features.pip.startAsHandOff(intent) { super.'+call.replace('intent','it')+' }','''if (tv.own.owntv.mobile.DeviceRoute.mobile(this)) super.'''+call+'''
        else tv.own.owntv.features.pip.startAsHandOff(intent) { super.'''+call.replace('intent','it')+' }')
edit(p,'super.onTrimMemory(level)','super.onTrimMemory(level)\n        if (tv.own.owntv.mobile.DeviceRoute.mobile(this)) return')
p=tv/'app/src/main/res/values/ottprime_brand.xml'
edit(p,'OTTPrime TV','OTTPrime')
ns='http://schemas.android.com/apk/res/android'
ET.register_namespace('android',ns)
ET.register_namespace('tools','http://schemas.android.com/tools')
a='{'+ns+'}'
for folder in [phone,tv]:
 p=folder/'app/src/main/AndroidManifest.xml'
 doc=ET.parse(p)
 application=doc.find('application')
 if folder==phone:
  application.attrib.clear()
  # A phone-only library must not remove TV permissions supplied by the host.
  for perm in doc.findall('uses-permission'):
   if perm.get(a+'name','').startswith('com.android.providers.tv.permission.'):
    doc.getroot().remove(perm)
  for entry in list(application):
   if entry.tag=='provider' and entry.get(a+'name')=='androidx.startup.InitializationProvider':
    application.remove(entry)
   if entry.tag=='provider' and entry.get(a+'name')=='androidx.core.content.FileProvider':
    entry.set(a+'name','tv.own.owntv.mobile.ShareProvider')
 for activity in application.findall('activity'):
  if not activity.get(a+'name','').startswith('.MainActivity'):continue
  if folder==phone:
   activity.set(a+'exported','false')
   for f in activity.findall('intent-filter'):activity.remove(f)
  else:
   activity.set(a+'name','.Entry'+activity.get(a+'name')[1:])
   activity.set(a+'theme','@android:style/Theme.NoDisplay')
   activity.set(a+'noHistory','true')
   activity.set(a+'launchMode','standard')
 if folder==tv:
  ET.SubElement(application,'activity',{a+'name':'.MainActivity',a+'exported':'false',a+'theme':'@style/Theme.OwnTV.Starting.Eggshell',a+'launchMode':'singleTop',a+'supportsPictureInPicture':'true',a+'configChanges':'keyboard|keyboardHidden|navigation|screenSize|smallestScreenSize|screenLayout|orientation|uiMode|density|colorMode',a+'windowSoftInputMode':'adjustPan'})
 doc.write(p,encoding='utf-8')
p=phone/src/'mobile/ShareProvider.kt'
p.write_text('package tv.own.owntv.mobile\nclass ShareProvider : androidx.core.content.FileProvider()\n')
edit(app,'AppIconSwitcher.mainActivityClass = MainActivity::class.java.name','AppIconSwitcher.mainActivityClass = "tv.own.owntv.EntryMainActivity"')
edit(tv/src/'OwnTVApp.kt','AppIconSwitcher.mainActivityClass = MainActivity::class.java.name','AppIconSwitcher.mainActivityClass = EntryMainActivity::class.java.name')
p=tv/'app/src/debug/java/tv/own/owntv/EntryMainActivity.kt'
p.parent.mkdir(parents=True,exist_ok=True)
p.write_text('''package tv.own.owntv
import android.app.Activity
import android.content.Intent
import android.os.Bundle
import tv.own.owntv.mobile.DeviceRoute
open class EntryMainActivity : Activity() {
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val target = if (DeviceRoute.mobile(this)) tv.own.owntv.mobile.MainActivity::class.java else MainActivity::class.java
        val launch = Intent(this, target)
        if (intent.action == Intent.ACTION_VIEW && intent.data?.scheme == "ottprime") {
            launch.setAction(Intent.ACTION_VIEW).setData(intent.data)
        }
        startActivity(launch)
        finish()
    }
}
''' + ''.join('class '+node.get(a+'name')[1:]+' : EntryMainActivity()\n' for node in application.findall('activity') if node.get(a+'name','').startswith('.EntryMainActivity') and node.get(a+'name')!='.EntryMainActivity'))


# Never offer either standalone APK to the combined debug installation.
edit(app,'CoreBuildInfo.releaseAssetMarker = "OTTPrime-Mobile"','CoreBuildInfo.releaseAssetMarker = "OTTPrime-Player"')
edit(tv/src/'OwnTVApp.kt','tv.own.owntv.core.CoreBuildInfo.selfUpdate = BuildConfig.SELF_UPDATE','tv.own.owntv.core.CoreBuildInfo.selfUpdate = BuildConfig.SELF_UPDATE && !BuildConfig.DEBUG')
edit(tv/src/'features/autostart/AutoStartReceiver.kt','val trigger = when (intent.action)', 'if (tv.own.owntv.mobile.DeviceRoute.mobile(context)) return\n        val trigger = when (intent.action)')
