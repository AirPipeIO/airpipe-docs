// domutils 4 fixes six advisories that have no fix in version 3. It also stopped exporting the
// node checks below, which css-select 5 and cheerio-select 2 still call. cheerio needs both to
// build the search index. Remove this package, and its lines in package.json, once cheerio
// itself depends on domutils 4.
export * from "domutils-4";
export { hasChildren, isCDATA, isComment, isDocument, isTag, isText } from "domhandler";
