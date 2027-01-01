// Called from desktop/ on GitHub runners. No signing or publishing credentials.
const fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),app='dist/apps'
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const config=read('electron-builder.json')
const arch=process.argv[2]
if(!['x64','arm64'].includes(arch))throw Error('Missing target CPU')
const pkg=read(app+'/electron-backend/package.json')
const source=read('package.json')
const dependencies={...pkg.dependencies}
for(const key of ['electron','electron-builder','nx','nx-electron'])delete dependencies[key]
for(const name of ['better-sqlite3'])dependencies[name]=source.dependencies[name]
for(const key of Object.keys(dependencies)){
 const v=dependencies[key]
 if(/^(workspace:|link:|file:)/.test(v))throw Error('Unresolved package: '+key)
}
const data={...config.extraMetadata,dependencies,version:source.version+'-beta.'+process.env.GITHUB_RUN_NUMBER,license:'MIT'}
for(const p of ['web/index.html','electron-backend/main.js','electron-backend/main.app.js','remote-control-web/browser/index.html']){
 if(!fs.existsSync(app+'/'+p))throw Error('Missing desktop asset '+p)
}
fs.writeFileSync(app+'/package.json',JSON.stringify(data,null,2))
config.directories={app,output:'dist/executables',buildResources:root}
config.files=['electron-backend/**/*','web/**/*','remote-control-web/**/*','!**/*.map','!electron-backend/native/**/*','!electron-backend/package.json']
config.extraResources=[{from:'LICENSE.md',to:'LICENSE-MIT.txt'},{from:'NOTICE.md',to:'NOTICE.md'},{from:'dist/apps/electron-backend/workers',to:'workers'}]
config.electronVersion=read('node_modules/electron/package.json').version
config.publish=null
config.mac.target=[{target:'dmg',arch:[arch]}]
config.win.target=[{target:'nsis',arch:['x64']}]
delete config.nsis.include
delete config.dmg.background
config.dmg.writeUpdateInfo=false
config.win.icon=config.mac.icon=config.dmg.icon=path.resolve('dist/icon.png')
config.afterPack=path.resolve('tools/packaging/electron-after-pack.cjs')
require(path.join(root,'node_modules/sharp'))('../star/brand/ottprime.png').resize(1024,1024,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).png().toFile('dist/icon.png').then(()=>{
 fs.writeFileSync('dist/ottprime-builder.json',JSON.stringify(config,null,2))
})
