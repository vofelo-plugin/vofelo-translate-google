// Keep each encoded GET below the host limit. Split at whitespace or punctuation
// when possible, and never cut a surrogate pair or a percent-encoded character.
function splitText(text, limit) {
    const parts = [];
    let start = 0;
    while (start < text.length) {
        let end = start, boundary = start, length = 0;
        for (const char of text.slice(start)) {
            length += encodeURIComponent(char).length;
            if (length > limit) break;
            end += char.length;
            if (/[\s。！？.!?]/.test(char)) boundary = end;
        }
        if (end === start || parts.length === 16) throw Error("Translation input too long");
        if (end < text.length && boundary > start) end = boundary;
        const chunk = text.slice(start, end);
        const content = chunk.trimEnd();
        parts.push({ content, separator: chunk.slice(content.length) });
        start = end;
    }
    return parts;
}

function translatedSegments(data, entry) {
    const segments = data?.[0];
    if (!Array.isArray(segments)) throw Error("Missing translation");
    let text = "";
    for (const row of segments) {
        if (!Array.isArray(row)) throw Error("Invalid translation segment");
        if (typeof row[0] === "string") text += row[0];
        // dt=rm appends a separate row for target and source pronunciation.
        else if (!entry || row[0] !== null || row[1] !== null || row.length < 4)
            throw Error("Invalid translation segment");
        if (entry && typeof row[3] === "string" && row[3].trim())
            entry.phonetic = row[3].trim();
    }
    if (!text.trim()) throw Error("Empty translation");
    return text;
}

function examples(data) {
    const items = new Set();
    const entities = { amp: "&", quot: '"', apos: "'", "#39": "'", lt: "<", gt: ">", nbsp: " " };
    function add(value) {
        if (typeof value !== "string" || items.size >= 3) return;
        const line = value.replace(/<\/?(?:b|i|em|strong)>/gi, "")
            .replace(/&(amp|quot|apos|#39|lt|gt|nbsp);/g, (_, key) => entities[key])
            .replace(/\s+/g, " ").trim();
        if (line && line.length <= 1024) items.add(line);
    }
    const list = value => Array.isArray(value) ? value : [];
    for (const row of list(data?.[13]?.[0])) add(list(row)[0]);
    for (const group of list(data?.[12]))
        for (const row of list(group?.[1])) add(list(row)[2]);
    return [...items];
}

function senses(data) {
    const groups = [];
    for (const group of Array.isArray(data?.[1]) ? data[1] : []) {
        if (!Array.isArray(group)) continue;
        const terms = Array.isArray(group[1]) ? group[1] : [];
        const alternatives = Array.isArray(group[2]) ? group[2].map(item => Array.isArray(item) ? item[0] : null) : [];
        const meanings = [...new Set([...terms, ...alternatives]
            .filter(item => typeof item === "string").map(item => item.trim())
            .filter(item => item && item.length <= 256))].slice(0, 6);
        if (meanings.length) groups.push({ partOfSpeech: typeof group[0] === "string" ? group[0].trim() : "", meanings });
        if (groups.length === 6) break;
    }
    return groups;
}

export async function translate(ctx, input) {
    if (!input.text.trim() || !input.from || !input.to || input.to === "auto") {
        throw Error("Invalid translation request");
    }
    const word = input.text.trim();
    const single = word.length <= 96 && /^[\p{L}\p{M}]+(?:['’‐‑-][\p{L}\p{M}]+)*$/u.test(word);
    const extra = single ? "&dt=rm&dt=ex&dt=md&dt=bd&hl=" + encodeURIComponent(input.to) : "";
    const prefix = "https://translate.google.com/translate_a/single?client=gtx&dt=t" + extra +
        "&sl=" + encodeURIComponent(input.from) + "&tl=" + encodeURIComponent(input.to) + "&q=";
    const chunks = splitText(single ? word : input.text, Math.min(6000, 8191 - prefix.length));
    const result = { text: "" };
    for (const { content, separator } of chunks) {
        if (content) {
            const { data } = await ctx.http.json({ method: "GET", url: prefix + encodeURIComponent(content) });
            result.text += translatedSegments(data, single ? result : null);
            if (single) {
                const lines = examples(data);
                if (lines.length) {
                    result.examples = lines;
                    result.sentences = lines.map(source => ({ source }));
                }
                if (result.phonetic) result.pronunciations = [{ symbol: result.phonetic }];
                const groups = senses(data);
                if (groups.length) result.senses = groups;
            }
            if (!result.detectedLanguage && typeof data?.[2] === "string") result.detectedLanguage = data[2];
        }
        result.text += separator;
    }
    return result;
}
