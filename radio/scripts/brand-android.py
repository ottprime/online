from pathlib import Path
import shutil
res=Path('android/app/src/main/res')
for f in res.rglob('*.png'):
 if f.name=='splash.png':shutil.copyfile('assets/splash.png',f)
 elif f.name=='ic_launcher_foreground.png':shutil.copyfile('assets/icon-foreground.png',f)
 elif f.name in ['ic_launcher.png','ic_launcher_round.png']:shutil.copyfile('assets/icon-only.png',f)
for f in res.glob('values*/styles.xml'):
 t=f.read_text()
 if 'Theme.SplashScreen' in t and 'windowSplashScreenAnimatedIcon' not in t:
  t=t.replace('parent="Theme.SplashScreen">','parent="Theme.SplashScreen"><item name="windowSplashScreenAnimatedIcon">@android:color/transparent</item>')
  f.write_text(t)
