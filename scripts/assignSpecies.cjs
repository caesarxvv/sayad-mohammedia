const fs = require('fs');
const data = require('./species.json');

const CENTRAL = ['mohammedia','casablanca','skhirat','bouznika','temara','rabat','mehdia','kenitra','el jadida','safi','ain harrouda'];
function isCentral(hotspots) {
  const h = hotspots.join(' ').toLowerCase();
  return CENTRAL.some(c => h.includes(c));
}

const spotTerrains = {
  port_jetty: ['port','breakwater','rocky','reef','cliff','deep','tetrapod','pier','jetty','drop','boulder','crevice'],
  oued_mellah: ['estuary','lagoon','river','sandy','surf','mud','bay','channel','brackish','port','beach','trough'],
  yasmina: ['rock','reef','kelp','boulder','cliff','crevice','algae','plateau','slab','foam'],
  la_siesta: ['cove','sheltered','mixed','sand','rock','bay'],
  sablettes: ['surf','sandy','beach','sandbar','trough','baïne','wash','foam'],
  pont_blondin: ['point','rocky','surf','estuary','river','mouth','headland'],
  ain_harrouda: ['rock','reef','kelp','boulder','cliff','crevice','algae','plateau','slab','foam'],
  el_mansouria: ['reef','sand','channel','rock','plate','drop'],
};

const PELAGIC_CATS = /pelagic|schooling|mullet/i;

const db = data.map(d => ({
  id: d.fields.ID,
  habitat: (d.fields.Habitat||'').toLowerCase(),
  hotspots: (d.fields.Hotspots||'').split(',').map(x=>x.trim()),
  category: d.fields.Category||'',
  coast: d.fields.Coast||'',
}));

function matchesTerrain(spot, sp) {
  // exclude non-rod targets first
  if (/crustacean|shellfish|ray|shark/i.test(sp.category)) return false;
  const kws = spotTerrains[spot];
  if (kws.some(k => sp.habitat.includes(k))) return true;
  // pelagics/baitfish common to all
  if (PELAGIC_CATS.test(sp.category) && isCentral(sp.hotspots)) return true;
  if (/cephalopod/i.test(sp.category) && isCentral(sp.hotspots)) return true;
  // cephalopods/crustaceans for rocky/sandy spots
  // exclude non-rod targets (crustaceans, shellfish, rays, sharks) from spot fish scoring
  if (/crustacean|shellfish|ray|shark/i.test(sp.category)) return false;
  return false;
}

const result = {};
for (const spot of Object.keys(spotTerrains)) {
  const ids = [];
  for (const sp of db) {
    if (!isCentral(sp.hotspots)) continue;
    if (matchesTerrain(spot, sp)) ids.push(sp.id);
  }
  // dedup
  result[spot] = [...new Set(ids)];
}

// print counts
for (const k of Object.keys(result)) console.log(k, result[k].length, result[k].join(', '));
fs.writeFileSync('scripts/spotSpeciesMap.json', JSON.stringify(result, null, 2));
