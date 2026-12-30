"""Check the package actually produced by Gradle, including both UI entry points."""
from pathlib import Path
import subprocess as sp
import os,sys,xml.etree.ElementTree as ET,zipfile
kind=sys.argv[1]
folder='clients/android-tv' if kind=='tv' else 'navi/android'
paths=list(Path(folder,'app/build/outputs/apk').rglob('*.apk'))
assert len(paths)==1,paths
apk=paths[0]
sdk=Path(os.environ['ANDROID_HOME'])
analyzer=sdk/'cmdline-tools/latest/bin/apkanalyzer'
manifest=ET.fromstring(sp.check_output([analyzer,'manifest','print',apk]))
android='{http://schemas.android.com/apk/res/android}'
app=manifest.find('application')
activities={node.get(android+'name'):node for node in app.findall('activity')}
launchers=set()
for name,node in activities.items():
 for f in node.findall('intent-filter'):
  if any(k.get(android+'name')=='android.intent.action.MAIN' for k in f.findall('action')):
   for k in f.findall('category'):
    if k.get(android+'name') in ['android.intent.category.LAUNCHER','android.intent.category.LEANBACK_LAUNCHER'] and node.get(android+'enabled','true')!='false':
     launchers.add(name)
if kind=='tv':
 assert manifest.get('package')=='app.ottprime.player'
 assert launchers=={'tv.own.owntv.EntryMainActivity'},launchers
 for key in ['tv.own.owntv.MainActivity','tv.own.owntv.mobile.MainActivity']:
  assert activities[key].get(android+'exported')=='false',key
 assert any(r.get(android+'name')=='tv.own.owntv.extras.remote.RemoteActionReceiver' and r.get(android+'exported')=='false' for r in app.findall('receiver'))
else:
 assert manifest.get('package')=='app.ottprime.navi'
 assert launchers=={'app.ottprime.navi.ui.ModePicker'},launchers
 for key in ['app.ottprime.navi.ui.MainActivity','app.ottprime.star.StarLauncher','app.ottprime.star.PlayerActivity','app.ottprime.star.TvPlayerActivity']:
  assert key in activities,key
 with zipfile.ZipFile(apk) as z:
  for path in ['assets/www/index.html','assets/extension/manifest.json','assets/extension/player.html']:
   assert z.getinfo(path).file_size>0,path
print(f'Verified {manifest.get("package")} entry points in {apk.name} ({apk.stat().st_size/1048576:.1f} MiB)')
