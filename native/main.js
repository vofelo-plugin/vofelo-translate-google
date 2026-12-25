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

function translatedSegments(data) {
    const segments = data?.[0];
    if (!Array.isArray(segments)) throw Error("Missing translation");
    let text = "";
    for (const row of segments) {
        if (!Array.isArray(row) || typeof row[0] !== "string") throw Error("Invalid translation segment");
        text += row[0];
    }
    if (!text.trim()) throw Error("Empty translation");
    return text;
}

export async function translate(ctx, input) {
    if (!input.text.trim() || !input.from || !input.to || input.to === "auto") {
        throw Error("Invalid translation request");
    }
    const prefix = "https://translate.google.com/translate_a/single?client=gtx&dt=t&sl=" +
        encodeURIComponent(input.from) + "&tl=" + encodeURIComponent(input.to) + "&q=";
    const chunks = splitText(input.text, Math.min(6000, 8191 - prefix.length));
    let text = "";
    for (const { content, separator } of chunks) {
        if (content) {
            const { data } = await ctx.http.json({ method: "GET", url: prefix + encodeURIComponent(content) });
            text += translatedSegments(data);
        }
        text += separator;
    }
    return { text };
}
