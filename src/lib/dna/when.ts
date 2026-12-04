/**
 * Safe `when` grammar for marker rules (port of scripts/dna/build-markers.mjs; keep the two in step). Never eval.
 *   expr := and ( 'or' and )*
 *   and  := not ( 'and' not )*
 *   not  := 'not' not | '(' expr ')' | cmp
 *   cmp  := IDENT ( '>=' | '<=' | '==' | '!=' | '>' | '<' ) NUMBER
 * Variables come from a whitelist (global names plus the marker's own `whenVars`); anything else fails to parse.
 */

export type WhenAst =
  | { t: 'or' | 'and'; a: WhenAst; b: WhenAst }
  | { t: 'not'; a: WhenAst }
  | { t: 'cmp'; v: string; op: '>=' | '<=' | '==' | '!=' | '>' | '<'; n: number };

export const GLOBAL_WHEN_VARS = ['copies', 'e4copies', 'e2copies', 'slowCopies', 'aboNonOCopies', 'compoundFvlPt'];

const CMP_OPS = ['>=', '<=', '==', '!=', '>', '<'];

export function parseWhen(src: string, allowedVars: ReadonlySet<string>): WhenAst {
  const toks: string[] = [];
  const re = /\s*(>=|<=|==|!=|>|<|\(|\)|-?\d+(?:\.\d+)?|[A-Za-z_][A-Za-z0-9_]*)/y;
  let pos = 0;
  while (pos < src.length) {
    if (/^\s*$/.test(src.slice(pos))) break;
    re.lastIndex = pos;
    const m = re.exec(src);
    if (!m) throw new Error(`unexpected character at ${pos} in "${src}"`);
    toks.push(m[1]);
    pos = re.lastIndex;
  }
  let i = 0;
  const peek = () => toks[i];
  const next = () => toks[i++];
  const expr = (): WhenAst => { let n = and(); while (peek() === 'or') { next(); n = { t: 'or', a: n, b: and() }; } return n; };
  const and = (): WhenAst => { let n = not(); while (peek() === 'and') { next(); n = { t: 'and', a: n, b: not() }; } return n; };
  const not = (): WhenAst => {
    if (peek() === 'not') { next(); return { t: 'not', a: not() }; }
    if (peek() === '(') { next(); const n = expr(); if (next() !== ')') throw new Error(`missing ")" in "${src}"`); return n; }
    return cmp();
  };
  const cmp = (): WhenAst => {
    const v = next();
    if (v === undefined || !/^[A-Za-z_]/.test(v) || v === 'and' || v === 'or' || v === 'not') throw new Error(`expected variable, got "${v}" in "${src}"`);
    if (!allowedVars.has(v)) throw new Error(`unknown variable "${v}" in "${src}"`);
    const op = next();
    if (!CMP_OPS.includes(op)) throw new Error(`expected comparison after "${v}" in "${src}"`);
    const n = next();
    if (n === undefined || !/^-?\d/.test(n)) throw new Error(`expected number after "${op}" in "${src}"`);
    return { t: 'cmp', v, op: op as '>=' | '<=' | '==' | '!=' | '>' | '<', n: Number(n) };
  };
  if (!toks.length) throw new Error('empty expression');
  const ast = expr();
  if (i < toks.length) throw new Error(`trailing token "${toks[i]}" in "${src}"`);
  return ast;
}

/** A variable that is missing from `vars` makes its comparison false (never "normal by default"). */
export function evalWhen(ast: WhenAst, vars: Readonly<Record<string, number>>): boolean {
  switch (ast.t) {
    case 'or': return evalWhen(ast.a, vars) || evalWhen(ast.b, vars);
    case 'and': return evalWhen(ast.a, vars) && evalWhen(ast.b, vars);
    case 'not': return !evalWhen(ast.a, vars);
    default: {
      const x = vars[ast.v];
      if (typeof x !== 'number' || Number.isNaN(x)) return false;
      switch (ast.op) {
        case '>=': return x >= ast.n;
        case '<=': return x <= ast.n;
        case '==': return x === ast.n;
        case '!=': return x !== ast.n;
        case '>': return x > ast.n;
        default: return x < ast.n;
      }
    }
  }
}

/** Variable names used by an expression (for "are all inputs available?" checks). */
export function whenVarsUsed(ast: WhenAst, out: Set<string> = new Set()): Set<string> {
  if (ast.t === 'cmp') out.add(ast.v);
  else { whenVarsUsed(ast.a, out); if (ast.t !== 'not') whenVarsUsed(ast.b, out); }
  return out;
}
