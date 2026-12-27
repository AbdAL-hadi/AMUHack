// Match only published reference records with a sufficiently specific visible
// product name and compatible package size. Never extrapolate a listing price.
const normalize = value => String(value ?? '').normalize('NFKD')
  .replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g,'').toLowerCase()
  .replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const sizePattern = /(\d+(?:\.\d+)?)\s*(kg|ml|g|l)\b/i;
const sizeValue = (value,unit) => {
  const n = Number(value), u = String(unit ?? '').toLowerCase();
  if (!Number.isFinite(n) || n <= 0 || !['g','kg','ml','l'].includes(u)) return null;
  return {value:n*(['kg','l'].includes(u)?1000:1),unit:['g','kg'].includes(u)?'g':'ml'};
};
const withoutSize = value => normalize(String(value ?? '').replace(sizePattern,' '));

export function matchTeamPrice(recognition,records) {
  if (!recognition.recognized || recognition.confidence < 0.7 || !recognition.productName) return null;
  const detected = normalize(recognition.productName);
  const bare = withoutSize(recognition.productName);
  const size = sizeValue(recognition.estimatedSize?.value,recognition.estimatedSize?.unit);
  const matches = records.filter(record => {
    const price = record.priceRange;
    if (price?.currency !== 'ILS' || !Number.isFinite(price.min) || !Number.isFinite(price.max) || price.min<0 || price.max<price.min) return false;
    const names = [record.name?.en,record.name?.ar].filter(Boolean);
    const exact = names.some(name=>normalize(name)===detected);
    // Do not match a generic keyword such as "soap" or "olive oil" to a
    // particular SKU; require the full name apart from the package size.
    const named = names.some(name=>withoutSize(name)===bare);
    if (!exact && !named) return false;
    if (!record.size) return exact;
    const parsed = record.size.match(sizePattern);
    if (!parsed) return exact; // dimensions must be included in the full name
    const expected = sizeValue(parsed[1],parsed[2]);
    return Boolean(expected && size && expected.unit===size.unit && Math.abs(expected.value-size.value)<0.001);
  });
  if (matches.length !== 1) return null;
  const record = matches[0];
  return {
    recognition,
    pricing:{min:record.priceRange.min,max:record.priceRange.max,currency:'ILS',matchType:'published_reference',confidence:record.confidence},
    matchedProduct:{id:record.id,nameEn:record.name.en,nameAr:record.name.ar,source:record.sources?.[0],lastVerified:record.lastVerified,region:record.region,confidence:record.confidence},
    message:'Published listing reference; not a representative market survey.',
  };
}
