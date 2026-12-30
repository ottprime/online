"""Prepare the combined debug build inside a clean GitHub Actions checkout."""
from pathlib import Path
import re, os, shutil
import xml.etree.ElementTree as ET
assert os.environ.get('GITHUB_ACTIONS')=='true'
star=Path('star/android/app')
nav=Path('navi/android')
def edit(p,old,new):
 s=p.read_text()
 assert old in s,(p,old)
 p.write_text(s.replace(old,new,1))
shutil.copyfile('star/android/gradle/wrapper/gradle-wrapper.properties',nav/'gradle/wrapper/gradle-wrapper.properties')
shutil.copyfile('star/android/gradle/wrapper/gradle-wrapper.jar',nav/'gradle/wrapper/gradle-wrapper.jar')
edit(nav/'settings.gradle','google()\n        mavenCentral()\n    }',"""google()
        mavenCentral()
        maven { url = uri('https://maven.mozilla.org/maven2/'); content { includeGroupByRegex 'org[.]mozilla.*' } }
    }""")
with (nav/'settings.gradle').open('a') as f:f.write("\ninclude ':star'\nproject(':star').projectDir = file('../../star/android/app')\n")
edit(nav/'build.gradle',"version '8.9.1' apply false","version '9.5.1' apply false\n    id 'com.android.library' version '9.5.1' apply false")
with (nav/'gradle.properties').open('a') as f:f.write('\nandroid.newDsl=false\nandroid.builtInKotlin=false\n')
app=nav/'app/build.gradle'
for folder in ('java','jniLibs','assets'):
 edit(app,"ffmpegOutput.map { it.dir('"+folder+"') }","ffmpegOutput.get().dir('"+folder+"').asFile")
edit(app,'compileSdk 36','compileSdk { version = release(37) { minorApiLevel = 2 } }')
edit(app,"applicationId 'app.ottprime.navi'","applicationId 'app.ottprime.navi'\n        missingDimensionStrategy 'form', 'mobile'")
edit(app,"implementation project(':backend')","implementation project(':backend')\n    implementation project(':star')")
edit(app,"noCompress 'js'", """ignoreAssetsPattern = '!.svn:!.git:!.ds_store:!*.scc:.*:!CVS:!thumbs.db:!picasa.ini:!*~'
        noCompress 'wasm', 'js'""")
p=star/'build.gradle'
s=p.read_text().replace('com.android.application','com.android.library').replace('rootProject.projectDir.parentFile','projectDir.parentFile.parentFile')
s=re.sub(r'(?m)^ +(?:applicationId |targetSdk |versionName |versionCode |debug \{ applicationIdSuffix ).*\n','',s)
s=s[:s.index('    splits {')]+s[s.index('    buildTypes {'):]
p.write_text(s)
ns='http://schemas.android.com/apk/res/android'
ET.register_namespace('android',ns)
a='{'+ns+'}'
for form in ['main','mobile']:
 p=star/'src'/form/'AndroidManifest.xml'
 doc=ET.parse(p)
 application=doc.find('application')
 application.attrib.clear()
 for entry in application.findall('activity'):
  if entry.get(a+'name')=='.StarLauncher':
   for i in entry.findall('intent-filter'):entry.remove(i)
   entry.set(a+'exported','false')
  if entry.get(a+'name')=='.PlayerActivity':
   entry.set(a+'theme','@style/Player')
   entry.set(a+'exported','false')
 doc.write(p,encoding='utf-8')
p=nav/'app/src/main/AndroidManifest.xml'
doc=ET.parse(p)
application=doc.find('application')
activity=next(x for x in application.findall('activity') if x.get(a+'name')=='.ui.MainActivity')
picker=ET.SubElement(application,'activity',{a+'name':'.ui.ModePicker',a+'exported':'true',a+'theme':'@android:style/Theme.Material.NoActionBar'})
for f in activity.findall('intent-filter'):
 if any(x.get(a+'name')=='android.intent.action.MAIN' for x in f.findall('action')):
  activity.remove(f)
  picker.append(f)
assert len(picker.findall('intent-filter'))==2
doc.write(p,encoding='utf-8')

