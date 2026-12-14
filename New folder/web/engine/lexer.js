/* =====================================================================
   Phase 01: Lexical Analysis (Scanner / Tokenizer)
   ===================================================================== */

(() => {
  'use strict';

  window.CompilerPhases = window.CompilerPhases || {};

  function tokenize(src, lang, lineStarts) {
    const { KEYWORDS, TYPES, makeSpan } = window.CompilerPhases.Spans;
    const tokens = [];
    const errors = [];
    let i = 0;
    const n = src.length;

    while (i < n) {
      const ch = src[i];
      const next = i + 1 < n ? src[i + 1] : '';

      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      if (ch === '/' && next === '/') {
        while (i < n && src[i] !== '\n') i++;
        continue;
      }

      if (ch === '/' && next === '*') {
        const startOffset = i;
        i += 2;
        let closed = false;
        while (i < n) {
          if (src[i] === '*' && src[i + 1] === '/') {
            i += 2;
            closed = true;
            break;
          }
          i++;
        }
        if (!closed) {
          errors.push({
            phase: '01',
            phaseName: 'Lexical',
            severity: 'error',
            message: 'Unterminated block comment (missing */)',
            span: makeSpan(lineStarts, startOffset, Math.min(n, startOffset + 2), { phase: '01', tokenType: 'COMMENT', label: 'Unterminated /*' })
          });
        }
        continue;
      }

      const startOffset = i;

      if (ch === '#') {
        while (i < n && src[i] !== '\n') i++;
        const lexeme = src.slice(startOffset, i).trim();
        const span = makeSpan(lineStarts, startOffset, startOffset + lexeme.length, {
          phase: '01',
          tokenType: 'PREPROCESSOR',
          label: `Preprocessor "${lexeme}"`
        });
        tokens.push({ id: `tok-${tokens.length}`, type: 'PREPROCESSOR', lexeme, span });
        continue;
      }

      if (ch === '"' || ch === "'") {
        const quote = ch;
        let closed = false;
        i++;
        while (i < n) {
          if (src[i] === '\n') break;
          if (src[i] === '\\' && i + 1 < n && src[i + 1] !== '\n') {
            i += 2;
          } else if (src[i] === quote) {
            i++;
            closed = true;
            break;
          } else {
            i++;
          }
        }
        const lexeme = src.slice(startOffset, i);
        const tokenType = quote === '"' ? 'STRING_LITERAL' : 'CHAR_LITERAL';
        const span = makeSpan(lineStarts, startOffset, i, {
          phase: '01',
          tokenType,
          label: `${quote === '"' ? 'String' : 'Char'} Literal ${lexeme}`
        });
        if (!closed) {
          errors.push({
            phase: '01',
            phaseName: 'Lexical',
            severity: 'error',
            message: `Unterminated ${quote === '"' ? 'string' : 'character'} literal`,
            span
          });
        }
        tokens.push({ id: `tok-${tokens.length}`, type: tokenType, lexeme, span });
        continue;
      }

      if (ch >= '0' && ch <= '9') {
        while (i < n && /[0-9a-fA-FxXbBoO._'uUlLfF]/.test(src[i])) i++;
        const lexeme = src.slice(startOffset, i);
        const isFloat = /[.eEpP]/.test(lexeme) && !/^0[xXbB]/.test(lexeme);
        const tokenType = isFloat ? 'FLOAT_LITERAL' : 'INTEGER_LITERAL';
        const span = makeSpan(lineStarts, startOffset, i, {
          phase: '01',
          tokenType,
          label: `${isFloat ? 'Float' : 'Integer'} Literal "${lexeme}"`
        });
        tokens.push({ id: `tok-${tokens.length}`, type: tokenType, lexeme, span });
        continue;
      }

      if (/[A-Za-z_$]/.test(ch)) {
        if (ch === '$' && lang !== 'java') {
          errors.push({
            phase: '01',
            phaseName: 'Lexical',
            severity: 'error',
            message: `Illegal character '$' in ${lang.toUpperCase()}`,
            span: makeSpan(lineStarts, startOffset, startOffset + 1, { phase: '01', tokenType: 'ILLEGAL', label: `Illegal '$'` })
          });
        }
        while (i < n && /[A-Za-z0-9_$]/.test(src[i])) i++;
        const lexeme = src.slice(startOffset, i);
        let k = i;
        while (k < n && (src[k] === ' ' || src[k] === '\t')) k++;
        const isCall = src[k] === '(';

        let type = 'IDENTIFIER';
        if (KEYWORDS.has(lexeme)) type = 'KEYWORD';
        else if (TYPES.has(lexeme)) type = 'TYPE';
        else if (isCall) type = 'FUNCTION';

        const span = makeSpan(lineStarts, startOffset, i, {
          phase: '01',
          tokenType: type,
          label: `${type.replace('_', ' ')} "${lexeme}"`
        });
        tokens.push({ id: `tok-${tokens.length}`, type, lexeme, span });
        continue;
      }

      const two = ch + next;
      if (['==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '<<', '>>', '->', '::'].includes(two)) {
        i += 2;
        const span = makeSpan(lineStarts, startOffset, i, {
          phase: '01',
          tokenType: 'OPERATOR',
          label: `Operator "${two}"`
        });
        tokens.push({ id: `tok-${tokens.length}`, type: 'OPERATOR', lexeme: two, span });
        continue;
      }

      if ('+-*/%=<>!&|^~?:'.includes(ch)) {
        i++;
        const span = makeSpan(lineStarts, startOffset, i, {
          phase: '01',
          tokenType: 'OPERATOR',
          label: `Operator "${ch}"`
        });
        tokens.push({ id: `tok-${tokens.length}`, type: 'OPERATOR', lexeme: ch, span });
        continue;
      }

      if ('(){}[];,.\\'.includes(ch)) {
        i++;
        const span = makeSpan(lineStarts, startOffset, i, {
          phase: '01',
          tokenType: 'PUNCTUATION',
          label: `Punctuation "${ch}"`
        });
        tokens.push({ id: `tok-${tokens.length}`, type: 'PUNCTUATION', lexeme: ch, span });
        continue;
      }

      if (ch === '@' && lang === 'java') {
        i++;
        const span = makeSpan(lineStarts, startOffset, i, {
          phase: '01',
          tokenType: 'ANNOTATION',
          label: `Annotation "@"`
        });
        tokens.push({ id: `tok-${tokens.length}`, type: 'ANNOTATION', lexeme: '@', span });
        continue;
      }

      i++;
      const badSpan = makeSpan(lineStarts, startOffset, i, {
        phase: '01',
        tokenType: 'ILLEGAL',
        label: `Illegal "${ch}"`
      });
      errors.push({
        phase: '01',
        phaseName: 'Lexical',
        severity: 'error',
        message: `Unrecognized character '${ch}'`,
        span: badSpan
      });
      tokens.push({ id: `tok-${tokens.length}`, type: 'ILLEGAL', lexeme: ch, span: badSpan });
    }

    return { tokens, errors };
  }

  window.CompilerPhases.Lexer = { tokenize };
})();
