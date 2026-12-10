const assert=require('node:assert/strict');
const {parse}=require('./ajc_importer.user.js');
// Synthetic metadata, not an actual Archive item.
const fixture={metadata:{identifier:'synthetic-unumbered',collection:'aadamjacobs',creator:'Example Artist',date:'1995-01-01',publicdate:'2025-01-01',title:'Example Artist Live at Other Hall 1995-01-01',description:'Example Artist<br>Example Hall<br>Chicago, IL<br>January 1, 1995<br>Source: cassette<br>Transfer: WAV',venue:'Example Hall'},files:[{source:'original',name:'track01.flac',title:'Example Song',track:'1',length:'120'}]};
const warnings=parse(fixture).warnings;
assert(warnings.some(w=>w.message.startsWith('Venue differs:')&&w.severity==='error'&&w.required));
assert(warnings.some(w=>w.message.startsWith('Multiple venue/header lines:')&&w.severity==='warning'&&!w.required));
assert(warnings.some(w=>w.message==='No AJC number found.'&&w.severity==='info'&&!w.required));
assert(!warnings.some(w=>w.severity==='info'&&w.required));
const uncertain=parse({...fixture,files:[{...fixture.files[0],name:'song.flac',track:''}]}).warnings;
assert(uncertain.some(w=>w.message.startsWith('No reliable track order.')&&w.severity==='warning'&&w.required));
console.log('PASS: warning severity, retained ambiguous header warnings and independent acknowledgement rules.');
