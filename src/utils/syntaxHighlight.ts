export type TokenKind = "plain" | "keyword" | "string" | "number" | "comment" | "fn" | "const";

export interface CodeToken {
  text: string;
  kind: TokenKind;
}

const KEYWORDS = new Set([
  "local",
  "const",
  "let",
  "var",
  "function",
  "return",
  "if",
  "then",
  "else",
  "end",
  "for",
  "while",
  "in",
  "do",
  "async",
  "await",
  "import",
  "export",
  "from",
  "def",
  "class",
  "try",
  "catch",
  "throw",
  "new",
  "true",
  "false",
  "null",
  "nil",
  "None",
  "upstream",
  "server",
  "location",
  "proxy_pass",
  "least_conn",
  "SELECT",
  "FROM",
  "WHERE",
  "INSERT",
  "INTO",
  "UPDATE",
  "INDEX",
  "CREATE",
  "TABLE",
  "ON",
  "AND",
  "OR",
]);

const CONSTANTS = new Set(["KEYS", "ARGV", "HTTP", "HTTPS", "REDIS", "JSON", "ENV"]);

export const SYNTAX_COLORS: Record<TokenKind, string> = {
  plain: "#F2F0EA",
  keyword: "#E28A62",
  string: "#7FB8AA",
  number: "#E2C282",
  comment: "#7E858E",
  fn: "#8AC4B6",
  const: "#E2C282",
};

/**
 * Lightweight, zero-dependency syntax tokenizer tailored to Lua, TS/JS,
 * Python, Go, SQL, NGINX, and config snippets in Editorial Studio colors.
 */
export function tokenizeCodeLine(line: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  const regex =
    /(--.*$|\/\/.*$|#.*$)|("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|`(?:\\.|[^`])*`)|(\b\d+(?:\.\d+)*(?:ms|s|m|h|k|mb|gb|%)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b(?=\s*\())|(\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ text: line.slice(lastIndex, match.index), kind: "plain" });
    }

    const [full, comment, str, num, fnName, ident] = match;
    if (comment) {
      tokens.push({ text: full, kind: "comment" });
    } else if (str) {
      tokens.push({ text: full, kind: "string" });
    } else if (num) {
      tokens.push({ text: full, kind: "number" });
    } else if (fnName) {
      tokens.push({ text: full, kind: KEYWORDS.has(fnName) ? "keyword" : "fn" });
    } else if (ident) {
      if (KEYWORDS.has(ident)) {
        tokens.push({ text: full, kind: "keyword" });
      } else if (CONSTANTS.has(ident)) {
        tokens.push({ text: full, kind: "const" });
      } else {
        tokens.push({ text: full, kind: "plain" });
      }
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push({ text: line.slice(lastIndex), kind: "plain" });
  }

  return tokens;
}
