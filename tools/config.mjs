export const config = {
  entryPoints: ['src/main.ts'],bundle:true,format:'iife',target:'es2020',outfile:'dist/game.js',
  loader:{'.woff2':'dataurl','.webp':'dataurl','.png':'dataurl','.mesh':'binary','.glb':'binary','.form':'binary','.fold':'binary','.lod':'binary','.drape':'binary','.sleeve':'binary','.sculpt':'binary','.css':'text'}, charset:'utf8',logLevel:'warning',
}
