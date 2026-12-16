const fs = require('fs');
const map = require('./spotSpeciesMap.json');
const spotOrder = ['port_jetty','oued_mellah','yasmina','la_siesta','sablettes','pont_blondin','ain_harrouda','el_mansouria'];

let src = fs.readFileSync('src/data/mohammediaSpots.js','utf8');
let i = 0;
src = src.replace(/species: \[[^\]]*\]/g, () => {
  const spot = spotOrder[i++];
  const arr = map[spot];
  return 'species: ' + JSON.stringify(arr);
});
fs.writeFileSync('src/data/mohammediaSpots.js', src);
console.log('replaced', i);
