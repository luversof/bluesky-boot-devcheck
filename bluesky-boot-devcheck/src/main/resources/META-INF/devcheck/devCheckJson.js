/* JSON helpers shared by the dev-check pages (jsonView, propertiesView). */

// JSON.parse rounds integers above 2^53, so a Java long id would be shown wrong.
// Those are kept as BigInt; older browsers without source text access keep the rounded number.
function parseJson(text) {
  return JSON.parse(text, function (key, value, context) {
    return typeof value === "number" && !Number.isSafeInteger(value) &&
      context && /^-?\d+$/.test(context.source || "") ? BigInt(context.source) : value;
  });
}

// JSON.stringify that also writes the BigInt values of parseJson, as plain numbers
function toJson(value, indent) {
  return JSON.stringify(value, function (key, v) {
    return typeof v === "bigint" ? JSON.rawJSON(String(v)) : v;
  }, indent);
}

// value -> flat map of "a.b.c" -> display string; deeper than depth is shown as JSON
function flattenJson(value, prefix, depth, out) {
  out = out || {};
  if (value === null || typeof value !== "object") { out[prefix] = String(value); return out; }
  if (Array.isArray(value)) { out[prefix] = toJson(value); return out; }
  var keys = Object.keys(value);
  if (!keys.length) { out[prefix] = "{}"; return out; }
  if (depth <= 0) { out[prefix] = toJson(value); return out; }
  keys.forEach(function (k) { flattenJson(value[k], prefix ? prefix + "." + k : k, depth - 1, out); });
  return out;
}
